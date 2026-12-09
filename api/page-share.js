import { env } from 'node:process';
import { cookie, refreshCookie, getCookie, safeToken } from './workspace.js';
import { UUID } from '../src/features/pages-model.js';
import { publicSnapshot } from '../src/features/pages-public-model.js';

const shareFields = 'token,published_at,source_revision';
const validId = id => typeof id === 'string' && UUID.test(id);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Cookie, X-Studio-Share-Token');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const fail = (status, error) => res.status(status).json({ error });
  const { method, query = {}, body, headers } = req;
  const { SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEY: apikey } = env;
  if (!base || !apikey) return fail(503, 'Sharing storage is not configured.');
  const rest = (table, params, options = {}) =>
    fetch(base + '/rest/v1/' + table + '?' + new URLSearchParams(params), {
      ...options,
      headers: { apikey, 'Content-Type': 'application/json', Prefer: 'return=representation', ...options.headers },
    });
  const shares = 'lifeos_studio_page_shares';
  try {
    if (query.view === 'public') {
      if (method !== 'GET') return fail(405, 'Published pages are read-only.');
      const token = headers['x-studio-share-token'];
      if (!validId(token)) return fail(404, 'This page isn’t published or the link is invalid.');
      // Never forward Studio cookies, even if the viewer is signed in.
      const upstream = await rest(shares, { select: 'title,doc', limit: '1' }, { headers: { 'X-Studio-Share-Token': token.toLowerCase() } });
      if (!upstream.ok) return fail(503, 'Published pages are temporarily unavailable.');
      const [row] = await upstream.json();
      const snapshot = row && publicSnapshot(row.title, row.doc);
      return snapshot ? res.status(200).json(snapshot) : fail(404, 'This page isn’t published or the link is invalid.');
    }
    if (!['GET', 'POST', 'DELETE'].includes(method)) return fail(405, 'Method not allowed.');
    if (method !== 'GET' && headers.origin !== 'https://' + headers.host) return fail(403, 'Open Studio on its original domain.');
    if (method === 'POST' && !headers['content-type']?.startsWith('application/json')) return fail(415, 'Expected JSON.');
    if (safeToken(getCookie(headers.cookie, refreshCookie))) res.setHeader('X-Studio-Can-Renew', '1');
    const access = getCookie(headers.cookie, cookie);
    if (!safeToken(access)) return fail(401, 'Sign in to manage sharing.');
    const auth = { Authorization: 'Bearer ' + access };
    if (!validId(query.id)) return fail(400, 'Invalid page.');
    const replyError = (response, payload) => {
      if (response.status === 401) return fail(401, 'Sign in to manage sharing.');
      if (response.status === 409 || payload?.code === '23514') return fail(409, 'The page or link changed. Reopen Share and review the latest version.');
      return fail(503, 'Sharing storage is temporarily unavailable.');
    };
    const byPage = { page_id: 'eq.' + query.id };
    const previous = await rest(shares, { ...byPage, select: shareFields }, { headers: auth });
    const known = await previous.json();
    if (!previous.ok) return replyError(previous, known);
    const [share] = known;
    if (method === 'GET') return res.status(200).json({ share: share ?? null });
    if (!validId(body?.token) && method === 'POST' && body?.token != null) return fail(400, 'Invalid link.');
    if ((method === 'POST' ? (body?.token ?? null) : query.token) !== (share?.token ?? null)) {
      return fail(409, 'The link changed. Reopen Share before continuing.');
    }
    if (method === 'DELETE') {
      const deleted = await rest(shares, { ...byPage, token: 'eq.' + share.token, select: 'token' }, { method, headers: auth });
      const rows = await deleted.json();
      if (!deleted.ok) return replyError(deleted, rows);
      return rows.length ? res.status(200).json({ share: null }) : fail(409, 'The link changed. Reopen Share before continuing.');
    }
    if (!Number.isSafeInteger(body?.revision) || body.revision < 1) return fail(400, 'Invalid page revision.');
    const source = await rest('lifeos_studio_pages', { id: 'eq.' + query.id, archived: 'eq.false', select: 'title,doc,revision' }, { headers: auth });
    const rows = await source.json();
    if (!source.ok) return replyError(source, rows);
    const [page] = rows;
    if (!page) return fail(404, 'Page unavailable.');
    if (page.revision !== body.revision) return fail(409, 'The page changed. Reopen Share and review the latest version.');
    const snapshot = publicSnapshot(page.title, page.doc);
    if (!snapshot) return fail(422, 'This page can’t be published.');
    const response = await rest(
      shares,
      { ...(share && { ...byPage, token: 'eq.' + share.token }), select: shareFields },
      {
        method: share ? 'PATCH' : 'POST',
        headers: auth,
        body: JSON.stringify({
          ...snapshot,
          source_revision: page.revision,
          ...(share ? { published_at: new Date().toISOString() } : { page_id: query.id }),
        }),
      },
    );
    const saved = await response.json();
    if (!response.ok) return replyError(response, saved);
    return saved.length ? res.status(200).json({ share: saved[0] }) : fail(409, 'The link changed. Reopen Share before continuing.');
  } catch {
    return fail(503, 'Sharing storage is temporarily unavailable.');
  }
}

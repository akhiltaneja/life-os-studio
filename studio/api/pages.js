import { env } from 'node:process';
import { cookie, refreshCookie, getCookie, safeToken } from './workspace.js';
import { UUID, titleValue, validDoc } from '../src/features/pages-model.js';

const summary = 'id,parent_id,title,revision,pinned,archived,updated_at,appearance:doc->studio';
const bucket = 'studio-page-files';
const projectOrigin = req => 'https://' + req.headers.host;

export default async function pagesHandler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Cookie');
  const fail = (status, error) => res.status(status).json({ error });
  const { method, query = {}, body } = req;
  if (!['GET', 'POST', 'PUT'].includes(method)) return fail(405, 'Method not allowed.');
  if (method !== 'GET' && req.headers.origin !== projectOrigin(req)) return fail(403, 'Use your Studio workspace domain.');
  if (method !== 'GET' && !req.headers['content-type']?.startsWith('application/json')) return fail(415, 'Expected JSON.');
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: apikey } = env;
  if (!url || !apikey) return fail(503, 'Pages storage is not configured.');
  if (safeToken(getCookie(req.headers.cookie, refreshCookie))) res.setHeader('X-Studio-Can-Renew', '1');
  const token = getCookie(req.headers.cookie, cookie);
  if (!safeToken(token)) return fail(401, 'Sign in to access Pages.');
  const headers = { apikey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const rest = (params, verb = 'GET', data) =>
    fetch(url + '/rest/v1/lifeos_studio_pages?' + new URLSearchParams(params), {
      method: verb,
      headers: { ...headers, Prefer: 'return=representation' },
      body: data ? JSON.stringify(data) : undefined,
    });
  const validId = id => typeof id === 'string' && UUID.test(id);
  const byId = id => ({ id: 'eq.' + id });
  async function read(result) {
    const data = await result.json();
    if (!result.ok) {
      if (data.code === 'PGRST205') throw Object.assign(new Error('Pages storage has not been set up on this deployment.'), { status: 503 });
      const status = [400, 401, 403, 404, 409, 429].includes(result.status) ? result.status : 502;
      throw Object.assign(new Error(status === 401 ? 'Sign in to access Pages.' : 'Pages storage did not accept the request.'), { status });
    }
    return data;
  }
  try {
    if (query.id !== undefined && !validId(query.id)) return fail(400, 'Invalid page link.');
    if (method === 'GET' && !query.id) {
      if (query.after !== undefined && !validId(query.after)) return fail(400, 'Invalid page cursor.');
      const rows = await read(await rest({ select: summary, order: 'id.asc', limit: '100', ...(query.after && { id: 'gt.' + query.after }) }));
      return res.status(200).json({ rows, next: rows.length === 100 ? rows.at(-1).id : null });
    }
    if (method === 'POST' && !query.id) {
      if (body?.parent_id != null && !validId(body.parent_id)) return fail(400, 'Invalid parent page.');
      if (body?.parent_id) {
        const [parent] = await read(await rest({ ...byId(body.parent_id), select: 'id', archived: 'eq.false' }));
        if (!parent) return fail(404, 'Parent page unavailable.');
      }
      const [row] = await read(await rest({ select: summary + ',doc' }, 'POST', { title: titleValue(body?.title), parent_id: body?.parent_id || null }));
      return res.status(201).json(row);
    }
    if (!query.id) return fail(400, 'Page ID required.');
    if (query.asset !== undefined) {
      if (!validId(query.asset) || method === 'PUT') return fail(400, 'Invalid attachment.');
      const [page] = await read(await rest({ ...byId(query.id), select: 'owner_id,archived' }));
      if (!page || (page.archived && method === 'POST')) return fail(404, 'Page unavailable.');
      const prefix = '/object/' + (method === 'POST' ? 'upload/sign' : 'sign') + '/' + bucket + '/' + page.owner_id + '/' + query.id + '/' + query.asset;
      const signed = await read(
        await fetch(url + '/storage/v1' + prefix, {
          method: 'POST',
          headers,
          body: JSON.stringify(method === 'GET' ? { expiresIn: 900 } : {}),
        }),
      );
      const suffix = method === 'POST' ? signed.url : signed.signedURL;
      if (typeof suffix !== 'string' || !suffix.startsWith(prefix + '?')) return fail(502, 'Could not prepare this attachment.');
      return res.status(200).json({ url: url + '/storage/v1' + suffix });
    }
    if (method === 'GET') {
      const [row] = await read(await rest({ ...byId(query.id), select: summary + ',doc' }));
      return row ? res.status(200).json(row) : fail(404, 'Page unavailable.');
    }
    if (method !== 'PUT') return fail(405, 'Method not allowed.');
    if (!Number.isSafeInteger(body?.revision) || body.revision < 1 || body.revision >= 2147483647) return fail(400, 'Invalid page revision.');
    const changes = {};
    if (Object.hasOwn(body, 'title')) changes.title = titleValue(body.title);
    for (const key of ['pinned', 'archived']) if (typeof body[key] === 'boolean') changes[key] = body[key];
    if (Object.hasOwn(body, 'doc')) {
      if (!validDoc(body.doc)) return fail(400, 'Invalid or oversized page content.');
      changes.doc = body.doc;
      // Older editor tabs do not include the appearance object. Keep it on
      // those content-only saves, without allowing a stale revision through.
      if (!Object.hasOwn(body.doc, 'studio')) {
        const [current] = await read(await rest({ ...byId(query.id), revision: 'eq.' + body.revision, select: 'appearance:doc->studio' }));
        if (current?.appearance) {
          changes.doc = { ...body.doc, studio: current.appearance };
          if (!validDoc(changes.doc)) return fail(400, 'Invalid or oversized page content.');
        }
      }
    }
    if (!Object.keys(changes).length) return fail(400, 'No page changes.');
    const [row] = await read(
      await rest(
        {
          ...byId(query.id),
          revision: 'eq.' + body.revision,
          select: summary + ',doc',
          ...(!Object.hasOwn(changes, 'archived') && { archived: 'eq.false' }),
        },
        'PATCH',
        { ...changes, revision: body.revision + 1, updated_at: new Date().toISOString() },
      ),
    );
    return row ? res.status(200).json(row) : fail(409, 'This page changed elsewhere. Your draft has not been overwritten.');
  } catch (error) {
    return fail(error.status || 502, error.status ? error.message : 'Pages storage is temporarily unavailable.');
  }
}

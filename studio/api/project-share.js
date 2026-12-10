import { env } from 'node:process';
import { cookie, refreshCookie, getCookie, safeToken } from './workspace.js';
import { SHARE_DURATIONS, SHARE_TOKEN, shareSnapshot } from '../src/core/project-share.js';

const durations = new Set(SHARE_DURATIONS.map(([seconds]) => seconds));
const idPattern = /^[a-zA-Z0-9_-]{1,120}$/;
const tokenValid = token => typeof token === 'string' && SHARE_TOKEN.test(token);
const expires = row => new Date(Date.parse(row.created_at) + row.duration_seconds * 1000).toISOString();
const fields = 'token,created_at,duration_seconds';
const metadata = row => ({ token: row.token, createdAt: row.created_at, expiresAt: expires(row) });

export function createProjectShareHandler(config, request = fetch) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vary', 'Cookie, X-Studio-Share-Token');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const fail = (status, error) => res.status(status).json({ error });
    const { method, query = {}, body, headers = {} } = req;
    const { SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEY: apikey } = config;
    if (!base || !apikey) return fail(503, 'Sharing is not configured.');
    const rest = (table, params, options = {}) => request(base + '/rest/v1/' + table + '?' + new URLSearchParams(params), {
      ...options, redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { apikey, 'Content-Type': 'application/json', Prefer: 'return=representation', ...options.headers },
    });
    const shares = 'lifeos_studio_project_shares';
    const error = response => response.status === 401 ? fail(401, 'Sign in to manage links.') : fail(503, 'Sharing is temporarily unavailable.');
    try {
      if (query.view === 'public') {
        if (method !== 'GET') return fail(405, 'Shared projects are view-only.');
        const token = headers['x-studio-share-token'];
        if (!tokenValid(token)) return fail(404, 'This link has expired or is no longer available.');
        const response = await rest(shares, { select: 'snapshot,created_at,duration_seconds', limit: '1' }, { headers: { 'X-Studio-Share-Token': token } });
        if (!response.ok) return fail(503, 'Shared projects are temporarily unavailable.');
        const [row] = await response.json();
        if (!row || Date.parse(expires(row)) <= Date.now()) return fail(404, 'This link has expired or is no longer available.');
        return res.status(200).json({ project: row.snapshot, expiresAt: expires(row) });
      }
      if (!['GET', 'POST', 'DELETE'].includes(method)) return fail(405, 'Method not allowed.');
      if (method !== 'GET' && headers.origin !== 'https://' + headers.host) return fail(403, 'Open Studio on its original domain.');
      if (method === 'POST' && !headers['content-type']?.startsWith('application/json')) return fail(415, 'Expected JSON.');
      if (safeToken(getCookie(headers.cookie, refreshCookie))) res.setHeader('X-Studio-Can-Renew', '1');
      const access = getCookie(headers.cookie, cookie);
      if (!safeToken(access)) return fail(401, 'Sign in to manage links.');
      if (typeof query.id !== 'string' || !idPattern.test(query.id)) return fail(400, 'Invalid project.');
      const auth = { Authorization: 'Bearer ' + access };
      const byProject = { project_id: 'eq.' + query.id };
      if (method === 'GET') {
        const response = await rest(shares, { ...byProject, select: fields, order: 'created_at.desc,token.desc', limit: '100' }, { headers: auth });
        return response.ok ? res.status(200).json({ shares: (await response.json()).map(metadata) }) : error(response);
      }
      if (method === 'DELETE') {
        if (!tokenValid(query.token)) return fail(400, 'Invalid link.');
        const response = await rest(shares, { ...byProject, token: 'eq.' + query.token, select: 'token' }, { method, headers: auth });
        if (!response.ok) return error(response);
        return (await response.json()).length ? res.status(204).end() : fail(404, 'Link not found.');
      }
      if (!durations.has(body?.duration)) return fail(400, 'Choose 10 minutes, 1 hour, or 1 day.');
      const source = await rest('lifeos_studio_workspaces', { select: 'snapshot', limit: '1' }, { headers: auth });
      if (!source.ok) return error(source);
      const [workspace] = await source.json();
      const data = workspace?.snapshot?.data;
      const project = Array.isArray(data?.projects) && data.projects.find(p => p?.id === query.id && !p.archived);
      if (!project) return fail(404, 'Project not found in your workspace.');
      const snapshot = shareSnapshot(project, data.tasks);
      if (!snapshot) return fail(422, 'This project cannot be shared as a snapshot.');
      const response = await rest(shares, { select: fields }, {
        method, headers: auth, body: JSON.stringify({ project_id: query.id, duration_seconds: body.duration, snapshot }),
      });
      if (!response.ok) return error(response);
      const [row] = await response.json();
      return row ? res.status(201).json({ share: metadata(row) }) : fail(503, 'The link was not created.');
    } catch {
      return fail(503, 'Sharing is temporarily unavailable.');
    }
  };
}

export default createProjectShareHandler(env);

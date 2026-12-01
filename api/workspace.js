import { env } from 'node:process';

const cookie = '__Host-studio';
const cookieValue = (token, age) => `${cookie}=${token}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict`;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Cookie');
  const fail = (code, error) => res.status(code).json({ error });
  const { method } = req;
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) return fail(405, 'Method not allowed.');
  if (method !== 'GET' && req.headers.origin !== 'https://' + req.headers.host) return fail(403, 'Open your workspace on its original domain.');
  if (method === 'DELETE') {
    res.setHeader('Set-Cookie', cookieValue('', 0));
    return res.status(204).end();
  }
  if (method !== 'GET' && !req.headers['content-type']?.startsWith('application/json')) return fail(415, 'Expected JSON.');
  const url = env.SUPABASE_URL;
  const apikey = env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !apikey) return fail(503, 'Private workspace is not configured on this deployment.');
  try {
    const headers = { apikey, 'Content-Type': 'application/json' };
    if (method === 'POST') {
      const { email, password } = req.body || {};
      if (typeof email !== 'string' || typeof password !== 'string' || email.length > 320 || password.length > 512)
        return fail(400, 'Enter your owner credentials.');
      const auth = await fetch(url + '/auth/v1/token?grant_type=password', { method, headers, body: JSON.stringify({ email, password }) });
      if (!auth.ok) return fail(auth.status === 429 ? 429 : 401, 'Sign-in failed. Check your credentials or try again later.');
      const session = await auth.json();
      res.setHeader('Set-Cookie', cookieValue(session.access_token, Math.min(3600, session.expires_in)));
      return res.status(204).end();
    }
    const token = (req.headers.cookie || '')
      .split(';')
      .map(v => v.trim())
      .find(v => v.startsWith(cookie + '='))
      ?.slice(cookie.length + 1);
    if (!token) return fail(401, 'Sign in to your private workspace.');
    headers.Authorization = 'Bearer ' + token;
    const table = url + '/rest/v1/lifeos_studio_workspaces';
    let response;
    if (method === 'GET') {
      response = await fetch(table + '?select=owner_id,revision,snapshot', { headers });
    } else {
      const { revision, snapshot, owner } = req.body || {};
      if (typeof owner !== 'string' || !/^[0-9a-f-]{36}$/i.test(owner)) return fail(400, 'Invalid workspace owner.');
      if (!Number.isSafeInteger(revision) || revision < 0 || !Array.isArray(snapshot?.data?.projects) || !Array.isArray(snapshot?.data?.tasks))
        return fail(400, 'Invalid workspace.');
      headers.Prefer = 'return=representation';
      response = await fetch(table + (revision ? '?owner_id=eq.' + owner + '&revision=eq.' + revision + '&select=revision' : '?select=revision'), {
        method: revision ? 'PATCH' : 'POST',
        headers,
        body: JSON.stringify({ ...(!revision && { owner_id: owner }), revision: revision + 1, snapshot }),
      });
    }
    if (!response.ok) return fail([401, 403, 409].includes(response.status) ? response.status : 502, 'Workspace request was not accepted.');
    const [row] = await response.json();
    if (!row && method !== 'GET') return fail(409, 'A newer revision exists on another device.');
    if (row) return res.status(200).json(row);
    const user = await fetch(url + '/auth/v1/user', { headers });
    if (!user.ok) return fail(401, 'Sign in to your workspace again.');
    return res.status(200).json({ owner_id: (await user.json()).id, revision: 0, snapshot: null });
  } catch {
    return fail(502, 'Workspace storage is unavailable. Try again later.');
  }
}

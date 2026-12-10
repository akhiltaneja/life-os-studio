import { env } from 'node:process';

export const cookie = '__Host-studio';
export const refreshCookie = '__Host-studio-refresh';
const cookieValue = (name, token, age) => `${name}=${token}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict`;
export const getCookie = (header, name) =>
  (header || '')
    .split(';')
    .map(v => v.trim())
    .find(v => v.startsWith(name + '='))
    ?.slice(name.length + 1);
export const safeToken = token => typeof token === 'string' && /^[a-zA-Z0-9._~-]+$/.test(token);
const expiredCookies = [cookieValue(cookie, '', 0), cookieValue(refreshCookie, '', 0)];
const invalidSession = new Set(['refresh_token_not_found', 'refresh_token_already_used', 'session_not_found', 'session_expired', 'user_not_found']);

function sessionCookies(session) {
  const { access_token, refresh_token, expires_in } = session;
  if (!safeToken(access_token) || !safeToken(refresh_token) || !Number.isSafeInteger(expires_in) || expires_in <= 0) throw new Error('Invalid auth response');
  return [cookieValue(cookie, access_token, Math.min(3600, expires_in)), cookieValue(refreshCookie, refresh_token, 7 * 24 * 3600)];
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Cookie');
  const fail = (code, error) => res.status(code).json({ error });
  const { method } = req;
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) return fail(405, 'Method not allowed.');
  if (method !== 'GET' && req.headers.origin !== 'https://' + req.headers.host) return fail(403, 'Open your workspace on its original domain.');
  if (['POST', 'PUT'].includes(method) && !req.headers['content-type']?.startsWith('application/json')) return fail(415, 'Expected JSON.');
  const url = env.SUPABASE_URL;
  const apikey = env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !apikey) return fail(503, 'Private workspace is not configured on this deployment.');
  try {
    const headers = { apikey, 'Content-Type': 'application/json' };
    const token = getCookie(req.headers.cookie, cookie);
    const refresh = getCookie(req.headers.cookie, refreshCookie);
    const exchange = () =>
      fetch(url + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers,
        body: JSON.stringify({ refresh_token: refresh }),
      });
    const logout = access =>
      fetch(url + '/auth/v1/logout?scope=local', {
        method: 'POST',
        headers: { ...headers, Authorization: 'Bearer ' + access },
      });
    if (method === 'DELETE') {
      let response = safeToken(token) ? await logout(token) : null;
      if ((!response || response.status === 401 || response.status === 403) && safeToken(refresh)) {
        const auth = await exchange();
        if (auth.ok) {
          const session = await auth.json();
          // Keep the rotated pair usable if revocation needs to be retried.
          res.setHeader('Set-Cookie', sessionCookies(session));
          response = await logout(session.access_token);
        } else if (!invalidSession.has((await auth.json().catch(() => ({}))).code)) {
          return fail(502, 'Could not sign out. Please try again.');
        }
      }
      if (response && !response.ok && ![401, 403, 404].includes(response.status)) return fail(502, 'Could not sign out. Please try again.');
      res.setHeader('Set-Cookie', expiredCookies);
      return res.status(204).end();
    }
    if (method === 'POST') {
      if (req.body?.refresh === true) {
        if (!safeToken(refresh)) return fail(401, 'Sign in to your private workspace.');
        const auth = await exchange();
        if (!auth.ok) {
          const { code } = await auth.json().catch(() => ({}));
          if (invalidSession.has(code)) return fail(401, 'Your session expired. Please sign in again.');
          return fail(auth.status === 429 ? 429 : 502, 'Session renewal is temporarily unavailable. Please try again.');
        }
        res.setHeader('Set-Cookie', sessionCookies(await auth.json()));
        return res.status(204).end();
      }
      const { email, password } = req.body || {};
      if (typeof email !== 'string' || typeof password !== 'string' || email.length > 320 || password.length > 512)
        return fail(400, 'Enter your owner credentials.');
      const auth = await fetch(url + '/auth/v1/token?grant_type=password', { method, headers, body: JSON.stringify({ email, password }) });
      if (!auth.ok) return fail(auth.status === 429 ? 429 : 401, 'Sign-in failed. Check your credentials or try again later.');
      res.setHeader('Set-Cookie', sessionCookies(await auth.json()));
      return res.status(204).end();
    }
    if (safeToken(refresh)) res.setHeader('X-Studio-Can-Renew', '1');
    if (!safeToken(token)) return fail(401, 'Sign in to your private workspace.');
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
    if (!user.ok) return fail(user.status === 401 || user.status === 403 ? 401 : 502, 'Could not verify your workspace session.');
    return res.status(200).json({ owner_id: (await user.json()).id, revision: 0, snapshot: null });
  } catch {
    return fail(502, 'Workspace storage is unavailable. Try again later.');
  }
}

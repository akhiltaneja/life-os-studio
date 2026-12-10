import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from 'node:process';
import handler from '../api/workspace.js';
import { routeFromHash, routeHash } from '../src/shell/route-location.js';

test('route URLs round-trip project tabs without carrying unrelated state', () => {
  const params = { id: 'project + one', tab: 'v:my-view', sec: 'ignore' };
  assert.deepEqual(routeFromHash(routeHash('project', params)), {
    route: 'project',
    params: { id: params.id, tab: params.tab },
  });
  assert.deepEqual(routeFromHash(routeHash('projects', params)), { route: 'projects', params: {} });
  assert.deepEqual(routeFromHash(routeHash('settings', { sec: 'appearance' })).params, { sec: 'appearance' });
});

test('workspace stores and rotates HttpOnly credentials, preserves transient errors, and revokes on sign-out', async t => {
  const upstream = 'https://supabase.test';
  const host = 'studio.test';
  const prior = [env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY];
  env.SUPABASE_URL = upstream;
  env.SUPABASE_PUBLISHABLE_KEY = 'test-public-key';
  t.after(() =>
    ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'].forEach((key, i) => {
      if (prior[i] === undefined) delete env[key];
      else env[key] = prior[i];
    }),
  );
  let grantStatus = 200;
  let lastToken;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = url.slice(upstream.length);
    if (path.startsWith('/auth/v1/token')) {
      if (path.endsWith('refresh_token')) {
        assert.equal(JSON.parse(options.body).refresh_token, 'refresh-one');
        if (grantStatus !== 200)
          return Response.json({ code: grantStatus === 400 ? 'refresh_token_not_found' : 'unexpected_failure' }, { status: grantStatus });
        return Response.json({ access_token: 'access-two', refresh_token: 'refresh-two', expires_in: 3600 });
      }
      return Response.json({ access_token: 'access-one', refresh_token: 'refresh-one', expires_in: 3600 });
    }
    lastToken = options.headers.Authorization;
    if (path === '/auth/v1/logout?scope=local') return new Response(null, { status: 204 });
    assert.match(path, /rest\/v1\/lifeos_studio_workspaces/);
    assert.equal(lastToken, 'Bearer access-two');
    return Response.json([{ revision: 3, snapshot: {} }]);
  });
  const call = async (method, body, cookie, origin = 'https://' + host) => {
    const result = { headers: {} };
    const res = {
      setHeader(key, value) {
        result.headers[key] = value;
      },
      status(code) {
        result.code = code;
        return this;
      },
      json(payload) {
        result.payload = payload;
      },
      end() {},
    };
    await handler({ method, body, headers: { host, origin, cookie, 'content-type': 'application/json' } }, res);
    return result;
  };
  const signIn = await call('POST', { email: 'test@example.com', password: 'test-only' });
  assert.equal(signIn.code, 204);
  assert.match(signIn.headers['Set-Cookie'][0], /Max-Age=3600/);
  assert.match(signIn.headers['Set-Cookie'][1], /__Host-studio-refresh=refresh-one;.*Secure; HttpOnly; SameSite=Strict/);
  const refreshOnly = '__Host-studio-refresh=refresh-one';
  assert.equal((await call('GET', null, refreshOnly)).headers['X-Studio-Can-Renew'], '1');
  assert.equal((await call('GET')).headers['X-Studio-Can-Renew'], undefined);
  assert.equal((await call('POST', { refresh: true }, refreshOnly, 'https://otherwise.test')).code, 403);
  grantStatus = 503;
  const outage = await call('POST', { refresh: true }, refreshOnly);
  assert.equal(outage.code, 502);
  assert.equal(outage.headers['Set-Cookie'], undefined);
  grantStatus = 400;
  assert.equal((await call('POST', { refresh: true }, refreshOnly)).code, 401);
  grantStatus = 200;
  const renewal = await call('POST', { refresh: true }, refreshOnly);
  assert.equal(renewal.code, 204);
  assert.match(renewal.headers['Set-Cookie'][1], /refresh-two/);
  assert.equal((await call('GET', null, '__Host-studio=access-two')).code, 200);
  const signOut = await call('DELETE', null, refreshOnly);
  assert.equal(signOut.code, 204);
  assert.equal(lastToken, 'Bearer access-two');
  assert.equal(signOut.headers['Set-Cookie'].filter(value => value.includes('Max-Age=0')).length, 2);
});

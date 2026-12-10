import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStudioToolsHandler } from '../lib/studio-tools-server.js';

const owner = '00000000-1000-4000-8000-000000000001';
const environment = {
  LEGACY_TOOLS_OWNER_ID: owner,
  SUPABASE_URL: 'https://studio.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_studio',
  LEGACY_TOOLS_SUPABASE_URL: 'https://legacy.supabase.co',
  LEGACY_TOOLS_SUPABASE_ANON_KEY: 'sb_publishable_legacy',
};
function run({ tool = 'finance', cookies = '__Host-studio=valid', method = 'GET', env = environment, id = owner, authStatus = 200, tableResponse } = {}) {
  const calls = [];
  const response = {
    headers: {}, setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.code = n; return this; }, json(value) { this.body = value; return this; },
  };
  const fetcher = async (href, options) => {
    const target = new URL(href);
    calls.push({ target, options });
    if (target.pathname === '/auth/v1/user') return Response.json({ id }, { status: authStatus });
    return tableResponse ? tableResponse(target) : Response.json([]);
  };
  return createStudioToolsHandler(env, fetcher)({ method, headers: { cookie: cookies }, query: { tool } }, response).then(() => ({ response, calls }));
}

test('missing session and unrelated Studio account cannot request legacy records', async () => {
  const anonymous = await run({ cookies: '__Host-studio-refresh=valid' });
  assert.equal(anonymous.response.code, 401);
  assert.equal(anonymous.response.headers['X-Studio-Can-Renew'], '1');
  assert.equal(anonymous.calls.length, 0);
  const another = await run({ id: 'another-user' });
  assert.equal(another.response.code, 403);
  assert.equal(another.calls.length, 1);
  const expired = await run({ authStatus: 401 });
  assert.equal(expired.response.code, 401);
  assert.equal(expired.calls.length, 1);
});

test('owner sees selected finance tables, paginated, with no Studio credential sent to legacy', async () => {
  const { response, calls } = await run({ tableResponse: target => {
    if (target.pathname.endsWith('/transactions') && target.searchParams.get('offset') === '0')
      return Response.json(Array.from({ length: 500 }, (_, i) => ({ id: i })));
    return Response.json([]);
  } });
  assert.equal(response.code, 200);
  assert.equal(response.body.transactions.length, 500);
  assert.match(response.headers['Cache-Control'], /no-store/);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer valid');
  assert.deepEqual(calls.slice(1).map(c => c.target.pathname), ['/rest/v1/accounts', '/rest/v1/transactions', '/rest/v1/transfers', '/rest/v1/transactions']);
  for (const { target, options } of calls.slice(1)) {
    assert.equal(target.origin, environment.LEGACY_TOOLS_SUPABASE_URL);
    assert.equal(options.headers.apikey, 'sb_publishable_legacy');
    assert.equal(options.headers.Authorization, undefined);
    assert.ok(!target.searchParams.get('select').includes('*'));
  }
});

test('coffee reads only the catalog and failures do not appear as empty records', async () => {
  const coffee = await run({ tool: 'coffee', tableResponse: () => Response.json([{ name: 'Coffee' }]) });
  assert.deepEqual(coffee.response.body, { beans: [{ name: 'Coffee' }] });
  assert.equal(coffee.calls[1].target.pathname, '/rest/v1/coffee_beans');
  const unavailable = await run({ tableResponse: () => Response.json({ message: 'internal info' }, { status: 403 }) });
  assert.equal(unavailable.response.code, 502);
  assert.doesNotMatch(unavailable.response.body.error, /internal info/);
});

test('route rejects writes, arbitrary table selection, and server-secret keys', async () => {
  const write = await run({ method: 'POST' });
  assert.equal(write.response.code, 405);
  assert.equal(write.calls.length, 0);
  const unknown = await run({ tool: 'users' });
  assert.equal(unknown.response.code, 400);
  assert.equal(unknown.calls.length, 0);
  const elevated = await run({ env: { ...environment, LEGACY_TOOLS_SUPABASE_ANON_KEY: 'sb_secret_elevated' } });
  assert.equal(elevated.response.code, 503);
  assert.equal(elevated.calls.length, 1);
});

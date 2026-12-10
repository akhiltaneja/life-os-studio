import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from 'node:process';
import handler from '../api/pages.js';
import { emptyDoc, acceptsCell, isBlankPageDoc, resizeTableColumn, validDoc, webUrl } from '../src/features/pages-model.js';
import { routeFromHash, routeHash } from '../src/shell/route-location.js';

const id = '44a0da93-4d68-4c03-98c9-69979cbb2776';
const owner = '18356459-7e4b-4eaa-9478-118883768b93';
const asset = '4b4f37f9-65a7-4ae6-866a-d80ab8ce5dbb';
test('page deep links roundtrip without changing project route URLs', () => {
  assert.deepEqual(routeFromHash(routeHash('page', { id, tab: 'board' })), { route: 'page', params: { id } });
  assert.equal(routeHash('project', { id: 'codex-life-os', tab: 'board' }), '#project?id=codex-life-os&tab=board');
});
test('starter suggestions appear for blank content, not for saved blocks or text', () => {
  assert.equal(isBlankPageDoc({ ...emptyDoc(), studio: { icon: { type: 'emoji', value: '📄' } } }), true);
  assert.equal(isBlankPageDoc({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }] }), false);
  assert.equal(isBlankPageDoc({ type: 'doc', content: [{ type: 'studioBlock', attrs: { kind: 'file' } }] }), false);
  assert.equal(isBlankPageDoc({ type: 'doc', content: [{ type: 'taskList', content: [] }] }), false);
});
test('typed tables keep values when a column conversion would lose data', () => {
  const table = { columns: [{ name: 'Cost', type: 'Text', width: 180, options: [] }], rows: [['0'], [''], ['Not known']] };
  assert.deepEqual(resizeTableColumn(table, 0, { type: 'Number' }), { invalid: [3] });
  assert.equal(table.columns[0].type, 'Text');
  assert.equal(acceptsCell('2026-02-30', { type: 'Date' }), false);
  assert.equal(acceptsCell('2028-02-29', { type: 'Date' }), true);
  assert.equal(acceptsCell('false', { type: 'Checkbox' }), true);
  assert.equal(webUrl('javascript:alert(1)'), null);
  assert.equal(webUrl('https://x.com/lifeos'), 'https://x.com/lifeos');
  assert.equal(validDoc({ type: 'doc', content: [{ type: 'studioBlock', attrs: { kind: 'table', data: table } }] }), true);
  assert.equal(validDoc({ type: 'doc', content: [{ type: 'studioBlock', attrs: { kind: 'bookmark', data: { url: 'data:text/html,hello' } } }] }), false);
});
test('page API requires session, rejects cross-site writes, passes revision filters and signs only owned file paths', async t => {
  const previous = { SUPABASE_URL: env.SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: env.SUPABASE_PUBLISHABLE_KEY };
  Object.assign(env, { SUPABASE_URL: 'https://supabase.test', SUPABASE_PUBLISHABLE_KEY: 'test-publishable' });
  t.after(() => {
    for (const [key, value] of Object.entries(previous))
      if (value === undefined) delete env[key];
      else env[key] = value;
  });
  let calls = 0;
  const appearance = { icon: { type: 'emoji', value: '🚆' }, cover: { type: 'gallery', value: 'hills' } };
  t.mock.method(globalThis, 'fetch', async (uri, options) => {
    calls++;
    const url = new URL(uri);
    const query = url.searchParams;
    const token = options.headers.Authorization;
    if (url.pathname.startsWith('/storage')) {
      assert.equal(token, 'Bearer owner');
      const suffix = url.pathname.slice('/storage/v1'.length);
      assert.match(suffix, new RegExp('/studio-page-files/' + owner + '/' + id + '/' + asset + '$'));
      return Response.json({ [suffix.includes('/upload/') ? 'url' : 'signedURL']: suffix + '?token=test-signed' });
    }
    assert.equal(url.pathname, '/rest/v1/lifeos_studio_pages');
    if (token !== 'Bearer owner') return Response.json([]);
    if (query.get('select') === 'appearance:doc->studio') return Response.json([{ appearance }]);
    if (options.method === 'PATCH') {
      assert.equal(query.get('id'), 'eq.' + id);
      if (query.get('revision') !== 'eq.4') return Response.json([]);
      assert.equal(JSON.parse(options.body).revision, 5);
      assert.deepEqual(JSON.parse(options.body).doc.studio, appearance);
    }
    return Response.json([{ id, owner_id: owner, revision: 5, archived: false }]);
  });
  async function call(method, query, body, token = 'owner', origin = 'https://studio.test') {
    const response = { headers: {} };
    await handler(
      { method, query, body, headers: { host: 'studio.test', origin, 'content-type': 'application/json', cookie: token && '__Host-studio=' + token } },
      {
        setHeader(key, value) {
          response.headers[key] = value;
        },
        status(code) {
          response.code = code;
          return this;
        },
        json(payload) {
          response.payload = payload;
        },
      },
    );
    return response;
  }
  assert.equal((await call('GET', { id }, null, '')).code, 401);
  assert.equal((await call('POST', {}, {}, 'owner', 'https://wrong.test')).code, 403);
  assert.equal(calls, 0);
  assert.equal((await call('PUT', { id }, { revision: 4, doc: emptyDoc() })).code, 200);
  assert.equal((await call('PUT', { id }, { revision: 3, title: 'Stale' })).code, 409);
  assert.equal((await call('GET', { id, asset }, null, 'other-user')).code, 404);
  assert.equal((await call('GET', { id, asset })).code, 200);
  assert.equal((await call('POST', { id, asset }, {})).code, 200);
});

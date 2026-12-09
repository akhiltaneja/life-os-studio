import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from 'node:process';
import handler from '../api/page-share.js';
import { publicSnapshot } from '../src/features/pages-public-model.js';

const id = '900bd9fb-ffa5-49ea-9533-18f86f3a4379';
const token = 'fdea58f9-b9bf-445a-a515-c2f5c21897e9';
const makeBlock = (kind, data) => ({ type: 'studioBlock', attrs: { kind, data, privateNote: 'never copy' } });
const doc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2, privateId: id }, content: [{ type: 'text', text: 'Published heading' }] },
    makeBlock('file', { id, label: 'Private file' }),
    makeBlock('page', { id }),
    makeBlock('image', { id }),
    makeBlock('project', { id: 'private-project' }),
    makeBlock('bookmark', { label: 'Private draft', url: 'https://life-os-studio.vercel.app/#page?id=' + id }),
    makeBlock('bookmark', { label: 'Public example', url: 'https://example.org', owner_id: id }),
    makeBlock('table', { columns: [{ type: 'Select', name: 'Stage', width: 165, options: ['Live', 'Secret option'] }], rows: [['Live']] }),
  ],
};
test('shared snapshots expose rendered content, not private references or unselected values', () => {
  const published = publicSnapshot('Example', doc);
  assert.deepEqual(
    published.doc.content.map(n => n.attrs?.kind || n.type),
    ['heading', 'bookmark', 'table'],
  );
  assert.doesNotMatch(JSON.stringify(published), /900bd9fb|private|Secret option/i);
  assert.deepEqual(publicSnapshot(published.title, published.doc), published);
  assert.equal(publicSnapshot('Nope', { type: 'html' }), null);
});

test('publishing uses the reviewed server revision and public reads never forward workspace authentication', async t => {
  const saved = { SUPABASE_URL: env.SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: env.SUPABASE_PUBLISHABLE_KEY };
  Object.assign(env, { SUPABASE_URL: 'https://supabase.test', SUPABASE_PUBLISHABLE_KEY: 'test-publishable' });
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete env[key];
      else env[key] = value;
    }
  });
  let publication;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const target = new URL(url);
    if (options.headers['X-Studio-Share-Token']) {
      assert.equal(options.headers.Authorization, undefined);
      assert.equal(target.searchParams.get('select'), 'title,doc');
      return Response.json(publication && options.headers['X-Studio-Share-Token'] === token ? [publication] : []);
    }
    if (options.headers.Authorization !== 'Bearer owner') return Response.json([]);
    if (target.pathname.endsWith('/lifeos_studio_pages')) return Response.json([{ title: 'Example', doc, revision: 4 }]);
    if (options.method === 'POST') {
      const payload = JSON.parse(options.body);
      assert.deepEqual(payload.doc, publicSnapshot('Example', doc).doc);
      publication = { ...payload, token };
      return Response.json([{ token, source_revision: 4 }], { status: 201 });
    }
    if (options.method === 'DELETE') {
      assert.equal(target.searchParams.get('token'), 'eq.' + token);
      publication = null;
      return Response.json([{ token }]);
    }
    return Response.json(publication ? [{ token, source_revision: 4 }] : []);
  });
  async function call(method, query, body, headers = {}) {
    const result = { headers: {} };
    await handler(
      { method, query, body, headers: { host: 'studio.test', origin: 'https://studio.test', 'content-type': 'application/json', ...headers } },
      {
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
      },
    );
    return result;
  }
  const auth = { cookie: '__Host-studio=owner' };
  const view = { 'x-studio-share-token': token, ...auth };
  assert.equal((await call('GET', { view: 'public' }, null, view)).code, 404);
  assert.equal((await call('POST', { id }, { revision: 4 })).code, 401);
  assert.equal((await call('POST', { id }, { revision: 4 }, { ...auth, origin: 'https://other.test' })).code, 403);
  assert.equal((await call('POST', { id }, { revision: 3 }, auth)).code, 409);
  assert.equal((await call('POST', { id }, { revision: 4, doc: { type: 'html' } }, auth)).code, 200);
  const publicResult = await call('GET', { view: 'public' }, null, view);
  assert.equal(publicResult.code, 200);
  assert.equal(publicResult.headers['Cache-Control'], 'private, no-store');
  assert.deepEqual(publicResult.payload, publicSnapshot('Example', doc));
  assert.equal((await call('DELETE', { id, token }, null, auth)).code, 200);
  assert.equal((await call('GET', { view: 'public' }, null, view)).code, 404);
});

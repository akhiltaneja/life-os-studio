import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjectShareHandler } from '../api/project-share.js';
import { countdown, projectShareUrl, shareSnapshot } from '../src/core/project-share.js';

const token = 'a797aa87-7651-49b2-bfa3-c3031d3342fc';
const config = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'public-key' };
const headers = { host: 'studio.example', origin: 'https://studio.example', cookie: '__Host-studio=owner-cookie', 'content-type': 'application/json' };
const project = { id: 'test-project', name: 'Shared project', desc: 'Description', files: ['secret'], members: ['private email'] };
const tasks = [
  { project: project.id, title: 'Ship it', status: 'done', notes: 'Private', assignee: 'private-person' },
  { project: project.id, title: 'Removed', archived: true },
  { project: 'elsewhere', title: 'A different project' },
];
const saved = { token, created_at: new Date().toISOString(), duration_seconds: 600, snapshot: shareSnapshot(project, tasks) };

function run(req, replies = []) {
  const calls = [];
  const res = {
    headers: {}, setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.code = code; return this; },
    json(value) { this.body = value; }, end() {},
  };
  return createProjectShareHandler(config, async (href, options) => {
    calls.push({ url: new URL(href), options });
    return Response.json(replies.shift());
  })({ method: 'GET', query: { id: project.id }, headers, ...req }, res).then(() => ({ res, calls }));
}

test('share snapshot excludes private fields, other projects and archived tasks', () => {
  assert.deepEqual(shareSnapshot(project, tasks), { name: 'Shared project', description: 'Description', tasks: [{ title: 'Ship it', status: 'Done' }] });
  assert.equal(shareSnapshot({ ...project, archived: true }, tasks), null);
  assert.equal(projectShareUrl('https://studio.example/sub/?param=1#project', token), 'https://studio.example/sub/#shared-project?token=' + token);
  assert.equal(countdown('2026-12-10T12:10:00Z', Date.parse('2026-12-10T12:00:00Z')), '10m 0s left');
  assert.equal(countdown('2026-12-10T12:10:00Z', Date.parse('2026-12-10T12:10:00Z')), 'Expired');
});

test('create requires owner session, allowed duration, and same origin; source is the synced workspace', async () => {
  const candidate = { method: 'POST', body: { duration: 600, snapshot: { name: 'Untrusted' } } };
  const signedOut = await run({ ...candidate, headers: { ...headers, cookie: '' } });
  assert.equal(signedOut.res.code, 401);
  assert.equal(signedOut.calls.length, 0);
  assert.equal((await run({ ...candidate, headers: { ...headers, origin: 'https://wrong.example' } })).res.code, 403);
  assert.equal((await run({ ...candidate, body: { duration: 42 } })).res.code, 400);
  assert.equal((await run(candidate, [[{ snapshot: { data: { projects: [], tasks: [] } } }]])).res.code, 404);
  const { res, calls } = await run(candidate, [[{ snapshot: { data: { projects: [project], tasks } } }], [saved]]);
  assert.equal(res.code, 201);
  assert.equal(Date.parse(res.body.share.expiresAt) - Date.parse(res.body.share.createdAt), 600000);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer owner-cookie');
  assert.deepEqual(JSON.parse(calls[1].options.body).snapshot, saved.snapshot);
});

test('public link sends no workspace credentials and never returns an expired snapshot or accepts writes', async () => {
  const args = { query: { view: 'public' }, headers: { ...headers, 'x-studio-share-token': token } };
  const { res, calls } = await run(args, [[saved]]);
  assert.equal(res.code, 200);
  assert.match(res.headers['Cache-Control'], /no-store/);
  assert.deepEqual(res.body.project, saved.snapshot);
  assert.equal(calls[0].options.headers.Authorization, undefined);
  assert.equal(calls[0].options.headers.Cookie, undefined);
  assert.equal((await run(args, [[{ ...saved, created_at: '2026-01-01T00:00:00Z' }]])).res.code, 404);
  assert.equal((await run(args, [[]])).res.code, 404);
  assert.equal((await run({ ...args, method: 'POST' })).res.code, 405);
});

test('history contains metadata and revoke is scoped to one project and one token', async () => {
  const list = await run({}, [[saved]]);
  assert.deepEqual(Object.keys(list.res.body.shares[0]).sort(), ['createdAt', 'expiresAt', 'token']);
  const deleted = await run({ method: 'DELETE', query: { id: project.id, token } }, [[{ token }]]);
  assert.equal(deleted.res.code, 204);
  assert.equal(deleted.calls[0].url.searchParams.get('project_id'), 'eq.' + project.id);
  assert.equal(deleted.calls[0].url.searchParams.get('token'), 'eq.' + token);
});

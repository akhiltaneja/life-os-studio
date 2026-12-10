import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document = { querySelectorAll: () => [] };
const { legacySeed, seed } = await import('../src/data/seed.js');
const { cleanSampleProjects } = await import('../src/data/clean-sample-projects.js');
const fixture = () => JSON.parse(JSON.stringify(legacySeed(Date.UTC(2024, 2, 29))));
test('new and previously untouched workspaces have no project data', () => {
  const legacy = fixture();
  for (const clean of [seed(), cleanSampleProjects(legacy)]) {
    for (const k of ['projects', 'tasks', 'comments', 'events', 'files', 'activity', 'notifs', 'projOrder', 'savedViews']) assert.equal(clean[k].length, 0, k);
  }
  assert.equal(legacy.projects.length, 7);
});
test('keep edited and same-name manual projects, user tasks and custom comments', () => {
  const data = fixture();
  data.projects[0].desc = 'Edited';
  data.projects.push({ ...data.projects[0], id: 'mine' });
  data.projOrder.push('mine');
  data.tasks.push({ ...data.tasks[0], id: 'new-task', project: 'p2' });
  data.comments.push({ id: 'new-comment', task: data.tasks.find(t => t.project === 'p3').id, text: 'Mine' });
  const clean = cleanSampleProjects(data);
  assert.deepEqual(clean.projOrder, ['p1', 'p2', 'p3', 'mine']);
  assert.ok(clean.tasks.some(t => t.id === 'new-task'));
  assert.ok(clean.comments.some(c => c.id === 'new-comment'));
  assert.ok(clean.tasks.every(t => clean.projOrder.includes(t.project)));
});

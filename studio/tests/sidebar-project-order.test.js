import test from 'node:test';
import assert from 'node:assert/strict';
import { orderedSidebarGroups, reorderSidebarCategories, reorderSidebarPeers, sidebarCategoryKey } from '../src/core/sidebar-project-order.js';
import { workspaceSnapshot, workspaceUiFromSnapshot } from '../src/core/workspace-preferences.js';

const projects = [
  { id: 'pin', category: 'Personal', pinned: true },
  { id: 'other-pin', category: 'Web & Design', pinned: true },
  { id: 'research-a', category: 'Research & Automation' },
  { id: 'web-a', category: 'Web & Design' },
  { id: 'personal-a', category: 'Personal' },
  { id: 'research-b', category: 'Research & Automation' },
  { id: 'misc', category: '' },
];
const titles = groups => groups.map(g => g.title);
test('sidebar category moves keep Pinned at the top and carry all child projects', () => {
  const before = orderedSidebarGroups(projects);
  assert.deepEqual(titles(before), ['Pinned', 'Personal', 'Research & Automation', 'Web & Design', 'Uncategorized']);
  const order = reorderSidebarCategories([], before, 'research & automation', 'personal', false);
  const after = orderedSidebarGroups(projects, order);
  assert.deepEqual(titles(after), ['Pinned', 'Research & Automation', 'Personal', 'Web & Design', 'Uncategorized']);
  assert.deepEqual(
    after[1].projects.map(p => p.id),
    ['research-a', 'research-b'],
  );
  assert.equal(sidebarCategoryKey(after[0]), null);
  assert.equal(reorderSidebarCategories(order, after, 'web & design', 'pinned', false), order);
});
test('saved category order restores across sessions and handles old snapshots', () => {
  const ui = { sidebarCategoryOrder: [' Research   & Automation', 'Personal', 'personal', null] };
  const snapshot = workspaceSnapshot({ ui });
  assert.deepEqual(workspaceUiFromSnapshot(snapshot).sidebarCategoryOrder, ['research & automation', 'personal']);
  assert.deepEqual(workspaceUiFromSnapshot({}).sidebarCategoryOrder, []);
  const absent = ['archived group', 'personal', 'research & automation'];
  const next = reorderSidebarCategories(absent, orderedSidebarGroups(projects, absent), 'personal', 'research & automation', true);
  assert.deepEqual(next.slice(0, 3), ['archived group', 'research & automation', 'personal']);
});
test('project before and after drops never modify records or move across groups', () => {
  const order = projects.map(p => p.id);
  const peers = ['research-a', 'research-b'];
  assert.deepEqual(reorderSidebarPeers(order, peers, 'research-a', 'research-b', true), [
    'pin',
    'other-pin',
    'research-b',
    'web-a',
    'personal-a',
    'research-a',
    'misc',
  ]);
  assert.equal(reorderSidebarPeers(order, peers, 'research-a', 'web-a', true), order);
  assert.equal(reorderSidebarPeers(order, peers, 'research-a', 'research-b', false), order);
  assert.deepEqual(reorderSidebarPeers(order, ['pin', 'other-pin'], 'other-pin', 'pin', false).slice(0, 2), ['other-pin', 'pin']);
});

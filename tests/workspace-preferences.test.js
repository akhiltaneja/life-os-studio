import test from 'node:test';
import assert from 'node:assert/strict';
import { isWorkspaceUiChoice, workspaceSnapshot, workspaceUiFromSnapshot } from '../src/core/workspace-preferences.js';

test('a saved account snapshot restores theme, pins, view settings, and layout in a fresh session', () => {
  const data = { projects: [{ id: 'project-a', pinned: true }], tasks: [] };
  const snapshot = JSON.parse(
    JSON.stringify(
      workspaceSnapshot({
        data,
        prefs: { theme: 'dark' },
        views: { tasks: { mode: 'board' } },
        ui: {
          collapsed: true,
          projGrouping: 'flat',
          projSort: 'name',
          projView: 'list',
          tlGroup: 'assignee',
          expanded: { 'project-a': true },
          collapsedGroups: { 'mytasks:completed': false },
          collapsedCols: { 'tasks:done': true },
          projQ: 'temporary query',
          mnav: true,
          drafts: { 'task-a': 'unfinished text' },
        },
      }),
    ),
  );
  assert.deepEqual(snapshot.data, data);
  assert.equal(snapshot.prefs.theme, 'dark');
  assert.deepEqual(snapshot.views, { tasks: { mode: 'board' } });
  const ui = workspaceUiFromSnapshot(snapshot);
  assert.equal(ui.collapsed, true);
  assert.equal(ui.projGrouping, 'flat');
  assert.equal(ui.projSort, 'name');
  assert.equal(ui.projView, 'list');
  assert.equal(ui.tlGroup, 'assignee');
  assert.equal(ui.expanded['project-a'], true);
  assert.equal(ui.collapsedGroups['mytasks:completed'], false);
  assert.equal(ui.collapsedCols['tasks:done'], true);
  for (const key of ['projQ', 'mnav', 'drafts']) assert.equal(Object.hasOwn(snapshot.uiPrefs, key), false);
});

test('older or malformed snapshots fall back to account defaults and never inherit another account’s view settings', () => {
  const legacy = workspaceUiFromSnapshot({ collapsed: true });
  const other = workspaceUiFromSnapshot({
    uiPrefs: {
      projView: 'bad-view',
      collapsedGroups: JSON.parse('{"__proto__":true,"constructor":true,"tasks:active":"yes"}'),
      expanded: ['bad-value'],
    },
  });
  assert.equal(legacy.collapsed, true);
  assert.equal(other.collapsed, false);
  assert.equal(other.projView, 'grid');
  assert.equal(other.projGrouping, 'category');
  assert.deepEqual(Object.keys(other.collapsedGroups), []);
  assert.deepEqual(Object.keys(other.expanded), []);
  assert.notEqual(legacy.collapsedGroups, other.collapsedGroups);
  assert.equal(isWorkspaceUiChoice('projView'), true);
  assert.equal(isWorkspaceUiChoice('inboxSel'), false);
});

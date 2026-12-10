import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reorderSidebarSections, setSidebarCategoriesClosed, sidebarGroupId, sidebarSections } from '../src/core/sidebar-sections.js';
import { workspaceSnapshot, workspaceUiFromSnapshot } from '../src/core/workspace-preferences.js';

test('sidebar defaults to Projects, then Finance and Coffee, with Workspace at the bottom', () => {
  assert.deepEqual(sidebarSections(), ['projects', 'tools', 'quick', 'teams', 'workspace']);
  assert.deepEqual(sidebarSections(['workspace', '__proto__', 'workspace', 'tools']), ['workspace', 'tools', 'projects', 'quick', 'teams']);
});

test('section moves stay at the top level and preserve all other sections', () => {
  const changed = reorderSidebarSections(undefined, 'workspace', 'projects', false);
  assert.deepEqual(changed, ['workspace', 'projects', 'tools', 'quick', 'teams']);
  assert.deepEqual(reorderSidebarSections(changed, 'teams', 'tools', true), ['workspace', 'projects', 'tools', 'teams', 'quick']);
  assert.equal(reorderSidebarSections(changed, 'projects', 'tools', false), null);
  assert.equal(reorderSidebarSections(changed, 'category:finance', 'workspace', false), null);
});

test('bulk toggle handles Pinned and project categories without changing the stored order', () => {
  const groups = [{ title: 'Pinned', pinned: true }, { title: 'Pinned' }, { title: 'Finance & Trading' }];
  assert.deepEqual(groups.map(sidebarGroupId), ['pinned', 'category:pinned', 'category:finance & trading']);
  const before = { 'category:hidden': true };
  const closed = setSidebarCategoriesClosed(before, groups, true);
  assert.deepEqual(Object.keys(closed), ['category:hidden', 'pinned', 'category:pinned', 'category:finance & trading']);
  assert.deepEqual({ ...setSidebarCategoriesClosed(closed, groups, false) }, before);
});

test('section order and separate collapse states round-trip through the account snapshot', () => {
  const ui = {
    sidebarSectionOrder: ['tools', 'projects', 'quick', 'teams', 'workspace'],
    sidebarCategoryOrder: ['games', 'personal'],
    closedSidebarSections: { projects: true, unknown: true },
    closedSidebarCategories: { pinned: true, 'category:games': true, unknown: true },
    expanded: { 'project-1': true },
  };
  const snapshot = workspaceSnapshot({ data: {}, prefs: {}, views: {}, ui });
  const restored = workspaceUiFromSnapshot(JSON.parse(JSON.stringify(snapshot)));
  assert.deepEqual(restored.sidebarSectionOrder, ui.sidebarSectionOrder);
  assert.deepEqual(restored.sidebarCategoryOrder, ui.sidebarCategoryOrder);
  assert.deepEqual(restored.closedSidebarSections, { projects: true });
  assert.deepEqual(restored.closedSidebarCategories, { pinned: true, 'category:games': true });
  assert.equal(restored.expanded['project-1'], true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { groupedProjects, normalizeCategory, projectCategory, projectCategoryOptions, resolveProjectCategory } from '../src/core/project-organization.js';

const game = { id: '1', name: 'Cinder Run', legacy: { id: 'codex-cinder-run' } };
const plain = { id: '2', name: 'My project' };
const pinned = { id: '3', name: 'Personal site', category: 'Web & Design', pinned: true, fav: false };

test('category picker reuses existing names and saves normalized custom categories', () => {
  const options = projectCategoryOptions([plain, game, { category: 'games' }, { category: 'Learning' }]);
  assert.equal(options.filter(name => name.toLowerCase() === 'games').length, 1);
  assert.ok(options.includes('Learning'));
  assert.equal(resolveProjectCategory('  learning  ', options), 'Learning');
  assert.equal(resolveProjectCategory('Long    term', options), 'Long term');
  assert.equal(resolveProjectCategory('uncategorized', options), '');
});

test('suggests a category for the import and respects explicit edits and clears', () => {
  assert.equal(projectCategory(game), 'Games');
  assert.equal(projectCategory({ ...game, category: ' Studio   Releases ' }), 'Studio Releases');
  assert.equal(projectCategory({ ...game, category: '' }), 'Uncategorized');
  assert.equal(projectCategory(plain), 'Uncategorized');
  assert.equal(normalizeCategory('x'.repeat(70)).length, 48);
});
test('pinned projects are first, without duplicates or changes to favorites', () => {
  const projects = [plain, game, pinned, { id: '4', name: 'Another game', category: 'games' }];
  const groups = groupedProjects(projects);
  assert.deepEqual(
    groups.map(g => g.title),
    ['Pinned', 'Games', 'Uncategorized'],
  );
  assert.deepEqual(
    groups.flatMap(g => g.projects.map(p => p.id)),
    ['3', '1', '4', '2'],
  );
  assert.deepEqual(
    groupedProjects(projects, false).map(g => g.title),
    ['Pinned', 'Other projects'],
  );
  assert.equal(pinned.fav, false);
});

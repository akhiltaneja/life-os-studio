import test from 'node:test';
import assert from 'node:assert/strict';
import { appearanceOf, pageSidebarOrder, suggestedCover, validPageAppearance } from '../src/features/page-appearance.js';
import { emptyDoc, validDoc } from '../src/features/pages-model.js';

test('new page rows appear first without alphabetical reordering on rename', () => {
  const pages = [
    { title: 'Alpha', pinned: true },
    { title: 'Beta', appearance: { createdAt: 100 } },
    { title: 'Zeta', appearance: { createdAt: 200 } },
  ];
  assert.deepEqual(
    pages.sort(pageSidebarOrder).map(page => page.title),
    ['Zeta', 'Beta', 'Alpha'],
  );
  pages[0].title = 'Aaron';
  assert.deepEqual(
    pages.sort(pageSidebarOrder).map(page => page.title),
    ['Aaron', 'Beta', 'Alpha'],
  );
});

test('existing documents and safe new appearance metadata remain valid', () => {
  assert.equal(validDoc(emptyDoc()), true);
  const appearance = { icon: { type: 'emoji', value: '🚆' }, cover: { type: 'gallery', value: 'market' }, createdAt: 1 };
  assert.equal(validDoc({ ...emptyDoc(), studio: appearance }), true);
  assert.deepEqual(appearanceOf({ doc: { ...emptyDoc(), studio: appearance } }), appearance);
  assert.equal(validPageAppearance({ icon: { type: 'upload', value: 'https://outside.invalid/a.png' } }), false);
  assert.equal(validPageAppearance({ cover: { type: 'gallery', value: 'constructor' } }), false);
  assert.equal(validPageAppearance({ icon: { type: 'emoji', value: '<img>' } }), false);
});

test('suggestions favor related artwork and shuffle when another match is available', () => {
  assert.equal(
    suggestedCover('Investments', null, () => 0),
    'market',
  );
  assert.equal(
    suggestedCover('Coffee journal', null, () => 0),
    'dawn',
  );
  assert.equal(
    suggestedCover('Coffee journal', 'dawn', () => 0),
    'roast',
  );
});

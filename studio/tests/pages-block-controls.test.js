import test from 'node:test';
import assert from 'node:assert/strict';
import { Schema } from '@tiptap/pm/model';
import { EditorState } from '@tiptap/pm/state';
import { moveTopBlock, slashMatch } from '../src/features/pages-block-controls.js';

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*' },
    studioBlock: { group: 'block', atom: true, attrs: { kind: {}, data: {} } },
    text: {},
  },
});

test('matches in-place slash search without hijacking links or URLs', () => {
  assert.deepEqual(slashMatch('/'), { query: '', size: 1 });
  assert.deepEqual(slashMatch('Note /heading 2'), { query: 'heading 2', size: 10 });
  assert.deepEqual(slashMatch('/to-do'), { query: 'to-do', size: 6 });
  assert.equal(slashMatch('https://example.com/heading'), null);
  assert.equal(slashMatch('/heading!'), null);
});

test('moves entire blocks without losing their original data or changing neighboring blocks', () => {
  const a = schema.node('paragraph', null, schema.text('First'));
  const b = schema.node('studioBlock', { kind: 'image', data: { id: 'asset-ref', width: 45 } });
  const c = schema.node('paragraph', null, schema.text('Last'));
  const state = EditorState.create({ schema, doc: schema.node('doc', null, [a, b, c]) });
  const unchanged = state.tr;
  assert.equal(moveTopBlock(unchanged, a.nodeSize, a.nodeSize + b.nodeSize), false);
  assert.equal(moveTopBlock(unchanged, 1, 0), false);
  const up = state.tr;
  assert.equal(moveTopBlock(up, a.nodeSize, 0), true);
  assert.deepEqual(
    up.doc.toJSON().content,
    [b, a, c].map(node => node.toJSON()),
  );
  const down = state.tr;
  assert.equal(moveTopBlock(down, a.nodeSize, state.doc.content.size), true);
  assert.deepEqual(
    down.doc.toJSON().content,
    [a, c, b].map(node => node.toJSON()),
  );
});

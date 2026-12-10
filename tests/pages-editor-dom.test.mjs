import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { buildEditor } from '../studio/src/features/pages-editor.js';
import { emptyDoc, isBlankPageDoc, validDoc } from '../studio/src/features/pages-model.js';

test('the editor opens old mixed documents without rewriting the saved format', () => {
  const { window } = new JSDOM('<div id="editor"></div><div id="upload"></div>', { pretendToBeVisual: true });
  const keys = [
    'window',
    'document',
    'innerWidth',
    'innerHeight',
    'getSelection',
    'getComputedStyle',
    'MutationObserver',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'DOMParser',
    'Node',
    'HTMLElement',
  ];
  const saved = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const key of keys)
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value: typeof window[key] === 'function' && key.startsWith('get') ? window[key].bind(window) : window[key],
    });
  const changes = [];
  let editor;
  try {
    const doc = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Research' }] },
        { type: 'studioBlock', attrs: { kind: 'bookmark', data: { url: 'https://example.com/', label: 'Notes' } } },
        { type: 'studioBlock', attrs: { kind: 'project', data: { id: 'test-project' } } },
      ],
    };
    assert.equal(validDoc(doc), true);
    editor = buildEditor({
      surface: document.querySelector('#editor'),
      toolbar: document.querySelector('#upload'),
      row: { doc, archived: false },
      project: () => ({ name: 'Example project' }),
      onChange: next => changes.push(next),
    });
    const rendered = editor.getJSON();
    assert.deepEqual(JSON.parse(JSON.stringify(rendered.content.slice(0, 3))), doc.content);
    assert.equal(validDoc(rendered), true);
    assert.equal(document.querySelector('.studio-pages-prose h2').textContent, 'Research');
    assert.equal(document.querySelector('a[href="https://example.com/"] strong').textContent, 'Notes');
    assert.match(document.querySelector('section button.studio-pages-choice').textContent, /Example project/);
    assert.deepEqual(changes, []);
    editor.destroy();
    editor = buildEditor({
      surface: document.querySelector('#editor'),
      toolbar: document.querySelector('#upload'),
      row: { doc: emptyDoc(), archived: false },
      onChange: next => changes.push(next),
    });
    assert.equal(isBlankPageDoc(editor.getJSON()), true);
    editor.startWith('To-do list');
    assert.equal(editor.getJSON().content[0].type, 'taskList');
    assert.equal(isBlankPageDoc(changes.at(-1)), false);
  } finally {
    editor?.destroy();
    window.close();
    for (const [key, value] of saved) {
      if (value) Object.defineProperty(globalThis, key, value);
      else delete globalThis[key];
    }
  }
});

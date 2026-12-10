import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { blankTable, resizeTableGrid, tablePresentation, tableView } from '../studio/src/features/pages-table.js';
import { validDoc } from '../studio/src/features/pages-model.js';

test('default 3×3 grid is blank and resizes without dropping values or typed columns', () => {
  const data = blankTable();
  assert.equal(data.columns.length, 3);
  assert.deepEqual(data.rows, [
    ['', '', ''],
    ['', '', ''],
    ['', '', ''],
  ]);
  assert.deepEqual(tablePresentation(data), { fit: true, headerRow: false, headerColumn: false, namedColumns: false });
  data.rows[1][1] = 'Keep this';
  data.columns[2].name = 'Custom heading';
  assert.equal(resizeTableGrid(data, 'column', 1), data);
  const next = resizeTableGrid(data, 'row', 1);
  assert.deepEqual(next.rows, [
    ['', '', ''],
    ['', 'Keep this', ''],
  ]);
  assert.deepEqual(resizeTableGrid(next, 'column', 4).rows[1], ['', 'Keep this', '', '']);
  assert.equal(resizeTableGrid(data, 'row', 500).rows.length, 250);
  assert.equal(validDoc({ type: 'doc', content: [{ type: 'studioBlock', attrs: { kind: 'table', data } }] }), true);
});

test('edge controls add rows and columns, and settings keep headers out of the initial grid', () => {
  const dom = new JSDOM('<div id="host"></div>');
  const old = globalThis.document;
  globalThis.document = dom.window.document;
  try {
    const host = document.querySelector('#host');
    let data = blankTable();
    const redraw = () => {
      host.replaceChildren();
      tableView(
        host,
        data,
        next => {
          data = next;
          redraw();
        },
        true,
        error => {
          throw error;
        },
      );
    };
    redraw();
    assert.equal(host.querySelectorAll('td').length, 9);
    assert.equal(host.querySelectorAll('th').length, 0);
    const grid = host.querySelector('.studio-pages-table-grid');
    host.querySelector('.studio-pages-table-scroll').getBoundingClientRect = () => ({ bottom: 120, right: 300 });
    grid.dispatchEvent(new dom.window.MouseEvent('pointermove', { clientX: 295, clientY: 35 }));
    assert.equal(grid.classList.contains('near-table-right'), true);
    assert.equal(grid.classList.contains('near-table-bottom'), false);
    grid.dispatchEvent(new dom.window.MouseEvent('pointermove', { clientX: 100, clientY: 114 }));
    assert.equal(grid.classList.contains('near-table-right'), false);
    assert.equal(grid.classList.contains('near-table-bottom'), true);
    host.querySelector('[aria-label="Add row"]').click();
    host.querySelector('[aria-label="Add column"]').click();
    assert.equal(host.querySelectorAll('td').length, 16);
    const header = Array.from(host.querySelectorAll('[aria-pressed]')).find(button => button.textContent === 'Header row');
    header.click();
    assert.equal(host.querySelectorAll('th[scope="col"]').length, 4);
    assert.equal(host.querySelectorAll('td').length, 12);
  } finally {
    dom.window.close();
    if (old) globalThis.document = old;
    else delete globalThis.document;
  }
});

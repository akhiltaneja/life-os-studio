import { COLUMN_TYPES, acceptsCell, resizeTableColumn, webUrl } from './pages-model.js';
import { button, element, pagesDialog } from './pages-ui.js';

const baseColumn = index => ({ name: 'Column ' + (index + 1), type: 'Text', width: 165, options: [] });
export const blankTable = () => ({
  columns: Array.from({ length: 3 }, (_, i) => baseColumn(i)),
  rows: Array.from({ length: 3 }, () => ['', '', '']),
  presentation: { fit: true, headerRow: false, headerColumn: false },
});
export function tablePresentation(table) {
  // Keep named and typed column headers in legacy tables, but make an
  // untouched default grid look like a plain page table.
  const namedColumns = !table.presentation && table.columns.some((column, i) => column.type !== 'Text' || column.name !== baseColumn(i).name);
  return { fit: true, headerRow: false, headerColumn: false, namedColumns, ...table.presentation };
}

export function resizeTableGrid(data, axis, desired, protectValues = true) {
  if (axis !== 'row' && axis !== 'column') return data;
  const row = axis === 'row';
  const length = row ? data.rows.length : data.columns.length;
  const size = Math.max(1, Math.min(row ? 250 : 24, Math.round(desired) || 1));
  let floor = 1;
  if (protectValues && size < length) {
    for (const [i, values] of data.rows.entries()) {
      for (const [j, value] of values.entries()) if (value !== '') floor = Math.max(floor, (row ? i : j) + 1);
    }
    if (!row)
      for (const [i, column] of data.columns.entries()) {
        const base = baseColumn(i);
        if (column.name !== base.name || column.type !== base.type || column.width !== base.width || column.options.length) floor = Math.max(floor, i + 1);
      }
  }
  const count = size < length ? Math.max(size, floor) : size;
  if (count === length) return data;
  if (row)
    return {
      ...data,
      rows: Array.from({ length: count }, (_, i) => data.rows[i] || data.columns.map(() => '')),
    };
  return {
    ...data,
    columns: Array.from({ length: count }, (_, i) => data.columns[i] || baseColumn(i)),
    rows: data.rows.map(values => Array.from({ length: count }, (_, i) => values[i] ?? '')),
  };
}
const moved = (list, from, to) => {
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
};

function editColumn(t, index, save) {
  const { modal, content } = pagesDialog('Edit column');
  const col = t.columns[index];
  const name = element('input', { className: 'input', value: col.name, maxLength: 120 });
  const type = element('select', { className: 'input', ariaLabel: 'Type' }, ...COLUMN_TYPES.map(value => element('option', { value, textContent: value })));
  type.value = col.type;
  const choices = element('input', { className: 'input', value: col.options.join(', '), maxLength: 5000, placeholder: 'Research, Watching, Done' });
  const options = element('label', { hidden: type.value !== 'Select' }, 'Options (comma separated)', choices);
  type.onchange = () => {
    options.hidden = type.value !== 'Select';
  };
  const width = element('input', { type: 'number', className: 'input', min: '100', max: '600', value: col.width, required: true });
  const form = element('form');
  const error = element('p', { className: 'studio-pages-message' });
  error.setAttribute('role', 'alert');
  const move = offset => {
    const to = index + offset;
    if (to < 0 || to >= t.columns.length) return;
    save({ ...t, columns: moved(t.columns, index, to), rows: t.rows.map(row => moved(row, index, to)) });
    modal.close();
  };
  const left = button('Move left', () => move(-1));
  const right = button('Move right', () => move(1));
  left.disabled = index === 0;
  right.disabled = index === t.columns.length - 1;
  const remove = button('Remove column', () => {
    if (t.rows.some(row => row[index] !== '') && !window.confirm('Remove this column and all its values?')) return;
    save({ ...t, columns: t.columns.filter((_, i) => i !== index), rows: t.rows.map(row => row.filter((_, i) => i !== index)) });
    modal.close();
  });
  remove.disabled = t.columns.length === 1;
  form.append(
    element('label', {}, 'Name', name),
    element('label', {}, 'Type', type),
    options,
    element('label', {}, 'Width (px)', width),
    error,
    element('div', { className: 'studio-pages-tools' }, left, right, remove),
    element('button', { className: 'btn btn-primary', type: 'submit', textContent: 'Save column' }),
  );
  form.onsubmit = event => {
    event.preventDefault();
    const result = resizeTableColumn(t, index, {
      name: name.value.trim() || col.name,
      type: type.value,
      width: Number(width.value),
      options: [
        ...new Set(
          choices.value
            .split(',')
            .map(text => text.trim().slice(0, 120))
            .filter(Boolean),
        ),
      ].slice(0, 40),
    });
    if (result.invalid) {
      error.textContent =
        'Incompatible values in rows ' +
        result.invalid.slice(0, 8).join(', ') +
        (result.invalid.length > 8 ? ', …' : '') +
        '. Edit those cells before changing the type.';
      return;
    }
    save(result.table);
    modal.close();
  };
  content.append(form);
  name.focus();
}

export function tableView(host, model, save, editable, fail, actions = {}) {
  let data = model;
  function commit(next, repaint = true) {
    data = next;
    save(next, repaint);
  }
  const presentation = tablePresentation(data);
  const shell = element('div', { className: 'studio-pages-table-frame' + (editable ? ' is-editable' : '') });
  const grid = element('div', { className: 'studio-pages-table-grid' });
  const table = element('table', { className: 'studio-pages-table', ariaLabel: 'Page table' });
  const cols = element('colgroup');
  const head = element('tr');
  const body = element('tbody');
  const totalWidth = data.columns.reduce((sum, column) => sum + column.width, 0);
  const a11yName = (column, rowIndex) => column.name + ', row ' + (rowIndex + 1);
  for (const [index, column] of data.columns.entries()) {
    cols.append(element('col'));
    cols.lastChild.style.width = presentation.fit ? (column.width / totalWidth) * 100 + '%' : column.width + 'px';
    if (presentation.namedColumns) {
      const label = editable ? button(column.name, () => editColumn(data, index, commit), 'studio-pages-th') : column.name;
      head.append(element('th', { scope: 'col', className: 'studio-pages-table-heading' }, label));
    }
  }
  for (const [rowIndex, row] of data.rows.entries()) {
    const cells = row.map((value, i) => {
      const column = data.columns[i];
      const header = (presentation.headerRow && rowIndex === 0) || (presentation.headerColumn && i === 0);
      const tag = header ? 'th' : 'td';
      const cellProperties = header ? { scope: presentation.headerRow && rowIndex === 0 ? 'col' : 'row', className: 'studio-pages-table-heading' } : {};
      if (!editable) {
        const url = column.type === 'URL' && webUrl(value);
        return element(
          tag,
          cellProperties,
          url
            ? element('a', { href: url, textContent: value, target: '_blank', rel: 'noopener noreferrer' })
            : column.type === 'Checkbox' && value
              ? value === 'true'
                ? 'Yes'
                : 'No'
              : value,
        );
      }
      let input;
      if (column.type === 'Select' || column.type === 'Checkbox') {
        const choices =
          column.type === 'Select'
            ? column.options.map(option => [option, option])
            : [
                ['true', 'Yes'],
                ['false', 'No'],
              ];
        input = element('select', {}, ...[['', ''], ...choices].map(([value, label]) => element('option', { value, textContent: label })));
      } else {
        input = element('input', {
          type: column.type === 'Date' ? 'date' : 'text',
          maxLength: 2000,
          inputMode: column.type === 'Number' ? 'decimal' : column.type === 'URL' ? 'url' : 'text',
        });
      }
      input.value = value;
      input.className = 'studio-page-table-input' + (value ? ' has-value' : '');
      input.dataset.tableCell = rowIndex + ':' + i;
      input.setAttribute('aria-label', a11yName(column, rowIndex));
      function update() {
        const previous = data.rows[rowIndex][i];
        const next = column.type === 'Text' ? input.value : input.value.trim();
        if (!acceptsCell(next, column)) {
          fail(new Error('Enter a valid ' + column.type.toLowerCase() + ' in ' + a11yName(column, rowIndex) + '. The previous value was kept.'));
          input.value = previous;
          return;
        }
        if (next === previous) return;
        commit({ ...data, rows: data.rows.map((r, ri) => (ri === rowIndex ? r.map((v, j) => (i === j ? next : v)) : r)) }, false);
        input.classList.toggle('has-value', !!next);
        if (link) linkState(next);
      }
      const link =
        column.type === 'URL' ? element('a', { textContent: '↗', target: '_blank', rel: 'noopener noreferrer', ariaLabel: 'Open ' + column.name }) : null;
      function linkState(current) {
        const href = webUrl(current);
        link.hidden = !href;
        if (href) link.href = href;
        else link.removeAttribute('href');
      }
      if (link) linkState(value);
      if (column.type === 'Text') input.oninput = update;
      else input.onchange = update;
      return element(tag, cellProperties, element('div', { className: 'studio-pages-cell' }, input, ...(link ? [link] : [])));
    });
    body.append(element('tr', {}, ...cells));
  }
  table.append(cols, ...(head.childElementCount ? [element('thead', {}, head)] : []), body);
  table.style.inlineSize = presentation.fit ? '100%' : totalWidth + 'px';
  table.style.minInlineSize = data.columns.length * 70 + 'px';
  if (!presentation.fit) grid.style.inlineSize = 'min(100%, ' + (totalWidth + (editable ? 22 : 0)) + 'px)';
  const scroll = element('div', { className: 'studio-pages-table-scroll' }, table);
  grid.append(scroll);
  shell.append(grid);
  host.append(shell);
  if (editable) {
    const edge = axis => {
      const isRow = axis === 'row';
      const label = 'Add ' + axis;
      const length = () => (isRow ? data.rows.length : data.columns.length);
      const apply = count => {
        const next = resizeTableGrid(data, axis, count);
        if (next === data) return;
        const before = length();
        const cells = isRow ? next.rows.length : next.columns.length;
        commit(next);
        if (cells > before) host.querySelector(`[data-table-cell="${isRow ? before + ':0' : '0:' + before}"]`)?.focus({ preventScroll: true });
      };
      const handle = button('+', () => apply(length() + 1), 'studio-page-table-edge edge-' + axis);
      handle.setAttribute('aria-label', label);
      handle.title = label + ' · Drag to resize the grid (filled cells are kept)';
      let drag;
      let ignoreClick = false;
      handle.addEventListener(
        'click',
        event => {
          if (ignoreClick) event.stopImmediatePropagation();
        },
        true,
      );
      handle.onpointerdown = event => {
        if (event.button !== 0 || event.pointerType === 'touch') return;
        drag = { x: event.clientX, y: event.clientY };
        handle.setPointerCapture(event.pointerId);
      };
      handle.onpointermove = event => {
        if (!drag) return;
        const delta = isRow ? event.clientY - drag.y : event.clientX - drag.x;
        if (Math.abs(delta) < 9 && !drag.moved) return;
        drag.moved = true;
        const size = isRow ? 31 : Math.max(68, table.getBoundingClientRect().width / data.columns.length);
        drag.count = length() + Math.round(delta / size);
      };
      handle.onpointerup = () => {
        if (drag?.moved) {
          ignoreClick = true;
          apply(drag.count);
          setTimeout(() => {
            ignoreClick = false;
          }, 0);
        }
        drag = null;
      };
      handle.onpointercancel = () => {
        drag = null;
      };
      return handle;
    };
    grid.append(edge('column'), edge('row'));
    grid.onpointermove = event => {
      if (event.pointerType === 'touch') return;
      const rect = scroll.getBoundingClientRect();
      grid.classList.toggle('near-table-bottom', event.clientY >= rect.bottom - 14);
      grid.classList.toggle('near-table-right', event.clientX >= rect.right - 14);
    };
    grid.onpointerleave = () => grid.classList.remove('near-table-bottom', 'near-table-right');
    addTableSettings(shell, editable, () => data, commit, actions);
  }
}

function addTableSettings(shell, editable, read, commit, actions) {
  if (!editable) return;
  const data = read();
  const settings = tablePresentation(data);
  const trigger = button(
    '⋯',
    event => {
      if (!menu.hidden && !menu.showPopover) {
        close();
        return;
      }
      if (menu.showPopover && menu.matches(':popover-open')) {
        close();
        return;
      }
      menu.hidden = false;
      menu.showPopover?.({ source: trigger });
      const anchor = event.currentTarget.getBoundingClientRect();
      menu.style.left = Math.max(8, Math.min(anchor.left, innerWidth - menu.offsetWidth - 8)) + 'px';
      menu.style.top = (anchor.bottom + menu.offsetHeight + 6 <= innerHeight ? anchor.bottom + 4 : Math.max(8, anchor.top - menu.offsetHeight - 4)) + 'px';
      trigger.setAttribute('aria-expanded', 'true');
      menu.querySelector('input')?.focus();
    },
    'studio-page-table-settings ibtn',
  );
  trigger.setAttribute('aria-label', 'Table settings');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  const menu = element('div', { className: 'studio-page-table-menu', hidden: true, role: 'dialog', ariaLabel: 'Table settings' });
  menu.setAttribute('popover', 'auto');
  const close = () => {
    if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  };
  menu.addEventListener('toggle', event => {
    if (event.newState === 'closed') {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
    }
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      trigger.focus();
    }
  });
  const search = element('input', {
    className: 'studio-page-table-search input',
    type: 'search',
    placeholder: 'Search actions…',
    ariaLabel: 'Search table actions',
  });
  const noMatches = element('p', { className: 'studio-pages-message', textContent: 'No matching actions', hidden: true });
  menu.append(search);
  const items = [
    ['Fit to width', 'fit'],
    ['Header row', 'headerRow'],
    ['Header column', 'headerColumn'],
    ['Show column names', 'namedColumns'],
  ];
  for (const [label, key] of items) {
    const item = button(
      label,
      () => {
        close();
        const parent = shell.parentElement;
        commit({ ...read(), presentation: { ...settings, [key]: !settings[key] } });
        parent?.querySelector('.studio-page-table-settings')?.focus({ preventScroll: true });
      },
      'studio-page-table-menu-option',
    );
    item.setAttribute('aria-pressed', String(!!settings[key]));
    item.append(element('span', { className: 'studio-page-table-toggle', ariaHidden: 'true' }));
    menu.append(item);
  }
  const column = element(
    'select',
    { ariaLabel: 'Column to edit' },
    ...data.columns.map((c, i) => element('option', { value: String(i), textContent: c.name })),
  );
  const row = element(
    'select',
    { ariaLabel: 'Row to remove' },
    ...data.rows.map((_, i) => element('option', { value: String(i), textContent: 'Row ' + (i + 1) })),
  );
  menu.append(
    element(
      'div',
      { className: 'studio-page-table-menu-form' },
      column,
      button(
        'Edit column',
        () => {
          close();
          editColumn(read(), +column.value, commit);
        },
        'btn btn-secondary btn-sm',
      ),
    ),
    element(
      'div',
      { className: 'studio-page-table-menu-form' },
      row,
      button(
        'Remove row',
        () => {
          const t = read();
          const index = +row.value;
          if (!t.rows[index] || (t.rows[index].some(Boolean) && !window.confirm('Remove this row and its values?'))) return;
          close();
          commit({ ...t, rows: t.rows.length > 1 ? t.rows.filter((_, i) => i !== index) : [t.columns.map(() => '')] });
        },
        'btn btn-secondary btn-sm',
      ),
    ),
  );
  if (actions.duplicate)
    menu.append(
      button(
        'Duplicate table',
        () => {
          close();
          actions.duplicate();
        },
        'studio-page-table-menu-option',
      ),
    );
  if (actions.remove)
    menu.append(
      button(
        'Delete table',
        () => {
          close();
          actions.remove();
        },
        'studio-page-table-menu-option',
      ),
    );
  search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    let count = 0;
    for (const action of menu.querySelectorAll('.studio-page-table-menu-option, .studio-page-table-menu-form')) {
      action.hidden = !(action.querySelector('button') || action).textContent.toLowerCase().includes(q);
      if (!action.hidden) count++;
    }
    noMatches.hidden = !!count;
  };
  menu.append(noMatches);
  shell.append(trigger, menu);
}

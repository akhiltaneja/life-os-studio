import { COLUMN_TYPES, acceptsCell, resizeTableColumn, webUrl } from './pages-model.js';
import { button, element, pagesDialog } from './pages-ui.js';

const baseColumn = index => ({ name: 'Column ' + (index + 1), type: 'Text', width: 165, options: [] });
export const blankTable = () => ({ columns: [baseColumn(0), baseColumn(1)], rows: [['', '']] });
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
    save({ columns: moved(t.columns, index, to), rows: t.rows.map(row => moved(row, index, to)) });
    modal.close();
  };
  const left = button('Move left', () => move(-1));
  const right = button('Move right', () => move(1));
  left.disabled = index === 0;
  right.disabled = index === t.columns.length - 1;
  const remove = button('Remove column', () => {
    if (t.rows.some(row => row[index] !== '') && !window.confirm('Remove this column and all its values?')) return;
    save({ columns: t.columns.filter((_, i) => i !== index), rows: t.rows.map(row => row.filter((_, i) => i !== index)) });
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

export function tableView(host, model, save, editable, fail) {
  let data = model;
  function commit(next, repaint = true) {
    data = next;
    save(next, repaint);
  }
  const table = element('table', { className: 'studio-pages-table' });
  const cols = element('colgroup');
  const head = element('tr');
  const body = element('tbody');
  const a11yName = (column, rowIndex) => column.name + ', row ' + (rowIndex + 1);
  for (const [index, column] of data.columns.entries()) {
    cols.append(element('col'));
    cols.lastChild.style.width = column.width + 'px';
    const label = editable ? button(column.name + '  ·  ' + column.type, () => editColumn(data, index, commit), 'studio-pages-th') : column.name;
    const heading = element('th', { scope: 'col' }, label);
    head.append(heading);
  }
  if (editable) {
    cols.append(element('col'));
    cols.lastChild.style.width = '38px';
    head.append(element('th', { scope: 'col', ariaLabel: 'Row actions' }));
  }
  for (const [rowIndex, row] of data.rows.entries()) {
    const cells = row.map((value, i) => {
      const column = data.columns[i];
      if (!editable) {
        const url = column.type === 'URL' && webUrl(value);
        return element(
          'td',
          {},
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
        input = element('select', {}, ...[['', '—'], ...choices].map(([value, label]) => element('option', { value, textContent: label })));
      } else {
        input = element('input', {
          type: column.type === 'Date' ? 'date' : 'text',
          maxLength: 2000,
          inputMode: column.type === 'Number' ? 'decimal' : column.type === 'URL' ? 'url' : 'text',
        });
      }
      input.value = value;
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
      return element('td', {}, element('div', { className: 'studio-pages-cell' }, input, ...(link ? [link] : [])));
    });
    if (editable) {
      const remove = button(
        '×',
        () => {
          if (data.rows[rowIndex].some(Boolean) && !window.confirm('Remove this row and its values?')) return;
          commit({ ...data, rows: data.rows.filter((_, i) => i !== rowIndex) });
        },
        'btn btn-ghost',
      );
      remove.setAttribute('aria-label', 'Remove row ' + (rowIndex + 1));
      cells.push(element('td', {}, remove));
    }
    body.append(element('tr', {}, ...cells));
  }
  table.append(cols, element('thead', {}, head), body);
  table.style.inlineSize = data.columns.reduce((sum, column) => sum + column.width, 0) + (editable ? 38 : 0) + 'px';
  const scroll = element('div', { className: 'studio-pages-table-scroll', tabIndex: 0, ariaLabel: 'Page table' }, table);
  host.append(scroll);
  if (editable) {
    const addRow = button('+ Row', () => commit({ ...data, rows: [...data.rows, data.columns.map(() => '')] }), 'btn btn-ghost');
    const addColumn = button(
      '+ Column',
      () => commit({ columns: [...data.columns, baseColumn(data.columns.length)], rows: data.rows.map(row => [...row, '']) }),
      'btn btn-ghost',
    );
    addRow.disabled = data.rows.length >= 250;
    addColumn.disabled = data.columns.length >= 24;
    host.append(element('div', { className: 'studio-pages-tools' }, addRow, addColumn));
  }
}

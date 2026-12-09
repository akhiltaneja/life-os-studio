import { titleValue, validDoc, webUrl } from './pages-model.js';

// Only explicit, rendered fields are published. IDs, contributor data, files,
// private links to Studio, nested pages and project blocks never leave the draft.
export function publicSnapshot(title, doc) {
  if (!validDoc(doc)) return null;
  const publishableUrl = value => {
    const href = webUrl(value);
    if (!href) return null;
    const url = new URL(href);
    if (/^#(?:page|project)\?/.test(url.hash)) return null;
    return /(^|\.)life-os-studio([.-]|$)/i.test(url.hostname) && !url.hash.startsWith('#share/') ? null : href;
  };
  const map = node => {
    const { type, attrs, text, marks, content } = node;
    if (type === 'studioBlock') {
      const { kind, data } = attrs;
      if (kind === 'bookmark') {
        const url = publishableUrl(data.url);
        return url ? { type, attrs: { kind, data: { url, label: typeof data.label === 'string' ? data.label.slice(0, 250) : '' } } } : null;
      }
      if (kind !== 'table') return null;
      const columns = data.columns.map(({ name, type }) => ({ name, type, width: 165, options: [] }));
      const rows = data.rows.map(row => row.map((value, i) => (columns[i].type === 'URL' ? publishableUrl(value) || '' : (value ?? ''))));
      // The choices themselves may mention private context; share only visible cell values.
      columns.forEach(column => {
        if (column.type === 'Select') column.type = 'Text';
      });
      return { type, attrs: { kind, data: { columns, rows } } };
    }
    return {
      type,
      ...(type === 'text' && { text }),
      ...(type === 'heading' && { attrs: { level: [1, 2, 3].includes(attrs?.level) ? attrs.level : 1 } }),
      ...(type === 'taskItem' && { attrs: { checked: attrs?.checked === true } }),
      ...(marks && {
        marks: marks.flatMap(mark =>
          mark.type === 'link'
            ? publishableUrl(mark.attrs.href)
              ? [{ type: 'link', attrs: { href: publishableUrl(mark.attrs.href) } }]
              : []
            : [{ type: mark.type }],
        ),
      }),
      ...(content && { content: content.map(map).filter(Boolean) }),
    };
  };
  return { title: titleValue(title), doc: map(doc) };
}

import { validPageAppearance } from './page-appearance.js';

export const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const COLUMN_TYPES = ['Text', 'Number', 'Date', 'URL', 'Checkbox', 'Select'];
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const FILE_TYPES = [
  ...IMAGE_TYPES,
  'application/pdf',
  'text/plain',
  'text/csv',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'video/mp4',
  'video/webm',
  ...['wordprocessingml.document', 'spreadsheetml.sheet', 'presentationml.presentation'].map(type => 'application/vnd.openxmlformats-officedocument.' + type),
];
export const FILE_LIMIT = 15 * 1024 * 1024;
export const titleValue = value => (typeof value === 'string' ? value.trim().slice(0, 160) : '') || 'Untitled';
export const emptyDoc = () => ({ type: 'doc', content: [{ type: 'paragraph' }] });
export function isBlankPageDoc(doc) {
  return doc?.type === 'doc' && Array.isArray(doc.content) && doc.content.every(node => node.type === 'paragraph' && !node.content?.length);
}
export function webUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
export function acceptsCell(value, column) {
  if (value === '' || value == null) return true;
  if (typeof value !== 'string' || value.length > 2000) return false;
  switch (column.type) {
    case 'Text':
      return true;
    case 'Number':
      return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) && Number.isFinite(Number(value));
    case 'Date':
      return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
    case 'URL':
      return !!webUrl(value);
    case 'Checkbox':
      return value === 'true' || value === 'false';
    case 'Select':
      return column.options.includes(value);
    default:
      return false;
  }
}
export function resizeTableColumn(table, index, changes) {
  const column = { ...table.columns[index], ...changes };
  const invalid = table.rows.flatMap((row, i) => (acceptsCell(row[index], column) ? [] : [i + 1]));
  if (invalid.length) return { invalid };
  return { table: { ...table, columns: table.columns.map((item, i) => (i === index ? column : item)) } };
}
const nodes = new Set([
  'doc',
  'paragraph',
  'heading',
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
  'taskList',
  'taskItem',
  'codeBlock',
  'horizontalRule',
  'hardBreak',
  'text',
  'studioBlock',
]);
const kinds = new Set(['project', 'page', 'bookmark', 'image', 'file', 'table']);
function validTable(t) {
  return (
    (t?.presentation === undefined ||
      (t.presentation &&
        typeof t.presentation === 'object' &&
        !Array.isArray(t.presentation) &&
        Object.entries(t.presentation).every(
          ([key, value]) => ['fit', 'headerRow', 'headerColumn', 'namedColumns'].includes(key) && typeof value === 'boolean',
        ))) &&
    Array.isArray(t?.columns) &&
    t.columns.length > 0 &&
    t.columns.length <= 24 &&
    t.columns.every(
      c =>
        c &&
        typeof c.name === 'string' &&
        c.name.length <= 120 &&
        COLUMN_TYPES.includes(c.type) &&
        Number.isInteger(c.width) &&
        c.width >= 100 &&
        c.width <= 600 &&
        Array.isArray(c.options) &&
        c.options.length <= 40 &&
        c.options.every(o => typeof o === 'string' && o.length <= 120),
    ) &&
    Array.isArray(t.rows) &&
    t.rows.length <= 250 &&
    t.rows.every(row => Array.isArray(row) && row.length === t.columns.length && row.every((value, i) => acceptsCell(value, t.columns[i])))
  );
}
export function validDoc(doc) {
  if (doc?.type !== 'doc' || !Array.isArray(doc.content) || new TextEncoder().encode(JSON.stringify(doc)).length > 700000) return false;
  if (doc.studio !== undefined && !validPageAppearance(doc.studio)) return false;
  let count = 0;
  function check(node, depth) {
    if (++count > 15000 || depth > 50 || !nodes.has(node?.type)) return false;
    if (node.type === 'text' && typeof node.text !== 'string') return false;
    if (
      node.marks &&
      (!Array.isArray(node.marks) ||
        node.marks.some(
          mark =>
            !mark || !['bold', 'italic', 'strike', 'code', 'underline', 'link'].includes(mark.type) || (mark.type === 'link' && !webUrl(mark.attrs?.href)),
        ))
    )
      return false;
    if (node.type === 'studioBlock') {
      const { kind, data } = node.attrs || {};
      if (!kinds.has(kind) || !data) return false;
      if (kind === 'table' && !validTable(data)) return false;
      if (kind === 'bookmark' && !webUrl(data.url)) return false;
      if (['image', 'file', 'page'].includes(kind) && !UUID.test(data.id || '')) return false;
      if (kind === 'project' && (typeof data.id !== 'string' || data.id.length > 180 || !data.id)) return false;
    }
    return node.content === undefined || (Array.isArray(node.content) && node.content.every(item => check(item, depth + 1)));
  }
  return check(doc, 0);
}

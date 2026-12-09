import { UUID, webUrl } from './pages-model.js';
import { publicSnapshot } from './pages-public-model.js';

function el(tag, ...children) {
  const element = document.createElement(tag);
  element.append(...children);
  return element;
}
function anchor(href, ...children) {
  const a = el('a', ...children);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
const blocks = {
  doc: 'div',
  paragraph: 'p',
  blockquote: 'blockquote',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
  taskList: 'ul',
  taskItem: 'li',
  horizontalRule: 'hr',
  hardBreak: 'br',
  codeBlock: 'pre',
};
const markTags = { bold: 'strong', italic: 'em', strike: 's', underline: 'u', code: 'code' };

function renderNode(node) {
  if (node.type === 'text') {
    let text = document.createTextNode(node.text);
    for (const mark of node.marks || []) {
      const link = mark.type === 'link' && webUrl(mark.attrs.href);
      if (link) text = anchor(link, text);
      else if (markTags[mark.type]) text = el(markTags[mark.type], text);
    }
    return text;
  }
  if (node.type === 'studioBlock') {
    const { kind, data } = node.attrs;
    if (kind === 'bookmark') {
      const href = webUrl(data.url);
      const link = anchor(href, el('strong', data.label || new URL(href).hostname), el('small', new URL(href).hostname));
      link.className = 'studio-pages-choice';
      return link;
    }
    const headings = data.columns.map(column => el('th', column.name));
    headings.forEach(heading => (heading.scope = 'col'));
    const rows = data.rows.map(row =>
      el(
        'tr',
        ...row.map((value, i) => {
          const type = data.columns[i].type;
          const link = type === 'URL' && webUrl(value);
          return el('td', link ? anchor(link, value) : type === 'Checkbox' && value ? (value === 'true' ? 'Yes' : 'No') : value);
        }),
      ),
    );
    const table = el('table', el('thead', el('tr', ...headings)), el('tbody', ...rows));
    table.className = 'studio-pages-table studio-shared-table';
    const wrapper = el('div', table);
    wrapper.className = 'studio-pages-table-scroll';
    wrapper.tabIndex = 0;
    wrapper.setAttribute('aria-label', 'Page table');
    return wrapper;
  }
  const children = (node.content || []).map(renderNode);
  const item = el(node.type === 'heading' ? 'h' + node.attrs.level : blocks[node.type] || 'div', ...children);
  if (node.type === 'taskList') item.dataset.type = 'taskList';
  if (node.type === 'taskItem') {
    item.dataset.type = 'taskItem';
    item.dataset.checked = node.attrs.checked;
    const box = el('input');
    box.type = 'checkbox';
    box.checked = node.attrs.checked;
    box.disabled = true;
    box.setAttribute('aria-label', 'To-do status');
    item.replaceChildren(box, el('div', ...children));
  }
  return item;
}

export function sharedArticle(snapshot) {
  const safe = publicSnapshot(snapshot.title, snapshot.doc);
  if (!safe) return el('p', 'This page can’t be displayed.');
  const title = el('h1', safe.title);
  const prose = renderNode(safe.doc);
  prose.className = 'studio-pages-prose';
  const article = el('article', title, prose);
  article.className = 'studio-shared-article';
  return article;
}

export function shareUrl(token) {
  return location.origin + '/#share/' + token;
}

export async function showSharedPage(hash) {
  const meta = el('meta');
  meta.name = 'robots';
  meta.content = 'noindex, nofollow, noarchive';
  document.head.append(meta);
  const home = el('a', 'Life OS Studio');
  home.href = '/';
  const frame = el('main', el('header', home), el('p', 'Loading published page…'));
  frame.className = 'studio-shared-frame';
  document.getElementById('app').replaceChildren(frame);
  const token = hash.slice('#share/'.length);
  try {
    if (!UUID.test(token)) throw Error('This page isn’t published or the link is invalid.');
    const response = await fetch('/api/page-share?view=public', {
      headers: { 'X-Studio-Share-Token': token },
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'This page is unavailable.');
    frame.lastChild.replaceWith(sharedArticle(data));
    document.title = data.title + ' · Life OS Studio';
  } catch (error) {
    frame.lastChild.textContent = error.message;
  }
}

import { A } from '../actions/actions.js';
import { canSee, D, proj, S } from '../core/store.js';
import { go } from '../shell/render.js';
import { esc } from '../core/utils.js';
import { ic } from '../core/icons.js';
import { toast } from '../ui/toast.js';
import { studioSessionRequest, waitForProjectSync } from './private-workspace.js';
import { FILE_LIMIT, FILE_TYPES, IMAGE_TYPES, isBlankPageDoc, titleValue, UUID } from './pages-model.js';
import { button, element, pagesDialog } from './pages-ui.js';
import { appearanceOf, pageSidebarOrder, suggestedCover } from './page-appearance.js';
import { galleryCover, pageIconMarkup, showPageCoverPicker, showPageIconPicker, showPageMenu } from './page-appearance-ui.js';
import './pages.css';

export const pagesEnabled = import.meta.env.VITE_STUDIO_PAGES === 'true';
const drafts = new Map();
let mounted;
let list;
let creating = false;
let focusPageTitle;
const expandedPages = new Set();
let treeRequest;
const assetCache = new Map();
let duplicating = false;

async function api(method = 'GET', id, body, params = {}) {
  const query = new URLSearchParams(id ? { id, ...params } : params);
  const response = await studioSessionRequest(() =>
    fetch('/api/pages?' + query, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      cache: 'no-store',
    }),
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'Could not reach Pages storage.'), { code: response.status });
  return result;
}
async function getPages() {
  const rows = [];
  let after;
  do {
    const result = await api('GET', null, null, after ? { after } : {});
    rows.push(...result.rows);
    after = result.next;
  } while (after);
  return rows;
}
function refreshPageTree() {
  const trees = document.querySelectorAll('[data-pages-tree]');
  const favorites = document.querySelector('[data-page-favorites]');
  if (favorites) {
    const rows = (list || []).filter(row => row.pinned && !row.archived && UUID.test(row.id)).sort(pageSidebarOrder);
    favorites.replaceChildren(
      element('h2', { className: 'sec', textContent: 'Pages' }),
      ...(rows.length
        ? rows.map(row => button(row.title, () => open(row.id), 'studio-pages-choice'))
        : [element('p', { className: 'faint', textContent: list ? 'No favorite pages.' : 'Loading favorite pages…' })]),
    );
  }
  if (!trees.length) return;
  const byParent = new Map();
  for (const page of [...(list || [])].filter(page => !page.archived).sort(pageSidebarOrder)) {
    const bucket = byParent.get(page.parent_id ?? null) ?? [];
    bucket.push(page);
    byParent.set(page.parent_id ?? null, bucket);
  }
  const walk = (parent, depth) => {
    if (depth > 12) return '';
    return (byParent.get(parent) || [])
      .map(page => {
        if (!UUID.test(page.id)) return '';
        const child = byParent.has(page.id);
        const active = S.ui.route === 'page' && S.ui.params.id === page.id;
        const opened = expandedPages.has(page.id);
        return `<div class="studio-page-tree-item" style="--page-depth:${depth}"><div class="studio-page-tree-row">${
          child
            ? `<button type="button" class="ibtn ibtn-xs" aria-label="${opened ? 'Collapse' : 'Expand'} ${esc(page.title)}" aria-expanded="${opened}" data-page-tree-toggle="${page.id}">${ic(opened ? 'chevron-down' : 'chevron-right', 12)}</button>`
            : '<span class="studio-page-tree-spacer"></span>'
        }<button type="button" class="sitem ${active ? 'on' : ''}" data-a="go" data-r="page" data-id="${page.id}" data-page-context="${page.id}" ${active ? 'aria-current="page"' : ''}>${pageIconMarkup(appearanceOf(page).icon, 13)}<span class="trunc">${esc(page.title)}</span></button><button type="button" class="ibtn ibtn-xs studio-page-tree-menu" aria-label="Options for ${esc(page.title)}" aria-haspopup="menu" data-page-more="${page.id}">${ic('ellipsis', 13)}</button></div>${child && opened ? walk(page.id, depth + 1) : ''}</div>`;
      })
      .join('');
  };
  for (const tree of trees) {
    tree.innerHTML = walk(null, 0);
    for (const item of tree.querySelectorAll('[data-page-context]')) {
      const page = list?.find(row => row.id === item.dataset.pageContext);
      const icon = appearanceOf(page).icon;
      if (page && icon?.type === 'upload') addImage(item, page.id, icon.value, 'studio-page-sidebar-icon', item.firstElementChild);
    }
    tree.oncontextmenu = event => {
      const target = event.target.closest('[data-page-context]');
      if (!target) return;
      event.preventDefault();
      pageContext(target.dataset.pageContext, target, { x: event.clientX, y: event.clientY });
    };
    tree.onkeydown = event => {
      const target = event.target.closest('[data-page-context]');
      if (!target || !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) return;
      event.preventDefault();
      event.stopPropagation();
      pageContext(target.dataset.pageContext, target);
    };
    tree.onclick = event => {
      const more = event.target.closest('[data-page-more]');
      if (more) {
        event.stopPropagation();
        pageContext(more.dataset.pageMore, more);
        return;
      }
      const toggle = event.target.closest('[data-page-tree-toggle]');
      if (!toggle) return;
      const id = toggle.dataset.pageTreeToggle;
      if (expandedPages.has(id)) expandedPages.delete(id);
      else expandedPages.add(id);
      refreshPageTree();
      tree.querySelector(`[data-page-tree-toggle="${id}"]`)?.focus({ preventScroll: true });
    };
  }
}
const open = id => go('page', { id });
const activeProject = id => {
  const project = proj(id);
  return project && !project.archived && canSee(project) ? project : null;
};

function notify(draft) {
  if (mounted?.id === draft.id) mounted.update?.();
}
async function flush(draft) {
  if (draft.busy) return draft.busy;
  if (!draft.pending || draft.error) return;
  const pending = draft.pending;
  draft.pending = null;
  draft.inFlight = pending;
  draft.busy = (async () => {
    try {
      draft.row = await api('PUT', draft.id, { ...pending, revision: draft.row.revision });
      if (list) list = list.map(row => (row.id === draft.id ? draft.row : row));
      refreshPageTree();
    } catch (error) {
      draft.pending = { ...pending, ...draft.pending };
      draft.error = error;
    } finally {
      draft.busy = null;
      draft.inFlight = null;
      notify(draft);
    }
    if (!draft.error && draft.pending) await flush(draft);
  })();
  notify(draft);
  return draft.busy;
}
function change(draft, patch, immediate = false) {
  draft.pending = { ...draft.pending, ...patch };
  clearTimeout(draft.timer);
  if (immediate) return flush(draft);
  draft.timer = setTimeout(() => flush(draft), 500);
  notify(draft);
}
const effective = draft => ({ ...draft.row, ...draft.inFlight, ...draft.pending });

if (pagesEnabled)
  window.addEventListener('beforeunload', event => {
    if ([...drafts.values()].some(d => d.pending || d.busy)) {
      event.preventDefault();
      event.returnValue = '';
    }
  });

function downloadDraft(draft) {
  const { title, doc } = mounted?.id === draft.id && mounted.export ? mounted.export() : effective(draft);
  const url = URL.createObjectURL(new Blob([JSON.stringify({ title, doc }, null, 2)], { type: 'application/json' }));
  element('a', { href: url, download: 'life-os-page-draft.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function addPage(parent, title) {
  if (!list && treeRequest) await treeRequest;
  const row = await api('POST', null, { title, parent_id: parent || null });
  const draft = { id: row.id, row };
  drafts.set(row.id, draft);
  await change(draft, { doc: { ...row.doc, studio: { createdAt: Date.parse(row.updated_at) || Date.now() } } }, true);
  const saved = effective(draft);
  if (list) list = [...list, { ...saved, appearance: appearanceOf(saved) }];
  if (parent) expandedPages.add(parent);
  refreshPageTree();
  return saved;
}
export async function createWorkspacePage(trigger) {
  if (!pagesEnabled || creating) return;
  creating = true;
  if (trigger) trigger.disabled = true;
  try {
    const row = await addPage(null, 'Untitled');
    focusPageTitle = row.id;
    open(row.id);
  } catch (error) {
    const { content } = pagesDialog('Could not create page');
    content.append(element('p', { role: 'alert', textContent: error.message }));
  } finally {
    creating = false;
    if (trigger) trigger.disabled = false;
  }
}
function projectPicker(onPick, onError) {
  const { modal, content } = pagesDialog('Add a project');
  const query = element('input', { className: 'input', placeholder: 'Find a project…' });
  query.setAttribute('aria-label', 'Find a project');
  const results = element('div', { className: 'studio-pages-picker' });
  const renderChoices = () => {
    const projects = D()
      .projects.filter(p => activeProject(p.id) && p.name.toLowerCase().includes(query.value.trim().toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));
    results.replaceChildren(
      ...projects.map(p =>
        button(
          p.name,
          () => {
            modal.close();
            onPick(p.id);
          },
          'studio-pages-choice',
        ),
      ),
    );
    if (!projects.length) results.append(element('p', { textContent: 'No matching projects.' }));
  };
  query.oninput = renderChoices;
  content.append(
    query,
    results,
    button('+ Create project', () => {
      modal.close();
      A.newProject({
        afterCreate: async project => {
          try {
            await waitForProjectSync();
            onPick(project.id);
          } catch (error) {
            onError(error);
          }
        },
      });
    }),
  );
  renderChoices();
  query.focus();
}

async function upload(id, file) {
  if (!FILE_TYPES.includes(file.type) || file.size > FILE_LIMIT || !file.size) throw new Error('Choose a supported file up to 15 MB.');
  const asset = crypto.randomUUID();
  const { url } = await api('POST', id, {}, { asset });
  const data = new FormData();
  data.append('cacheControl', '0');
  data.append('', file);
  const response = await fetch(url, { method: 'PUT', body: data, cache: 'no-store' });
  if (!response.ok) throw new Error('Attachment upload failed. Please try again.');
  return { id: asset, label: file.name.slice(0, 250), type: file.type, width: 70 };
}

async function pageImageUrl(id, asset) {
  const key = id + ':' + asset;
  const cached = assetCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.url;
  if (assetCache.size > 250) assetCache.clear();
  const url = api('GET', id, undefined, { asset })
    .then(result => result.url)
    .catch(error => {
      assetCache.delete(key);
      throw error;
    });
  assetCache.set(key, { expires: Date.now() + 10 * 60 * 1000, url });
  return url;
}

function addImage(container, pageId, asset, className, replace) {
  pageImageUrl(pageId, asset)
    .then(src => {
      if (!container.isConnected || (replace && !replace.isConnected)) return;
      const image = element('img', { className, src, alt: '', decoding: 'async', referrerPolicy: 'no-referrer' });
      if (replace) {
        image.onload = () => {
          if (replace.isConnected) replace.replaceWith(image);
        };
        // An unattached image still loads; retain the default icon on failure.
      } else container.append(image);
    })
    .catch(() => {});
}

async function pageDraft(id) {
  if (drafts.has(id)) return drafts.get(id);
  const row = await api('GET', id);
  if (!drafts.has(id)) drafts.set(id, { id, row });
  return drafts.get(id);
}

function withPageDoc(draft, doc) {
  const previous = appearanceOf(effective(draft));
  return Object.keys(previous).length ? { ...doc, studio: previous } : doc;
}

function pageLink(id) {
  const url = new URL(location.href);
  url.pathname = '/';
  url.search = '';
  url.hash = 'page?id=' + id;
  return url.href;
}

async function duplicatePage(source) {
  if (duplicating) return;
  duplicating = true;
  let copy;
  try {
    const original = effective(await pageDraft(source.id));
    const doc = structuredClone(original.doc);
    copy = await addPage(original.parent_id, titleValue(original.title.slice(0, 153) + ' (copy)'));
    const assets = new Map();
    const copyAsset = async (asset, label) => {
      if (!assets.has(asset)) {
        const src = await pageImageUrl(source.id, asset);
        const response = await fetch(src, { cache: 'no-store' });
        if (!response.ok) throw new Error('An attachment could not be copied.');
        const blob = await response.blob();
        assets.set(asset, (await upload(copy.id, new File([blob], label, { type: blob.type }))).id);
      }
      return assets.get(asset);
    };
    const walk = async node => {
      const { kind, data } = node.attrs || {};
      if (node.type === 'studioBlock' && ['file', 'image'].includes(kind)) data.id = await copyAsset(data.id, data.label || 'Attachment');
      for (const child of node.content || []) await walk(child);
    };
    await walk(doc);
    doc.studio = { ...structuredClone(appearanceOf(original)), createdAt: appearanceOf(copy).createdAt };
    for (const key of ['icon', 'cover']) {
      const image = doc.studio[key];
      if (image?.type === 'upload') image.value = await copyAsset(image.value, key + ' image');
    }
    const draft = await pageDraft(copy.id);
    await change(draft, { doc }, true);
    if (draft.error) throw draft.error;
    open(copy.id);
  } catch (error) {
    if (copy) throw new Error(error.message + ' The original page was not changed.');
    throw error;
  } finally {
    duplicating = false;
  }
}

function renamePage(row) {
  if (mounted?.id === row.id) {
    const title = mounted.host.querySelector('.studio-page-title');
    if (title) {
      title.focus();
      title.select();
      return;
    }
  }
  const { modal, content } = pagesDialog('Rename page');
  const form = element('form');
  const input = element('input', { className: 'input', maxLength: 160, value: row.title, ariaLabel: 'Page title' });
  const status = element('p', { role: 'alert' });
  const submit = element('button', { type: 'submit', className: 'btn btn-primary', textContent: 'Rename' });
  form.append(input, status, submit);
  content.append(form);
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      const draft = await pageDraft(row.id);
      await change(draft, { title: titleValue(input.value) }, true);
      if (draft.error) throw draft.error;
      modal.close();
    } catch (error) {
      status.textContent = error.message;
      submit.disabled = false;
    }
  };
  input.focus();
  input.select();
}

async function sidePeek(id) {
  const { modal, content } = pagesDialog('Page preview');
  modal.classList.add('studio-page-peek');
  content.replaceChildren(element('p', { textContent: 'Loading…' }));
  let editor;
  modal.addEventListener('close', () => editor?.destroy(), { once: true });
  try {
    const row = effective(await pageDraft(id));
    const { buildEditor } = await import('./pages-editor.js');
    if (!modal.open) return;
    const surface = element('div');
    content.replaceChildren(
      element('h2', { textContent: row.title }),
      button('Open full page', () => {
        modal.close();
        open(id);
      }),
      surface,
    );
    editor = buildEditor({
      surface,
      toolbar: element('div'),
      row: { ...row, archived: true },
      onChange: () => {},
      onError: error => toast(error.message, { kind: 'err' }),
      project: activeProject,
      page: pageId => list?.find(item => item.id === pageId && !item.archived),
      openProject: projectId => {
        modal.close();
        go('project', { id: projectId });
      },
      openPage: pageId => {
        modal.close();
        open(pageId);
      },
      assetUrl: async asset => (await api('GET', id, undefined, { asset })).url,
    });
  } catch (error) {
    content.replaceChildren(element('p', { role: 'alert', textContent: error.message }));
  }
}

function pageContext(id, anchor, point) {
  const row = list?.find(item => item.id === id) || (drafts.has(id) && effective(drafts.get(id)));
  if (!row) return;
  const run = fn => () =>
    Promise.resolve()
      .then(fn)
      .catch(error => toast(error.message, { kind: 'err' }));
  const save = async patch => {
    const draft = await pageDraft(id);
    await change(draft, patch, true);
    if (draft.error) throw draft.error;
    if (patch.archived && mounted?.id === id) go('pages');
    if (mounted && !mounted.id) showIndex(mounted);
  };
  showPageMenu(
    anchor,
    point,
    [
      [
        row.archived
          ? ['Restore page', 'archive-restore', run(() => save({ archived: false }))]
          : [row.pinned ? 'Remove from Favorites' : 'Add to Favorites', 'star', run(() => save({ pinned: !row.pinned }))],
      ],
      [
        [
          'Copy link',
          'link',
          run(async () => {
            await navigator.clipboard.writeText(pageLink(id));
            toast('Page link copied');
          }),
        ],
        ...(!row.archived
          ? [
              ['Duplicate', 'copy', run(() => duplicatePage(row))],
              ['Rename', 'pencil', () => renamePage(row)],
              ['Move to Trash', 'trash-2', run(() => save({ archived: true }))],
            ]
          : []),
      ],
      [
        ['Open in new tab', 'arrow-up-right', () => window.open(pageLink(id), '_blank', 'noopener,noreferrer')],
        ['Open in new window', 'app-window', () => window.open(pageLink(id), '_blank', 'popup,noopener,noreferrer')],
        ['Open in side peek', 'panel-right', () => sidePeek(id)],
      ],
    ],
    row.updated_at && new Date(row.updated_at).toLocaleString(),
  );
}

export const pagesMarkup = () => '<div id="studio-pages-slot"></div>';

function showIndex(ctx) {
  const { host } = ctx;
  const header = element(
    'header',
    { className: 'studio-pages-header' },
    element('div', {}, element('h1', { textContent: 'Pages' }), element('p', { textContent: 'Notes, files, and projects, together.' })),
    button('+ New page', event => createWorkspacePage(event.currentTarget), 'btn btn-primary'),
  );
  const content = element('div', { className: 'studio-pages-index' }, 'Loading pages…');
  host.replaceChildren(header, content);
  getPages()
    .then(rows => {
      if (mounted !== ctx) return;
      list = rows;
      refreshPageTree();
      const byId = new Map(rows.map(row => [row.id, row]));
      const query = element('input', { className: 'input', placeholder: 'Find a page…' });
      query.setAttribute('aria-label', 'Find a page');
      const table = element('div', { className: 'studio-pages-index-list' });
      const draw = () => {
        const filter = query.value.trim().toLowerCase();
        const matching = rows.filter(row => row.archived === !!ctx.archived && row.title.toLowerCase().includes(filter));
        const children = new Map();
        const roots = [];
        const sorted = [...matching].sort(pageSidebarOrder);
        for (const row of sorted) {
          if (filter || ctx.archived || row.pinned || !row.parent_id || byId.get(row.parent_id)?.archived) roots.push(row);
          else children.set(row.parent_id, [...(children.get(row.parent_id) || []), row]);
        }
        table.replaceChildren();
        const append = (row, depth = 0) => {
          const item = button((row.pinned && !ctx.archived ? '◆  ' : '') + row.title, () => open(row.id), 'studio-pages-choice');
          item.oncontextmenu = event => {
            event.preventDefault();
            pageContext(row.id, item, { x: event.clientX, y: event.clientY });
          };
          item.onkeydown = event => {
            if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
            event.preventDefault();
            pageContext(row.id, item);
          };
          item.style.paddingInlineStart = Math.min(depth, 8) * 17 + 12 + 'px';
          table.append(item);
          (children.get(row.id) || []).forEach(child => append(child, depth + 1));
        };
        roots.forEach(row => append(row));
        if (!roots.length)
          table.append(
            element('p', {
              className: 'studio-pages-empty',
              textContent: filter ? 'No matching pages.' : ctx.archived ? 'No archived pages.' : 'No pages yet. Create your first page to get started.',
            }),
          );
      };
      query.oninput = draw;
      content.replaceChildren(
        element(
          'div',
          { className: 'studio-pages-tools' },
          query,
          button('Archive', event => {
            ctx.archived = !ctx.archived;
            event.currentTarget.textContent = ctx.archived ? 'Active pages' : 'Archive';
            draw();
          }),
        ),
        table,
      );
      draw();
    })
    .catch(error => {
      content.replaceChildren(
        element('p', { textContent: error.message }),
        button('Retry', () => showIndex(ctx)),
      );
    });
}

async function showPage(ctx) {
  const { id, host } = ctx;
  host.replaceChildren(element('p', { textContent: 'Loading page…' }));
  try {
    if (!UUID.test(id)) throw new Error('This page link is invalid.');
    let draft = drafts.get(id);
    if (!draft?.pending && !draft?.busy) {
      draft = { id, row: await api('GET', id) };
      drafts.set(id, draft);
    }
    const row = effective(draft);
    const { buildEditor } = await import('./pages-editor.js');
    if (mounted !== ctx) return;
    const title = element('input', {
      className: 'studio-page-title',
      value: row.title === 'Untitled' && !row.archived ? '' : row.title,
      placeholder: 'New page',
      maxLength: 160,
      readOnly: row.archived,
    });
    title.setAttribute('aria-label', 'Page title');
    title.oncontextmenu = event => {
      event.preventDefault();
      pageContext(id, title, { x: event.clientX, y: event.clientY });
    };
    const status = element('span', { className: 'studio-pages-message' });
    status.setAttribute('role', 'status');
    const detail = element('p', { className: 'studio-pages-message' });
    detail.setAttribute('role', 'alert');
    const fail = error => {
      detail.textContent = error.message;
    };
    const recovery = element('div', { className: 'studio-pages-tools' });
    const pin = button(row.pinned ? 'Unpin' : 'Pin', () => change(draft, { pinned: !effective(draft).pinned }, true));
    const archive = button(row.archived ? 'Restore page' : 'Archive', async () => {
      if (!row.archived && !window.confirm('Archive this page? Its contents and files will be kept.')) return;
      await change(draft, { archived: !row.archived }, true);
      if (!draft.error && mounted === ctx) go('pages');
    });
    if (row.archived) pin.hidden = true;
    title.oninput = () => change(draft, { title: titleValue(title.value) });
    title.onblur = () => {
      title.value = title.value.trim();
    };
    const toolbar = element('div', { className: 'studio-pages-tools' });
    toolbar.setAttribute('role', 'status');
    const surface = element('div', { className: 'studio-pages-editor' });
    const subpages = element('div', { className: 'studio-page-children' });
    const breadcrumbs = element('nav', { className: 'studio-page-breadcrumbs', ariaLabel: 'Page location' });
    const drawBreadcrumbs = rows => {
      const ancestors = [];
      const byId = new Map(rows.map(item => [item.id, item]));
      const seen = new Set([row.id]);
      let parent = byId.get(row.parent_id);
      while (parent && !seen.has(parent.id) && ancestors.length < 20) {
        seen.add(parent.id);
        ancestors.unshift(parent);
        expandedPages.add(parent.id);
        parent = byId.get(parent.parent_id);
      }
      breadcrumbs.replaceChildren(
        button('Pages', () => go('pages'), 'btn btn-ghost'),
        ...ancestors.flatMap(item => [element('span', { ariaHidden: 'true', textContent: '/' }), button(item.title, () => open(item.id), 'btn btn-ghost')]),
      );
      refreshPageTree();
    };
    drawBreadcrumbs(list || []);
    const more = button('⋯', () => pageContext(id, more), 'ibtn');
    more.setAttribute('aria-label', 'Page options');
    more.setAttribute('aria-haspopup', 'menu');
    const existing = element('nav', { className: 'studio-pages-actions', ariaLabel: 'Page actions' }, breadcrumbs, status, pin, archive, more);
    const appearance = element('div', { className: 'studio-page-appearance' });
    let appearanceKey;
    function updateAppearance() {
      const state = effective(draft);
      const { icon, cover } = appearanceOf(state);
      const key = JSON.stringify({ icon, cover });
      if (key === appearanceKey) return;
      appearanceKey = key;
      const apply = (name, value) => {
        const live = effective(draft);
        change(draft, { doc: { ...live.doc, studio: { ...appearanceOf(live), [name]: value } } });
      };
      const uploadImage = file => {
        if (!IMAGE_TYPES.includes(file.type)) throw new Error('Choose a PNG, JPEG, WebP, or GIF image.');
        return upload(id, file);
      };
      const image = element('div', { className: 'studio-page-cover' });
      if (cover?.type === 'gallery') image.append(galleryCover(cover.value));
      if (cover?.type === 'upload') queueMicrotask(() => addImage(image, id, cover.value, 'studio-page-cover-upload'));
      const iconControl = icon
        ? row.archived
          ? element('div', { className: 'studio-page-icon-large' })
          : button('', () => showPageIconPicker(uploadImage, value => apply('icon', value), icon), 'studio-page-icon-large')
        : null;
      if (iconControl) {
        iconControl.innerHTML = pageIconMarkup(icon, 35);
        if (icon.type === 'upload') queueMicrotask(() => addImage(iconControl, id, icon.value, 'studio-page-header-icon', iconControl.firstElementChild));
        if (!row.archived) iconControl.setAttribute('aria-label', 'Change page icon');
      }
      const controls = element('div', { className: 'studio-page-appearance-controls' });
      if (!row.archived) {
        if (!icon) controls.append(button('Add icon', () => showPageIconPicker(uploadImage, value => apply('icon', value)), 'btn btn-ghost btn-sm'));
        controls.append(
          button(
            cover ? 'Change cover' : 'Add cover',
            () => {
              if (cover) showPageCoverPicker(title.value, uploadImage, value => apply('cover', value), cover);
              else apply('cover', { type: 'gallery', value: suggestedCover(title.value) });
            },
            'btn btn-ghost btn-sm',
          ),
        );
      }
      appearance.replaceChildren(...(cover ? [image] : []), ...(iconControl ? [iconControl] : []), controls);
    }
    const starters = element('section', { className: 'studio-page-starters', ariaLabel: 'Get started with' });
    const starterItems = element('div', { className: 'studio-page-starter-items' });
    starters.append(element('p', { textContent: 'Get started with' }), starterItems);
    host.replaceChildren(existing, appearance, title, toolbar, detail, recovery, surface, subpages, starters);
    const drawChildren = rows => {
      const children = rows.filter(item => item.parent_id === id && !item.archived);
      subpages.replaceChildren(
        ...(children.length
          ? [element('h3', { textContent: 'Subpages' }), ...children.map(item => button(item.title, () => open(item.id), 'studio-pages-choice'))]
          : []),
      );
    };
    const editor = buildEditor({
      surface,
      toolbar,
      row,
      onChange: doc => change(draft, { doc: withPageDoc(draft, doc) }),
      onError: fail,
      onSubpage: async insert => {
        if (creating) return;
        creating = true;
        try {
          const sub = await addPage(id, 'Untitled');
          if (mounted !== ctx) return;
          drawChildren(list || [sub]);
          insert({ id: sub.id });
          focusPageTitle = sub.id;
          open(sub.id);
        } catch (error) {
          fail(error);
        } finally {
          creating = false;
        }
      },
      onProject: insert =>
        projectPicker(projectId => {
          if (mounted === ctx) insert({ id: projectId });
        }, fail),
      project: projectId => activeProject(projectId),
      openProject: projectId => go('project', { id: projectId, tab: S.prefs.defaultTab || 'board' }),
      page: pageId => list?.find(item => item.id === pageId && !item.archived),
      openPage: open,
      upload: file => upload(id, file),
      assetUrl: async asset => (await api('GET', id, null, { asset })).url,
      IMAGE_TYPES,
    });
    ctx.editor = editor;
    for (const [command, label, icon] of [
      ['To-do list', 'To-do list', 'list-checks'],
      ['Table', 'Table', 'table'],
      ['Image', 'Image', 'image'],
      ['Project', 'Project link', 'folder'],
      ['Web bookmark', 'Bookmark', 'bookmark'],
      ['more', 'More blocks', 'ellipsis'],
    ]) {
      const starter = button(
        '',
        () => {
          if (isBlankPageDoc(editor.getJSON())) editor.startWith(command);
        },
        'studio-page-starter',
      );
      starter.innerHTML = ic(icon, 15);
      if (command === 'more') starter.setAttribute('aria-label', label);
      else starter.append(element('span', { textContent: label }));
      starterItems.append(starter);
    }
    title.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing || row.archived) return;
      event.preventDefault();
      editor.focus();
    });
    if (focusPageTitle === id) {
      focusPageTitle = null;
      title.focus();
      title.select();
    }
    ctx.export = () => ({ title: titleValue(title.value), doc: withPageDoc(draft, editor.getJSON()) });
    ctx.update = () => {
      const state = effective(draft);
      const blank = !state.archived && isBlankPageDoc(state.doc);
      host.classList.toggle('studio-page-blank', blank);
      starters.hidden = !blank;
      updateAppearance();
      pin.textContent = state.pinned ? 'Unpin' : 'Pin';
      archive.disabled = !!draft.busy || !!draft.error;
      status.textContent = draft.error
        ? draft.error.code === 409
          ? 'Conflict · draft kept'
          : 'Not saved'
        : draft.busy || draft.pending
          ? 'Saving…'
          : row.archived
            ? 'Archived'
            : blank
              ? ''
              : 'Saved';
      if (draft.error && !recovery.childElementCount) {
        recovery.append(
          element('p', { textContent: draft.error.message }),
          button('Download draft', () => downloadDraft(draft)),
          draft.error.code === 409
            ? button('Open synced version', () => {
                if (!window.confirm('Discard this unsaved draft? Download it first if you want to keep a copy.')) return;
                clearTimeout(draft.timer);
                drafts.delete(id);
                ctx.editor.destroy();
                ctx.editor = null;
                ctx.update = null;
                ctx.export = null;
                showPage(ctx);
              })
            : button('Retry save', () => {
                draft.error = null;
                flush(draft);
              }),
        );
      }
      if (!draft.error) recovery.replaceChildren();
    };
    ctx.update();
    try {
      const rows = list || (await getPages());
      if (mounted !== ctx) return;
      list = rows;
      drawChildren(rows);
      drawBreadcrumbs(rows);
      editor.refreshReferences();
    } catch (error) {
      fail(error);
    }
  } catch (error) {
    if (mounted === ctx)
      host.replaceChildren(
        element('p', { textContent: error.message }),
        button('All pages', () => go('pages')),
        button('Retry', () => showPage(ctx)),
      );
  }
}

export function mountPages() {
  if (pagesEnabled && document.querySelector('[data-pages-tree], [data-page-favorites]')) {
    refreshPageTree();
    if (!list && !treeRequest) {
      treeRequest = getPages()
        .then(rows => {
          list ||= rows;
          refreshPageTree();
        })
        .catch(() => {});
    }
  }
  const slot = pagesEnabled && document.getElementById('studio-pages-slot');
  const id = S.ui.route === 'page' ? S.ui.params.id : null;
  if (slot && mounted?.id === id) {
    slot.append(mounted.host);
    mounted.editor?.refreshReferences();
    return;
  }
  if (mounted) {
    const draft = drafts.get(mounted.id);
    if (draft) flush(draft);
    mounted.editor?.destroy();
    mounted.host.remove();
    mounted = null;
  }
  if (!slot) return;
  const host = element('article', { className: 'studio-pages' });
  mounted = { id, host };
  slot.append(host);
  if (id) showPage(mounted);
  else showIndex(mounted);
}

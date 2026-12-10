import { A } from '../actions/actions.js';
import { canSee, D, proj, S } from '../core/store.js';
import { go } from '../shell/render.js';
import { esc } from '../core/utils.js';
import { ic } from '../core/icons.js';
import { studioSessionRequest, waitForProjectSync } from './private-workspace.js';
import { FILE_LIMIT, FILE_TYPES, IMAGE_TYPES, titleValue, UUID } from './pages-model.js';
import { button, element, pagesDialog } from './pages-ui.js';
import './pages.css';

export const pagesEnabled = import.meta.env.VITE_STUDIO_PAGES === 'true';
const drafts = new Map();
let mounted;
let list;
let creating = false;
let focusPageTitle;
const expandedPages = new Set();
let treeRequest;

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
  if (!trees.length) return;
  const byParent = new Map();
  for (const page of [...(list || [])].filter(page => !page.archived).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title))) {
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
        }<button type="button" class="sitem ${active ? 'on' : ''}" data-a="go" data-r="page" data-id="${page.id}" ${active ? 'aria-current="page"' : ''}>${ic('file-text', 13)}<span class="trunc">${esc(page.title)}</span></button></div>${child && opened ? walk(page.id, depth + 1) : ''}</div>`;
      })
      .join('');
  };
  for (const tree of trees) {
    tree.innerHTML = walk(null, 0);
    tree.onclick = event => {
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
const effective = draft => ({ ...draft.row, ...draft.pending });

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
  const row = await api('POST', null, { title, parent_id: parent || null });
  if (list) list = [...list, row];
  if (parent) expandedPages.add(parent);
  refreshPageTree();
  return row;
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
        const sorted = [...matching].sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.title.localeCompare(b.title));
        for (const row of sorted) {
          if (filter || ctx.archived || row.pinned || !row.parent_id || byId.get(row.parent_id)?.archived) roots.push(row);
          else children.set(row.parent_id, [...(children.get(row.parent_id) || []), row]);
        }
        table.replaceChildren();
        const append = (row, depth = 0) => {
          const item = button((row.pinned && !ctx.archived ? '◆  ' : '') + row.title, () => open(row.id), 'studio-pages-choice');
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
    const title = element('input', { className: 'studio-page-title', value: row.title, maxLength: 160, readOnly: row.archived });
    title.setAttribute('aria-label', 'Page title');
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
      title.value = titleValue(title.value);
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
    const existing = element('nav', { className: 'studio-pages-actions', ariaLabel: 'Page actions' }, breadcrumbs, status, pin, archive);
    host.replaceChildren(existing, title, toolbar, detail, recovery, surface, subpages);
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
      onChange: doc => change(draft, { doc }),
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
    ctx.export = () => ({ title: titleValue(title.value), doc: editor.getJSON() });
    ctx.update = () => {
      const state = effective(draft);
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
  if (pagesEnabled && document.querySelector('[data-pages-tree]')) {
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

import { A } from '../actions/actions.js';
import { canSee, D, proj, S } from '../core/store.js';
import { go } from '../shell/render.js';
import { studioSessionRequest, waitForProjectSync } from './private-workspace.js';
import { FILE_LIMIT, FILE_TYPES, IMAGE_TYPES, titleValue, UUID } from './pages-model.js';
import './pages.css';

export const pagesEnabled = import.meta.env.VITE_STUDIO_PAGES === 'true';
const drafts = new Map();
let mounted;
let list;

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
export function element(tag, options = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, options);
  node.append(...children);
  return node;
}
export const button = (label, action, className = 'btn btn-secondary') => element('button', { type: 'button', className, textContent: label, onclick: action });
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

export function pagesDialog(label) {
  const modal = element('dialog', { className: 'studio-pages-dialog' });
  modal.setAttribute('aria-label', label);
  const content = element('div', { className: 'studio-pages-dialog-body' });
  modal.append(
    element(
      'header',
      {},
      element('h2', { textContent: label }),
      button('Close', () => modal.close(), 'btn btn-ghost'),
    ),
    content,
  );
  document.body.append(modal);
  modal.addEventListener('close', () => modal.remove());
  modal.showModal();
  return { modal, content };
}

async function addPage(parent, title) {
  const row = await api('POST', null, { title, parent_id: parent || null });
  if (list) list = [...list, row];
  return row;
}
function createPage(parent, onCreate = row => open(row.id)) {
  const { modal, content } = pagesDialog(parent ? 'New subpage' : 'New page');
  const form = element('form');
  const name = element('input', { className: 'input', maxLength: 160, placeholder: 'Untitled', autofocus: true });
  const status = element('p', { className: 'studio-pages-message' });
  status.setAttribute('role', 'alert');
  const submit = element('button', { className: 'btn btn-primary', type: 'submit', textContent: 'Create page' });
  form.append(element('label', {}, 'Page title', name), status, submit);
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      const row = await addPage(parent, name.value);
      modal.close();
      onCreate(row);
    } catch (error) {
      status.textContent = error.message;
      submit.disabled = false;
    }
  };
  content.append(form);
  name.focus();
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
    button('+ New page', () => createPage(null), 'btn btn-primary'),
  );
  const content = element('div', { className: 'studio-pages-index' }, 'Loading pages…');
  host.replaceChildren(header, content);
  getPages()
    .then(rows => {
      if (mounted !== ctx) return;
      list = rows;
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
      if (!row.archived && !window.confirm('Archive this page? Its contents and files will be kept, but any published link will stop working.')) return;
      await change(draft, { archived: !row.archived }, true);
      if (!draft.error && mounted === ctx) go('pages');
    });
    if (row.archived) pin.hidden = true;
    title.oninput = () => change(draft, { title: titleValue(title.value) });
    title.onblur = () => {
      title.value = titleValue(title.value);
    };
    const toolbar = element('div', { className: 'studio-pages-tools' });
    const surface = element('div', { className: 'studio-pages-editor' });
    const subpages = element('div', { className: 'studio-page-children' });
    const share = button('Share', async () => {
      const { openPageShare } = await import('./pages-share.js');
      if (mounted !== ctx || document.querySelector('.studio-page-share-dialog[open]')) return;
      await openPageShare(id, async () => {
        await flush(draft);
        if (draft.pending || draft.busy || draft.error) throw Error('Save your changes before publishing.');
        const page = await api('GET', id);
        if (page.archived) throw Error('Restore this page before publishing.');
        return page;
      });
    });
    share.hidden = row.archived;
    const existing = element(
      'nav',
      { className: 'studio-pages-actions', ariaLabel: 'Page actions' },
      button('← All pages', () => go('pages'), 'btn btn-ghost'),
      status,
      share,
      pin,
      archive,
    );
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
      onSubpage: insert =>
        createPage(id, sub => {
          if (mounted !== ctx) return;
          drawChildren(list || [sub]);
          insert({ id: sub.id });
        }),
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

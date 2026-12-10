import { esc } from '../core/utils.js';
import { ic } from '../core/icons.js';
import { SHARE_DURATIONS, SHARE_TOKEN, countdown, projectShareUrl } from '../core/project-share.js';
import { studioSessionRequest, waitForProjectSync } from './private-workspace.js';

const api = '/api/project-share';
const format = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const isActive = row => countdown(row.expiresAt) !== 'Expired';
const inputId = token => 'studio-copy-' + token;
let setup = null;

export function projectShareModal(m, heading) {
  return heading(m.copy ? 'Copy a project link' : 'Share project', esc(m.name)) +
    `<div class="modal-b studio-share" data-project-share>
      <div class="studio-share-access">${ic('eye', 17)}<div><strong>Anyone with a link · View only</strong><p>Links show a snapshot of the project description and task titles and statuses. Files, comments, and member details are not shared.</p></div></div>
      <form class="studio-share-form">
        <div class="field"><label class="label" for="project-share-duration">Expires after</label>
        <select class="select" id="project-share-duration">${SHARE_DURATIONS.map(([seconds, title]) => `<option value="${seconds}">${title}</option>`).join('')}</select></div>
        <button type="submit" class="btn btn-primary" data-share-create>${ic('link', 14)}Create link</button>
      </form>
      <p class="studio-share-alert muted" role="status"></p>
      <div><h3>Shared links <span class="faint" data-share-active></span></h3><div data-share-history></div></div>
    </div><div class="modal-f"><span class="sp"></span><button class="btn" data-a="closeModal">Done</button></div>`;
}

async function request(pid, method = 'GET', fields, token) {
  const query = new URLSearchParams({ id: pid });
  if (token) query.set('token', token);
  const result = await studioSessionRequest(() => fetch(api + '?' + query, {
    method, cache: 'no-store',
    ...(fields && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields) }),
  }));
  if (result.status === 204) return null;
  const body = await result.json().catch(() => ({}));
  if (!result.ok) throw new Error(body.error || 'Sharing is temporarily unavailable.');
  return body;
}

export function mountProjectShare(m) {
  const root = document.querySelector('.studio-share-dialog [data-project-share]');
  if (setup?.root === root) return;
  clearInterval(setup?.timer);
  setup = null;
  if (!root || m?.type !== 'share') return;
  const state = m.shareState ??= { rows: [], ready: false, busy: false, message: '' };
  const history = root.querySelector('[data-share-history]');
  const access = root.querySelector('[data-share-active]');
  const alert = root.querySelector('[role=status]');
  const form = root.querySelector('form');
  const duration = root.querySelector('select');
  function draw() {
    alert.textContent = state.message;
    duration.value = String(state.duration || 600);
    duration.disabled = state.busy;
    root.querySelector('[data-share-create]').disabled = state.busy || !state.ready;
    history.innerHTML = state.ready ? (state.rows.map(row => {
      const token = row.token;
      if (!SHARE_TOKEN.test(token)) return '';
      const active = isActive(row);
      const url = projectShareUrl(location.href, token);
      const at = format.format(new Date(row.expiresAt));
      return `<article class="studio-share-entry" data-expiry="${esc(row.expiresAt)}">
        <div class="studio-share-meta"><span data-share-countdown>${esc(countdown(row.expiresAt))}</span><time datetime="${esc(row.expiresAt)}">${active ? 'Expires' : 'Expired'} ${esc(at)}</time></div>
        ${active ? `<div class="studio-share-controls"><input id="${inputId(token)}" class="input" aria-label="View-only link" value="${esc(url)}" readonly><button class="btn btn-sm" data-share-copy="${token}" type="button">Copy link</button><button class="btn btn-sm" data-share-revoke="${token}" type="button" ${state.busy ? 'disabled' : ''}>Revoke</button></div>` : ''}
      </article>`;
    }).join('') || '<p class="muted">No links created yet.</p>') : (state.busy ? '<p class="muted">Loading links…</p>' : '<button class="btn btn-sm" type="button" data-share-retry>Retry</button>');
    access.textContent = state.ready ? '(' + state.rows.filter(isActive).length + ' active)' : '';
  }
  const update = () => {
    draw();
    if (!root.isConnected) document.querySelector('[data-project-share]')?.dispatchEvent(new Event('project-share-update'));
  };
  async function run(work, start = '') {
    if (state.busy) return;
    state.busy = true;
    state.message = start;
    update();
    try { await work(); } catch (err) { state.message = err.message; }
    finally { state.busy = false; update(); }
  }
  const load = () => run(async () => {
    const data = await request(m.id);
    state.rows = data.shares;
    state.ready = true;
  });
  root.addEventListener('project-share-update', draw);
  duration.addEventListener('change', () => { state.duration = Number(duration.value); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    run(async () => {
      await waitForProjectSync();
      const data = await request(m.id, 'POST', { duration: state.duration || 600 });
      state.rows = [data.share, ...state.rows].slice(0, 100);
      state.message = 'View-only link created. Copy it below.';
    }, 'Creating link…');
  });
  root.addEventListener('click', async e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-share-retry')) return load();
    const token = button.dataset.shareCopy || button.dataset.shareRevoke;
    const row = state.rows.find(r => r.token === token);
    if (!row || !isActive(row)) return;
    if (button.dataset.shareRevoke) return run(async () => {
      await request(m.id, 'DELETE', undefined, token);
      state.rows = state.rows.filter(r => r.token !== token);
      state.message = 'Link revoked.';
    });
    const input = root.querySelector('#' + inputId(token));
    try { await navigator.clipboard.writeText(input.value); state.message = 'Link copied.'; }
    catch { input.focus(); input.select(); state.message = 'Copy the selected URL to share it.'; }
    alert.textContent = state.message;
  });
  setup = { root, timer: setInterval(() => {
    for (const entry of history.querySelectorAll('[data-expiry]')) {
      const suffix = countdown(entry.dataset.expiry);
      if (suffix === 'Expired' && entry.querySelector('[data-share-copy]')) { draw(); break; }
      entry.querySelector('[data-share-countdown]').textContent = suffix;
    }
  }, 1000) };
  draw();
  if (!state.ready && !state.busy && !state.message) load();
}

export async function openSharedProject(hash) {
  if (!hash.startsWith('#shared-project?')) return false;
  const token = new URLSearchParams(hash.slice('#shared-project?'.length)).get('token');
  const app = document.querySelector('#app');
  document.title = 'Shared project · Life OS Studio';
  document.head.insertAdjacentHTML('beforeend', '<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">');
  const paint = content => { app.innerHTML = `<main class="studio-shared-page"><header>Life OS Studio <span>View only</span></header>${content}</main>`; };
  const gone = () => paint('<h1>Link no longer available</h1><p>This link has expired or was revoked. Ask the owner for a new link.</p>');
  if (!token || !SHARE_TOKEN.test(token)) { gone(); return true; }
  paint('<p role="status">Opening the shared project…</p>');
  let expiryTimer;
  let disposed = false;
  window.addEventListener('hashchange', () => { disposed = true; clearTimeout(expiryTimer); location.reload(); }, { once: true });
  const load = async () => {
    try {
      const response = await fetch(api + '?view=public', { headers: { 'X-Studio-Share-Token': token }, cache: 'no-store', credentials: 'omit' });
      if (disposed) return;
      if (response.status === 404) return gone();
      if (!response.ok) throw new Error();
      const { project, expiresAt } = await response.json();
      if (disposed) return;
      const left = Date.parse(expiresAt) - Date.now();
      if (!(left > 0)) return gone();
      clearTimeout(expiryTimer);
      expiryTimer = setTimeout(gone, left);
      paint(`<h1>${esc(project.name)}</h1>${project.description ? `<p class="studio-shared-description">${esc(project.description)}</p>` : ''}
        <h2>Tasks</h2>${Array.isArray(project.tasks) && project.tasks.length ? `<ul>${project.tasks.map(t => `<li><span>${esc(t.title)}</span><span>${esc(t.status)}</span></li>`).join('')}</ul>` : '<p>No tasks in this snapshot.</p>'}`);
    } catch { if (!disposed) paint('<h1>Couldn’t load the project</h1><p>Refresh the page to try again.</p>'); }
  };
  await load();
  document.addEventListener('visibilitychange', () => { if (!disposed && !document.hidden) load(); });
  return true;
}

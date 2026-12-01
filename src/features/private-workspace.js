import { A } from '../actions/actions.js';
import { DEFAULT_PREFS, S, normalizeProfile, usePrivateStorage } from '../core/store.js';
import { seed } from '../data/seed.js';
import { convertBackup } from './legacy-import.js';
import { render } from '../shell/render.js';
import { toast } from '../ui/toast.js';

let active = false,
  dirty = false,
  busy = false,
  blocked = false,
  revision = 0,
  timer,
  owner;
const marker = 'studio.private';
const payload = () => ({ data: S.data, prefs: S.prefs, views: S.views, collapsed: S.ui.collapsed });
function status(label) {
  S.ui.studioStatus = label;
  const node = document.getElementById('studio-sync');
  if (node) node.textContent = label;
}
async function api(method, body) {
  const result = await fetch('/api/workspace', {
    method,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!result.ok)
    throw Object.assign(new Error((await result.json().catch(() => ({}))).error || 'Could not reach workspace storage.'), { code: result.status });
  return result.status === 204 ? null : result.json();
}
function emptySnapshot() {
  const data = seed();
  for (const [key, value] of Object.entries(data)) if (Array.isArray(value)) data[key] = [];
  data.ws = { name: 'Life OS', url: 'life-os', c: '#232323' };
  data.workspaces = [{ ...data.ws, id: 'w1', plan: 'Personal' }];
  data.teams = [];
  data.members = [{ id: data.me, name: DEFAULT_PREFS.name, email: '', role: 'Owner', title: '', team: '', c: '#6556ae', status: 'active', last: 0, tz: '' }];
  return { data, prefs: { ...DEFAULT_PREFS, tz: 'Asia/Kolkata' }, views: {}, collapsed: false };
}
async function flush() {
  if (!active || !dirty || busy || blocked) return;
  busy = true;
  dirty = false;
  status('Saving…');
  try {
    ({ revision } = await api('PUT', { owner, revision, snapshot: payload() }));
    busy = false;
    status('Private · saved');
    if (dirty) return flush();
  } catch (err) {
    dirty = true;
    busy = false;
    blocked = true;
    status('Not saved · options');
    toast(err.code === 409 ? 'Another device saved first. Download your changes before reloading.' : err.message, { kind: 'err' });
  }
}
function enqueue() {
  dirty = true;
  if (blocked) return;
  status('Saving…');
  clearTimeout(timer);
  timer = setTimeout(flush, 250);
}
window.addEventListener('beforeunload', event => {
  if (dirty || busy) {
    event.preventDefault();
    event.returnValue = '';
  }
});

function openDialog(title, body) {
  document.querySelector('#studio-dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = 'studio-dialog';
  dialog.setAttribute('aria-labelledby', 'studio-title');
  dialog.innerHTML = '<h2 id="studio-title"></h2>' + body;
  dialog.querySelector('h2').textContent = title;
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
function signIn() {
  const dialog = openDialog(
    'Private workspace',
    '<p>Use your Life OS owner email and PIN. Your private projects are separate from the demo.</p><form><label>Email<input type="email" name="email" autocomplete="username" required></label><label>PIN or password<input type="password" name="password" autocomplete="current-password" required></label><p role="alert"></p><footer><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary">Unlock</button></footer></form>',
  );
  const form = dialog.querySelector('form');
  form.onsubmit = async e => {
    e.preventDefault();
    const button = form.querySelector('.btn-primary');
    button.disabled = true;
    try {
      await api('POST', Object.fromEntries(new FormData(form)));
      form.reset();
      sessionStorage.setItem(marker, '1');
      location.replace(location.pathname);
    } catch (err) {
      form.querySelector('[role=alert]').textContent = err.message;
      button.disabled = false;
    }
  };
}
async function leave() {
  if (dirty || busy) {
    toast('Changes are not saved. Retry or download a copy first.', { kind: 'err' });
    return;
  }
  await api('DELETE');
  sessionStorage.removeItem(marker);
  location.replace(location.pathname);
}
A.studioAccount = () => {
  if (!active) return signIn();
  const dialog = openDialog(
    'Private workspace',
    '<p role="status"></p><footer><button class="btn" data-export>Download copy</button><button class="btn" data-retry>Retry save</button><button class="btn" data-out>Sign out</button><button class="btn" data-close>Close</button></footer>',
  );
  dialog.querySelector('[role=status]').textContent = S.ui.studioStatus;
  if (!S.data.projects.length && !S.data.tasks.length) {
    const label = document.createElement('label');
    label.textContent = 'Restore projects and tasks from a Life OS v1 backup';
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    label.append(input);
    dialog.querySelector('footer').before(label);
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        if (file.size > 4_000_000) throw new Error('Backup is too large for this importer.');
        const result = convertBackup(JSON.parse(await file.text()), S.data.me);
        if (!window.confirm('Import ' + result.projects.length + ' projects and ' + result.tasks.length + ' tasks into your empty private workspace?')) return;
        Object.assign(S.data, result);
        enqueue();
        render();
        dialog.close();
      } catch (err) {
        dialog.querySelector('[role=status]').textContent = err.message;
      }
    };
  }
  dialog.querySelector('[data-out]').onclick = () => leave().catch(err => toast(err.message, { kind: 'err' }));
  dialog.querySelector('[data-retry]').onclick = () => {
    blocked = false;
    flush();
    dialog.close();
  };
  dialog.querySelector('[data-export]').onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload())], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'life-os-studio-private.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
};
export async function openStoredWorkspace() {
  if (!sessionStorage.getItem(marker)) return;
  try {
    const row = await api('GET');
    revision = row.revision;
    owner = row.owner_id;
    const snap = normalizeProfile(row.snapshot || emptySnapshot());
    usePrivateStorage(enqueue);
    S.data = snap.data;
    S.prefs = { ...DEFAULT_PREFS, ...snap.prefs };
    S.views = snap.views || {};
    S.ui.collapsed = !!snap.collapsed;
    active = true;
    status(revision ? 'Private · saved' : 'Private workspace');
    A.signOut = () => leave().catch(err => toast(err.message, { kind: 'err' }));
    for (const key of ['resetDemo', 'delWorkspace', 'startOnboarding', 'newWorkspace', 'toggleOffline', 'retryOnline'])
      A[key] = () => toast('This prototype action is disabled in a private workspace.');
    if (!revision) enqueue();
  } catch (err) {
    sessionStorage.removeItem(marker);
    toast(err.message + ' Showing the demo.', { kind: 'err' });
  }
}

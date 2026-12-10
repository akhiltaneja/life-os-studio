import { A } from '../actions/actions.js';
import { DEFAULT_PREFS, S, normalizeProfile, usePrivateStorage } from '../core/store.js';
import { workspaceSnapshot, workspaceUiFromSnapshot } from '../core/workspace-preferences.js';
import { seed } from '../data/seed.js';
import { ic } from '../core/icons.js';
import { toast } from '../ui/toast.js';

let active = false,
  dirty = false,
  busy = false,
  blocked = false,
  revision = 0,
  timer,
  owner;
const payload = () => workspaceSnapshot(S);
function status(label) {
  S.ui.studioStatus = label;
  const node = document.getElementById('studio-sync');
  if (node) node.textContent = label;
}
const sessionLock = run => (navigator.locks ? navigator.locks.request('life-os-studio-auth', run) : run());
const canRenew = response => response.status === 401 && response.headers.get('X-Studio-Can-Renew') === '1';
function request(method, body) {
  return fetch('/api/workspace', {
    method,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
}
async function api(method, body) {
  const result = await (method === 'GET' || method === 'PUT' ? studioSessionRequest(() => request(method, body)) : request(method, body));
  if (!result.ok)
    throw Object.assign(new Error((await result.json().catch(() => ({}))).error || 'Could not reach workspace storage.'), { code: result.status });
  return result.status === 204 ? null : result.json();
}
export async function studioSessionRequest(run) {
  const result = await run();
  if (!canRenew(result)) return result;
  return sessionLock(async () => {
    const retry = await run();
    if (!canRenew(retry)) return retry;
    const renewal = await request('POST', { refresh: true });
    return renewal.ok ? run() : renewal;
  });
}
export async function waitForProjectSync() {
  while (active && (busy || (dirty && !blocked))) {
    if (!busy) await flush();
    else await new Promise(resolve => setTimeout(resolve, 50));
  }
  if (!active || blocked) throw new Error('The project is not synced yet. Retry workspace sync, then add it from the project picker.');
}
function emptySnapshot() {
  const data = seed();
  for (const [key, value] of Object.entries(data)) if (Array.isArray(value)) data[key] = [];
  data.ws = { name: 'Life OS', url: 'life-os', c: '#232323' };
  data.workspaces = [{ ...data.ws, id: 'w1', plan: 'Personal' }];
  data.teams = [];
  data.members = [{ id: data.me, name: 'You', email: '', role: 'Owner', title: '', team: '', c: '#6556ae', status: 'active', last: 0, tz: '' }];
  return { data, prefs: { ...DEFAULT_PREFS, name: 'You' }, views: {}, collapsed: false };
}
async function flush() {
  if (!active || !dirty || busy || blocked) return;
  busy = true;
  dirty = false;
  status('Saving…');
  try {
    ({ revision } = await api('PUT', { owner, revision, snapshot: payload() }));
    busy = false;
    status('Synced');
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

function openDialog(title, body, className = '') {
  document.querySelector('#studio-dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = 'studio-dialog';
  dialog.className = className;
  dialog.setAttribute('aria-labelledby', 'studio-title');
  dialog.innerHTML = '<h2 id="studio-title"></h2>' + body;
  dialog.querySelector('h2').textContent = title;
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
export function signIn() {
  const dialog = openDialog(
    'Log in to Life OS',
    `<button class="studio-login-close" type="button" data-close aria-label="Close login">${ic('x', 18)}</button>
      <p class="studio-login-sub" id="studio-login-sub">Continue with your email.</p>
      <form>
        <label>Email<input type="email" name="email" autocomplete="username" inputmode="email" placeholder="you@example.com" maxlength="320" required autofocus></label>
        <label data-password hidden>Password<input type="password" name="password" autocomplete="current-password" placeholder="Your Studio password" maxlength="512" disabled></label>
        <p class="studio-login-tip"><strong>Use the email linked to your workspace.</strong> Your projects and tasks will open after you sign in.</p>
        <p class="studio-login-error" role="alert"></p>
        <button class="studio-login-submit" type="submit">Continue</button>
        <button class="studio-login-back" type="button" data-back hidden>Change email</button>
      </form>
      <div class="studio-login-bottom"><span>${ic('lock', 14)} Your workspace is private to your account.</span></div>`,
    'studio-login',
  );
  const mark = document.createElement('div');
  mark.className = 'studio-login-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = ic('layers', 23);
  dialog.querySelector('h2').before(mark);
  dialog.setAttribute('aria-describedby', 'studio-login-sub');
  const form = dialog.querySelector('form');
  const email = form.elements.namedItem('email');
  const password = form.elements.namedItem('password');
  const passwordRow = form.querySelector('[data-password]');
  const button = form.querySelector('.studio-login-submit');
  const back = form.querySelector('[data-back]');
  const cancel = dialog.querySelector('[data-close]');
  const alert = form.querySelector('[role=alert]');
  const subtitle = dialog.querySelector('#studio-login-sub');
  function showStep(requirePassword) {
    email.readOnly = requirePassword;
    password.disabled = !requirePassword;
    password.required = requirePassword;
    passwordRow.hidden = !requirePassword;
    back.hidden = !requirePassword;
    form.querySelector('.studio-login-tip').hidden = requirePassword;
    subtitle.textContent = requirePassword ? 'Enter your Studio password.' : 'Continue with your email.';
    button.textContent = requirePassword ? 'Log in' : 'Continue';
    alert.textContent = '';
    if (!requirePassword) password.value = '';
    (requirePassword ? password : email).focus();
  }
  back.onclick = () => showStep(false);
  email.focus();
  dialog.addEventListener('cancel', e => {
    if (form.getAttribute('aria-busy') === 'true') e.preventDefault();
  });
  form.onsubmit = async e => {
    e.preventDefault();
    if (password.disabled) return showStep(true);
    if (form.getAttribute('aria-busy') === 'true') return;
    alert.textContent = '';
    button.disabled = true;
    cancel.disabled = true;
    back.disabled = true;
    form.setAttribute('aria-busy', 'true');
    button.textContent = 'Logging in…';
    try {
      await sessionLock(() => api('POST', Object.fromEntries(new FormData(form))));
      form.reset();
      if (location.hash === '#login') history.replaceState(null, '', location.pathname + location.search);
      location.reload();
    } catch (err) {
      alert.textContent = err.message;
      button.disabled = false;
      cancel.disabled = false;
      back.disabled = false;
      button.textContent = 'Log in';
      form.removeAttribute('aria-busy');
      password.focus();
    }
  };
}
async function leave() {
  if (dirty || busy) {
    toast('Changes are not saved. Retry or download a copy first.', { kind: 'err' });
    return;
  }
  await sessionLock(() => api('DELETE'));
  location.replace(location.pathname);
}
A.studioAccount = () => {
  if (!active) return signIn();
  const dialog = openDialog(
    'Your account',
    '<p role="status"></p><footer><button class="btn" data-export>Download unsaved work</button><button class="btn" data-retry>Retry save</button><button class="btn" data-out>Sign out</button><button class="btn" data-close>Close</button></footer>',
  );
  dialog.querySelector('[role=status]').textContent = S.ui.studioStatus;
  dialog.querySelector('[data-export]').hidden = !dirty;
  dialog.querySelector('[data-retry]').hidden = !dirty;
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
  try {
    const row = await api('GET');
    revision = row.revision;
    owner = row.owner_id;
    const snap = normalizeProfile(row.snapshot || emptySnapshot());
    usePrivateStorage(enqueue);
    S.data = snap.data;
    S.prefs = { ...DEFAULT_PREFS, ...snap.prefs };
    S.views = snap.views || {};
    Object.assign(S.ui, workspaceUiFromSnapshot(snap));
    active = true;
    status(revision ? 'Synced' : 'Your workspace');
    A.signOut = () => leave().catch(err => toast(err.message, { kind: 'err' }));
    for (const key of ['resetDemo', 'delWorkspace', 'startOnboarding', 'newWorkspace', 'toggleOffline', 'retryOnline', 'invite'])
      A[key] = () => toast('This prototype action is disabled in a private workspace.');
    S.ui.landing = false;
    return { signedIn: true };
  } catch (err) {
    return { signedIn: false, message: err.code === 401 ? '' : 'Studio is temporarily unavailable. Please try again.' };
  }
}

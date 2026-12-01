/* ---------- store ---------- */
import { TODAY, diffD, iso, parse, uid } from './utils.js';
import { PCOLORS, TEAMS_SEED } from './constants.js';
import { groupedProjects } from './project-organization.js';
import { seed } from '../data/seed.js';
import { cleanSampleProjects } from '../data/clean-sample-projects.js';

export const STORE_KEY = 'lifeos.studio.demo.v2';
export const DEFAULT_PREFS = {
  theme: 'system',
  accent: 'indigo',
  side: 'comfortable',
  density: 'comfortable',
  weekStart: 1,
  dateFmt: 'MMM d',
  lang: 'English (US)',
  tz: '(GMT-07:00) Pacific Time',
  motion: 'system',
  home: 'home',
  openTasks: 'drawer',
  name: 'Akhil',
  title: '',
};
export function normalizeProfile(snapshot) {
  const prefs = { ...snapshot.prefs };
  if (prefs.name === 'Tanjim Islam') {
    prefs.name = DEFAULT_PREFS.name;
    if (prefs.title === 'Head of Product') prefs.title = DEFAULT_PREFS.title;
  }
  const data = snapshot.data;
  const own = data.members?.find(member => member.id === data.me);
  if (!own || own.name !== 'Tanjim Islam' || own.email !== 'hello@gr8rstudio.com') return { ...snapshot, prefs };
  const member = { ...own, name: prefs.name || DEFAULT_PREFS.name, email: '' };
  if (member.title === 'Head of Product') member.title = prefs.title || '';
  return { ...snapshot, prefs, data: { ...data, members: data.members.map(m => (m.id === own.id ? member : m)) } };
}
export function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const j = JSON.parse(raw);
      if (j && j.data && j.data.tasks) return normalizeProfile(j);
    }
    const old = localStorage.getItem('lifeos.studio.demo.v1');
    if (old) {
      const snapshot = JSON.parse(old);
      if (Array.isArray(snapshot?.data?.tasks) && Array.isArray(snapshot?.data?.projects)) {
        const migrated = normalizeProfile({ ...snapshot, data: cleanSampleProjects(snapshot.data) });
        // Never overwrite the original snapshot. A full store may still be used in memory.
        try {
          localStorage.setItem(STORE_KEY, JSON.stringify(migrated));
        } catch {
          /* quota */
        }
        return migrated;
      }
    }
  } catch {
    /* storage blocked or corrupt: start from seed data */
  }
  return null;
}
export const saved = load();
export const S = {
  data: saved?.data || seed(),
  prefs: Object.assign({}, DEFAULT_PREFS, saved?.prefs || {}),
  views: saved?.views || {},
  ui: {
    landing: true,
    fx: {},
    auth: null,
    authStep: 'login',
    onb: 0,
    onbData: { use: 'product', team: 'kanban', size: '2-10', ws: '', proj: 'Website Launch', tmpl: 'web', invites: '' },
    route: 'home',
    params: {},
    history: [],
    collapsed: !!saved?.collapsed,
    mnav: false,
    expanded: { p1: true },
    drawer: null,
    drawerFull: false,
    drawerTab: 'comments',
    modals: [],
    pop: null,
    palette: null,
    loading: false,
    offline: false,
    sel: new Set(),
    composer: null,
    editCell: null,
    openTasks: {},
    collapsedGroups: {},
    calDate: iso(TODAY),
    calMode: 'month',
    tlZoom: 'week',
    tlGroup: 'status',
    fileView: 'grid',
    projView: 'grid',
    homeTab: 'upcoming',
    inboxCat: 'all',
    inboxUnread: false,
    inboxSel: null,
    notifFilter: 'all',
    settings: 'appearance',
    searchQ: '',
    searchCat: 'all',
    myView: 'list',
    membersTab: 'members',
    collapsedCols: {},
    errors: {},
    drafts: {},
  },
};
export let _saveT;
let onPrivateSave;
export function usePrivateStorage(saver) {
  clearTimeout(_saveT);
  onPrivateSave = saver;
}
export function save() {
  if (onPrivateSave) return onPrivateSave();
  clearTimeout(_saveT);
  _saveT = setTimeout(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ data: S.data, prefs: S.prefs, views: S.views, collapsed: S.ui.collapsed }));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, 150);
}

/* ---------- lookups ---------- */
export const D = () => S.data;
export const me = () => D().members.find(m => m.id === D().me);
export const mem = id => D().members.find(m => m.id === id);
export const proj = id => D().projects.find(p => p.id === id);
export const task = id => D().tasks.find(t => t.id === id);
export const pColor = p => PCOLORS[p?.color] || PCOLORS.slate;
export const visibleProjects = () =>
  D()
    .projOrder.map(proj)
    .filter(Boolean)
    .filter(p => !p.archived);
export const sidebarProjectGroups = () => groupedProjects(visibleProjects());
export const sidebarProjectSiblings = id => sidebarProjectGroups().find(g => g.projects.some(p => p.id === id))?.projects || [];
export const canSee = p => !!p && (!p.private || p.members.includes(D().me));
export const tasksOf = pid => D().tasks.filter(t => t.project === pid && !t.archived);
export const allTasks = () => D().tasks.filter(t => !t.archived && canSee(proj(t.project)));
export const isOver = t => t.due && t.status !== 'done' && diffD(parse(t.due), TODAY) < 0;
export const commentsOf = tid => D().comments.filter(c => c.task === tid);
export function progressOf(pid) {
  const ts = tasksOf(pid);
  if (!ts.length) return 0;
  return Math.round((ts.filter(t => t.status === 'done').length / ts.length) * 100);
}
export function taskProg(t) {
  if (t.status === 'done') return 100;
  if (t.subtasks.length) return Math.round((t.subtasks.filter(s => s.done).length / t.subtasks.length) * 100);
  return { backlog: 0, todo: 5, progress: 45, review: 80 }[t.status] || 0;
}

/* ---------- activity + notification helpers ---------- */
export function logAct(verb, t, extra = '') {
  D().activity.unshift({ id: uid('a'), by: D().me, verb, task: t?.id || null, project: t?.project || null, at: Date.now(), extra });
  if (t) t.updated = Date.now();
}

/* ---------- teams (workspace data, seeded on first use) ---------- */
export const NO_TEAM = { id: '', name: 'No team', icon: 'users', c: '#8A867E', desc: '' };
export function teamsList() {
  const d = D();
  if (!d.teams) d.teams = TEAMS_SEED.map(t => ({ ...t }));
  return d.teams;
}
export function team(id) {
  return teamsList().find(t => t.id === id) || null;
}
export const TM = new Proxy({}, { get: (_, k) => team(k) || NO_TEAM });

import { PSTAT, ROLES } from './constants.js';
import { normalizeSidebarCategories } from './sidebar-project-order.js';
import { isSidebarSection, sidebarSections } from './sidebar-sections.js';

// Save deliberate display and filter choices, not search text, drafts, or the current screen.
const choices = {
  projView: ['grid', 'list', 'table'],
  projGrouping: ['category', 'flat'],
  projStatus: ['all', ...Object.keys(PSTAT)],
  projSort: ['recent', 'name', 'due', 'progress'],
  myView: ['list', 'calendar'],
  calMode: ['month', 'week'],
  tlZoom: ['week', 'month'],
  tlGroup: [null, 'status', 'assignee', 'project', 'none'],
  fileView: ['grid', 'list'],
  fileSort: ['date', 'name', 'type'],
  fileType: ['all', 'fig', 'pdf', 'zip', 'img', 'sheet', 'doc', 'code'],
  homeTab: ['upcoming', 'overdue', 'completed'],
  inboxCat: ['all', 'mention', 'assign', 'comment', 'update'],
  inboxUnread: [false, true],
  notifFilter: ['all', 'unread'],
  membersTab: ['members', 'teams', 'roles'],
  memRole: ['all', ...ROLES],
  memTab: ['assigned', 'completed'],
  actFilter: ['all', 'status', 'comments', 'projects'],
  archTab: ['tasks', 'projects'],
  drawerTab: ['comments', 'activity'],
};

export const isWorkspaceUiChoice = key => Object.hasOwn(choices, key);

function booleanMap(value) {
  const entries = value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : [];
  return Object.assign(
    Object.create(null),
    Object.fromEntries(entries.filter(([key, flag]) => key && !Object.hasOwn(Object.prototype, key) && typeof flag === 'boolean')),
  );
}

export function workspaceUiPreferences(value) {
  return {
    ...Object.fromEntries(Object.entries(choices).map(([key, options]) => [key, options.includes(value?.[key]) ? value[key] : options[0]])),
    expanded: booleanMap(value?.expanded),
    collapsedGroups: booleanMap(value?.collapsedGroups),
    collapsedCols: booleanMap(value?.collapsedCols),
    sidebarCategoryOrder: normalizeSidebarCategories(value?.sidebarCategoryOrder),
    sidebarSectionOrder: sidebarSections(value?.sidebarSectionOrder),
    closedSidebarSections: Object.fromEntries(Object.entries(booleanMap(value?.closedSidebarSections)).filter(([key, flag]) => flag && isSidebarSection(key))),
    closedSidebarCategories: Object.fromEntries(Object.entries(booleanMap(value?.closedSidebarCategories)).filter(([key, flag]) => flag && (key === 'pinned' || key.startsWith('category:')))),
  };
}

export function workspaceSnapshot({ data, prefs, views, ui }) {
  return { data, prefs, views, collapsed: ui.collapsed === true, uiPrefs: workspaceUiPreferences(ui) };
}

export function workspaceUiFromSnapshot(snapshot) {
  return { collapsed: snapshot?.collapsed === true, ...workspaceUiPreferences(snapshot?.uiPrefs) };
}

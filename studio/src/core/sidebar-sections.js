import { reorderSidebarPeers, sidebarCategoryKey } from './sidebar-project-order.js';

export const SIDEBAR_SECTIONS = Object.freeze({
  projects: 'Projects',
  tools: 'Finance & Coffee',
  quick: 'Quick access',
  teams: 'Teams',
  workspace: 'Workspace',
});
export const DEFAULT_SIDEBAR_SECTIONS = Object.freeze(Object.keys(SIDEBAR_SECTIONS));
export const isSidebarSection = key => typeof key === 'string' && Object.hasOwn(SIDEBAR_SECTIONS, key);

export function sidebarSections(input) {
  return [...new Set([...(Array.isArray(input) ? input.filter(isSidebarSection) : []), ...DEFAULT_SIDEBAR_SECTIONS])];
}

export function reorderSidebarSections(input, moving, target, after) {
  const order = sidebarSections(input);
  const next = reorderSidebarPeers(order, order, moving, target, after);
  return next === order ? null : next;
}

export const sidebarGroupId = group => group.pinned ? 'pinned' : 'category:' + sidebarCategoryKey(group);

export function setSidebarCategoriesClosed(current, groups, closed) {
  const next = Object.assign(Object.create(null), current);
  for (const group of groups) {
    const key = sidebarGroupId(group);
    if (closed) next[key] = true;
    else delete next[key];
  }
  return next;
}

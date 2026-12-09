import { groupedProjects, normalizeCategory } from './project-organization.js';

export const sidebarCategoryKey = group => (group.pinned ? null : normalizeCategory(group.title).toLowerCase());

export function normalizeSidebarCategories(input) {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.map(value => normalizeCategory(value).toLowerCase()).filter(Boolean))];
}

export function orderedSidebarGroups(projects, categoryOrder) {
  const rank = new Map(normalizeSidebarCategories(categoryOrder).map((key, i) => [key, i]));
  return groupedProjects(projects).sort(
    (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (rank.get(sidebarCategoryKey(a)) ?? rank.size) - (rank.get(sidebarCategoryKey(b)) ?? rank.size),
  );
}

// Move only the permitted peers, retaining the slots of projects in other categories.
export function reorderSidebarPeers(order, peers, moving, target, after = false) {
  if (moving === target || !peers.includes(moving) || !peers.includes(target)) return order;
  const next = peers.filter(value => value !== moving);
  next.splice(next.indexOf(target) + Number(after), 0, moving);
  if (next.every((value, i) => value === peers[i])) return order;
  const allowed = new Set(peers);
  let index = 0;
  return order.map(value => (allowed.has(value) ? next[index++] : value));
}

export function reorderSidebarCategories(order, groups, moving, target, after = false) {
  const peers = groups.map(sidebarCategoryKey).filter(Boolean);
  const merged = [...new Set([...normalizeSidebarCategories(order), ...peers])];
  const next = reorderSidebarPeers(merged, peers, moving, target, after);
  return next === merged ? order : next;
}

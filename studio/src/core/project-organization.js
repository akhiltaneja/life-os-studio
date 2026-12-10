export const PROJECT_CATEGORIES = ['Personal', 'Finance & Trading', 'Games', 'Web & Design', 'Apps & Tools', 'Research & Automation'];
export const UNCATEGORIZED = 'Uncategorized';
export const NEW_PROJECT_CATEGORY = '__new_project_category__';

export function normalizeCategory(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 48) : '';
}

export function projectCategory(project) {
  // An explicitly cleared category must not bring the automatic suggestion back.
  if (Object.hasOwn(project, 'category')) return normalizeCategory(project.category) || UNCATEGORIZED;
  if (!String(project.legacy?.id || '').startsWith('codex-')) return UNCATEGORIZED;
  const name = String(project.name || '').toLowerCase();
  if (/life\s*os|meal planner|gharka|dietary planner|home improvement|car companion/.test(name)) return 'Personal';
  if (/trading|trade|investing|chainfolio|ledger|coinstats|prop campaign|expense tracker|finance|crypto projects/.test(name)) return 'Finance & Trading';
  if (/cinder run|pantry panic|emberfall|sunken dominion|sunset bastion|rekt nation|sunny frog|slot|mobile games/.test(name)) return 'Games';
  if (/phantom forge|portfolio site|personal website|kern studio|desingn studio|design studio/.test(name)) return 'Web & Design';
  if (/scout|research|monitoring|findings|fomo|meme coin|trend radar|setups desk/.test(name)) return 'Research & Automation';
  return 'Apps & Tools';
}

export function projectCategoryOptions(projects) {
  const categories = new Map();
  for (const name of [...PROJECT_CATEGORIES, ...projects.map(projectCategory)]) {
    const key = name.toLowerCase();
    if (key !== UNCATEGORIZED.toLowerCase() && !categories.has(key)) categories.set(key, name);
  }
  return [...categories.values()].sort((a, b) => a.localeCompare(b));
}

export function resolveProjectCategory(value, options) {
  const name = normalizeCategory(value);
  const key = name.toLowerCase();
  return key === UNCATEGORIZED.toLowerCase() ? '' : options.find(option => option.toLowerCase() === key) || name;
}

export function groupedProjects(projects, byCategory = true) {
  const pinned = projects.filter(p => p.pinned === true);
  const remaining = projects.filter(p => p.pinned !== true);
  const groups = pinned.length ? [{ title: 'Pinned', projects: pinned, pinned: true }] : [];
  if (!byCategory) return [...groups, ...(remaining.length ? [{ title: pinned.length ? 'Other projects' : '', projects: remaining }] : [])];
  const categories = new Map();
  for (const project of remaining) {
    const title = projectCategory(project);
    const key = title.toLowerCase();
    if (!categories.has(key)) categories.set(key, { title, projects: [] });
    categories.get(key).projects.push(project);
  }
  return [
    ...groups,
    ...[...categories.values()].sort(
      (a, b) => Number(a.title.toLowerCase() === 'uncategorized') - Number(b.title.toLowerCase() === 'uncategorized') || a.title.localeCompare(b.title),
    ),
  ];
}

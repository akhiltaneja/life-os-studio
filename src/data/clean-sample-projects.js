import { legacySeed } from './seed.js';

// A match requires all fields, not just a title or a reserved ID. Old seeds called
// Date.now() separately for each row, so generated timestamps can drift slightly.
function same(a, b, key) {
  if (a === b) return true;
  if (['at', 'created', 'completedAt', 'updated'].includes(key) && typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 100;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && same(a[k], b[k], k));
}

export function cleanSampleProjects(data) {
  const reference = legacySeed(0);
  const originalTask = data.tasks.find(t => Number.isFinite(t.created) && reference.tasks.some(r => r.id === t.id && r.key === t.key));
  if (!originalTask) return data; // No reliable generation date: don't guess.
  const original = legacySeed(originalTask.created - reference.tasks.find(r => r.id === originalTask.id).created);
  const candidates = new Set(data.projects.filter(p => original.projects.some(r => same(p, r))).map(p => p.id));
  const taskProject = new Map(data.tasks.map(t => [t.id, t.project]));
  const owner = row => row.project || taskProject.get(row.task);
  const owned = ['tasks', 'comments', 'files', 'events', 'savedViews', 'activity', 'notifs'];
  for (const key of owned) {
    for (const row of data[key] || []) {
      // Seeded activities had random IDs. Compare the remaining fields including their creation time.
      const matched = original[key].some(r => same(row, key === 'activity' ? { ...r, id: row.id } : r));
      if (!matched) {
        candidates.delete(owner(row));
        candidates.delete(taskProject.get(row.task));
      }
    }
  }
  // Don't strand a dependency of a project we're keeping, including transitive references.
  let n;
  do {
    n = candidates.size;
    for (const t of data.tasks)
      if (!candidates.has(t.project)) {
        for (const id of t.deps || []) candidates.delete(taskProject.get(id));
      }
  } while (n !== candidates.size);

  const result = { ...data, projects: data.projects.filter(p => !candidates.has(p.id)), projOrder: data.projOrder.filter(id => !candidates.has(id)) };
  for (const key of owned) result[key] = (data[key] || []).filter(row => !candidates.has(owner(row)) && !candidates.has(taskProject.get(row.task)));
  return result;
}

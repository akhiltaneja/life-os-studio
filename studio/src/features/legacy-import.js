// The originals (including references and their bytes) stay with their private records.
export function convertBackup(backup, member) {
  if (backup?.version !== 1) throw new Error('Choose a Life OS v1 backup.');
  const oldProjects = JSON.parse(backup.data.lifeos_projects);
  const oldTasks = JSON.parse(backup.data.lifeos_tasks);
  if (!Array.isArray(oldProjects) || !Array.isArray(oldTasks) || !oldProjects.length) throw new Error('No projects found in this backup.');
  const ids = new Map(),
    taskIds = new Set(),
    now = Date.now();
  const projects = oldProjects.map((p, i) => {
    if (p.id == null || ids.has(String(p.id)) || typeof p.name !== 'string') throw new Error('Invalid or duplicate project.');
    const id = 'legacy-p' + (i + 1);
    ids.set(String(p.id), id);
    return {
      id,
      key: 'P' + (i + 1),
      name: p.name,
      desc: String(p.description || ''),
      icon: 'folder',
      color: 'indigo',
      status: { Planning: 'planning', Completed: 'complete', 'On Hold': 'hold' }[p.status] || 'active',
      team: '',
      lead: member,
      members: [member],
      start: null,
      due: null,
      milestones: [],
      fav: false,
      last: 0,
      legacy: p,
    };
  });
  const tasks = oldTasks.map((t, i) => {
    const project = ids.get(String(t.projectId));
    if (!project || t.id == null || taskIds.has(String(t.id)) || typeof t.title !== 'string')
      throw new Error('Duplicate task or unknown project. Nothing imported.');
    taskIds.add(String(t.id));
    const priority = String(t.priority || 'none').toLowerCase();
    return {
      id: 'legacy-t' + (i + 1),
      key: projects.find(p => p.id === project).key + '-' + (i + 1),
      project,
      title: t.title,
      desc: String(t.description || ''),
      status: t.completed || t.status === 'Done' ? 'done' : { 'In Progress': 'progress', 'In Review': 'review', Backlog: 'backlog' }[t.status] || 'todo',
      priority: ['urgent', 'high', 'medium', 'low'].includes(priority) ? priority : 'none',
      assignee: member,
      start: null,
      due: null,
      created: now,
      updated: now,
      order: i + 1,
      labels: [],
      subtasks: [],
      deps: [],
      attachments: [],
      fav: false,
      legacy: t,
    };
  });
  return { projects, tasks, projOrder: projects.map(p => p.id) };
}

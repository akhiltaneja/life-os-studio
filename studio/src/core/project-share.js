export const SHARE_DURATIONS = [
  [600, '10 minutes'],
  [3600, '1 hour'],
  [86400, '1 day'],
];
export const SHARE_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const STATUS = new Map([['backlog', 'To-do'], ['todo', 'To-do'], ['progress', 'In progress'], ['review', 'In progress'], ['done', 'Done']]);
const clipped = (value, size) => typeof value === 'string' ? value.trim().slice(0, size) : '';

export function shareSnapshot(project, tasks) {
  const name = clipped(project?.name, 160);
  if (!name || project.archived) return null;
  const rows = Array.isArray(tasks) ? tasks.filter(t => t?.project === project.id && !t.archived && clipped(t.title, 240)) : [];
  if (rows.length > 1000) return null;
  return {
    name,
    description: clipped(project.desc, 4000),
    tasks: rows.map(t => ({ title: clipped(t.title, 240), status: STATUS.get(t.status) || 'To-do' })),
  };
}

export function projectShareUrl(address, token) {
  const url = new URL(address);
  url.search = '';
  url.hash = 'shared-project?token=' + encodeURIComponent(token);
  return url.href;
}

export function countdown(expiresAt, now = Date.now()) {
  const s = Math.ceil((Date.parse(expiresAt) - now) / 1000);
  if (!Number.isFinite(s) || s <= 0) return 'Expired';
  const hours = Math.floor(s / 3600), minutes = Math.floor(s % 3600 / 60), seconds = s % 60;
  return [hours && hours + 'h', (minutes || hours) ? minutes + 'm' : '', seconds + 's'].filter(Boolean).join(' ') + ' left';
}

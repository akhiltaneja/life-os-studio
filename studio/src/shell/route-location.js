export function routeHash(route, params) {
  const query = new URLSearchParams();
  const keys = route === 'project' ? ['id', 'tab'] : ['member', 'team', 'page'].includes(route) ? ['id'] : route === 'settings' ? ['sec'] : [];
  for (const key of keys) if (params[key]) query.set(key, params[key]);
  return '#' + route + (query.size ? '?' + query : '');
}

export function routeFromHash(hash) {
  const [route, query] = hash.slice(1).split('?');
  const parts = new URLSearchParams(query);
  return { route, params: Object.fromEntries(['id', 'tab', 'sec'].filter(key => parts.get(key)).map(key => [key, parts.get(key)])) };
}

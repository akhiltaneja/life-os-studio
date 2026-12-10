import workspace from '../../../studio/api/workspace.js';
import pages from '../../../studio/api/pages.js';
import projectShare from '../../../studio/api/project-share.js';

const handlers = new Map([['workspace', workspace], ['pages', pages], ['project-share', projectShare]]);

async function handle(request, context) {
  const { studioEndpoint } = await context.params;
  const handler = handlers.get(studioEndpoint);
  if (!handler) return new Response(null, { status: 404 });
  const url = new URL(request.url);
  const headers = Object.fromEntries(request.headers);
  const query = {};
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key);
    Object.defineProperty(query, key, { value: values.length === 1 ? values[0] : values, enumerable: true });
  }
  let body;
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method) && headers['content-type']?.startsWith('application/json')) {
    try { body = await request.json(); }
    catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } }); }
  }
  const out = new Headers();
  let status = 200;
  const res = {
    setHeader(name, value) {
      out.delete(name);
      for (const item of Array.isArray(value) ? value : [value]) out.append(name, String(item));
    },
    status(code) { status = code; return this; },
    json(value) { return Response.json(value, { headers: out, status }); },
    end() { return new Response(null, { headers: out, status }); },
  };
  return handler({ method: request.method, query, headers, body }, res);
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };

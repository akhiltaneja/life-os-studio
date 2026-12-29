import workspace from './studio/api/workspace.js'
import pages from './studio/api/pages.js'
import { createProjectShareHandler } from './studio/api/project-share.js'

async function shareRequest(url, options) {
  const response = await fetch(url, { ...options, redirect: 'manual' })
  if (response.status >= 300 && response.status < 400) throw new Error('Unexpected redirect')
  return response
}

function responseAdapter() {
  const headers = new Headers()
  let status = 200
  return {
    setHeader(name, value) {
      headers.delete(name)
      for (const item of [value].flat()) headers.append(name, item)
    },
    status(code) {
      status = code
      return this
    },
    json(data) {
      return Response.json(data, { headers, status })
    },
    end() {
      return new Response(null, { headers, status })
    },
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    const routes = new Map([
      ['/api/workspace', workspace],
      ['/api/pages', pages],
      ['/api/project-share', createProjectShareHandler(env, shareRequest)],
    ])
    const handler = routes.get(url.pathname)
    if (!handler) return new Response(null, { status: 404 })
    const headers = Object.fromEntries(request.headers)
    headers.host = url.host
    let body
    if (request.body && headers['content-type']?.startsWith('application/json')) {
      if (Number(headers['content-length']) > 4500000) return new Response(null, {status: 413})
      try {
        body = await request.json()
      } catch {
        return Response.json({error:'Invalid JSON'}, {status:400})
      }
    }
    return handler({
      method: request.method,
      headers,
      query: Object.fromEntries(url.searchParams),
      body,
    }, responseAdapter())
  }
}

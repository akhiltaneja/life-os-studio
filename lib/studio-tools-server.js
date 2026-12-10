import { Buffer } from 'node:buffer';
import { cookie, getCookie, refreshCookie, safeToken } from '../api/workspace.js';

const tables = {
  accounts: ['id,name,type,currency', 'name.asc,id.asc'],
  transactions: ['id,title,amount,currency,type,category,account_id,date,notes,tags', 'date.desc,id.asc'],
  transfers: ['id,from_account_id,to_account_id,from_amount,to_amount,exchange_rate,date,notes', 'date.desc,id.asc'],
  coffee_beans: ['id,name,roaster,country,processing,roast_level,purchase_date,timeline_date,purchased_from,weight,rating_overall,is_favorite,buy_again,tasting_notes,image_url,coffee_photos(photo_index)', 'created_at.desc,id.asc'],
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const pageSize = 500;
const supabaseOrigin = value => {
  if (!value) return null;
  const url = new URL(value);
  return /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url.origin) && url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password ? url.origin : null;
};

export function createStudioToolsHandler(env, request = fetch) {
  async function list(base, key, table) {
    const [select, order] = tables[table];
    const rows = [];
    for (let offset = 0; offset < 50000; offset += pageSize) {
      const query = new URLSearchParams({ select, order, offset: String(offset), limit: String(pageSize) });
      const response = await request(base + '/rest/v1/' + table + '?' + query, {
        headers: key.startsWith('sb_publishable_') ? { apikey: key } : { apikey: key, Authorization: 'Bearer ' + key },
        signal: AbortSignal.timeout(9000),
        redirect: 'error',
      });
      if (!response.ok) throw new Error('Read rejected');
      const page = await response.json();
      if (!Array.isArray(page)) throw new Error('Unexpected response');
      rows.push(...page);
      if (page.length < pageSize) return rows;
    }
    throw new Error('Read exceeds safe limit');
  }
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vary', 'Cookie');
    const fail = (code, error) => res.status(code).json({ error });
    if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return fail(405, 'Method not allowed.'); }
    const tool = req.query?.tool;
    if (tool !== 'finance' && tool !== 'coffee') return fail(400, 'Unknown Studio tool.');
    const token = getCookie(req.headers.cookie, cookie);
    if (safeToken(getCookie(req.headers.cookie, refreshCookie))) res.setHeader('X-Studio-Can-Renew', '1');
    if (!safeToken(token)) return fail(401, 'Sign in to open this tool.');
    try {
      const studio = supabaseOrigin(env.SUPABASE_URL);
      const owner = env.LEGACY_TOOLS_OWNER_ID;
      if (!studio || !env.SUPABASE_PUBLISHABLE_KEY || !uuid.test(owner ?? '')) return fail(503, 'Studio tools are not configured yet.');
      const auth = await request(studio + '/auth/v1/user', {
        headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(9000),
        redirect: 'error',
      });
      if (auth.status === 401 || auth.status === 403) return fail(401, 'Sign in again to open this tool.');
      if (!auth.ok) return fail(502, 'Could not verify your Studio session.');
      if ((await auth.json()).id !== owner) return fail(403, 'This collection is not linked to your Studio account.');
      const legacy = supabaseOrigin(env.LEGACY_TOOLS_SUPABASE_URL);
      const key = env.LEGACY_TOOLS_SUPABASE_ANON_KEY;
      // Never accept a general-purpose elevated key for this read-only bridge.
      let anon = key?.startsWith('sb_publishable_');
      if (typeof key === 'string' && !anon) {
        try { anon = JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'; } catch { anon = false; }
      }
      if (!legacy || !anon) return fail(503, 'The original data connection is not configured yet.');
      if (tool === 'coffee') return res.status(200).json({ beans: await list(legacy, key, 'coffee_beans') });
      const [accounts, transactions, transfers] = await Promise.all(['accounts', 'transactions', 'transfers'].map(t => list(legacy, key, t)));
      return res.status(200).json({ accounts, transactions, transfers });
    } catch {
      return fail(502, 'Could not load the original records. Please retry.');
    }
  };
}

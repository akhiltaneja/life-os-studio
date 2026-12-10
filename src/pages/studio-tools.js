import { esc } from '../core/utils.js';
import { ic } from '../core/icons.js';
import { studioSessionRequest } from '../features/private-workspace.js';

const legacy = 'https://life-os-smoky-psi.vercel.app';
const titles = { finance: 'Finance', coffee: 'Coffee tracker' };
const day = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' });
const month = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dateLabel = (value, formatter = day) => {
  const date = new Date(value);
  return value && Number.isFinite(+date) ? formatter.format(date) : 'Undated';
};
const money = (value, currency) => {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  const code = /^[A-Z]{3}$/.test(currency) ? currency : '';
  return new Intl.NumberFormat('en-IN', code ? { style: 'currency', currency: code } : {}).format(Number(value));
};
const group = (items, key) => {
  const groups = new Map();
  for (const item of items) {
    const name = key(item);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(item);
  }
  return groups;
};

export function studioToolMarkup(tool) {
  return `<div class="page studio-tool" data-studio-tool="${tool}">
    <div class="ph"><div><h1>${titles[tool]}</h1><p>${tool === 'finance' ? 'Your accounts, transactions and transfers in one place.' : 'Your equipment and coffee journal, organized by month.'}</p></div></div>
    <div data-tool-controls></div><div data-tool-results aria-busy="true"><p role="status">Loading your records…</p></div>
  </div>`;
}

function financeMarkup(data, ui) {
  const names = new Map(data.accounts.map(a => [a.id, a.name]));
  const currencies = new Map(data.accounts.map(a => [a.id, a.currency]));
  const account = id => names.get(id) || 'Unknown account';
  const inPeriod = value => {
    if (ui.period === 'all') return true;
    const now = new Date();
    const stamp = offset => {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    };
    return typeof value === 'string' && value.startsWith(ui.period === 'year' ? String(now.getFullYear()) : stamp(ui.period === 'last' ? -1 : 0));
  };
  if (ui.tab === 'accounts') return data.accounts.length ? `<div class="studio-tool-grid">${data.accounts.map(a => `<article><strong>${esc(a.name)}</strong><small>${esc(a.type)} · ${esc(a.currency)}</small></article>`).join('')}</div>` : '<p>No accounts yet.</p>';
  if (ui.tab === 'transfers') {
    const rows = data.transfers.filter(t => inPeriod(t.date) && matches(ui, account(t.from_account_id), account(t.to_account_id), t.notes));
    return rows.length ? `<p class="studio-tool-count">${rows.length} transfers · not included in spending</p>${rows.map(t => {
      const from = currencies.get(t.from_account_id), to = currencies.get(t.to_account_id);
      const rate = Number(t.exchange_rate) || (Number(t.from_amount) > 0 ? Number(t.to_amount) / Number(t.from_amount) : 0);
      return `<article class="studio-tool-row"><div><strong>${esc(account(t.from_account_id))} → ${esc(account(t.to_account_id))}</strong><small>${esc(dateLabel(t.date))}${t.notes ? ' · ' + esc(t.notes) : ''}</small></div><div class="studio-tool-amount"><strong>${esc(money(t.from_amount, from))} → ${esc(money(t.to_amount, to))}</strong>${from && to && from !== to && rate > 0 ? `<small>1 ${esc(from)} = ${esc(new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 }).format(rate))} ${esc(to)}</small>` : ''}</div></article>`;
    }).join('')}` : '<p>No matching transfers.</p>';
  }
  const rows = data.transactions.filter(t => t.type !== 'transfer' && inPeriod(t.date) && matches(ui, t.title, t.category, account(t.account_id), t.notes, ...(Array.isArray(t.tags) ? t.tags : [])));
  const totals = new Map();
  for (const t of rows) {
    const amount = Math.abs(Number(t.amount));
    if (!Number.isFinite(amount) || !['income', 'expense'].includes(t.type) || !t.currency) continue;
    if (!totals.has(t.currency)) totals.set(t.currency, { income: 0, expense: 0 });
    totals.get(t.currency)[t.type] += amount;
  }
  if (!rows.length) return '<p>No matching transactions.</p>';
  const shown = rows.slice(0, ui.limit);
  return `<div class="studio-tool-grid">${[...totals].map(([currency, t]) => `<article><strong>${esc(currency)}</strong><small>Spent ${esc(money(t.expense, currency))} · Income ${esc(money(t.income, currency))}</small></article>`).join('')}</div>
      <p class="studio-tool-count">Showing ${shown.length} of ${rows.length} transactions</p>
      ${[...group(shown, t => t.date)].map(([date, items]) => `<section class="studio-tool-group"><h2>${esc(dateLabel(date))}</h2>${items.map(t => `<article class="studio-tool-row studio-tx"><div><strong>${esc(t.title)}</strong>${t.notes ? `<small>${esc(t.notes)}</small>` : ''}</div><strong class="studio-tool-amount ${t.type === 'income' ? 'studio-income' : ''}">${t.type === 'income' ? '+' : '−'}${esc(money(Math.abs(Number(t.amount)), t.currency))}</strong><span>${esc(t.category || 'Uncategorized')}</span><span>${esc(account(t.account_id))}</span></article>`).join('')}</section>`).join('')}
      ${shown.length < rows.length ? '<button class="btn" data-tool-more>Show more</button>' : ''}`;
}

function url(value, assets = false) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const target = new URL(value, assets ? legacy : undefined);
    return target.protocol === 'https:' && !target.username && !target.password ? target.href : '';
  } catch { return ''; }
}
const coffeeDate = b => b.timeline_date || b.purchase_date || '';
const photo = (src, name) => src ? `<button class="studio-coffee-photo" data-tool-photo="${esc(src)}" data-photo-label="${esc(name)}" aria-label="Enlarge photo of ${esc(name)}"><img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>` : `<div class="studio-coffee-photo studio-coffee-placeholder">${ic('coffee', 24)}</div>`;
const equipment = [
  ['De’Longhi Dedica Duo EC890', 'Espresso machine', '/coffee-equipment/delonghi-ec890.png'],
  ['Timemore Chestnut C5 ESP Black', 'Manual grinder', '/coffee-equipment/timemore-c5-esp-black.png'],
];
const matches = (ui, ...parts) => !ui.search || parts.filter(Boolean).join(' ').toLowerCase().includes(ui.search);
function coffeeMarkup(data, ui) {
  const rows = data.beans.filter(b => matches(ui, b.name, b.roaster, b.roast_level, ...(Array.isArray(b.tasting_notes) ? b.tasting_notes : [])))
    .sort((a, b) => coffeeDate(b).localeCompare(coffeeDate(a)));
  return `<h2 class="studio-tool-section">Coffee equipment</h2><div class="studio-tool-grid">${equipment.map(([name, kind, src]) => `<article class="studio-equipment">${photo(url(src, true), name)}<div><strong>${esc(name)}</strong><small>${kind}</small></div></article>`).join('')}</div>
  ${rows.length ? [...group(rows, b => dateLabel(coffeeDate(b), month))].map(([label, beans]) => `<section class="studio-tool-group"><h2>${esc(label)}</h2><div class="studio-tool-grid studio-coffee-grid">${beans.map(b => {
    const uploaded = Array.isArray(b.coffee_photos) ? b.coffee_photos.map(p => p.photo_index).filter(Number.isInteger).sort((a, z) => a - z)[0] : undefined;
    const src = uploaded == null ? url(b.image_url, true) : legacy + '/coffee/photos/' + encodeURIComponent(b.id) + '/' + uploaded;
    const product = url(b.purchased_from);
    const detail = [b.roast_level, b.processing, b.weight ? b.weight + ' g' : ''].filter(Boolean).join(' · ');
    return `<article>${photo(src, b.name)}<small>${esc(b.roaster)}</small><strong>${esc(b.name)}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}<footer><small>${esc(dateLabel(coffeeDate(b)))}${b.rating_overall == null ? '' : ' · ★ ' + esc(b.rating_overall)}</small>${product ? `<a href="${esc(product)}" rel="noopener noreferrer" target="_blank" aria-label="Product link for ${esc(b.name)}">${ic('link', 16)}</a>` : ''}</footer></article>`;
  }).join('')}</div></section>`).join('') : '<p>No matching coffees.</p>'}`;
}

let state;
export function mountStudioTools() {
  const root = document.querySelector('[data-studio-tool]');
  if (!root) { state = undefined; return; }
  const tool = root.dataset.studioTool;
  if (state?.tool !== tool) state = { tool, tab: 'transactions', search: '', period: 'all', limit: 100 };
  const ui = state;
  const control = root.querySelector('[data-tool-controls]');
  const result = root.querySelector('[data-tool-results]');
  const original = legacy + (tool === 'finance' ? '/finance/overview' : '/coffee');
  function draw() {
    const search = control.querySelector('input');
    if (search) search.value = ui.searchInput || '';
    result.setAttribute('aria-busy', String(!ui.data && !ui.error));
    if (ui.error) {
      result.innerHTML = `<p role="alert">${esc(ui.error)}</p><button class="btn" data-tool-retry>Retry</button>`;
    } else if (ui.data) {
      result.innerHTML = tool === 'finance' ? financeMarkup(ui.data, ui) : coffeeMarkup(ui.data, ui);
    } else result.innerHTML = '<p role="status">Loading your records…</p>';
  }
  function setupControls() {
    control.innerHTML = `<div class="studio-tool-bar">${tool === 'finance' ? `<div class="seg" aria-label="Finance views">${['transactions', 'accounts', 'transfers'].map(t => `<button class="${ui.tab === t ? 'on' : ''}" type="button" data-tool-tab="${t}" aria-pressed="${ui.tab === t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>` : ''}
      ${ui.tab !== 'accounts' ? `<input type="search" class="input" placeholder="Search ${tool === 'coffee' ? 'coffees' : ui.tab}…" aria-label="Search records">${tool === 'finance' ? `<select class="select" aria-label="Date range">${[['all', 'All time'], ['month', 'This month'], ['last', 'Last month'], ['year', 'This year']].map(([id, label]) => `<option value="${id}" ${id === ui.period ? 'selected' : ''}>${label}</option>`).join('')}</select>` : ''}` : ''}${ui.data ? `<a class="btn studio-tool-original" href="${original}">Edit in original app ${ic('arrow-up-right', 13)}</a>` : ''}</div>`;
  }
  async function load() {
    if (ui.pending) return;
    ui.error = '';
    draw();
    ui.pending = studioSessionRequest(() => fetch('/api/legacy-tools?tool=' + tool, { cache: 'no-store' }))
      .then(async res => {
        const payload = await res.json().catch(() => ({}));
        const keys = tool === 'finance' ? ['accounts', 'transactions', 'transfers'] : ['beans'];
        if (!res.ok || !keys.every(k => Array.isArray(payload[k]))) throw new Error(payload.error || 'The tool could not load your records.');
        ui.data = payload;
      }).catch(error => { ui.error = error.message || 'The tool could not load your records.'; }).finally(() => { ui.pending = null; });
    await ui.pending;
    if (state === ui) document.querySelector('[data-studio-tool]')?.dispatchEvent(new Event('studio-tool-loaded'));
  }
  root.addEventListener('studio-tool-loaded', () => { setupControls(); draw(); });
  root.addEventListener('input', e => {
    if (e.target.matches('input[type=search]')) {
      ui.searchInput = e.target.value;
      ui.search = ui.searchInput.trim().toLowerCase();
      ui.limit = 100;
      draw();
    }
  });
  root.addEventListener('change', e => {
    if (e.target.matches('select')) { ui.period = e.target.value; ui.limit = 100; draw(); }
  });
  root.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.toolTab) { ui.tab = button.dataset.toolTab; ui.limit = 100; setupControls(); draw(); control.querySelector('[aria-pressed=true]')?.focus(); }
    if (button.hasAttribute('data-tool-more')) { ui.limit += 100; draw(); result.querySelector('[data-tool-more]')?.focus(); }
    if (button.hasAttribute('data-tool-retry')) load();
    if (button.dataset.toolPhoto) {
      const dialog = document.createElement('dialog');
      dialog.className = 'studio-tool-lightbox';
      dialog.setAttribute('aria-label', button.dataset.photoLabel);
      dialog.innerHTML = `<form method="dialog"><button class="btn" autofocus>Close</button></form><img src="${esc(button.dataset.toolPhoto)}" alt="${esc(button.dataset.photoLabel)}" referrerpolicy="no-referrer">`;
      dialog.addEventListener('close', () => { dialog.remove(); button.focus(); }, { once: true });
      root.append(dialog);
      dialog.showModal();
    }
  });
  setupControls();
  draw();
  if (!ui.data && !ui.error && !ui.pending) load();
}

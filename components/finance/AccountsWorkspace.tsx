"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CreditCard, Download, Info, Landmark, RefreshCw, Search, Wallet } from "lucide-react";
import { useAccountDirectory } from "@/hooks/useAccountDirectory";
import { buildAccountDirectory, sourceMonthlySpending, sourcePeriodFilter, sourceTotals, type AccountProfile, type AccountSection } from "@/lib/account-directory";
import { BankSourcePanel, MoneyTotals, SourceCardArt, sourceHref } from "@/components/finance/AccountSourceVisuals";
import { TransactionTimeline } from "@/components/finance/TransactionTimeline";
import { formatCurrency } from "@/lib/utils";
import { formatMonthLabel } from "@/lib/finance-dashboard";
import { transactionDayLabel } from "@/lib/transaction-timeline";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Account, Currency, Transaction } from "@/lib/types";
import { activityCsv } from "@/lib/account-directory";

const control = "min-h-10 rounded-lg border border-border bg-card px-3 text-sm text-fg outline-none focus-visible:ring-2 focus-visible:ring-fg/40";
const sections: { id: AccountSection; title: string; description: string }[] = [
  { id: "banks", title: "Bank accounts", description: "Your banking activity, organised by source." },
  { id: "cards", title: "Credit cards", description: "A separate view for each identified card source." },
  { id: "other", title: "Cash & other accounts", description: "The rest of your recorded money activity." },
  { id: "unassigned", title: "Shared & unassigned activity", description: "Mixed-source and untagged entries stay here, counted once. They are not allocated to a bank or card." },
];

function MonthlySpending({ rows, currency, onMonth }: { rows: Transaction[]; currency: Currency; onMonth: (month: string) => void }) {
  const points = sourceMonthlySpending(rows, currency).slice(-12);
  const max = Math.max(...points.map(point => point.amount), 1);
  if (!points.length) return <p className="flex h-44 items-center justify-center text-sm text-fg-muted">No recorded spending in {currency}.</p>;
  return (
    <div className="grid grid-cols-3 gap-x-4 gap-y-5 pt-4 sm:grid-cols-6 xl:grid-cols-12" aria-label={`Monthly spending in ${currency}`}>
      {points.map(point => <button key={point.month} type="button" onClick={() => onMonth(point.month)} aria-label={`${formatMonthLabel(point.month)}: ${formatCurrency(point.amount, currency)}. Show transactions.`} className="group min-w-0 rounded text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fg">
        <span className="flex h-28 items-end justify-center rounded border-b border-border-light"><span className="w-full max-w-9 rounded-t bg-fg/65 transition-colors group-hover:bg-fg" style={{ height: `${Math.max(2, point.amount / max * 100)}%` }} /></span>
        <span className="mt-2 block text-[11px] text-fg-muted">{new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${point.month}-01T12:00:00Z`))}</span>
        <span className="mt-0.5 block break-words text-[10px] tabular-nums text-fg">{formatCurrency(point.amount, currency)}</span>
      </button>)}
    </div>
  );
}

function exportActivity(rows: Transaction[], profile: AccountProfile) {
  const file = new Blob([activityCsv(rows, profile.account.name)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `lifeos-${profile.source}-activity.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SourceDetail({ profile, profiles, accounts }: { profile: AccountProfile; profiles: AccountProfile[]; accounts: Account[] }) {
  const [period, setPeriod] = useState("all");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [inspected, setInspected] = useState<Transaction | null>(null);
  const currencies = (["INR", "USD"] as const).filter(currency => profile.transactions.some(row => row.currency === currency));
  const [chartCurrency, setChartCurrency] = useState<Currency>(currencies.includes(profile.account.currency) ? profile.account.currency : currencies[0] ?? profile.account.currency);
  const months = [...new Set(profile.transactions.map(row => row.date.slice(0, 7)))].sort().reverse();
  const periodRows = useMemo(() => sourcePeriodFilter(profile.transactions, period), [profile.transactions, period]);
  const filtered = useMemo(() => periodRows.filter(row => (type === "all" || row.type === type) && `${row.title} ${row.category} ${(row.tags ?? []).join(" ")} ${row.notes ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())), [periodRows, query, type]);
  const peers = profiles.filter(source => source.section === profile.section);
  const isCard = profile.section === "cards";

  return (
    <div className="space-y-6">
      <Link href="/finance/accounts" className="inline-flex items-center gap-2 rounded text-sm text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-fg"><ArrowLeft size={15} /> All accounts</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs uppercase tracking-[0.14em] text-fg-muted">{isCard ? "Credit card" : "Account"} / activity</p><h1 className="mt-1.5 text-[28px] font-semibold tracking-tight text-fg">{profile.name}</h1><p className="mt-1 text-sm text-fg-muted">{profile.subtitle} · {profile.account.name}</p></div>
        <button type="button" onClick={() => exportActivity(filtered, profile)} disabled={!filtered.length} className={`${control} inline-flex items-center gap-2 disabled:opacity-40`}><Download size={15} /> Export activity</button>
      </div>

      {isCard ? <nav aria-label="Credit card selector" className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-bg-secondary/40 p-3 sm:grid-cols-3 xl:grid-cols-5">
        {peers.map(peer => <Link key={peer.id} href={sourceHref(peer)} prefetch={false} aria-label={`View ${peer.name}`} aria-current={peer.id === profile.id ? "page" : undefined} className={`rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fg ${peer.id === profile.id ? "ring-2 ring-fg ring-offset-2 ring-offset-bg" : "opacity-65 transition hover:opacity-100"}`}><SourceCardArt profile={peer} compact /></Link>)}
      </nav> : null}

      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-fg-muted" htmlFor="account-period">Period</label>
        <select id="account-period" className={control} value={period} onChange={event => setPeriod(event.target.value)}>
          <option value="all">All time</option><option value="this_month">This month</option><option value="last_month">Last month</option><option value="this_year">This year</option>
          {months.length ? <optgroup label="Recorded months">{months.map(month => <option key={month} value={month}>{formatMonthLabel(month)}</option>)}</optgroup> : null}
        </select>
        <span className="text-xs text-fg-muted">Original currencies · no currency conversion</span>
      </div>

      <div className={`grid grid-cols-2 divide-y divide-border-light overflow-hidden rounded-2xl border border-border bg-card sm:grid-cols-3 sm:divide-y-0 ${isCard ? "xl:grid-cols-5" : ""}`}>
        <div className="min-w-0 p-5 sm:border-r sm:border-border-light"><p className="text-xs text-fg-muted">Recorded spending</p><p className="mt-3 text-2xl font-semibold tracking-tight text-fg"><MoneyTotals amounts={sourceTotals(periodRows, "expense")} empty="—" /></p><p className="mt-3 text-[11px] text-fg-muted">Expenses only · not a balance</p></div>
        <div className="min-w-0 p-5 sm:border-r sm:border-border-light"><p className="text-xs text-fg-muted">{isCard ? "Credits / income" : "Recorded income"}</p><p className="mt-3 text-2xl font-semibold tracking-tight text-fg"><MoneyTotals amounts={sourceTotals(periodRows, "income")} empty="—" /></p><p className="mt-3 text-[11px] text-fg-muted">Transfers excluded</p></div>
        <div className="p-5"><p className="text-xs text-fg-muted">Transactions</p><p className="mt-3 text-2xl font-semibold tracking-tight text-fg">{periodRows.length}</p><p className="mt-3 text-[11px] text-fg-muted">In the selected period</p></div>
        {isCard ? <><div className="p-5 sm:border-t sm:border-border-light xl:border-l xl:border-t-0"><p className="text-xs text-fg-muted">Credit limit</p><p className="mt-3 text-2xl text-fg-muted">—</p><p className="mt-3 text-[11px] text-fg-muted">Not recorded</p></div><div className="p-5 sm:border-t sm:border-border-light xl:border-l xl:border-t-0"><p className="text-xs text-fg-muted">Outstanding / bill due</p><p className="mt-3 text-2xl text-fg-muted">—</p><p className="mt-3 text-[11px] text-fg-muted">Not reconciled</p></div></> : null}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl bg-bg-secondary/70 px-4 py-3 text-xs leading-relaxed text-fg-muted"><Info size={15} className="mt-0.5 shrink-0" /><p>{isCard ? "This is a view of recorded card activity, not a live card statement. Bill payments, credit limits and billing dates are not complete enough to calculate dues." : "This is a view of recorded activity, not a live bank connection. Opening balances and all transfers are not available per institution, so a bank balance is not shown."}{profile.source === "shared" || profile.source === "unassigned" ? " These entries have not been assigned to a single institution." : " Mixed-source entries are kept separately under Shared & unassigned activity."}</p></div>

      <section className="rounded-2xl border border-border bg-card p-5" aria-labelledby="monthly-spending-title">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="monthly-spending-title" className="text-[17px] font-medium text-fg">Monthly spending</h2><p className="mt-1 text-xs text-fg-muted">Up to 12 recorded months · select a bar to view that month</p></div><select aria-label="Chart currency" value={chartCurrency} onChange={event => setChartCurrency(event.target.value as Currency)} className={control}>{(currencies.length ? currencies : [profile.account.currency]).map(currency => <option key={currency}>{currency}</option>)}</select></div>
        <MonthlySpending rows={profile.transactions} currency={chartCurrency} onMonth={setPeriod} />
      </section>

      <section className="space-y-5" aria-labelledby="source-activity-title">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="source-activity-title" className="text-lg font-medium text-fg">Transactions <span className="ml-1 text-sm text-fg-muted">{filtered.length}</span></h2><Link href={`/finance/accounts/${profile.account.id}`} className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg">Open ledger account <ArrowUpRight size={13} /></Link></div>
        <div className="flex flex-wrap gap-3"><div className="relative min-w-0 flex-1 basis-56"><Search size={16} className="absolute left-3 top-3 text-fg-muted" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this account" aria-label="Search this account" className={`${control} w-full pl-9`} /></div><select aria-label="Activity type" value={type} onChange={event => setType(event.target.value)} className={control}><option value="all">All types</option><option value="expense">Expenses</option><option value="income">Income / credits</option><option value="transfer">Transfers</option></select>{query || type !== "all" || period !== "all" ? <button className={control} onClick={() => { setQuery(""); setType("all"); setPeriod("all"); }}>Reset</button> : null}</div>
        {filtered.length ? <TransactionTimeline transactions={filtered} accounts={accounts} onInspect={setInspected} /> : <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-fg-muted">No transactions match this view.</p>}
      </section>

      <Dialog open={inspected !== null} onOpenChange={open => { if (!open) setInspected(null); }}><DialogContent><DialogHeader><DialogTitle>{inspected?.title}</DialogTitle><DialogDescription>Recorded transaction details · no changes are made here.</DialogDescription></DialogHeader>{inspected ? <div className="space-y-5"><p className="text-3xl font-semibold text-fg">{inspected.type === "expense" ? "−" : inspected.type === "income" ? "+" : ""}{formatCurrency(inspected.amount, inspected.currency)}</p><dl className="grid grid-cols-2 gap-4 text-sm">{[["Date", transactionDayLabel(inspected.date.slice(0, 10))], ["Category", inspected.category], ["Account", profile.account.name], ["Type", inspected.type], ["Currency", inspected.currency]].map(([label, value]) => <div key={label}><dt className="text-xs text-fg-muted">{label}</dt><dd className="mt-1 text-fg">{value}</dd></div>)}</dl>{inspected.notes ? <div><p className="text-xs text-fg-muted">Notes</p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-fg">{inspected.notes}</p></div> : null}{inspected.tags?.length ? <p className="break-words text-xs text-fg-muted">Tags: {inspected.tags.join(" · ")}</p> : null}</div> : null}</DialogContent></Dialog>
    </div>
  );
}

export function AccountsWorkspace({ profileId }: { profileId?: string }) {
  const { data, loading, error, reload } = useAccountDirectory();
  const [section, setSection] = useState<AccountSection | "all">("all");
  const [query, setQuery] = useState("");
  const profiles = useMemo(() => data ? buildAccountDirectory(data.accounts, data.transactions) : [], [data]);
  const visible = profiles.filter(profile => `${profile.name} ${profile.subtitle} ${profile.account.name}`.toLowerCase().includes(query.trim().toLowerCase()));

  if (loading) return <div role="status" className="flex min-h-80 items-center justify-center gap-3 text-sm text-fg-muted"><RefreshCw className="size-4 animate-spin" /> Loading accounts…</div>;
  if (error) return <div role="alert" className="rounded-2xl border border-border bg-card p-8"><h1 className="text-xl font-semibold text-fg">Accounts unavailable</h1><p className="mt-2 text-sm text-fg-muted">{error}</p><button onClick={() => void reload()} className={`${control} mt-5`}>Try again</button></div>;
  if (!data) return null;
  if (profileId) {
    const profile = profiles.find(item => item.id === profileId);
    return profile ? <div className="[font-family:var(--font-sans)]"><SourceDetail key={profile.id} profile={profile} profiles={profiles} accounts={data.accounts} /></div> : <div className="space-y-4 py-12"><h1 className="text-2xl font-semibold text-fg">Account view not found</h1><p className="text-sm text-fg-muted">This source may no longer have any tagged transactions.</p><Link href="/finance/accounts" className="text-sm text-fg underline">Back to accounts</Link></div>;
  }

  return (
    <div className="space-y-7 [font-family:var(--font-sans)]">
      <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-[0.14em] text-fg-muted">Finance / accounts</p><h1 className="mt-1.5 text-[28px] font-semibold tracking-tight text-fg">Your money, in one place.</h1><p className="mt-2 text-sm text-fg-muted">Bank accounts, credit cards and the activity behind them.</p></div><button onClick={() => void reload()} className={`${control} inline-flex items-center gap-2`}><RefreshCw size={14} /> Refresh</button></header>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><div className="flex flex-wrap gap-1" role="group" aria-label="Account sections">{[{ id: "all", label: "All accounts", icon: Wallet }, { id: "banks", label: "Banks", icon: Landmark }, { id: "cards", label: "Credit cards", icon: CreditCard }].map(tab => <button type="button" key={tab.id} aria-pressed={section === tab.id} onClick={() => setSection(tab.id as AccountSection | "all")} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm transition focus-visible:outline-2 focus-visible:outline-fg ${section === tab.id ? "bg-fg text-bg" : "text-fg-muted hover:bg-bg-secondary hover:text-fg"}`}><tab.icon size={15} />{tab.label}</button>)}</div><div className="relative min-w-0 flex-1 basis-48 sm:max-w-64"><Search size={15} className="absolute left-3 top-3 text-fg-muted" /><input className={`${control} w-full pl-9`} aria-label="Search accounts" placeholder="Find a bank or card" value={query} onChange={event => setQuery(event.target.value)} /></div></div>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-fg-muted"><Info size={14} className="mt-0.5 shrink-0" />Statement-based views, not live bank connections. Your existing ledger accounts and transactions are unchanged.</p>
      {!profiles.length ? <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-fg-muted">No accounts have been added to your ledger yet.</div> : null}
      {sections.filter(item => section === "all" || item.id === section || item.id === "unassigned").map(item => {
        const rows = visible.filter(profile => profile.section === item.id && (item.id !== "unassigned" || section === "all" || (section === "cards" ? profile.account.type === "credit_card" : profile.account.type !== "credit_card")));
        if (!rows.length) return null;
        return <section key={item.id} aria-labelledby={`accounts-${item.id}`} className="space-y-4"><div><h2 id={`accounts-${item.id}`} className="text-xl font-medium text-fg">{item.title} <span className="ml-1 text-sm text-fg-muted">{rows.length}</span></h2><p className="mt-1 text-xs leading-relaxed text-fg-muted">{item.description}</p></div>
          {item.id === "banks" ? <div className="grid gap-5 xl:grid-cols-2">{rows.map(profile => <BankSourcePanel key={profile.id} profile={profile} />)}</div> : item.id === "cards" ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{rows.map(profile => <Link key={profile.id} href={sourceHref(profile)} prefetch={false} aria-label={`View ${profile.name}`} className="group rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fg"><div className="transition-transform duration-200 group-hover:-translate-y-1"><SourceCardArt profile={profile} /></div><div className="flex flex-wrap items-start justify-between gap-2 px-1 pt-3"><div><p className="text-xs text-fg-muted">Recorded spending · all time</p><p className="mt-1 text-lg font-medium text-fg"><MoneyTotals amounts={sourceTotals(profile.transactions, "expense")} empty="—" /></p></div><span className="mt-1 text-xs text-fg-muted">{profile.transactions.length} transactions ↗</span></div></Link>)}</div> : <div className="grid gap-3 sm:grid-cols-2">{rows.map(profile => <Link key={profile.id} prefetch={false} href={sourceHref(profile)} className="flex min-w-0 items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 hover:border-fg/30 focus-visible:outline-2 focus-visible:outline-fg"><div className="min-w-0"><h3 className="text-[15px] font-medium text-fg">{profile.name}</h3><p className="mt-1 text-xs text-fg-muted">{profile.source === "shared" ? profile.account.name : profile.subtitle} · {profile.transactions.length} transactions</p></div><ArrowUpRight size={16} className="shrink-0 text-fg-muted" /></Link>)}</div>}
        </section>;
      })}
      {profiles.length && !visible.some(profile => section === "all" || profile.section === section || (profile.section === "unassigned" && (section === "cards" ? profile.account.type === "credit_card" : profile.account.type !== "credit_card"))) ? <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-fg-muted">No accounts match your search.</p> : null}
    </div>
  );
}

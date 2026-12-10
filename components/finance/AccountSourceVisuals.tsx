import { useId } from "react";
import Link from "next/link";
import { ArrowUpRight, CreditCard, Landmark } from "lucide-react";
import type { AccountProfile, CurrencyTotals } from "@/lib/account-directory";
import { sourceMonthlySpending, sourceTotals } from "@/lib/account-directory";
import { formatCurrency } from "@/lib/utils";
import { transactionDayLabel } from "@/lib/transaction-timeline";

export const sourceHref = (profile: AccountProfile) => `/finance/accounts/source/${encodeURIComponent(profile.id)}`;

export function MoneyTotals({ amounts, empty = "No activity" }: { amounts: CurrencyTotals; empty?: string }) {
  const entries = (["INR", "USD"] as const).filter(currency => amounts[currency] !== undefined);
  if (!entries.length) return <span>{empty}</span>;
  return <span className="inline-flex flex-wrap gap-x-3 gap-y-1">{entries.map(currency => <span key={currency} className="whitespace-nowrap tabular-nums">{formatCurrency(amounts[currency]!, currency)}</span>)}</span>;
}

export function SourceCardArt({ profile, compact = false }: { profile: AccountProfile; compact?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-xl border border-white/15 text-white ${compact ? "min-h-[112px] p-4" : "aspect-[1.72] p-5 sm:p-6"}`} style={{ background: `linear-gradient(125deg, ${profile.color}, color-mix(in srgb, ${profile.color} 45%, #181d22))` }}>
      <div className="pointer-events-none absolute -right-10 -top-12 size-48 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute -right-4 -top-6 size-48 rounded-full border border-white/10" />
      <div className="relative flex h-full flex-col justify-between gap-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold tracking-wide">{profile.mark}</span>
          <CreditCard size={compact ? 18 : 23} className="text-white/65" aria-hidden="true" />
        </div>
        {!compact ? <div className="h-7 w-9 rounded-md border border-amber-100/40 bg-gradient-to-br from-amber-100/80 to-amber-300/35" aria-hidden="true" /> : null}
        <div>
          <p className={`${compact ? "text-sm" : "text-xl"} font-medium leading-snug`}>{profile.name}</p>
          {!compact ? <p className="mt-1.5 text-[11px] tracking-wide text-white/65">STATEMENT-BASED ACTIVITY</p> : null}
        </div>
      </div>
    </div>
  );
}

function SpendSparkline({ profile }: { profile: AccountProfile }) {
  const gradientId = useId().replace(/:/g, "");
  const currency = profile.transactions.some(row => row.type === "expense" && row.currency === profile.account.currency) ? profile.account.currency : profile.transactions.find(row => row.type === "expense")?.currency ?? profile.account.currency;
  const points = sourceMonthlySpending(profile.transactions, currency);
  if (!points.length) return <div className="flex h-[84px] items-center text-xs text-fg-muted">No recorded spending</div>;
  const max = Math.max(...points.map(point => point.amount), 1);
  const line = points.map((point, i) => `${points.length === 1 ? 150 : i / (points.length - 1) * 300},${76 - point.amount / max * 64}`).join(" ");
  return (
    <svg viewBox="0 0 300 84" className="mt-4 h-[84px] w-full overflow-visible" role="img" aria-label={`Monthly recorded spending in ${currency}; not bank balance`} preserveAspectRatio="none">
      <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={profile.color} stopOpacity="0.28" /><stop offset="100%" stopColor={profile.color} stopOpacity="0.015" /></linearGradient></defs>
      {points.length > 1 ? <><polygon points={`0,84 ${line} 300,84`} fill={`url(#${gradientId})`} /><polyline points={line} fill="none" stroke={profile.color} strokeWidth="2" vectorEffect="non-scaling-stroke" /></> : <circle cx="150" cy={76 - points[0].amount / max * 64} r="3" fill={profile.color} />}
    </svg>
  );
}

export function BankSourcePanel({ profile }: { profile: AccountProfile }) {
  const latest = profile.transactions[0]?.date.slice(0, 10);
  return (
    <Link href={sourceHref(profile)} prefetch={false} aria-label={`View ${profile.name}, ${profile.account.name}`} className="group block min-w-0 overflow-hidden rounded-2xl border border-border bg-card transition hover:border-fg/30 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-fg">
      <div className="flex items-center gap-3 border-b border-border-light px-5 py-4">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg text-xs font-semibold text-white" style={{ background: profile.color }}>{profile.mark}</span>
        <div className="min-w-0"><h3 className="text-[17px] font-medium text-fg">{profile.name}</h3><p className="text-xs text-fg-muted">{profile.subtitle}</p></div>
        <ArrowUpRight className="ml-auto size-4 shrink-0 text-fg-muted transition group-hover:text-fg" />
      </div>
      <div className="grid min-[600px]:grid-cols-2">
        <div className="min-w-0 px-5 pb-2 pt-5">
          <p className="text-xs text-fg-muted">Recorded spending · all time</p>
          <p className="mt-2 text-[25px] font-semibold leading-tight tracking-tight text-fg"><MoneyTotals amounts={sourceTotals(profile.transactions, "expense")} empty="—" /></p>
          <SpendSparkline profile={profile} />
          <p className="mb-2 text-[10px] text-fg-muted">Monthly spending · original currency</p>
        </div>
        <dl className="space-y-4 border-t border-border-light px-5 py-5 text-xs min-[600px]:border-l min-[600px]:border-t-0">
          <div><dt className="text-fg-muted">Ledger account</dt><dd className="mt-1 font-medium text-fg">{profile.account.name}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-fg-muted">Transactions</dt><dd className="font-medium text-fg">{profile.transactions.length}</dd></div>
          <div><dt className="text-fg-muted">Latest activity</dt><dd className="mt-1 text-fg">{latest ? transactionDayLabel(latest) : "No activity yet"}</dd></div>
          <div className="flex items-center justify-between gap-2 border-t border-border-light pt-3"><dt className="flex items-center gap-1.5 text-fg-muted"><Landmark size={12} /> Live balance</dt><dd className="text-fg-muted">Not linked</dd></div>
        </dl>
      </div>
    </Link>
  );
}

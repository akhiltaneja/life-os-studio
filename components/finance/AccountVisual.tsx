import Link from "next/link";
import { ArrowUpRight, Building2, CreditCard, Wifi } from "lucide-react";
import type { AccountSnapshot } from "@/lib/finance-dashboard";
import { formatCurrency, formatINR } from "@/lib/utils";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}
function shortAccountLabel(name: string) {
  const match = name.match(/(?:\*+|•+)(\d{2,4})/);
  return match ? `•••• ${match[1]}` : "CONNECTED";
}

export function BankAccountTile({ snapshot }: { snapshot: AccountSnapshot }) {
  const { account, balance, monthTransactions } = snapshot;

  return (
    <Link
      href={`/finance/accounts/${account.id}`}
      className="group min-w-[230px] flex-1 rounded-[1.35rem] border border-border bg-card p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-fg/20 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="grid size-11 shrink-0 place-items-center rounded-2xl text-sm font-black text-white shadow-sm"
            style={{ background: `linear-gradient(145deg, ${account.color || "#334155"}, color-mix(in srgb, ${account.color || "#334155"} 58%, #111827))` }}
          >
            {account.icon || initials(account.name) || <Building2 className="size-5" />}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-fg">{account.name}</p>
            <p className="mt-0.5 text-[11px] capitalize text-fg-muted">
              {account.type.replace("_", " ")} · {monthTransactions} this month
            </p>
          </div>
        </div>
        <ArrowUpRight className="size-4 shrink-0 text-fg-muted transition group-hover:text-fg" />
      </div>
      <div className="mt-7">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-muted">Available balance</p>
        <p className={`mt-1 text-2xl font-black tracking-tight ${balance < 0 ? "text-red" : "text-fg"}`}>
          {formatCurrency(Math.abs(balance), account.currency)}
        </p>
        {account.currency === "USD" && <p className="mt-0.5 text-xs text-fg-muted">USD account</p>}
      </div>
    </Link>
  );
}

export function CreditCardVisual({ snapshot }: { snapshot: AccountSnapshot }) {
  const { account, outstanding, monthExpenses } = snapshot;
  const cardColor = account.color || "#3b4cca";

  return (
    <Link href={`/finance/accounts/${account.id}`} className="group block min-w-[278px] flex-1 max-w-[360px]">
      <div
        className="relative aspect-[1.6/1] overflow-hidden rounded-[1.45rem] border border-white/15 p-5 text-white shadow-lg transition duration-300 group-hover:-translate-y-1 group-hover:shadow-xl"
        style={{ background: `linear-gradient(135deg, ${cardColor} 0%, color-mix(in srgb, ${cardColor} 65%, #111827) 58%, #0f172a 100%)` }}
      >
        <div className="absolute -right-16 -top-20 size-48 rounded-full border border-white/10 bg-white/5" />
        <div className="absolute -bottom-24 -left-10 size-48 rounded-full border border-white/10 bg-black/10" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/65">{initials(account.name) || "CARD"}</p>
              <p className="mt-1 text-base font-bold">{account.name}</p>
            </div>
            <CreditCard className="size-6 text-white/80" />
          </div>
          <div className="flex items-center gap-3">
            <div className="h-7 w-9 rounded-md bg-gradient-to-br from-amber-100 via-amber-300 to-amber-500 shadow-inner" />
            <Wifi className="size-5 rotate-90 text-white/70" />
          </div>
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-sm tracking-[0.16em] text-white/90">{shortAccountLabel(account.name)}</p>
              <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-white/55">Life OS card</p>
            </div>
            <div className="text-right">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/55">Outstanding</p>
              <p className="mt-0.5 text-lg font-black">{formatCurrency(outstanding, account.currency)}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between px-1 text-xs text-fg-muted">
        <span>{monthExpenses > 0 ? `${formatINR(monthExpenses)} spent this month` : "No spend this month"}</span>
        <span className="font-semibold text-fg transition group-hover:translate-x-0.5">View activity →</span>
      </div>
    </Link>
  );
}

"use client";

import { CurrencyInr, Prohibit, ShieldCheck } from "@phosphor-icons/react";
import type { TransactionEvent } from "@/lib/types";

interface KpiStripProps {
  events: TransactionEvent[];
  activeLimit: number;
}

function isSameLocalDay(isoTimestamp: string): boolean {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function KpiStrip({ events, activeLimit }: KpiStripProps) {
  const todaysApprovedSpend = events
    .filter((e) => e.status === "APPROVED" && isSameLocalDay(e.timestamp))
    .reduce((sum, e) => sum + e.amount, 0);

  const blockedCount = events.filter((e) => e.status === "BLOCKED").length;

  return (
    <section
      aria-label="Key metrics"
      className="grid grid-cols-3 gap-2.5"
    >
      <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-semibold text-slate-500">
            Today Spend
          </span>
          <CurrencyInr
            size={15}
            weight="bold"
            className="shrink-0 text-emerald-600"
            aria-hidden="true"
          />
        </div>
        <p className="mt-1.5 font-mono text-lg font-bold tracking-tight text-slate-900 tabular-nums sm:text-xl">
          ₹{todaysApprovedSpend.toLocaleString("en-IN")}
        </p>
        <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400">
          Approved today
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-semibold text-slate-500">
            Blocked
          </span>
          <Prohibit
            size={15}
            weight="bold"
            className="shrink-0 text-rose-600"
            aria-hidden="true"
          />
        </div>
        <p className="mt-1.5 font-mono text-lg font-bold tracking-tight text-rose-600 tabular-nums sm:text-xl">
          {blockedCount}
        </p>
        <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400">
          Attempts stopped
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-semibold text-slate-500">
            Active Limit
          </span>
          <ShieldCheck
            size={15}
            weight="bold"
            className="shrink-0 text-slate-700"
            aria-hidden="true"
          />
        </div>
        <p className="mt-1.5 font-mono text-lg font-bold tracking-tight text-slate-900 tabular-nums sm:text-xl">
          ₹{activeLimit.toLocaleString("en-IN")}
        </p>
        <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400">
          {activeLimit <= 50 ? "Test cap" : "Live cap"}
        </p>
      </div>
    </section>
  );
}

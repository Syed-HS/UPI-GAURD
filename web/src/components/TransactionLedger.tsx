"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle,
  Clock,
  DeviceMobile,
  Prohibit,
  Receipt,
} from "@phosphor-icons/react";
import type { EventStatus, TransactionEvent } from "@/lib/types";

type FilterTab = "ALL" | EventStatus;

interface TransactionLedgerProps {
  events: TransactionEvent[];
  isLoading: boolean;
}

const SOURCE_APP_STYLES: Record<string, string> = {
  gpay: "bg-sky-50 text-sky-700 border-sky-200",
  "google pay": "bg-sky-50 text-sky-700 border-sky-200",
  phonepe: "bg-violet-50 text-violet-700 border-violet-200",
  paytm: "bg-cyan-50 text-cyan-700 border-cyan-200",
};

function getSourceAppBadgeClass(sourceApp: string): string {
  const key = sourceApp.trim().toLowerCase();
  return (
    SOURCE_APP_STYLES[key] ?? "bg-slate-100 text-slate-700 border-slate-200"
  );
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function TransactionLedger({
  events,
  isLoading,
}: TransactionLedgerProps) {
  const [filter, setFilter] = useState<FilterTab>("ALL");

  const counts = useMemo(() => {
    let blocked = 0;
    let approved = 0;
    for (const evt of events) {
      if (evt.status === "BLOCKED") blocked += 1;
      else if (evt.status === "APPROVED") approved += 1;
    }
    return { all: events.length, blocked, approved };
  }, [events]);

  const filteredEvents = useMemo(() => {
    if (filter === "ALL") return events;
    return events.filter((e) => e.status === filter);
  }, [events, filter]);

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "ALL", label: "All", count: counts.all },
    { id: "BLOCKED", label: "BLOCKED", count: counts.blocked },
    { id: "APPROVED", label: "APPROVED", count: counts.approved },
  ];

  return (
    <section
      aria-labelledby="ledger-heading"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Receipt
            size={18}
            weight="duotone"
            className="text-slate-700"
            aria-hidden="true"
          />
          <h2
            id="ledger-heading"
            className="text-sm font-bold tracking-tight text-slate-900"
          >
            Live Transaction Ledger
          </h2>
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 tabular-nums">
          <Clock size={13} weight="bold" aria-hidden="true" />
          Auto-sync 5s
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Filter transactions by status"
        className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1"
      >
        {tabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition ${
                active
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-200/80 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 space-y-2.5">
        {isLoading && events.length === 0 ? (
          <div className="space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl border border-slate-100 bg-slate-50"
              />
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No {filter === "ALL" ? "" : `${filter.toLowerCase()} `}transactions
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Events from the Android edge agent appear here automatically.
            </p>
          </div>
        ) : (
          filteredEvents.map((evt) => {
            const isBlocked = evt.status === "BLOCKED";
            return (
              <article
                key={evt.id}
                className={`rounded-xl border p-3.5 transition ${
                  isBlocked
                    ? "border-rose-200/80 bg-rose-50/30"
                    : "border-slate-200/90 bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold tracking-wide ${
                        isBlocked
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {isBlocked ? (
                        <Prohibit size={12} weight="bold" aria-hidden="true" />
                      ) : (
                        <CheckCircle
                          size={12}
                          weight="bold"
                          aria-hidden="true"
                        />
                      )}
                      {evt.status}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getSourceAppBadgeClass(
                        evt.source_app
                      )}`}
                    >
                      <DeviceMobile
                        size={11}
                        weight="bold"
                        aria-hidden="true"
                      />
                      {evt.source_app}
                    </span>
                  </div>

                  <p
                    className={`shrink-0 font-mono text-lg font-bold tracking-tight tabular-nums ${
                      isBlocked ? "text-rose-700" : "text-slate-900"
                    }`}
                  >
                    ₹{evt.amount.toLocaleString("en-IN")}
                  </p>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {evt.recipient}
                  </p>
                  <span className="shrink-0 text-[11px] font-medium text-slate-500 tabular-nums">
                    Cap ₹{evt.limit_applied.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span className="font-mono tabular-nums">
                    {evt.utr_ref ? `UTR ${evt.utr_ref}` : "No UTR (Blocked pre-pay)"}
                  </span>
                  <time
                    dateTime={evt.timestamp}
                    className="font-medium tabular-nums"
                  >
                    {formatTimestamp(evt.timestamp)}
                  </time>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}

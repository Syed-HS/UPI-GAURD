"use client";

import {
  ArrowsClockwise,
  ShieldCheck,
  WifiHigh,
  WifiSlash,
} from "@phosphor-icons/react";

export type ConnectionState = "connected" | "syncing" | "offline";

interface DashboardHeaderProps {
  connection: ConnectionState;
  lastSyncedLabel: string;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export function DashboardHeader({
  connection,
  lastSyncedLabel,
  onRefresh,
  isRefreshing,
}: DashboardHeaderProps) {
  const statusConfig = {
    connected: {
      label: "Live",
      dotClass: "bg-emerald-400",
      pillClass: "bg-emerald-500/15 text-emerald-200 border-emerald-400/25",
      Icon: WifiHigh,
    },
    syncing: {
      label: "Syncing",
      dotClass: "bg-sky-400 animate-pulse",
      pillClass: "bg-sky-500/15 text-sky-200 border-sky-400/25",
      Icon: WifiHigh,
    },
    offline: {
      label: "Offline",
      dotClass: "bg-rose-400",
      pillClass: "bg-rose-500/15 text-rose-200 border-rose-400/25",
      Icon: WifiSlash,
    },
  }[connection];

  const StatusIcon = statusConfig.Icon;

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-900 text-white shadow-sm">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 ring-1 ring-emerald-400/30">
            <ShieldCheck
              size={22}
              weight="duotone"
              className="text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight text-white">
              Family UPI Guard
            </h1>
            <p className="truncate text-[11px] font-medium text-slate-400 tabular-nums">
              {lastSyncedLabel}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold ${statusConfig.pillClass}`}
            role="status"
            aria-live="polite"
          >
            <span className={`h-2 w-2 rounded-full ${statusConfig.dotClass}`} />
            <StatusIcon size={14} weight="bold" aria-hidden="true" />
            <span>{statusConfig.label}</span>
          </span>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh dashboard data"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-200 transition hover:bg-slate-700 active:scale-95 disabled:opacity-60"
          >
            <ArrowsClockwise
              size={20}
              weight="bold"
              className={isRefreshing ? "animate-spin text-emerald-400" : ""}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </header>
  );
}

"use client";

import {
  CheckCircle,
  Lock,
  LockOpen,
  ShieldWarning,
} from "@phosphor-icons/react";

interface LimitGuardCardProps {
  maxLimit: number;
  isUpdating: boolean;
  errorMessage: string | null;
  onSelectLimit: (limit: number) => void;
}

export function LimitGuardCard({
  maxLimit,
  isUpdating,
  errorMessage,
  onSelectLimit,
}: LimitGuardCardProps) {
  const isTestMode = maxLimit <= 50;

  return (
    <section
      aria-labelledby="limit-guard-heading"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Remote Limit Guard
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                isTestMode
                  ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200"
                  : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
              }`}
            >
              {isTestMode ? (
                <>
                  <Lock size={12} weight="bold" aria-hidden="true" />
                  Test Mode
                </>
              ) : (
                <>
                  <LockOpen size={12} weight="bold" aria-hidden="true" />
                  Live Mode
                </>
              )}
            </span>
          </div>

          <div className="mt-1.5 flex items-baseline gap-2">
            <h2
              id="limit-guard-heading"
              className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums"
            >
              ₹{maxLimit.toLocaleString("en-IN")}
            </h2>
            <span className="text-xs font-medium text-slate-500">
              per UPI transaction
            </span>
          </div>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            isTestMode
              ? "bg-amber-50 text-amber-600"
              : "bg-emerald-50 text-emerald-600"
          }`}
        >
          {isTestMode ? (
            <Lock size={22} weight="duotone" aria-hidden="true" />
          ) : (
            <CheckCircle size={22} weight="duotone" aria-hidden="true" />
          )}
        </div>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-600">
        {isTestMode
          ? "Strict guard active. Any UPI debit attempt above ₹50 is blocked on the device."
          : "Standard family allowance active. Attempts above ₹500 are blocked on the device."}
      </p>

      <div
        role="group"
        aria-label="Select maximum transaction limit"
        className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1"
      >
        <button
          type="button"
          onClick={() => onSelectLimit(50)}
          disabled={isUpdating}
          aria-pressed={isTestMode}
          className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg px-3 py-2 text-center transition active:scale-[0.99] ${
            isTestMode
              ? "bg-slate-900 text-white shadow-xs"
              : "text-slate-700 hover:bg-white/60"
          }`}
        >
          <span className="font-mono text-sm font-bold tabular-nums">₹50</span>
          <span
            className={`text-[11px] font-medium ${
              isTestMode ? "text-amber-300" : "text-slate-500"
            }`}
          >
            Test Mode
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectLimit(500)}
          disabled={isUpdating}
          aria-pressed={!isTestMode}
          className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg px-3 py-2 text-center transition active:scale-[0.99] ${
            !isTestMode
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-700 hover:bg-white/60"
          }`}
        >
          <span className="font-mono text-sm font-bold tabular-nums">₹500</span>
          <span
            className={`text-[11px] font-medium ${
              !isTestMode ? "text-emerald-100" : "text-slate-500"
            }`}
          >
            Live Mode
          </span>
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
        >
          <ShieldWarning size={16} weight="bold" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}
    </section>
  );
}

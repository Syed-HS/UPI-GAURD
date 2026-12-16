"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DashboardHeader, type ConnectionState } from "./DashboardHeader";
import { LimitGuardCard } from "./LimitGuardCard";
import { KpiStrip } from "./KpiStrip";
import { TransactionLedger } from "./TransactionLedger";
import type { AppConfig, EventsResponse, TransactionEvent } from "@/lib/types";

const POLL_INTERVAL_MS = 5000;

interface DashboardClientProps {
  initialConfig: AppConfig;
  initialEvents: TransactionEvent[];
}

export function DashboardClient({
  initialConfig,
  initialEvents,
}: DashboardClientProps) {
  const [maxLimit, setMaxLimit] = useState<number>(initialConfig.max_limit);
  const [events, setEvents] = useState<TransactionEvent[]>(initialEvents);
  const [connection, setConnection] = useState<ConnectionState>("connected");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isUpdatingLimit, setIsUpdatingLimit] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());
  const isMountedRef = useRef(true);

  const syncAll = useCallback(async (manual = false) => {
    if (manual) setIsRefreshing(true);
    setConnection("syncing");

    try {
      const [configRes, eventsRes] = await Promise.all([
        fetch("/api/v1/config", { cache: "no-store" }),
        fetch("/api/v1/events", { cache: "no-store" }),
      ]);

      if (!configRes.ok || !eventsRes.ok) {
        throw new Error("Upstream sync failed");
      }

      const configData = (await configRes.json()) as AppConfig;
      const eventsData = (await eventsRes.json()) as EventsResponse;

      if (!isMountedRef.current) return;

      if (typeof configData.max_limit === "number") {
        setMaxLimit(configData.max_limit);
      }
      if (Array.isArray(eventsData.events)) {
        setEvents(eventsData.events);
      }

      setConnection("connected");
      setLastSyncedAt(new Date());
    } catch {
      if (!isMountedRef.current) return;
      setConnection("offline");
    } finally {
      if (isMountedRef.current && manual) {
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void syncAll(false);
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (!document.hidden) {
        void syncAll(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      isMountedRef.current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [syncAll]);

  const handleSelectLimit = async (nextLimit: number) => {
    if (nextLimit === maxLimit || isUpdatingLimit) return;

    const previousLimit = maxLimit;
    setLimitError(null);
    setMaxLimit(nextLimit);
    setIsUpdatingLimit(true);

    try {
      const res = await fetch("/api/v1/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ max_limit: nextLimit }),
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

      const updated = (await res.json()) as AppConfig;
      if (typeof updated.max_limit === "number") {
        setMaxLimit(updated.max_limit);
      }
      setConnection("connected");
      setLastSyncedAt(new Date());
    } catch {
      setMaxLimit(previousLimit);
      setLimitError("Could not update remote limit. Reverted to previous cap.");
      setConnection("offline");
    } finally {
      setIsUpdatingLimit(false);
    }
  };

  const lastSyncedLabel = `Synced ${new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(lastSyncedAt)}`;

  return (
    <div className="min-h-dvh bg-slate-50 pb-8">
      <DashboardHeader
        connection={connection}
        lastSyncedLabel={lastSyncedLabel}
        onRefresh={() => void syncAll(true)}
        isRefreshing={isRefreshing}
      />

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-3.5 px-4 pt-4">
        <LimitGuardCard
          maxLimit={maxLimit}
          isUpdating={isUpdatingLimit}
          errorMessage={limitError}
          onSelectLimit={(limit) => void handleSelectLimit(limit)}
        />

        <KpiStrip events={events} activeLimit={maxLimit} />

        <TransactionLedger events={events} isLoading={isRefreshing} />
      </main>
    </div>
  );
}

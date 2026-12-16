import type { AppConfig, TransactionEvent } from "./types";

interface LocalStoreState {
  config: AppConfig;
  events: TransactionEvent[];
}

const globalForStore = globalThis as typeof globalThis & {
  __upiGuardStore?: LocalStoreState;
};

function createSeedEvents(): TransactionEvent[] {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  return [
    {
      id: "evt-demo-01",
      utr_ref: null,
      amount: 1250,
      recipient: "reliance.fresh@okicici",
      source_app: "GPay",
      status: "BLOCKED",
      limit_applied: 50,
      timestamp: minsAgo(4),
    },
    {
      id: "evt-demo-02",
      utr_ref: "435198274610",
      amount: 35,
      recipient: "chai.corner@ybl",
      source_app: "PhonePe",
      status: "APPROVED",
      limit_applied: 50,
      timestamp: minsAgo(19),
    },
    {
      id: "evt-demo-03",
      utr_ref: null,
      amount: 420,
      recipient: "metro.card@paytm",
      source_app: "Paytm",
      status: "BLOCKED",
      limit_applied: 50,
      timestamp: minsAgo(47),
    },
    {
      id: "evt-demo-04",
      utr_ref: "435190118392",
      amount: 48,
      recipient: "apollo.pharmacy@okhdfcbank",
      source_app: "GPay",
      status: "APPROVED",
      limit_applied: 50,
      timestamp: minsAgo(95),
    },
    {
      id: "evt-demo-05",
      utr_ref: "435184009124",
      amount: 20,
      recipient: "bus.ticket@paytm",
      source_app: "Paytm",
      status: "APPROVED",
      limit_applied: 50,
      timestamp: minsAgo(160),
    },
  ];
}

function getStore(): LocalStoreState {
  if (!globalForStore.__upiGuardStore) {
    globalForStore.__upiGuardStore = {
      config: { id: "global", max_limit: 50 },
      events: createSeedEvents(),
    };
  }
  return globalForStore.__upiGuardStore;
}

export function getLocalConfig(): AppConfig {
  return { ...getStore().config };
}

export function updateLocalConfig(maxLimit: number): AppConfig {
  const store = getStore();
  store.config = { id: "global", max_limit: maxLimit };
  return { ...store.config };
}

export function listLocalEvents(): TransactionEvent[] {
  return [...getStore().events].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

const SIXTY_SECONDS_MS = 60_000;

export function ingestLocalEvent(
  input: Omit<TransactionEvent, "id"> & { id?: string }
): { deduplicated: boolean; event: TransactionEvent } {
  const store = getStore();
  const normalizedTimestamp = input.timestamp || new Date().toISOString();
  const inputMs = new Date(normalizedTimestamp).getTime();

  if (input.status === "APPROVED") {
    const duplicate = store.events.find((existing) => {
      if (existing.status !== "APPROVED") return false;
      if (input.utr_ref && existing.utr_ref && existing.utr_ref === input.utr_ref) {
        return true;
      }
      const existingMs = new Date(existing.timestamp).getTime();
      const withinWindow =
        Number.isFinite(inputMs) &&
        Number.isFinite(existingMs) &&
        Math.abs(inputMs - existingMs) <= SIXTY_SECONDS_MS;
      return existing.amount === input.amount && withinWindow;
    });

    if (duplicate) {
      return { deduplicated: true, event: duplicate };
    }
  }

  const created: TransactionEvent = {
    id: input.id || `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    utr_ref: input.utr_ref ?? null,
    amount: input.amount,
    recipient: input.recipient,
    source_app: input.source_app,
    status: input.status,
    limit_applied: input.limit_applied ?? store.config.max_limit,
    timestamp: normalizedTimestamp,
  };

  store.events.unshift(created);
  return { deduplicated: false, event: created };
}

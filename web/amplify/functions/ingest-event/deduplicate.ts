export type EventStatus = 'BLOCKED' | 'APPROVED';

export interface TransactionEventRecord {
  id?: string;
  utr_ref?: string | null;
  amount: number;
  recipient: string;
  source_app: string;
  status: EventStatus;
  limit_applied: number;
  timestamp: string;
}

export const DEDUP_WINDOW_MS = 60_000;

export function normalizeUtrRef(utr?: string | null): string | null {
  if (typeof utr !== 'string') return null;
  const trimmed = utr.trim();
  return /^\d{12}$/.test(trimmed) ? trimmed : null;
}

export function isWithinWindowMs(
  tsA: string,
  tsB: string,
  windowMs: number = DEDUP_WINDOW_MS
): boolean {
  const msA = Date.parse(tsA);
  const msB = Date.parse(tsB);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return false;
  return Math.abs(msA - msB) <= windowMs;
}

export function findDuplicateEvent(
  incoming: TransactionEventRecord,
  existing: TransactionEventRecord[],
  windowMs: number = DEDUP_WINDOW_MS
): TransactionEventRecord | null {
  if (incoming.status !== 'APPROVED') return null;

  const incomingUtr = normalizeUtrRef(incoming.utr_ref);

  for (const candidate of existing) {
    if (candidate.status !== 'APPROVED') continue;

    if (incomingUtr !== null) {
      const candidateUtr = normalizeUtrRef(candidate.utr_ref);
      if (candidateUtr === incomingUtr) {
        return candidate;
      }
    }

    if (
      Math.abs(candidate.amount - incoming.amount) < 0.001 &&
      isWithinWindowMs(incoming.timestamp, candidate.timestamp, windowMs)
    ) {
      return candidate;
    }
  }

  return null;
}

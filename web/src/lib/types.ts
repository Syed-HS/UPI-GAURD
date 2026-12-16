export type EventStatus = "BLOCKED" | "APPROVED";

export interface TransactionEvent {
  id: string;
  utr_ref?: string | null;
  amount: number;
  recipient: string;
  source_app: string;
  status: EventStatus;
  limit_applied: number;
  timestamp: string;
}

export interface AppConfig {
  id: "global";
  max_limit: number;
}

export interface EventsResponse {
  events: TransactionEvent[];
}

export interface IngestEventResponse {
  ok: true;
  deduplicated: boolean;
  event: TransactionEvent;
}

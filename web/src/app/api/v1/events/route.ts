import { NextRequest, NextResponse } from "next/server";
import { getAmplifyApiUrl, proxyToAmplify } from "@/lib/api-bridge";
import { ingestLocalEvent, listLocalEvents } from "@/lib/local-store";
import type { EventStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (getAmplifyApiUrl()) {
    try {
      return await proxyToAmplify(
        "/api/v1/events",
        { method: "GET" },
        request.headers.get("x-api-key")
      );
    } catch (err) {
      return NextResponse.json(
        {
          error: "Failed to reach upstream Amplify API",
          detail: err instanceof Error ? err.message : "Unknown error",
        },
        { status: 502 }
      );
    }
  }

  return NextResponse.json({ events: listLocalEvents() });
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (getAmplifyApiUrl()) {
    try {
      return await proxyToAmplify(
        "/api/v1/events",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
        request.headers.get("x-api-key")
      );
    } catch (err) {
      return NextResponse.json(
        {
          error: "Failed to reach upstream Amplify API",
          detail: err instanceof Error ? err.message : "Unknown error",
        },
        { status: 502 }
      );
    }
  }

  if (typeof payload !== "object" || payload === null) {
    return NextResponse.json({ error: "Invalid event payload" }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const amount = Number(body.amount);
  const recipient = typeof body.recipient === "string" ? body.recipient.trim() : "";
  const sourceApp = typeof body.source_app === "string" ? body.source_app.trim() : "";
  const status = body.status as EventStatus;
  const limitApplied = Number(body.limit_applied);

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !recipient ||
    !sourceApp ||
    (status !== "BLOCKED" && status !== "APPROVED")
  ) {
    return NextResponse.json(
      { error: "Missing or invalid required event fields" },
      { status: 400 }
    );
  }

  const result = ingestLocalEvent({
    id: typeof body.id === "string" ? body.id : undefined,
    utr_ref: typeof body.utr_ref === "string" ? body.utr_ref : null,
    amount,
    recipient,
    source_app: sourceApp,
    status,
    limit_applied: Number.isFinite(limitApplied) && limitApplied > 0 ? limitApplied : 50,
    timestamp:
      typeof body.timestamp === "string" && body.timestamp
        ? body.timestamp
        : new Date().toISOString(),
  });

  return NextResponse.json({
    ok: true,
    deduplicated: result.deduplicated,
    event: result.event,
  });
}

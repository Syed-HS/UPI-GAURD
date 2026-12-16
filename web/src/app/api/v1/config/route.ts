import { NextRequest, NextResponse } from "next/server";
import { getAmplifyApiUrl, proxyToAmplify } from "@/lib/api-bridge";
import { getLocalConfig, updateLocalConfig } from "@/lib/local-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (getAmplifyApiUrl()) {
    try {
      return await proxyToAmplify(
        "/api/v1/config",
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

  return NextResponse.json(getLocalConfig());
}

export async function PUT(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (getAmplifyApiUrl()) {
    try {
      return await proxyToAmplify(
        "/api/v1/config",
        {
          method: "PUT",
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

  const maxLimit =
    typeof payload === "object" && payload !== null
      ? Number((payload as { max_limit?: unknown }).max_limit)
      : NaN;

  if (!Number.isFinite(maxLimit) || maxLimit <= 0) {
    return NextResponse.json(
      { error: "max_limit must be a positive number" },
      { status: 400 }
    );
  }

  return NextResponse.json(updateLocalConfig(maxLimit));
}

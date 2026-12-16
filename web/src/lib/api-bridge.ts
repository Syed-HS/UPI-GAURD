export function getAmplifyApiUrl(): string | null {
  const raw = process.env.AMPLIFY_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, "");
}

export async function proxyToAmplify(
  path: string,
  init: RequestInit,
  incomingApiKey?: string | null
): Promise<Response> {
  const baseUrl = getAmplifyApiUrl();
  if (!baseUrl) {
    throw new Error("AMPLIFY_API_URL is not configured");
  }

  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");

  const apiKey = process.env.INGEST_API_KEY?.trim() || incomingApiKey?.trim();
  if (apiKey) {
    headers.set("x-api-key", apiKey);
  }

  const upstream = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  const bodyText = await upstream.text();
  return new Response(bodyText, {
    status: upstream.status,
    headers: {
      "Content-Type":
        upstream.headers.get("Content-Type") || "application/json",
    },
  });
}

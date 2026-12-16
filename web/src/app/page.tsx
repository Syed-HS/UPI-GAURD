import { DashboardClient } from "@/components/DashboardClient";
import { getAmplifyApiUrl, proxyToAmplify } from "@/lib/api-bridge";
import { getLocalConfig, listLocalEvents } from "@/lib/local-store";
import type { AppConfig, EventsResponse, TransactionEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadInitialState(): Promise<{
  config: AppConfig;
  events: TransactionEvent[];
}> {
  if (getAmplifyApiUrl()) {
    try {
      const [configRes, eventsRes] = await Promise.all([
        proxyToAmplify("/api/v1/config", { method: "GET" }),
        proxyToAmplify("/api/v1/events", { method: "GET" }),
      ]);
      if (configRes.ok && eventsRes.ok) {
        const config = (await configRes.json()) as AppConfig;
        const eventsPayload = (await eventsRes.json()) as EventsResponse;
        return {
          config,
          events: Array.isArray(eventsPayload.events)
            ? eventsPayload.events
            : [],
        };
      }
    } catch {
      // Fall back to local store if upstream is temporarily unreachable
    }
  }

  return {
    config: getLocalConfig(),
    events: listLocalEvents(),
  };
}

export default async function HomePage() {
  const { config, events } = await loadInitialState();

  return (
    <DashboardClient initialConfig={config} initialEvents={events} />
  );
}

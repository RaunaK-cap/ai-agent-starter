// The "context" is your own object that the SDK hands to every tool and guardrail
// during a run. The model never sees it. Put here whatever tools need:
// who the user is, API clients, and `emit` to push extra events to the dashboard.

import type { RunEvent } from "@adk/shared";

export type AgentContext = {
  runId: string;
  emit: (event: RunEvent) => void;
};

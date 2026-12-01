// The "context" is your own object that the SDK hands to every tool, guardrail and sub-agent
// during a run. The model never sees it. Put here whatever tools need: who the user is,
// API clients, a database handle, and `emit` to push extra events to the dashboard.

import type { RunEvent } from "@adk/shared";

export type AgentContext = {
  runId: string;
  userId: string;
  emit: (event: RunEvent) => void;
};

export function createContext(runId: string, userId: string, emit: (event: RunEvent) => void): AgentContext {
  return { runId, userId, emit };
}

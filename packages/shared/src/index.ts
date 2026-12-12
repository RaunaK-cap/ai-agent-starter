// The contract between the agent backend and the dashboard.
// The backend turns everything the agent does into RunEvents and streams them (SSE).
// The dashboard replays them in order to draw the chat.
// Change an event here and TypeScript shows you every place on BOTH sides that needs updating.

// "stopped" = you pressed Stop. "failed" = something went wrong (you can Retry both).
export type RunStatus = "running" | "waiting_approval" | "done" | "failed" | "stopped";

export type RunEvent =
  // run lifecycle
  | { type: "run.started"; question: string }
  | { type: "run.status"; status: RunStatus }
  | { type: "run.finished"; status: RunStatus; summary?: string; error?: string }
  | { type: "user.message"; text: string } // a follow-up message in the same chat

  // the agent
  | { type: "agent.started"; agent: string }
  | { type: "agent.text"; agent: string; delta: string }
  | { type: "agent.finished"; agent: string }

  // tools
  | { type: "tool.called"; agent: string; callId: string; tool: string; input: unknown }
  | { type: "tool.result"; agent: string; callId: string; tool: string; output: unknown; ok: boolean }

  // human in the loop
  | { type: "approval.needed"; approvalId: string; agent: string; tool: string; input: unknown }
  | { type: "approval.resolved"; approvalId: string; approved: boolean }

  // safety
  | { type: "guardrail.tripped"; guardrail: string; stage: "input" | "output" | "tool"; message: string };

// What goes over the wire: the event plus an order number and a timestamp,
// so the dashboard can replay a chat after a refresh without missing or doubling anything.
export type StoredEvent = RunEvent & { seq: number; at: number };

export type RunSummary = {
  id: string;
  question: string;
  status: RunStatus;
  createdAt: number;
};

// GET /health: what the backend is running right now.
// mock = true means no real AI: scripted replies and sample data (see MOCK_MODE in .env).
export type Health = { ok: true; model: string; mock: boolean; example: string | null };

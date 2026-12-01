// The contract between the agent backend and the dashboard.
// The backend turns everything the agent does into RunEvents and streams them (SSE).
// The dashboard replays them in order to draw the chat, the tool calls, the trace and the costs.
// Change an event here and TypeScript shows you every place on BOTH sides that needs updating.

// Agent names are plain strings so you can add agents without touching this file.
export type AgentName = string;

export type RunStatus = "running" | "waiting_approval" | "done" | "failed";

export type Usage = {
  requests: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costUsd: number;
};

export type RetrievalHit = { source: string; score: number; text: string };

// One step of the trace (an LLM call, a tool call, a guardrail check, a handoff...).
export type SpanRecord = {
  spanId: string;
  traceId: string;
  parentId: string | null;
  kind: string; // "agent" | "response" | "function" | "guardrail" | "handoff" | "mcp_tools" | "custom" ...
  name: string;
  startedAt: number;
  endedAt: number;
  error?: string;
  data?: Record<string, unknown>;
};

export type RunEvent =
  // run lifecycle
  | { type: "run.started"; question: string }
  | { type: "run.status"; status: RunStatus }
  | { type: "run.finished"; status: RunStatus; summary?: string; error?: string }
  | { type: "user.message"; text: string } // a follow-up message in the same chat

  // agents
  | { type: "agent.started"; agent: AgentName; parent?: AgentName; task?: string }
  | { type: "agent.text"; agent: AgentName; delta: string }
  | { type: "agent.finished"; agent: AgentName; output?: string }
  | { type: "agent.handoff"; from: AgentName; to: AgentName }

  // tools
  | { type: "tool.called"; agent: AgentName; callId: string; tool: string; input: unknown }
  | { type: "tool.result"; agent: AgentName; callId: string; tool: string; output: unknown; ok: boolean }

  // human in the loop
  | { type: "approval.needed"; approvalId: string; agent: AgentName; tool: string; input: unknown }
  | { type: "approval.resolved"; approvalId: string; approved: boolean }

  // safety
  | { type: "guardrail.tripped"; guardrail: string; stage: "input" | "output" | "tool"; message: string }

  // retrieval (RAG): what the knowledge search found
  | { type: "retrieval.results"; query: string; hits: RetrievalHit[] }

  // observability
  | { type: "usage.updated"; usage: Usage } // running total for the whole chat
  | { type: "span.ended"; span: SpanRecord };

// What goes over the wire: the event plus an order number and a timestamp,
// so the dashboard can replay a run after a refresh without missing or doubling anything.
export type StoredEvent = RunEvent & { seq: number; at: number };

export type RunSummary = {
  id: string;
  question: string;
  status: RunStatus;
  createdAt: number;
  usage: Usage;
};

export type EvalCaseResult = {
  name: string;
  input: string;
  output: string;
  passed: boolean;
  score: number; // 0..1
  reason: string;
  checks: { name: string; passed: boolean }[];
  durationMs: number;
};

export type EvalRun = {
  id: string;
  createdAt: number;
  model: string;
  passed: number;
  total: number;
  avgScore: number;
  results: EvalCaseResult[];
};

export const EMPTY_USAGE: Usage = { requests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0, costUsd: 0 };

// Keeps every chat and its events IN MEMORY, and pushes new events to live listeners (SSE).
//
// Simple on purpose: everything is lost when the server restarts.
// (The `full-version` git branch shows the same file saving to Postgres instead.)

import type { AgentInputItem } from "@openai/agents";
import type { RunEvent, RunStatus, RunSummary, StoredEvent } from "@adk/shared";

type Run = RunSummary & {
  events: StoredEvent[];
  history: AgentInputItem[]; // the conversation so far, sent to the model with each new message
};

type Listener = (event: StoredEvent) => void;

const runs = new Map<string, Run>();
const listeners = new Map<string, Set<Listener>>(); // runId -> open SSE connections

export function createRun(question: string): string {
  const id = crypto.randomUUID();
  runs.set(id, { id, question, status: "running", createdAt: Date.now(), events: [], history: [] });
  return id;
}

// Gives the event a number and a time, saves it, and sends it to everyone watching this chat.
export function emit(runId: string, event: RunEvent) {
  const run = runs.get(runId);
  if (!run) return;
  const stored = { ...event, seq: run.events.length + 1, at: Date.now() } as StoredEvent;
  run.events.push(stored);
  if (event.type === "run.status" || event.type === "run.finished") run.status = event.status;
  for (const listener of listeners.get(runId) ?? []) listener(stored);
}

export function getRun(runId: string) {
  return runs.get(runId) ?? null;
}

export function getEvents(runId: string, afterSeq = 0): StoredEvent[] {
  return runs.get(runId)?.events.filter((event) => event.seq > afterSeq) ?? [];
}

export function listRuns(): RunSummary[] {
  return [...runs.values()]
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(({ id, question, status, createdAt }) => ({ id, question, status, createdAt }));
}

export function deleteRun(runId: string) {
  runs.delete(runId);
}

export function saveHistory(runId: string, history: AgentInputItem[]) {
  const run = runs.get(runId);
  if (run) run.history = history;
}

// Returns an "unsubscribe" function to call when the browser disconnects.
export function subscribe(runId: string, listener: Listener): () => void {
  if (!listeners.has(runId)) listeners.set(runId, new Set());
  listeners.get(runId)!.add(listener);
  return () => listeners.get(runId)?.delete(listener);
}

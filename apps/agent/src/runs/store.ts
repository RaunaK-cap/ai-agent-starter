// Keeps every run and its events in Postgres, and pushes new events to live listeners (SSE).
//
// Why save every event? So the dashboard can replay a chat after a refresh or a server restart,
// and you can open any old run and see exactly what the agent did.
//
// Writes are batched: the model streams text word by word, and one INSERT per word would be slow
// on a remote database like Neon. Events are queued and written together every ~50ms.

import { and, desc, eq, gt, inArray, asc, sql as dsql } from "drizzle-orm";
import { EMPTY_USAGE, type RunEvent, type RunStatus, type RunSummary, type StoredEvent, type Usage } from "@adk/shared";
import { db, schema } from "../db/client";

type Listener = (event: StoredEvent) => void;

const listeners = new Map<string, Set<Listener>>(); // runId -> open SSE connections
const nextSeq = new Map<string, number>(); // runId -> next event number
const queue: { runId: string; seq: number; at: number; data: StoredEvent }[] = [];
let flushing: Promise<void> | null = null;

export async function createRun(question: string): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(schema.runs).values({ id, question, status: "running", createdAt: Date.now() });
  nextSeq.set(id, 1);
  return id;
}

// Synchronous on purpose: the event gets its number and reaches live listeners right away;
// the database write follows in the next batch.
export function emit(runId: string, event: RunEvent) {
  const seq = nextSeq.get(runId) ?? 1;
  nextSeq.set(runId, seq + 1);
  const stored = { ...event, seq, at: Date.now() } as StoredEvent;

  queue.push({ runId, seq, at: stored.at, data: stored });
  scheduleFlush();

  if (event.type === "run.status" || event.type === "run.finished") {
    void db.update(schema.runs).set({ status: event.status }).where(eq(schema.runs.id, runId)).catch(logError);
  }
  if (event.type === "usage.updated") {
    const u = event.usage;
    void db
      .update(schema.runs)
      .set({ inputTokens: u.inputTokens, outputTokens: u.outputTokens, requests: u.requests, costUsd: u.costUsd })
      .where(eq(schema.runs.id, runId))
      .catch(logError);
  }

  for (const listener of listeners.get(runId) ?? []) listener(stored);
}

function scheduleFlush() {
  if (flushing) return;
  flushing = new Promise<void>((resolve) => setTimeout(resolve, 50))
    .then(async () => {
      while (queue.length) {
        const batch = queue.splice(0, 500);
        await db.insert(schema.runEvents).values(batch).onConflictDoNothing().catch(logError);
      }
    })
    .finally(() => {
      flushing = null;
      if (queue.length) scheduleFlush();
    });
}

// Waits until everything emitted so far is in the database.
export async function flushed() {
  while (flushing) await flushing;
}

export async function getEvents(runId: string, afterSeq = 0): Promise<StoredEvent[]> {
  await flushed();
  const rows = await db
    .select({ data: schema.runEvents.data })
    .from(schema.runEvents)
    .where(and(eq(schema.runEvents.runId, runId), gt(schema.runEvents.seq, afterSeq)))
    .orderBy(asc(schema.runEvents.seq));
  return rows.map((row) => row.data as StoredEvent);
}

export async function getRun(runId: string): Promise<RunSummary | null> {
  const [row] = await db.select().from(schema.runs).where(eq(schema.runs.id, runId));
  return row ? toSummary(row) : null;
}

export async function listRuns(limit = 50): Promise<RunSummary[]> {
  const rows = await db.select().from(schema.runs).orderBy(desc(schema.runs.createdAt)).limit(limit);
  return rows.map(toSummary);
}

export async function deleteRun(runId: string) {
  await db.delete(schema.runs).where(eq(schema.runs.id, runId));
  await db.delete(schema.sessionItems).where(eq(schema.sessionItems.sessionId, runId));
}

// After a restart, continue numbering from the last saved event.
export async function loadSeq(runId: string) {
  if (nextSeq.has(runId)) return;
  const [row] = await db
    .select({ max: dsql<number>`coalesce(max(${schema.runEvents.seq}), 0)` })
    .from(schema.runEvents)
    .where(eq(schema.runEvents.runId, runId));
  nextSeq.set(runId, Number(row?.max ?? 0) + 1);
}

// Runs that were mid-flight when the server stopped can never finish: mark them failed.
export async function failInterruptedRuns() {
  const stuck = await db
    .select({ id: schema.runs.id })
    .from(schema.runs)
    .where(inArray(schema.runs.status, ["running", "waiting_approval"]));
  for (const { id } of stuck) {
    await loadSeq(id);
    emit(id, { type: "run.finished", status: "failed", error: "The server restarted while this run was working." });
  }
}

export function subscribe(runId: string, listener: Listener): () => void {
  if (!listeners.has(runId)) listeners.set(runId, new Set());
  listeners.get(runId)!.add(listener);
  return () => listeners.get(runId)?.delete(listener);
}

function toSummary(row: typeof schema.runs.$inferSelect): RunSummary {
  const usage: Usage = {
    ...EMPTY_USAGE,
    requests: row.requests,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    totalTokens: row.inputTokens + row.outputTokens,
    costUsd: row.costUsd,
  };
  return { id: row.id, question: row.question, status: row.status as RunStatus, createdAt: row.createdAt, usage };
}

function logError(error: unknown) {
  console.error("[store]", error);
}

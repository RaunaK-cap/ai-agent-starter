// Every table, written in TypeScript. Drizzle turns this into SQL migrations:
//   1. change this file
//   2. bun run db:generate   -> writes a new file in apps/agent/drizzle/
//   3. bun run db:migrate    -> applies it to the database in DATABASE_URL

import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, real, serial, text, vector } from "drizzle-orm/pg-core";

const ms = (name: string) => bigint(name, { mode: "number" }); // timestamps as Date.now() numbers

// One chat with the agent. A chat can have many messages (turns).
export const runs = pgTable("runs", {
  id: text("id").primaryKey(),
  question: text("question").notNull(), // first message, used as the title
  status: text("status").notNull(),
  createdAt: ms("created_at").notNull(),
  // running totals, so the runs list can show cost without reading every event
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  requests: integer("requests").notNull().default(0),
  costUsd: real("cost_usd").notNull().default(0),
});

// Everything that happened in a run, in order. The dashboard replays these.
export const runEvents = pgTable(
  "run_events",
  {
    runId: text("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    at: ms("at").notNull(),
    data: jsonb("data").notNull(),
  },
  (t) => [primaryKey({ columns: [t.runId, t.seq] })],
);

// Short-term memory: the conversation items the model sees again on the next message.
// Used by PostgresSession (src/memory/session.ts).
export const sessionItems = pgTable(
  "session_items",
  {
    id: serial("id").primaryKey(),
    sessionId: text("session_id").notNull(),
    item: jsonb("item").notNull(),
  },
  (t) => [index("session_items_session_idx").on(t.sessionId, t.id)],
);

// Long-term memory: facts the agent decided to remember (remember / recall tools).
export const memories = pgTable("memories", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  fact: text("fact").notNull(),
  createdAt: ms("created_at").notNull(),
});

// Observability: every span of every trace (model calls, tools, guardrails, handoffs).
export const spans = pgTable(
  "spans",
  {
    spanId: text("span_id").primaryKey(),
    traceId: text("trace_id").notNull(),
    runId: text("run_id"),
    parentId: text("parent_id"),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    startedAt: ms("started_at").notNull(),
    endedAt: ms("ended_at").notNull(),
    error: text("error"),
    data: jsonb("data"),
  },
  (t) => [index("spans_run_idx").on(t.runId), index("spans_trace_idx").on(t.traceId)],
);

// Retrieval (RAG): your documents split into chunks, each with an embedding vector.
export const chunks = pgTable(
  "chunks",
  {
    id: serial("id").primaryKey(),
    source: text("source").notNull(), // file name or URL
    text: text("text").notNull(),
    embedding: vector("embedding", { dimensions: 1536 }).notNull(), // text-embedding-3-small size
  },
  (t) => [index("chunks_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops"))],
);

// Evals: one row per `bun run eval`, with every case result inside.
export const evalRuns = pgTable("eval_runs", {
  id: text("id").primaryKey(),
  createdAt: ms("created_at").notNull(),
  model: text("model").notNull(),
  passed: integer("passed").notNull(),
  total: integer("total").notNull(),
  avgScore: real("avg_score").notNull(),
  results: jsonb("results").notNull(),
  ok: boolean("ok").notNull(),
});

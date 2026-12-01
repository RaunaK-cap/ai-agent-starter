// Read-only data for the dashboard's Traces, Evals, Knowledge and Agent pages.
//   GET /traces            recent traces with totals
//   GET /traces/:traceId   every span of one trace
//   GET /runs/:id/spans    every span of one chat
//   GET /evals             eval history
//   GET /knowledge         documents in the vector store
//   GET /meta              the agent setup: model, agents, tools, guardrails, MCP servers

import { Router } from "express";
import { asc, desc, eq, sql } from "drizzle-orm";
import type { SpanRecord } from "@adk/shared";
import { db, schema } from "../db/client";
import { listSources } from "../retrieval/store";
import { toolInfo } from "../tools/helpers";
import "../tools"; // registers every tool in toolInfo
import { agentNames, ROOT_AGENT } from "../agents";
import { mcpServers } from "../mcp/servers";
import { MODEL, SMALL_MODEL } from "../llm";
import { config } from "../config";

export const insightsRouter = Router();

insightsRouter.get("/traces", async (_req, res) => {
  const s = schema.spans;
  const rows = await db
    .select({
      traceId: s.traceId,
      runId: sql<string | null>`max(${s.runId})`,
      startedAt: sql<number>`min(${s.startedAt})`,
      endedAt: sql<number>`max(${s.endedAt})`,
      spans: sql<number>`count(*)::int`,
      tools: sql<number>`count(*) filter (where ${s.kind} = 'function')::int`,
      modelCalls: sql<number>`count(*) filter (where ${s.kind} in ('response', 'generation'))::int`,
      errors: sql<number>`count(*) filter (where ${s.error} is not null)::int`,
      inputTokens: sql<number>`coalesce(sum((${s.data}->>'input_tokens')::int) filter (where ${s.kind} in ('response','generation')), 0)::int`,
      outputTokens: sql<number>`coalesce(sum((${s.data}->>'output_tokens')::int) filter (where ${s.kind} in ('response','generation')), 0)::int`,
      question: sql<string | null>`max(${schema.runs.question})`,
    })
    .from(s)
    .leftJoin(schema.runs, eq(schema.runs.id, s.runId))
    .groupBy(s.traceId)
    .orderBy(desc(sql`min(${s.startedAt})`))
    .limit(100);
  res.json(rows.map((row) => ({ ...row, startedAt: Number(row.startedAt), endedAt: Number(row.endedAt) })));
});

insightsRouter.get("/traces/:traceId", async (req, res) => {
  const rows = await db.select().from(schema.spans).where(eq(schema.spans.traceId, req.params.traceId)).orderBy(asc(schema.spans.startedAt));
  res.json(rows.map(toSpan));
});

insightsRouter.get("/runs/:id/spans", async (req, res) => {
  const rows = await db.select().from(schema.spans).where(eq(schema.spans.runId, req.params.id)).orderBy(asc(schema.spans.startedAt));
  res.json(rows.map(toSpan));
});

insightsRouter.get("/evals", async (_req, res) => {
  const rows = await db.select().from(schema.evalRuns).orderBy(desc(schema.evalRuns.createdAt)).limit(30);
  res.json(rows);
});

insightsRouter.get("/knowledge", async (_req, res) => {
  res.json(await listSources());
});

insightsRouter.get("/meta", (_req, res) => {
  res.json({
    model: MODEL,
    smallModel: SMALL_MODEL,
    rootAgent: ROOT_AGENT,
    agents: agentNames,
    tools: [...toolInfo].map(([name, info]) => ({ name, ...info })),
    guardrails: ["safety_check (input)", "no_secret_leaks (output)", "block_private_urls (tool)", "redact_secrets (tool)"],
    mcpServers: mcpServers().map((server) => server.name),
    otel: Boolean(config.OTEL_EXPORTER_OTLP_ENDPOINT),
    openaiTracing: Boolean(config.OPENAI_API_KEY && config.OPENAI_TRACING),
  });
});

function toSpan(row: typeof schema.spans.$inferSelect): SpanRecord {
  return {
    spanId: row.spanId,
    traceId: row.traceId,
    parentId: row.parentId,
    kind: row.kind,
    name: row.name,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    error: row.error ?? undefined,
    data: (row.data as Record<string, unknown>) ?? undefined,
  };
}

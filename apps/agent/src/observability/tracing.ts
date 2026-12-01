// OBSERVABILITY: see what the agent did, how long each step took and what it cost.
//
// The SDK already records a TRACE for every run. A trace is a tree of SPANS:
//   agent span "assistant"
//     ├─ response span   (one model call: tokens, latency)
//     ├─ function span   (one tool call: input, output, error)
//     ├─ guardrail span  (did it trip?)
//     └─ agent span "researcher" (a sub-agent, with its own children)
//
// A "trace processor" receives every span as it ends. This one:
//   1. saves it in Postgres  -> the dashboard's Traces page
//   2. streams it to the run -> the live Trace tab while the agent works
//   3. optionally sends it to an OpenTelemetry backend (otel.ts)

import {
  addTraceProcessor,
  setTraceProcessors,
  type Span,
  type Trace,
  type TracingProcessor,
} from "@openai/agents";
import type { SpanRecord } from "@adk/shared";
import { config } from "../config";
import { db, schema } from "../db/client";
import { emit } from "../runs/store";
import { otelExporter } from "./otel";

const MAX_TEXT = 4000; // keep big tool outputs from bloating the database

class DatabaseTraceProcessor implements TracingProcessor {
  async onTraceStart(_trace: Trace) {}
  async onTraceEnd(_trace: Trace) {}
  async onSpanStart(_span: Span<any>) {}

  async onSpanEnd(span: Span<any>) {
    const record = toRecord(span);
    const runId = (span.traceMetadata?.runId as string | undefined) ?? null;

    if (runId) emit(runId, { type: "span.ended", span: record });
    otelExporter?.add(record, runId);

    await db
      .insert(schema.spans)
      .values({ ...record, runId, error: record.error ?? null, data: record.data ?? null })
      .onConflictDoNothing()
      .catch((error) => console.error("[tracing]", error));
  }

  async shutdown() {
    await otelExporter?.flush();
  }
  async forceFlush() {
    await otelExporter?.flush();
  }
}

export function setupTracing() {
  const processor = new DatabaseTraceProcessor();
  // Keep the SDK's default exporter (platform.openai.com/traces) only when we have a key and want it.
  if (config.OPENAI_API_KEY && config.OPENAI_TRACING) addTraceProcessor(processor);
  else setTraceProcessors([processor]);
}

function toRecord(span: Span<any>): SpanRecord {
  const data = span.spanData as Record<string, any>;
  const startedAt = Date.parse(span.startedAt ?? "") || Date.now();
  const endedAt = Date.parse(span.endedAt ?? "") || Date.now();
  return {
    spanId: span.spanId,
    traceId: span.traceId,
    parentId: span.parentId,
    kind: data.type,
    name: spanName(data),
    startedAt,
    endedAt,
    error: span.error?.message,
    data: spanDetails(data),
  };
}

function spanName(data: Record<string, any>): string {
  switch (data.type) {
    case "response":
    case "generation":
      return data._response?.model ?? data.model ?? "model call";
    case "handoff":
      return `${data.from_agent ?? "?"} → ${data.to_agent ?? "?"}`;
    case "turn":
      return `${data.agent_name} turn ${data.turn}`;
    case "mcp_tools":
      return `list tools: ${data.server ?? "mcp"}`;
    default:
      return data.name ?? data.type;
  }
}

// Only the fields worth showing, cut to a sane size.
function spanDetails(data: Record<string, any>): Record<string, unknown> {
  switch (data.type) {
    case "agent":
      return { tools: data.tools, handoffs: data.handoffs, output_type: data.output_type };
    case "function":
      return { input: clip(data.input), output: clip(data.output), mcp: data.mcp_data };
    case "response": {
      const usage = data._response?.usage;
      return {
        response_id: data.response_id,
        model: data._response?.model,
        input_tokens: usage?.input_tokens ?? usage?.inputTokens,
        output_tokens: usage?.output_tokens ?? usage?.outputTokens,
      };
    }
    case "generation":
      return { model: data.model, input_tokens: data.usage?.input_tokens, output_tokens: data.usage?.output_tokens };
    case "guardrail":
      return { triggered: data.triggered };
    case "handoff":
      return { from: data.from_agent, to: data.to_agent };
    case "mcp_tools":
      return { server: data.server, tools: data.result };
    case "turn":
    case "task":
      return { usage: data.usage };
    case "custom":
      return data.data ?? {};
    default:
      return {};
  }
}

function clip(value: unknown) {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}… (${text.length} chars)` : text;
}

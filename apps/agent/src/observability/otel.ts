// OPENTELEMETRY export (optional).
// OpenTelemetry (OTel) is the standard format for traces. Send your spans in that format and
// any OTel tool can show them: Jaeger (local, in docker-compose), Langfuse, Grafana Tempo, Arize Phoenix,
// Honeycomb, Datadog...
//
// Turn it on with OTEL_EXPORTER_OTLP_ENDPOINT, e.g. http://localhost:4318 for the Jaeger container
// (`docker compose --profile observability up -d`, then open http://localhost:16686).
//
// This is a tiny hand-written OTLP/HTTP JSON exporter, so you can read exactly what gets sent.
// For big production systems use the official @opentelemetry/* packages instead.

import type { SpanRecord } from "@adk/shared";
import { config } from "../config";

type OtlpSpan = Record<string, unknown>;

class OtlpExporter {
  private buffer: OtlpSpan[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private endpoint: string,
    private headers: Record<string, string>,
  ) {}

  add(span: SpanRecord, runId: string | null) {
    this.buffer.push(toOtlp(span, runId));
    if (this.buffer.length >= 100) void this.flush();
    else this.timer ??= setTimeout(() => void this.flush(), 2000);
  }

  async flush() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.buffer.length === 0) return;
    const spans = this.buffer.splice(0);
    const body = {
      resourceSpans: [
        {
          resource: { attributes: [attr("service.name", config.OTEL_SERVICE_NAME)] },
          scopeSpans: [{ scope: { name: "openai-agents" }, spans }],
        },
      ],
    };
    try {
      const response = await fetch(`${this.endpoint.replace(/\/$/, "")}/v1/traces`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...this.headers },
        body: JSON.stringify(body),
      });
      if (!response.ok) console.warn(`[otel] export failed: HTTP ${response.status}`);
    } catch (error) {
      console.warn("[otel] export failed:", error instanceof Error ? error.message : error);
    }
  }
}

// SDK ids look like trace_<32 hex> and span_<24 hex>; OTel wants 32 and 16 hex characters.
const traceHex = (id: string) => id.replace(/^trace_/, "").padStart(32, "0").slice(-32);
const spanHex = (id: string) => id.replace(/^span_/, "").padStart(16, "0").slice(-16);
const nanos = (ms: number) => (BigInt(ms) * 1_000_000n).toString();

function toOtlp(span: SpanRecord, runId: string | null): OtlpSpan {
  const data = span.data ?? {};
  const attributes = [attr("agent.span.kind", span.kind)];
  if (runId) attributes.push(attr("session.id", runId));
  // GenAI semantic conventions, so LLM-aware tools (Langfuse, Phoenix) understand the spans.
  if (span.kind === "response" || span.kind === "generation") {
    attributes.push(attr("gen_ai.operation.name", "chat"), attr("gen_ai.system", "openai"));
    if (data.model) attributes.push(attr("gen_ai.request.model", String(data.model)));
    if (data.input_tokens != null) attributes.push(attr("gen_ai.usage.input_tokens", Number(data.input_tokens)));
    if (data.output_tokens != null) attributes.push(attr("gen_ai.usage.output_tokens", Number(data.output_tokens)));
  }
  if (span.kind === "function") {
    attributes.push(attr("gen_ai.operation.name", "execute_tool"), attr("gen_ai.tool.name", span.name));
    if (data.input) attributes.push(attr("input.value", String(data.input)));
    if (data.output) attributes.push(attr("output.value", String(data.output)));
  }
  if (span.kind === "agent") attributes.push(attr("gen_ai.agent.name", span.name));

  return {
    traceId: traceHex(span.traceId),
    spanId: spanHex(span.spanId),
    parentSpanId: span.parentId ? spanHex(span.parentId) : undefined,
    name: `${span.kind} ${span.name}`,
    kind: 1, // INTERNAL
    startTimeUnixNano: nanos(span.startedAt),
    endTimeUnixNano: nanos(span.endedAt),
    attributes,
    status: span.error ? { code: 2, message: span.error } : { code: 1 },
  };
}

function attr(key: string, value: string | number) {
  return {
    key,
    value: typeof value === "number" ? (Number.isInteger(value) ? { intValue: value } : { doubleValue: value }) : { stringValue: value },
  };
}

function parseHeaders(raw?: string): Record<string, string> {
  if (!raw) return {};
  return Object.fromEntries(
    raw.split(",").map((pair) => {
      const index = pair.indexOf("=");
      return [pair.slice(0, index).trim(), pair.slice(index + 1).trim()];
    }),
  );
}

export const otelExporter = config.OTEL_EXPORTER_OTLP_ENDPOINT
  ? new OtlpExporter(config.OTEL_EXPORTER_OTLP_ENDPOINT, parseHeaders(config.OTEL_EXPORTER_OTLP_HEADERS))
  : null;

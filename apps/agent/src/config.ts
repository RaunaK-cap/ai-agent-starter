// All settings come from environment variables (the root .env file).
// zod checks them at startup, so a missing or wrong value fails loudly here
// instead of as a strange error in the middle of a run.

import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required (Docker: bun run db:up, or paste a Neon URL)"),

  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-5-mini"),
  // Cheaper model for side jobs: guardrail checks, eval judging.
  OPENAI_SMALL_MODEL: z.string().default("gpt-5-nano"),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),

  // Also send traces to platform.openai.com/traces (besides our own database).
  OPENAI_TRACING: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),

  // Optional OpenTelemetry export (Jaeger, Langfuse, Grafana Tempo, Phoenix...).
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(), // e.g. http://localhost:4318
  OTEL_EXPORTER_OTLP_HEADERS: z.string().optional(), // e.g. "Authorization=Basic abc,x-team=1"
  OTEL_SERVICE_NAME: z.string().default("adk-agent"),

  // Optional MCP servers, as JSON. See src/mcp/servers.ts.
  MCP_SERVERS: z.string().optional(),

  // Max agent turns (model calls) per message, a safety net against loops.
  MAX_TURNS: z.coerce.number().default(30),

  // Where the dashboard runs, for CORS.
  WEB_ORIGIN: z.string().default("*"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment variables:");
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  process.exit(1);
}

export const config = parsed.data;

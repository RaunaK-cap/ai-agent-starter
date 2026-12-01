// The backend's entry point: start-up order matters.
//   1. config.ts validates .env (fails fast)
//   2. tracing is set up before any agent runs
//   3. MCP servers connect
//   4. runs left "running" by a crash are marked failed
//   5. the HTTP server starts

import express from "express";
import cors from "cors";
import { config } from "./config";
import { sql } from "./db/client";
import { checkDatabase } from "./db/check";
import { setupTracing } from "./observability/tracing";
import { otelExporter } from "./observability/otel";
import { closeMcpServers, connectMcpServers } from "./mcp/servers";
import { failInterruptedRuns, flushed } from "./runs/store";
import { runsRouter } from "./routes/runs";
import { insightsRouter } from "./routes/insights";

await checkDatabase(); // clear message + exit if Postgres is down or not migrated
setupTracing();
await connectMcpServers();
await failInterruptedRuns();

const app = express();
app.use(cors({ origin: config.WEB_ORIGIN === "*" ? true : config.WEB_ORIGIN.split(",") }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", async (_req, res) => {
  try {
    await sql`select 1`;
    res.json({ ok: true, db: true, openai: Boolean(config.OPENAI_API_KEY) });
  } catch {
    res.status(503).json({ ok: false, db: false });
  }
});
app.use(runsRouter);
app.use(insightsRouter);

// Express 5 passes errors from async routes here.
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: error instanceof Error ? error.message : "Internal error" });
});

const server = app.listen(config.PORT, () => {
  console.log(`Agent backend on http://localhost:${config.PORT}`);
  if (!config.OPENAI_API_KEY) console.warn("OPENAI_API_KEY is not set: chats will fail until you add it to .env");
});

// Clean shutdown: stop taking requests, save pending events and spans, close connections.
async function shutdown() {
  server.close();
  await flushed();
  await otelExporter?.flush();
  await closeMcpServers();
  await sql.end({ timeout: 5 });
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

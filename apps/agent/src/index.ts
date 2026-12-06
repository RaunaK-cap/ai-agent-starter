// The backend's entry point: a small Express server with the chat API.

import express from "express";
import cors from "cors";
import { config } from "./config";
import { runsRouter } from "./routes/runs";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => res.json({ ok: true, openai: Boolean(config.OPENAI_API_KEY) }));
app.use(runsRouter);

// Express 5 sends errors from async routes here.
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ error: error instanceof Error ? error.message : "Internal error" });
});

app.listen(config.PORT, () => {
  console.log(`Agent backend on http://localhost:${config.PORT}`);
  if (!config.OPENAI_API_KEY) console.warn("OPENAI_API_KEY is not set: chats will fail until you add it to .env");
});

// The chat API the dashboard uses.
//   POST /runs                         start a chat          { question }
//   GET  /runs                         list chats
//   GET  /runs/:id                     one chat + all its events
//   GET  /runs/:id/stream              live events (SSE), replaying past ones first
//   POST /runs/:id/messages            follow-up message     { text }
//   POST /runs/:id/approvals/:id       answer an approval    { approved: true|false }
//   DELETE /runs/:id                   delete a chat and its memory

import { Router, type Request } from "express";
import { z } from "zod";
import type { StoredEvent } from "@adk/shared";
import { continueRun, startRun } from "../runs/execute";
import { deleteRun, getEvents, getRun, listRuns, subscribe } from "../runs/store";
import { resolveApproval } from "../runs/approvals";
import { openSse } from "./sse";

export const runsRouter = Router();

// No login in the template: the dashboard sends a random id saved in the browser.
// Swap this for your auth (Clerk, NextAuth, Supabase...) when you need real users.
const userIdOf = (req: Request) => String(req.header("x-user-id") ?? "local").slice(0, 100);

runsRouter.post("/runs", async (req, res) => {
  const body = z.object({ question: z.string().trim().min(1).max(20_000) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "question is required" });
  const runId = await startRun(body.data.question, userIdOf(req));
  res.status(201).json({ runId });
});

runsRouter.get("/runs", async (_req, res) => {
  res.json(await listRuns());
});

runsRouter.get("/runs/:id", async (req, res) => {
  const run = await getRun(req.params.id);
  if (!run) return res.status(404).json({ error: "run not found" });
  res.json({ ...run, events: await getEvents(run.id) });
});

runsRouter.get("/runs/:id/stream", async (req, res) => {
  const run = await getRun(req.params.id);
  if (!run) return res.status(404).json({ error: "run not found" });

  const after = Number(req.header("Last-Event-ID") ?? req.query.after ?? 0);
  const sse = openSse(req, res);

  // Listen first and hold live events in a buffer while the history loads,
  // then send history, then the buffer, skipping anything already sent. No gaps, no doubles.
  let lastSent = after;
  let buffer: StoredEvent[] | null = [];
  const send = (event: StoredEvent) => {
    if (event.seq <= lastSent) return;
    sse.send(event, event.seq);
    lastSent = event.seq;
  };
  const unsubscribe = subscribe(run.id, (event) => (buffer ? buffer.push(event) : send(event)));
  sse.onClose(unsubscribe);

  for (const event of await getEvents(run.id, after)) send(event);
  for (const event of buffer) send(event);
  buffer = null;
});

runsRouter.post("/runs/:id/messages", async (req, res) => {
  const body = z.object({ text: z.string().trim().min(1).max(20_000) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "text is required" });
  const error = await continueRun(req.params.id, body.data.text, userIdOf(req));
  if (error) return res.status(409).json({ error });
  res.status(202).json({ ok: true });
});

runsRouter.post("/runs/:id/approvals/:approvalId", (req, res) => {
  const ok = resolveApproval(req.params.id, req.params.approvalId, req.body?.approved === true);
  if (!ok) return res.status(404).json({ error: "no pending approval with that id" });
  res.json({ ok: true });
});

runsRouter.delete("/runs/:id", async (req, res) => {
  await deleteRun(req.params.id);
  res.json({ ok: true });
});

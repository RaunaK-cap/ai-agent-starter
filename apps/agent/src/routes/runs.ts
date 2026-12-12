// The chat API the dashboard uses.
//   POST   /runs                       start a chat          { question }
//   GET    /runs                       list chats
//   GET    /runs/:id                   one chat + all its events
//   GET    /runs/:id/stream            live events (SSE), replaying past ones first
//   POST   /runs/:id/messages          follow-up message     { text }
//   POST   /runs/:id/approvals/:id     answer an approval    { approved: true | false }
//   POST   /runs/:id/stop              stop the agent (also cancels a waiting approval)
//   POST   /runs/:id/retry             run the latest message again after it failed or was stopped
//   DELETE /runs/:id                   delete a chat

import { Router } from "express";
import { z } from "zod";
import { retryRun, sendMessage, startRun, stopRun } from "../runs/execute";
import { deleteRun, getEvents, getRun, listRuns, subscribe } from "../runs/store";
import { resolveApproval } from "../runs/approvals";
import { openSse } from "./sse";

export const runsRouter = Router();

runsRouter.post("/runs", (req, res) => {
  const body = z.object({ question: z.string().trim().min(1).max(20_000) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "question is required" });
  res.status(201).json({ runId: startRun(body.data.question) });
});

runsRouter.get("/runs", (_req, res) => {
  res.json(listRuns());
});

runsRouter.get("/runs/:id", (req, res) => {
  const run = getRun(req.params.id);
  if (!run) return res.status(404).json({ error: "chat not found" });
  res.json({ id: run.id, question: run.question, status: run.status, createdAt: run.createdAt, events: run.events });
});

runsRouter.get("/runs/:id/stream", (req, res) => {
  const run = getRun(req.params.id);
  if (!run) return res.status(404).json({ error: "chat not found" });

  // After a reconnect the browser tells us the last event it got, so we only send newer ones.
  const after = Number(req.header("Last-Event-ID") ?? req.query.after ?? 0);
  const sse = openSse(req, res);

  // Both lines run synchronously, so no event can slip in between them.
  for (const event of getEvents(run.id, after)) sse.send(event, event.seq);
  const unsubscribe = subscribe(run.id, (event) => sse.send(event, event.seq));
  sse.onClose(unsubscribe);
});

runsRouter.post("/runs/:id/messages", (req, res) => {
  const body = z.object({ text: z.string().trim().min(1).max(20_000) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "text is required" });
  const error = sendMessage(req.params.id, body.data.text);
  if (error) return res.status(409).json({ error });
  res.status(202).json({ ok: true });
});

runsRouter.post("/runs/:id/stop", (req, res) => {
  if (!stopRun(req.params.id)) return res.status(409).json({ error: "the agent isn't working on this chat" });
  res.json({ ok: true });
});

runsRouter.post("/runs/:id/retry", (req, res) => {
  const error = retryRun(req.params.id);
  if (error) return res.status(409).json({ error });
  res.status(202).json({ ok: true });
});

runsRouter.post("/runs/:id/approvals/:approvalId", (req, res) => {
  const ok = resolveApproval(req.params.id, req.params.approvalId, req.body?.approved === true);
  if (!ok) return res.status(404).json({ error: "this approval is no longer waiting" });
  res.json({ ok: true });
});

runsRouter.delete("/runs/:id", (req, res) => {
  stopRun(req.params.id);
  deleteRun(req.params.id);
  res.json({ ok: true });
});

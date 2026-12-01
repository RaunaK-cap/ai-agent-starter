// Runs the agent for one message and streams everything it does to the dashboard.
//
// The flow of one message:
//   1. runner.run(agent, text, { stream: true, session })   <- session = short-term memory
//   2. for each streamed SDK event -> EventForwarder -> RunEvent -> saved + sent over SSE
//   3. if a tool needs approval, the SDK stops with `interruptions`:
//        ask the human -> approve/reject on the saved state -> run again from that state
//   4. done: emit run.finished with the final answer
//   Guardrail tripped / error -> run.finished with a clear message

import {
  InputGuardrailTripwireTriggered,
  MaxTurnsExceededError,
  OutputGuardrailTripwireTriggered,
  Runner,
  type StreamedRunResult,
} from "@openai/agents";
import type { RunEvent } from "@adk/shared";
import { config } from "../config";
import { buildTeam, ROOT_AGENT } from "../agents";
import { runConfig } from "../llm";
import { PostgresSession } from "../memory/session";
import { waitForApproval } from "./approvals";
import { createContext, type AgentContext } from "./context";
import { EventForwarder, parseJson } from "./events";
import { createRun, emit as storeEmit, getRun, loadSeq } from "./store";

const busy = new Set<string>(); // runs that are working right now

// First message of a new chat. Returns the run id at once; the work continues in the background.
export async function startRun(question: string, userId: string): Promise<string> {
  const runId = await createRun(question);
  storeEmit(runId, { type: "run.started", question });
  void executeTurn(runId, question, userId);
  return runId;
}

// A follow-up message in an existing chat. Returns an error message, or null when started.
export async function continueRun(runId: string, text: string, userId: string): Promise<string | null> {
  const run = await getRun(runId);
  if (!run) return "run not found";
  if (busy.has(runId)) return "the agent is still working on this chat";
  await loadSeq(runId);
  storeEmit(runId, { type: "user.message", text });
  storeEmit(runId, { type: "run.status", status: "running" });
  void executeTurn(runId, text, userId, run.usage);
  return null;
}

async function executeTurn(runId: string, text: string, userId: string, startUsage?: EventForwarder["usage"]) {
  busy.add(runId);
  const emit = (event: RunEvent) => storeEmit(runId, event);
  const context = createContext(runId, userId, emit);
  const forwarder = new EventForwarder(emit, ROOT_AGENT, startUsage);
  emit({ type: "agent.started", agent: ROOT_AGENT });

  try {
    const llm = runConfig();
    // groupId + traceMetadata link the SDK's trace to this chat (see observability/tracing.ts).
    const runner = new Runner({ ...llm, workflowName: "chat", groupId: runId, traceMetadata: { runId } });
    const agent = buildTeam((name, event) => forwarder.forward(name, event), llm);
    const session = new PostgresSession(runId);
    const options = { stream: true as const, context, session, maxTurns: config.MAX_TURNS };

    let result = await runner.run(agent, text, options);
    await consume(result, forwarder);

    // Human in the loop: the SDK paused because a tool needs approval.
    while (result.interruptions.length > 0) {
      emit({ type: "run.status", status: "waiting_approval" });
      for (const item of result.interruptions) {
        const raw = item.rawItem as any;
        const approvalId: string = raw.callId ?? raw.id ?? crypto.randomUUID();
        emit({
          type: "approval.needed",
          approvalId,
          agent: item.agent.name,
          tool: item.name ?? raw.name ?? "unknown",
          input: parseJson(raw.arguments),
        });
        const approved = await waitForApproval(runId, approvalId);
        emit({ type: "approval.resolved", approvalId, approved });
        if (approved) result.state.approve(item);
        else result.state.reject(item); // the model is told the human said no
      }
      emit({ type: "run.status", status: "running" });
      result = await runner.run(agent, result.state, options); // continue exactly where it stopped
      await consume(result, forwarder);
    }

    const summary = typeof result.finalOutput === "string" ? result.finalOutput : JSON.stringify(result.finalOutput);
    emit({ type: "agent.finished", agent: forwarder.currentAgent, output: summary });
    emit({ type: "run.finished", status: "done", summary });
  } catch (error) {
    emit({ type: "agent.finished", agent: forwarder.currentAgent });
    if (error instanceof InputGuardrailTripwireTriggered) {
      emit({ type: "run.finished", status: "done", summary: "Sorry, I can't help with that request." });
    } else if (error instanceof OutputGuardrailTripwireTriggered) {
      emit({ type: "run.finished", status: "done", summary: "I wrote an answer, but a safety check blocked it." });
    } else if (error instanceof MaxTurnsExceededError) {
      emit({ type: "run.finished", status: "failed", error: `Stopped after ${config.MAX_TURNS} steps (MAX_TURNS).` });
    } else {
      console.error(`[run ${runId}]`, error);
      emit({ type: "run.finished", status: "failed", error: error instanceof Error ? error.message : String(error) });
    }
  } finally {
    busy.delete(runId);
  }
}

async function consume(result: StreamedRunResult<AgentContext, any>, forwarder: EventForwarder) {
  for await (const event of result) forwarder.top(event);
  await result.completed;
}

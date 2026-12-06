// Runs the agent for one message and streams everything it does to the dashboard.
//
// The flow of one message:
//   1. run(agent, history + new message, { stream: true })
//   2. each streamed SDK event -> forwardEvent -> RunEvent -> sent to the dashboard
//   3. if a tool needs approval, the SDK stops with `interruptions`:
//        ask the human -> approve/reject -> run again from the saved state
//   4. done: save the conversation history and send run.finished
//   A guardrail trips or something fails -> run.finished with a clear message

import {
  InputGuardrailTripwireTriggered,
  MaxTurnsExceededError,
  OutputGuardrailTripwireTriggered,
  Runner,
  type AgentInputItem,
  type StreamedRunResult,
} from "@openai/agents";
import type { RunEvent } from "@adk/shared";
import { assistant } from "../agents/assistant";
import { config } from "../config";
import { runConfig } from "../llm";
import { waitForApproval } from "./approvals";
import type { AgentContext } from "./context";
import { forwardEvent, parseJson } from "./events";
import { createRun, emit as storeEmit, getRun, saveHistory } from "./store";

const busy = new Set<string>(); // chats where the agent is working right now

// First message of a new chat. Returns the id at once; the agent keeps working in the background.
export function startRun(question: string): string {
  const runId = createRun(question);
  storeEmit(runId, { type: "run.started", question });
  void executeTurn(runId, question);
  return runId;
}

// A follow-up message in an existing chat. Returns an error message, or null when started.
export function continueRun(runId: string, text: string): string | null {
  if (!getRun(runId)) return "chat not found (the server may have restarted)";
  if (busy.has(runId)) return "the agent is still working on this chat";
  storeEmit(runId, { type: "user.message", text });
  storeEmit(runId, { type: "run.status", status: "running" });
  void executeTurn(runId, text);
  return null;
}

async function executeTurn(runId: string, text: string) {
  busy.add(runId);
  const emit = (event: RunEvent) => storeEmit(runId, event);
  const context: AgentContext = { runId, emit };
  const agent = assistant.name;
  emit({ type: "agent.started", agent });

  try {
    const runner = new Runner(runConfig());
    const options = { stream: true as const, context, maxTurns: config.MAX_TURNS };

    // The model remembers nothing between calls, so we send the whole conversation every time.
    const input: AgentInputItem[] = [...(getRun(runId)?.history ?? []), { role: "user", content: text }];

    let result = await runner.run(assistant, input, options);
    await consume(result, agent, emit);

    // Human in the loop: the SDK paused because a tool needs approval.
    while (result.interruptions.length > 0) {
      emit({ type: "run.status", status: "waiting_approval" });
      for (const item of result.interruptions) {
        const raw = item.rawItem as { callId?: string; id?: string; name?: string; arguments?: string };
        const approvalId = raw.callId ?? raw.id ?? crypto.randomUUID();
        emit({ type: "approval.needed", approvalId, agent, tool: item.name ?? raw.name ?? "unknown", input: parseJson(raw.arguments) });

        const approved = await waitForApproval(runId, approvalId); // waits for the button click
        emit({ type: "approval.resolved", approvalId, approved });
        if (approved) result.state.approve(item);
        else result.state.reject(item); // the model is told the human said no
      }
      emit({ type: "run.status", status: "running" });
      result = await runner.run(assistant, result.state, options); // continue exactly where it stopped
      await consume(result, agent, emit);
    }

    saveHistory(runId, result.history); // so the next message remembers this one
    const summary = typeof result.finalOutput === "string" ? result.finalOutput : JSON.stringify(result.finalOutput);
    emit({ type: "agent.finished", agent });
    emit({ type: "run.finished", status: "done", summary });
  } catch (error) {
    emit({ type: "agent.finished", agent });
    if (error instanceof InputGuardrailTripwireTriggered) {
      emit({ type: "run.finished", status: "done", summary: "Sorry, I can't help with that request." });
    } else if (error instanceof OutputGuardrailTripwireTriggered) {
      emit({ type: "run.finished", status: "done", summary: "I wrote an answer, but a safety check blocked it." });
    } else if (error instanceof MaxTurnsExceededError) {
      emit({ type: "run.finished", status: "failed", error: `Stopped after ${config.MAX_TURNS} steps (MAX_TURNS).` });
    } else {
      console.error(`[chat ${runId}]`, error);
      emit({ type: "run.finished", status: "failed", error: error instanceof Error ? error.message : String(error) });
    }
  } finally {
    busy.delete(runId);
  }
}

// Reads the stream to the end, forwarding each event to the dashboard.
async function consume(result: StreamedRunResult<AgentContext, any>, agent: string, emit: (event: RunEvent) => void) {
  for await (const event of result) forwardEvent(agent, event, emit);
  await result.completed;
}

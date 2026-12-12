// Runs the agent for one message and streams everything it does to the dashboard.
//
// The flow of one message (a "turn"):
//   1. run(agent, history + new message, { stream: true, signal })
//   2. each streamed SDK event -> forwardEvent -> RunEvent -> sent to the dashboard
//   3. if a tool needs approval, the SDK stops with `interruptions`:
//        ask the human -> approve/reject -> run again from the saved state
//   4. done: save the conversation history and send run.finished
//   Stop pressed, a guardrail trips or something fails -> run.finished with a clear status
//
// Each turn gets ONE AbortController. Stop aborts it, which cancels the model call,
// any tool's fetch, and a pending approval, all at once.

import {
  InputGuardrailTripwireTriggered,
  OutputGuardrailTripwireTriggered,
  Runner,
  type AgentInputItem,
  type StreamedRunResult,
} from "@openai/agents";
import type { RunEvent, StoredEvent } from "@adk/shared";
import { assistant } from "../agents/assistant";
import { config } from "../config";
import { runConfig } from "../llm";
import { waitForApproval } from "./approvals";
import type { AgentContext } from "./context";
import { friendlyError } from "./errors";
import { forwardEvent, parseJson } from "./events";
import { createRun, emit as storeEmit, getRun, saveHistory } from "./store";

const active = new Map<string, AbortController>(); // chats where the agent is working right now

// First message of a new chat. Returns the id at once; the agent keeps working in the background.
export function startRun(question: string): string {
  const runId = createRun(question);
  storeEmit(runId, { type: "run.started", question });
  startTurn(runId, question);
  return runId;
}

// A follow-up message in an existing chat. Returns an error message, or null when started.
export function sendMessage(runId: string, text: string): string | null {
  if (!getRun(runId)) return "chat not found (the server may have restarted)";
  if (active.has(runId)) return "the agent is still working on this chat";
  storeEmit(runId, { type: "user.message", text });
  startTurn(runId, text);
  return null;
}

// Runs the latest message again after it failed or was stopped.
export function retryRun(runId: string): string | null {
  const run = getRun(runId);
  if (!run) return "chat not found (the server may have restarted)";
  if (active.has(runId)) return "the agent is still working on this chat";
  if (run.status !== "failed" && run.status !== "stopped") return "only a failed or stopped message can be retried";
  startTurn(runId, lastPrompt(run.events));
  return null;
}

// The Stop button. Returns false if the agent wasn't working on this chat.
export function stopRun(runId: string): boolean {
  const controller = active.get(runId);
  controller?.abort();
  return Boolean(controller);
}

function startTurn(runId: string, text: string) {
  const controller = new AbortController();
  active.set(runId, controller);
  storeEmit(runId, { type: "run.status", status: "running" });
  storeEmit(runId, { type: "agent.started", agent: assistant.name });

  void executeTurn(runId, text, controller.signal).then((finished) => {
    active.delete(runId); // before run.finished, so the dashboard can send again right away
    storeEmit(runId, { type: "agent.finished", agent: assistant.name });
    storeEmit(runId, finished);
  });
}

type Finished = Extract<RunEvent, { type: "run.finished" }>;

// Runs one turn and returns how it ended. Never throws.
async function executeTurn(runId: string, text: string, signal: AbortSignal): Promise<Finished> {
  const emit = (event: RunEvent) => storeEmit(runId, event);
  const context: AgentContext = { runId, emit };
  const agent = assistant.name;

  try {
    const runner = new Runner(runConfig());
    const options = { stream: true as const, context, maxTurns: config.MAX_TURNS, signal };

    // The model remembers nothing between calls, so we send the whole conversation every time.
    const input: AgentInputItem[] = [...(getRun(runId)?.history ?? []), { role: "user", content: text }];

    let result = await runner.run(assistant, input, options);
    await consume(result, agent, emit, signal);

    // Human in the loop: the SDK paused because a tool needs approval.
    while (result.interruptions.length > 0) {
      emit({ type: "run.status", status: "waiting_approval" });
      for (const item of result.interruptions) {
        const raw = item.rawItem as { callId?: string; id?: string; name?: string; arguments?: string };
        const approvalId = raw.callId ?? raw.id ?? crypto.randomUUID();
        emit({ type: "approval.needed", approvalId, agent, tool: item.name ?? raw.name ?? "unknown", input: parseJson(raw.arguments) });

        const approved = await waitForApproval(runId, approvalId, signal); // waits for the button click (or Stop)
        emit({ type: "approval.resolved", approvalId, approved });
        if (approved) result.state.approve(item);
        else result.state.reject(item); // the model is told the human said no
      }
      emit({ type: "run.status", status: "running" });
      result = await runner.run(assistant, result.state, options); // continue exactly where it stopped
      await consume(result, agent, emit, signal);
    }

    saveHistory(runId, result.history); // so the next message remembers this one
    const summary = typeof result.finalOutput === "string" ? result.finalOutput : JSON.stringify(result.finalOutput);
    return { type: "run.finished", status: "done", summary };
  } catch (error) {
    if (signal.aborted) return { type: "run.finished", status: "stopped" };
    if (error instanceof InputGuardrailTripwireTriggered) {
      return { type: "run.finished", status: "done", summary: "Sorry, I can't help with that request." };
    }
    if (error instanceof OutputGuardrailTripwireTriggered) {
      return { type: "run.finished", status: "done", summary: "I wrote an answer, but a safety check blocked it." };
    }
    console.error(`[chat ${runId}]`, error);
    return { type: "run.finished", status: "failed", error: friendlyError(error) };
  }
}

// Reads the stream to the end, forwarding each event to the dashboard.
async function consume(result: StreamedRunResult<AgentContext, any>, agent: string, emit: (event: RunEvent) => void, signal: AbortSignal) {
  for await (const event of result) forwardEvent(agent, event, emit);
  await result.completed;
  signal.throwIfAborted(); // Stop ends the stream early: treat that as stopped, not as done
}

// The text of the newest user message in a chat.
function lastPrompt(events: StoredEvent[]): string {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.type === "user.message") return event.text;
    if (event.type === "run.started") return event.question;
  }
  return "";
}

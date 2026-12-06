// Translates the SDK's stream into our simple RunEvents for the dashboard.
//
// While the agent runs, the SDK streams events like:
//   raw_model_stream_event -> the model writing, token by token (we forward the text)
//   run_item_stream_event  -> a finished step: "tool_called", "tool_output", ...
// We keep only what the dashboard needs and ignore the rest.

import type { RunStreamEvent } from "@openai/agents";
import type { RunEvent } from "@adk/shared";

export function forwardEvent(agent: string, event: RunStreamEvent, emit: (event: RunEvent) => void) {
  if (event.type === "raw_model_stream_event") {
    const data = event.data as { type: string; delta?: string };
    if (data.type === "output_text_delta" && data.delta) emit({ type: "agent.text", agent, delta: data.delta });
    return;
  }
  if (event.type !== "run_item_stream_event") return;

  // The SDK's item types are very general, so we read the few fields we need loosely.
  const item = event.item as { rawItem?: any; output?: unknown };
  const raw = item.rawItem ?? {};
  const callId: string = raw.callId ?? raw.id ?? "";
  const tool: string = raw.name ?? "unknown";

  if (event.name === "tool_called") {
    emit({ type: "tool.called", agent, callId, tool, input: parseJson(raw.arguments) });
  }

  if (event.name === "tool_output") {
    const output = parseJson(item.output);
    // Our tools return { error } when they fail (see tools/helpers.ts).
    const ok = !(output && typeof output === "object" && "error" in output);
    emit({ type: "tool.result", agent, callId, tool, output, ok });
  }
}

export function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

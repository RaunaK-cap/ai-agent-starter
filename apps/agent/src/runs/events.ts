// Translates the SDK's stream into our simple RunEvents for the dashboard.
//
// The SDK streams three kinds of events:
//   raw_model_stream_event     -> tokens as the model writes them (we forward text deltas + usage)
//   run_item_stream_event      -> finished steps: tool called, tool output, handoff, message...
//   agent_updated_stream_event -> the active agent changed (after a handoff)
//
// Sub-agents used as tools run their own stream; agents/index.ts forwards those here too.

import type { RunStreamEvent } from "@openai/agents";
import type { RunEvent, Usage } from "@adk/shared";
import { EMPTY_USAGE } from "@adk/shared";
import { costUsd, MODEL } from "../llm";
import { isSubAgentTool } from "../agents";

export class EventForwarder {
  usage: Usage;
  private current: string; // the agent that is speaking at the top level right now

  constructor(
    private emit: (event: RunEvent) => void,
    rootAgent: string,
    startUsage: Usage = EMPTY_USAGE,
  ) {
    this.current = rootAgent;
    this.usage = { ...startUsage };
  }

  // Top-level events: the speaker is whoever is active (it changes on handoff).
  top(event: RunStreamEvent) {
    if (event.type === "agent_updated_stream_event") {
      const next = event.agent.name;
      if (next !== this.current) {
        this.emit({ type: "agent.handoff", from: this.current, to: next });
        this.emit({ type: "agent.finished", agent: this.current });
        this.emit({ type: "agent.started", agent: next, parent: undefined, task: `Handed over by ${this.current}` });
        this.current = next;
      }
      return;
    }
    this.forward(this.current, event);
  }

  get currentAgent() {
    return this.current;
  }

  // Events from any agent, top-level or nested.
  forward(agent: string, event: RunStreamEvent) {
    if (event.type === "raw_model_stream_event") {
      const data = event.data as any;
      if (data.type === "output_text_delta") this.emit({ type: "agent.text", agent, delta: data.delta });
      if (data.type === "response_done") this.addUsage(data.response?.usage);
      return;
    }
    if (event.type !== "run_item_stream_event") return;
    const item = event.item as any;
    const raw = item.rawItem ?? {};

    if (event.name === "tool_called") {
      const tool: string = raw.name ?? raw.type ?? "unknown";
      if (isSubAgentTool(tool)) {
        // Calling a sub-agent shows up as that agent starting, not as a plain tool call.
        this.emit({ type: "agent.started", agent: tool, parent: agent, task: parseJson(raw.arguments)?.input });
        return;
      }
      this.emit({ type: "tool.called", agent, callId: raw.callId ?? raw.id ?? "", tool, input: parseJson(raw.arguments) });
    }

    if (event.name === "tool_output") {
      const tool: string = raw.name ?? item.agent?.name ?? "unknown";
      const output = typeof item.output === "string" ? parseJson(item.output) : item.output;
      if (isSubAgentTool(tool)) {
        this.emit({ type: "agent.finished", agent: tool, output: String(item.output ?? "") });
        return;
      }
      const ok = !(output && typeof output === "object" && "error" in output);
      this.emit({ type: "tool.result", agent, callId: raw.callId ?? raw.id ?? "", tool, output, ok });
    }
  }

  private addUsage(usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number }) {
    if (!usage) return;
    const input = usage.inputTokens ?? 0;
    const output = usage.outputTokens ?? 0;
    this.usage = {
      requests: this.usage.requests + 1,
      inputTokens: this.usage.inputTokens + input,
      outputTokens: this.usage.outputTokens + output,
      totalTokens: this.usage.totalTokens + (usage.totalTokens ?? input + output),
      costUsd: this.usage.costUsd + costUsd(MODEL, input, output),
    };
    this.emit({ type: "usage.updated", usage: this.usage });
  }
}

export function parseJson(value: unknown): any {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

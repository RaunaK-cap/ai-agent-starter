// Mock mode: a fake model that follows a tiny script, so the app demos with no API key.
//
// It reads your last message and calls every tool whose `mock.when` matches it
// (see `mock` in tools/helpers.ts). Once the tools are done it writes a short scripted reply.
// Everything around it is the real SDK: runner, streaming, guardrails and approvals.

import { Usage, type AgentInputItem, type Model, type ModelProvider, type ModelRequest, type ModelResponse, type protocol } from "@openai/agents";
import { toolMocks } from "../tools/helpers";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const id = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;

const NOTE = "_Mock mode: scripted reply with sample data. Add `OPENAI_API_KEY` to `.env` for real answers._";

class MockModel implements Model {
  async getResponse(request: ModelRequest): Promise<ModelResponse> {
    return { usage: new Usage(), output: decide(request) };
  }

  async *getStreamedResponse(request: ModelRequest): AsyncIterable<protocol.StreamEvent> {
    const output = decide(request);
    yield { type: "response_started" };
    await sleep(500); // "thinking"

    // Stream the reply word by word, like a real model.
    for (const item of output) {
      if (item.type !== "message" || item.role !== "assistant") continue;
      for (const part of item.content) {
        if (part.type !== "output_text") continue;
        for (const word of part.text.split(/(?<= )/)) {
          if (request.signal?.aborted) return;
          yield { type: "output_text_delta", delta: word };
          await sleep(20);
        }
      }
    }
    yield { type: "response_done", response: { id: id("resp"), usage: { requests: 1, inputTokens: 0, outputTokens: 0, totalTokens: 0 }, output } };
  }
}

export const mockProvider: ModelProvider = { getModel: () => new MockModel() };

// The whole "brain": tool results came back -> reply. Otherwise call the matching tools, or explain.
function decide(request: ModelRequest): protocol.OutputModelItem[] {
  const items: AgentInputItem[] = typeof request.input === "string" ? [{ role: "user", content: request.input }] : request.input;
  const lastUser = items.findLastIndex((item) => "role" in item && item.role === "user");
  const message = textOf(items[lastUser]);
  const results = items.slice(lastUser + 1).filter((item) => item.type === "function_call_result");

  if (results.length > 0) return [say(results.map(describeResult).join("\n\n") + "\n\n" + NOTE)];

  const calls = request.tools.flatMap((tool) => {
    const mock = toolMocks.get(tool.name);
    if (!mock?.when.test(message)) return [];
    return [{ type: "function_call", id: id("fc"), callId: id("call"), name: tool.name, status: "completed", arguments: JSON.stringify(mock.input(message)) } as const];
  });
  if (calls.length > 0) return calls;

  return [say(`I'm running in **mock mode**, so I only react to a few keywords. Try one of the suggestions on the home page.\n\n${NOTE}`)];
}

function describeResult(result: any): string {
  const name = `**${String(result.name).replaceAll("_", " ")}**`;
  const text = typeof result.output === "string" ? result.output : (result.output?.text ?? JSON.stringify(result.output));
  if (text.includes("not approved")) return `You rejected ${name}, so I didn't run it.`;
  const error = text.match(/"error":\s*"([^"]*)"/)?.[1];
  if (error) return `${name} didn't work: ${error}`;
  return `Here is the ${name} result. The details are in the card above.`;
}

function say(text: string): protocol.OutputModelItem {
  return { type: "message", id: id("msg"), role: "assistant", status: "completed", content: [{ type: "output_text", text }] };
}

function textOf(item: any): string {
  if (!item) return "";
  if (typeof item.content === "string") return item.content;
  return (item.content ?? []).map((part: any) => part.text ?? "").join(" ");
}

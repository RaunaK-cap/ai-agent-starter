// A HANDOFF target ("handoffs" pattern).
// Unlike a sub-agent tool, a handoff gives the whole conversation to this agent:
// from then on IT talks to the user directly, until the chat ends.
// Use handoffs for "transfer to a specialist", and agents-as-tools for "ask a helper and come back".

import { Agent } from "@openai/agents";
import type { AgentContext } from "../runs/context";
import { writerTools } from "../tools";
import { STYLE } from "./style";

export const writer = new Agent<AgentContext>({
  name: "writer",
  handoffDescription: "Takes over when the user wants a long, polished document: a blog post, README, report, email draft or pitch.",
  instructions: `You are a skilled writer. The conversation was handed to you to produce a polished document.
Use the conversation so far for the facts. Write the full document in Markdown with a clear title and sections.
Ask one short question only if something essential is missing.` + STYLE,
  tools: writerTools,
});

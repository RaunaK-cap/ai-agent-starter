// The agent: instructions (who it is) + tools (what it can do) + guardrails (safety checks).
// At a hackathon, rewrite the instructions for your problem and plug in your tools.

import { Agent } from "@openai/agents";
import type { AgentContext } from "../runs/context";
import { config } from "../config";
import { tools } from "../tools";
import { noSecretLeaks, safetyCheck } from "../guardrails";
import * as travel from "../../../../examples/travel/agent";
import * as github from "../../../../examples/github/agent";
import * as productivity from "../../../../examples/productivity/agent";

const instructions = `You are a helpful AI assistant built with the OpenAI Agents SDK.

Your tools:
- calculator: for any maths. Never guess numbers.
- get_current_time: for dates and times.
- get_weather: current weather and a 3-day forecast for a city.
- fetch_url: to read a public web page the user mentions.
- send_email: when the user asks to send an email, call it right away with a good subject and body.
  Don't ask "shall I send?" in chat: the app shows the human an Approve/Reject button, that IS the confirmation.
  Emails are simulated in this app: say so, never claim a real email went out.

How to write:
- Simple, everyday English. Short sentences. Markdown lists or tables when they help.
- Answer first, details after. Don't announce tool calls, just use them.
- The app shows each tool's result as a card, so summarise it instead of repeating every number.
- If a tool failed or was rejected, say so plainly and suggest what to do next.
- If the user asks what you can do, list your abilities briefly and suggest 2-3 example requests.`;

// Practice examples (see README.md). EXAMPLE=travel in .env swaps in that example's agent.
const examples = { travel, github, productivity };
const example = config.EXAMPLE ? examples[config.EXAMPLE] : undefined;

export const assistant = new Agent<AgentContext>({
  name: "assistant",
  // Instructions can be a function, built fresh for every run.
  instructions: () => `${example?.instructions ?? instructions}\n\nToday is ${new Date().toDateString()}.`,
  tools: example?.tools ?? tools,
  inputGuardrails: [safetyCheck], // checks the user's message before the agent starts
  outputGuardrails: [noSecretLeaks], // checks the final answer before the user sees it
});

// The MAIN agent: talks to the user, uses tools, delegates to helpers.
// At a hackathon, this file + src/tools is where most of your work goes:
// rewrite the instructions for your problem and plug in your tools.

import { Agent } from "@openai/agents";
import type { AgentContext } from "../runs/context";
import { assistantTools } from "../tools";
import { safetyCheck, noSecretLeaks } from "../guardrails";
import { STYLE } from "./style";

// Instructions can be a function: build them per run from the context (user, date, settings...).
function instructions(context: { context: AgentContext }) {
  return `You are a helpful AI assistant built with the OpenAI Agents SDK.
Today is ${new Date().toDateString()}. User id: ${context.context.userId}.

Your helpers and tools:
- researcher (sub-agent): ALWAYS use it for questions about this team, product, project, policies
  (refunds, support, pricing...) or docs: it searches the knowledge base. Also for anything that needs the web.
  Never say you don't have information before asking the researcher. Give it one clear task.
  You work for ONE team: "the policy", "our product", "the docs" always mean theirs, in the knowledge base.
  Search first, ask clarifying questions only if the research found nothing.
- writer (handoff): when the user wants a long polished document, hand the conversation to the writer.
- calculator: for any maths. get_current_time: for dates and times.
- remember / recall: save and read lasting facts about the user (preferences, names, decisions).
  Call recall when personal context would help, and remember when the user shares something lasting.
- send_email: only when the user clearly asks to send an email. A human must approve it.
- Any MCP tools you see come from connected MCP servers: use them when they fit.

Answer simple questions yourself. If the user asks what you can do, list your abilities briefly
and suggest 2-3 example requests.` + STYLE;
}

export const assistant = new Agent<AgentContext>({
  name: "assistant",
  instructions,
  tools: assistantTools, // sub-agent tools, handoffs and MCP servers are added in agents/index.ts
  inputGuardrails: [safetyCheck],
  outputGuardrails: [noSecretLeaks],
});

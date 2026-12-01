// OUTPUT guardrail: checks the agent's FINAL answer before the user gets it.
// This one is plain code (no model call): it blocks answers that leak secrets.

import type { OutputGuardrail } from "@openai/agents";
import type { AgentContext } from "../runs/context";

export const SECRET_PATTERNS: [string, RegExp][] = [
  ["OpenAI key", /sk-(proj-)?[A-Za-z0-9_-]{20,}/],
  ["AWS key", /AKIA[0-9A-Z]{16}/],
  ["GitHub token", /gh[pousr]_[A-Za-z0-9]{30,}/],
  ["private key", /-----BEGIN (RSA |EC )?PRIVATE KEY-----/],
  ["credit card", /\b(?:\d[ -]?){15,16}\b/],
];

export const noSecretLeaks: OutputGuardrail<any, AgentContext> = {
  name: "no_secret_leaks",
  execute: async ({ agentOutput, context }) => {
    const text = typeof agentOutput === "string" ? agentOutput : JSON.stringify(agentOutput);
    const found = SECRET_PATTERNS.find(([, pattern]) => pattern.test(text));
    if (found) {
      context.context.emit({
        type: "guardrail.tripped",
        guardrail: "no_secret_leaks",
        stage: "output",
        message: `The answer contained what looks like a ${found[0]}, so it was blocked.`,
      });
    }
    return { tripwireTriggered: Boolean(found), outputInfo: { found: found?.[0] } };
  },
};

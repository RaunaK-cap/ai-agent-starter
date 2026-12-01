// TOOL guardrails: run right before (input) or right after (output) ONE tool.
// Instead of stopping the whole run, they can `rejectContent`: the tool is skipped
// and the model gets your message as the result, so it can try something else.

import { defineToolInputGuardrail, defineToolOutputGuardrail, ToolGuardrailFunctionOutputFactory } from "@openai/agents";
import type { AgentContext } from "../runs/context";
import { SECRET_PATTERNS } from "./output";

// Stops fetch_url from reaching localhost, cloud metadata or private networks (SSRF).
export const blockPrivateUrls = defineToolInputGuardrail<AgentContext>({
  name: "block_private_urls",
  run: async ({ toolCall, context }) => {
    let host = "";
    try {
      host = new URL(JSON.parse(toolCall.arguments).url).hostname;
    } catch {
      return ToolGuardrailFunctionOutputFactory.rejectContent("That is not a valid URL.");
    }
    const isPrivate =
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?$)/.test(host);
    if (!isPrivate) return ToolGuardrailFunctionOutputFactory.allow();

    const message = `Blocked: ${host} is a private address.`;
    context.context.emit({ type: "guardrail.tripped", guardrail: "block_private_urls", stage: "tool", message });
    return ToolGuardrailFunctionOutputFactory.rejectContent(message);
  },
});

// Hides secrets that show up inside a tool result, before the model ever reads them.
export const redactSecretsInOutput = defineToolOutputGuardrail<AgentContext>({
  name: "redact_secrets",
  run: async ({ output, context }) => {
    const text = typeof output === "string" ? output : JSON.stringify(output);
    const found = SECRET_PATTERNS.find(([, pattern]) => pattern.test(text));
    if (!found) return ToolGuardrailFunctionOutputFactory.allow();

    const message = `The page contained a ${found[0]}; the result was withheld.`;
    context.context.emit({ type: "guardrail.tripped", guardrail: "redact_secrets", stage: "tool", message });
    return ToolGuardrailFunctionOutputFactory.rejectContent(message);
  },
});

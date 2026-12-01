// Which model the agents use, and what it costs.

import { OpenAIProvider, type RunConfig } from "@openai/agents";
import { config } from "./config";

export const MODEL = config.OPENAI_MODEL;
export const SMALL_MODEL = config.OPENAI_SMALL_MODEL;

export function requireApiKey(): string {
  if (!config.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is missing: add it to the root .env file");
  return config.OPENAI_API_KEY;
}

// Shared by the main agent and every sub-agent, so a whole chat uses one model setup.
// Want Claude, Gemini or a local model? Swap the provider here (the SDK has an AI SDK adapter),
// the rest of the code does not change.
export function runConfig(): Partial<RunConfig> {
  return {
    modelProvider: new OpenAIProvider({ apiKey: requireApiKey() }),
    model: MODEL,
    modelSettings: { reasoning: { effort: "low" } }, // less thinking = faster and cheaper
  };
}

// USD per 1M tokens: [input, output]. Update from the provider's pricing page.
// Unknown models count as 0, so costs are a guide, not a bill.
const PRICES: Record<string, [number, number]> = {
  "gpt-5": [1.25, 10],
  "gpt-5-mini": [0.25, 2],
  "gpt-5-nano": [0.05, 0.4],
  "gpt-4.1": [2, 8],
  "gpt-4.1-mini": [0.4, 1.6],
  "gpt-4o-mini": [0.15, 0.6],
};

export function costUsd(model: string, inputTokens: number, outputTokens: number): number {
  const [input, output] = PRICES[model] ?? [0, 0];
  return (inputTokens * input + outputTokens * output) / 1_000_000;
}

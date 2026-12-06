// Which model the agent uses.
// Want another model or provider? Change it here; the rest of the code stays the same.

import { OpenAIProvider, type RunConfig } from "@openai/agents";
import { config } from "./config";

export function requireApiKey(): string {
  if (!config.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is missing: add it to the root .env file");
  return config.OPENAI_API_KEY;
}

export function runConfig(model = config.OPENAI_MODEL): Partial<RunConfig> {
  return {
    modelProvider: new OpenAIProvider({ apiKey: requireApiKey() }),
    model,
    modelSettings: { reasoning: { effort: "low" } }, // less thinking = faster and cheaper
  };
}

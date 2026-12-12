// Which model the agent uses.
// Want another model or provider? Change it here; the rest of the code stays the same.

import { OpenAIProvider, type RunConfig } from "@openai/agents";
import { config } from "./config";
import { mockProvider } from "./mock/model";

export function runConfig(model = config.OPENAI_MODEL): Partial<RunConfig> {
  // Mock mode: a scripted fake model, no key and no internet needed (see mock/model.ts).
  if (config.MOCK) return { modelProvider: mockProvider, model: "mock", tracingDisabled: true };

  if (!config.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is missing: add it to the root .env file");
  return {
    modelProvider: new OpenAIProvider({ apiKey: config.OPENAI_API_KEY }),
    model,
    tracingDisabled: true,
    modelSettings: { reasoning: { effort: "low" } }, // less thinking = faster and cheaper
  };
}

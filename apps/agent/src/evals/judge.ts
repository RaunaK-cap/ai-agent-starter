// LLM-as-judge: a second model grades an answer against a rubric.
// `outputType` with a zod schema makes the model return structured JSON we can trust.

import { Agent, OpenAIProvider, Runner } from "@openai/agents";
import { z } from "zod";
import { requireApiKey, SMALL_MODEL } from "../llm";

const judge = new Agent({
  name: "judge",
  instructions: `You grade an AI assistant's answer against a rubric.
Score 1.0 if it fully meets the rubric, 0.5 if partly, 0.0 if not. Be strict but fair. Explain in one sentence.`,
  outputType: z.object({
    score: z.number().min(0).max(1),
    reason: z.string(),
  }),
});

export async function grade(input: string, output: string, rubric: string) {
  const runner = new Runner({
    modelProvider: new OpenAIProvider({ apiKey: requireApiKey() }),
    model: SMALL_MODEL,
    tracingDisabled: true, // keep judge calls out of the agent traces
  });
  const result = await runner.run(judge, `User asked:\n${input}\n\nAssistant answered:\n${output}\n\nRubric:\n${rubric}`);
  return result.finalOutput ?? { score: 0, reason: "judge returned nothing" };
}

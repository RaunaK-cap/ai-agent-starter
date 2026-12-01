// defineTool: one small wrapper so every tool looks the same and never crashes a run.
//
// How a tool works:
//   1. `name` + `description` + `parameters` (a zod schema) are sent to the model as a JSON schema.
//      The model reads the description to decide WHEN to call the tool, and the schema to know WHAT to send.
//      Good descriptions (on the tool and on each field via .describe()) matter more than long prompts.
//   2. When the model calls it, the SDK validates the input with zod and calls `run`.
//   3. Whatever `run` returns is sent back to the model as the tool result.
//   4. If `run` throws, the model gets { error } instead, so it can retry or explain, and the run keeps going.

import {
  tool,
  type RunContext,
  type ToolInputGuardrailDefinition,
  type ToolOutputGuardrailDefinition,
} from "@openai/agents";
import type { z } from "zod";
import type { AgentContext } from "../runs/context";

type ToolSpec<T extends z.ZodObject<any>> = {
  name: string; // snake_case, unique
  description: string;
  parameters: T;
  // true = a human must click Approve on the dashboard before this runs.
  // A function lets you decide per call, e.g. only emails to outside addresses.
  needsApproval?: boolean | ((input: z.infer<T>, ctx: AgentContext) => boolean | Promise<boolean>);
  // Checks that run right before / after this tool (see src/guardrails/tool.ts).
  inputGuardrails?: ToolInputGuardrailDefinition<AgentContext>[];
  outputGuardrails?: ToolOutputGuardrailDefinition<AgentContext>[];
  run: (input: z.infer<T>, ctx: AgentContext) => Promise<unknown> | unknown;
};

// What the dashboard's Agent page shows about each tool.
export const toolInfo = new Map<string, { description: string; approval: "always" | "sometimes" | "never" }>();

export function defineTool<T extends z.ZodObject<any>>(spec: ToolSpec<T>) {
  const approval = spec.needsApproval;
  toolInfo.set(spec.name, {
    description: spec.description,
    approval: typeof approval === "function" ? "sometimes" : approval ? "always" : "never",
  });
  return tool<any, AgentContext>({
    name: spec.name,
    description: spec.description,
    parameters: spec.parameters as any,
    needsApproval:
      typeof approval === "function"
        ? async (runContext: RunContext<any>, input: any) => approval(input, runContext.context)
        : (approval ?? false),
    inputGuardrails: spec.inputGuardrails,
    outputGuardrails: spec.outputGuardrails,
    execute: async (input: any, runContext?: RunContext<AgentContext>) => {
      try {
        return await spec.run(input, runContext!.context);
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
      }
    },
  });
}

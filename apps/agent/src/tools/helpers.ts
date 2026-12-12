// defineTool: one small wrapper so every tool looks the same and never crashes a run.
//
// How a tool works:
//   1. `name` + `description` + `parameters` (a zod schema) are sent to the model as a JSON schema.
//      The model reads the description to decide WHEN to call the tool, and the schema to know WHAT to send.
//      Good descriptions (on the tool and on each field via .describe()) matter more than long prompts.
//   2. When the model calls it, the SDK validates the input with zod and calls `run`.
//   3. Whatever `run` returns is sent back to the model as the tool result.
//   4. If `run` throws or takes longer than `timeoutMs`, the model gets { error } instead,
//      so it can retry or explain, and the run keeps going.

import {
  tool,
  type RunContext,
  type ToolInputGuardrailDefinition,
  type ToolOutputGuardrailDefinition,
} from "@openai/agents";
import { z } from "zod";
import { config } from "../config";
import type { AgentContext } from "../runs/context";

export { z };

// What `run` receives besides the input. Pass `signal` to fetch() so Stop and timeouts cancel the request.
export type ToolEnv = AgentContext & { signal?: AbortSignal };

// Mock mode only (no API key): when the fake model calls this tool, with what input,
// and what sample data to return instead of calling the real API.
export type ToolMock<Input> = {
  when: RegExp; // the user's message that makes the fake model call this tool
  input: (message: string) => Input; // the arguments the fake model sends
  output?: (input: Input) => unknown; // sample result. Leave out to run the real tool.
};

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
  timeoutMs?: number; // default 15 seconds
  mock?: ToolMock<z.infer<T>>;
  run: (input: z.infer<T>, env: ToolEnv) => Promise<unknown> | unknown;
};

// The mock model looks up a tool's script here by name (see mock/model.ts).
export const toolMocks = new Map<string, ToolMock<any>>();

export function defineTool<T extends z.ZodObject<any>>(spec: ToolSpec<T>) {
  const approval = spec.needsApproval;
  const timeoutMs = spec.timeoutMs ?? 15_000;
  if (spec.mock) toolMocks.set(spec.name, spec.mock);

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
    timeoutMs,
    timeoutBehavior: "error_as_result",
    timeoutErrorFunction: () => JSON.stringify({ error: `Timed out after ${timeoutMs / 1000} seconds` }),
    execute: async (input: any, runContext?: RunContext<AgentContext>, details?: { signal?: AbortSignal }) => {
      try {
        if (config.MOCK && spec.mock?.output) return { ...(spec.mock.output(input) as object), mock: true };
        return await spec.run(input, { ...runContext!.context, signal: details?.signal });
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
      }
    },
  });
}

// GET a JSON API. A bad status becomes a readable error, so tools stay short.
export async function fetchJson(url: string, init?: RequestInit): Promise<any> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`${new URL(url).hostname} answered HTTP ${response.status}`);
  return response.json();
}

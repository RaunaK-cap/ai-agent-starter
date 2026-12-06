// All settings come from environment variables (the root .env file).
// zod checks them at startup, so a missing or wrong value fails loudly here
// instead of as a strange error in the middle of a chat.

import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-5-mini"),
  // Cheaper model for side jobs, like the input guardrail check.
  OPENAI_SMALL_MODEL: z.string().default("gpt-5-nano"),
  // Max agent steps (model calls) per message, a safety net against loops.
  MAX_TURNS: z.coerce.number().default(20),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment variables:");
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  process.exit(1);
}

export const config = parsed.data;

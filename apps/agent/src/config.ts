// All settings come from environment variables (the root .env file).
// zod checks them at startup, so a missing or wrong value fails loudly here
// instead of as a strange error in the middle of a chat.

import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-6-luna"),
  // Model for side jobs, like the input guardrail check.
  OPENAI_SMALL_MODEL: z.string().default("gpt-6-luna"),
  // Max agent steps (model calls) per message, a safety net against loops.
  MAX_TURNS: z.coerce.number().default(20),
  // auto = mock mode when there is no OPENAI_API_KEY. true/false forces it.
  MOCK_MODE: z.enum(["auto", "true", "false"]).default("auto"),
  // Run a practice example instead of your app: travel, github or productivity. Empty = your app.
  EXAMPLE: z.enum(["", "travel", "github", "productivity"]).default(""),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment variables:");
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  process.exit(1);
}

const env = parsed.data;

export const config = {
  ...env,
  // Mock mode: a scripted fake model and sample tool data, so the app demos with no API key.
  MOCK: env.MOCK_MODE === "true" || (env.MOCK_MODE === "auto" && !env.OPENAI_API_KEY),
};

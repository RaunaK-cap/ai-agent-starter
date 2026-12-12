// Turns common failures into a sentence a person can act on.
// The full error is still printed in the backend terminal.

import { MaxTurnsExceededError } from "@openai/agents";
import { config } from "../config";

export function friendlyError(error: unknown): string {
  if (error instanceof MaxTurnsExceededError) return `Stopped after ${config.MAX_TURNS} steps (MAX_TURNS in .env).`;

  const message = error instanceof Error ? error.message : String(error);
  const status = (error as { status?: number } | null)?.status;

  if (message.includes("OPENAI_API_KEY is missing")) return "No OPENAI_API_KEY in .env. Add one, or set MOCK_MODE=auto to demo without it.";
  if (status === 401) return "OpenAI rejected the API key. Check OPENAI_API_KEY in .env.";
  if (status === 429) return "OpenAI says too many requests, or no credit left. Wait a minute and press Retry.";
  if (status === 404 && /model/i.test(message)) return `The model "${config.OPENAI_MODEL}" isn't available for your key. Change OPENAI_MODEL in .env.`;
  if (status !== undefined && status >= 500) return "OpenAI had a problem on their side. Press Retry in a moment.";
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT/i.test(message)) return "Couldn't reach OpenAI. Check your internet connection and press Retry.";
  return `Something went wrong: ${message}`;
}

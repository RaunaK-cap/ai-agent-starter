// Long-term memory as tools. Short-term memory (the chat history) is automatic (src/memory/session.ts);
// these let the agent keep facts ACROSS chats, like "the user prefers TypeScript".

import { z } from "zod";
import { defineTool } from "./helpers";
import { listFacts, saveFact } from "../memory/long-term";

export const remember = defineTool({
  name: "remember",
  description: "Save a lasting fact about the user or their project for future chats (preferences, names, decisions).",
  parameters: z.object({ fact: z.string().describe("One short fact, e.g. 'Prefers answers in Hindi'") }),
  run: async ({ fact }, ctx) => {
    await saveFact(ctx.userId, fact);
    return { saved: fact };
  },
});

export const recall = defineTool({
  name: "recall",
  description: "List facts saved about the user in earlier chats. Use it when personal context would help.",
  parameters: z.object({}),
  run: async (_input, ctx) => ({ facts: await listFacts(ctx.userId) }),
});

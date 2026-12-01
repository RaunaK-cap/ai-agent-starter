// Retrieval (RAG) as a tool: the agent decides when to search your documents.
// Add documents with: put .md/.txt files in apps/agent/knowledge, then `bun run ingest`.

import { z } from "zod";
import { defineTool } from "./helpers";
import { searchKnowledge as search } from "../retrieval/store";

export const searchKnowledge = defineTool({
  name: "search_knowledge",
  description:
    "Search the team's own documents (the knowledge base). Use it first for questions about this project, its product, policies or docs.",
  parameters: z.object({
    query: z.string().describe("What to look for, in plain words"),
    limit: z.number().int().min(1).max(10).nullable().describe("How many passages to return (default 5)"),
  }),
  run: async ({ query, limit }, ctx) => {
    const hits = await search(query, limit ?? 5);
    // Extra event so the dashboard can show which passages were found and how well they matched.
    ctx.emit({ type: "retrieval.results", query, hits });
    if (hits.length === 0) return { hits: [], note: "Nothing found. The knowledge base may be empty: run `bun run ingest`." };
    return { hits };
  },
});

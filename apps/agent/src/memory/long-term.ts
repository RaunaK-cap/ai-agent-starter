// LONG-TERM MEMORY: facts kept across chats, per user.
// Simple on purpose: a table of short facts. Grow it into semantic memory later by
// embedding each fact (like src/retrieval) and searching only the relevant ones.

import { desc, eq } from "drizzle-orm";
import { db, schema } from "../db/client";

export async function saveFact(userId: string, fact: string) {
  await db.insert(schema.memories).values({ userId, fact, createdAt: Date.now() });
}

export async function listFacts(userId: string, limit = 30): Promise<string[]> {
  const rows = await db
    .select({ fact: schema.memories.fact })
    .from(schema.memories)
    .where(eq(schema.memories.userId, userId))
    .orderBy(desc(schema.memories.createdAt))
    .limit(limit);
  return rows.map((row) => row.fact);
}

// The vector store is just a Postgres table with a pgvector column (see db/schema.ts `chunks`).
// No extra service like Pinecone: one database for chats, traces AND vectors.

import { cosineDistance, desc, eq, sql } from "drizzle-orm";
import type { RetrievalHit } from "@adk/shared";
import { db, schema } from "../db/client";
import { embed } from "./embed";

const MIN_SCORE = 0.25; // below this a "match" is usually noise

export async function searchKnowledge(query: string, limit = 5): Promise<RetrievalHit[]> {
  const [vector] = await embed([query]);
  // cosine similarity = 1 - cosine distance; 1 means "same meaning"
  const score = sql<number>`1 - (${cosineDistance(schema.chunks.embedding, vector!)})`;
  const rows = await db
    .select({ source: schema.chunks.source, text: schema.chunks.text, score })
    .from(schema.chunks)
    .orderBy(desc(score))
    .limit(limit);
  return rows
    .filter((row) => row.score >= MIN_SCORE)
    .map((row) => ({ source: row.source, text: row.text, score: Number(row.score.toFixed(3)) }));
}

// Replaces all chunks of one source (so re-ingesting a changed file doesn't duplicate it).
export async function replaceSource(source: string, texts: string[]) {
  const vectors = await embed(texts);
  await db.transaction(async (tx) => {
    await tx.delete(schema.chunks).where(eq(schema.chunks.source, source));
    await tx.insert(schema.chunks).values(texts.map((text, i) => ({ source, text, embedding: vectors[i]! })));
  });
}

export async function listSources() {
  return db
    .select({ source: schema.chunks.source, chunks: sql<number>`count(*)::int` })
    .from(schema.chunks)
    .groupBy(schema.chunks.source);
}

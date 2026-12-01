// An embedding turns text into a list of numbers (a vector) where similar meanings
// end up close together. "refund policy" and "how do I get my money back" get similar vectors,
// even with no shared words. That is what makes semantic search work.

import OpenAI from "openai";
import { config } from "../config";
import { requireApiKey } from "../llm";

let client: OpenAI | null = null;

export async function embed(texts: string[]): Promise<number[][]> {
  client ??= new OpenAI({ apiKey: requireApiKey() });
  const response = await client.embeddings.create({ model: config.OPENAI_EMBEDDING_MODEL, input: texts });
  return response.data.map((row) => row.embedding);
}

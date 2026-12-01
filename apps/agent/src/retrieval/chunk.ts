// Split a document into overlapping chunks.
// Why chunks? Search returns the few passages that match, not whole files, so the model reads less.
// Why overlap? So a sentence cut at a chunk border still appears whole in one of them.

const CHUNK_CHARS = 1200;
const OVERLAP_CHARS = 200;

export function chunkText(text: string): string[] {
  // Prefer splitting on paragraphs, then pack paragraphs into chunks of ~CHUNK_CHARS.
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    if (current && current.length + paragraph.length > CHUNK_CHARS) {
      chunks.push(current);
      current = current.slice(-OVERLAP_CHARS); // carry the tail into the next chunk
    }
    current += (current ? "\n\n" : "") + paragraph;
    // A single huge paragraph: hard-split it.
    while (current.length > CHUNK_CHARS * 1.5) {
      chunks.push(current.slice(0, CHUNK_CHARS));
      current = current.slice(CHUNK_CHARS - OVERLAP_CHARS);
    }
  }
  if (current.trim()) chunks.push(current);
  return chunks;
}

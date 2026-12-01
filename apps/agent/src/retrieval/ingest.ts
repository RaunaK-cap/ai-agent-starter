// bun run ingest
// Reads every .md / .txt file in apps/agent/knowledge, chunks it, embeds it and stores it.
// Hackathon tip: drop the organiser's docs, API references or FAQs in that folder and run this.

import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { chunkText } from "./chunk";
import { replaceSource } from "./store";
import { sql } from "../db/client";

const folder = new URL("../../knowledge", import.meta.url).pathname;
const files = (await readdir(folder)).filter((name) => /\.(md|txt)$/i.test(name));

if (files.length === 0) console.log(`No .md or .txt files in ${folder}`);

for (const name of files) {
  const text = await Bun.file(join(folder, name)).text();
  const chunks = chunkText(text);
  await replaceSource(name, chunks);
  console.log(`${name}: ${chunks.length} chunks`);
}

await sql.end();

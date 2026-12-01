// bun run db:migrate
// Puts any empty Postgres (Docker or Neon) into the shape src/db/schema.ts describes.
// Safe to run again: Drizzle remembers which migrations already ran.

import { migrate } from "drizzle-orm/postgres-js/migrator";
import { db, sql } from "./client";

// pgvector adds the `vector` column type used for RAG. Neon and the pgvector Docker image both have it.
await sql`CREATE EXTENSION IF NOT EXISTS vector`;
await migrate(db, { migrationsFolder: new URL("../../drizzle", import.meta.url).pathname });
console.log("Database is up to date.");
await sql.end();

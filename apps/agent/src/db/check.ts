// Runs once at startup: turns "ECONNREFUSED" stack traces into a message that says what to do.

import { config } from "../config";
import { sql } from "./client";

export async function checkDatabase() {
  const where = describeUrl(config.DATABASE_URL);
  try {
    await sql`select 1`;
  } catch (error) {
    const code = (error as any)?.code ?? (error as any)?.errors?.[0]?.code;
    console.error(`\nCan't reach Postgres at ${where} (${code ?? (error as Error).message}).`);
    console.error("Fix it with one of:");
    console.error("  bun run db:up        start the local Docker database (Docker Desktop must be running)");
    console.error("  DATABASE_URL=...     in .env, paste a Neon connection string instead\n");
    process.exit(1);
  }

  const [row] = await sql<{ exists: boolean }[]>`select to_regclass('public.runs') is not null as exists`;
  if (!row?.exists) {
    console.error(`\nPostgres at ${where} is up, but the tables are missing. Run: bun run db:migrate\n`);
    process.exit(1);
  }
}

// Shows host:port/db without the password.
function describeUrl(url: string) {
  try {
    const u = new URL(url);
    return `${u.hostname}:${u.port || 5432}${u.pathname}`;
  } catch {
    return "DATABASE_URL";
  }
}

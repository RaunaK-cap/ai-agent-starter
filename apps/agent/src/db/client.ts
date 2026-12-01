// One database connection pool for the whole backend.
// Works the same with local Docker Postgres and with Neon: only DATABASE_URL changes.

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { config } from "../config";
import * as schema from "./schema";

export const sql = postgres(config.DATABASE_URL, {
  max: 10,
  onnotice: () => {}, // hide "relation already exists, skipping" notices
});

export const db = drizzle(sql, { schema });
export { schema };

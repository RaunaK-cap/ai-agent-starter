// drizzle-kit reads this to turn src/db/schema.ts into SQL migration files (bun run db:generate).
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle", // generated migrations live here, commit them
  dbCredentials: { url: process.env.DATABASE_URL ?? "" }, // only needed for db:studio
});

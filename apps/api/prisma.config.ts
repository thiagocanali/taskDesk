import { config } from "dotenv";
import { defineConfig } from "prisma/config";
import { resolveUnpooledDatabaseUrl } from "./src/database/database-url.js";

for (const file of [".env.development.local", ".env.local", ".env.development", ".env"]) {
  config({ path: new URL(`../../${file}`, import.meta.url) });
}

// MIGRATE_DATABASE_URL is the explicit operator/CI target (for example a
// reviewed production migration). Otherwise non-production environments use
// their branch-scoped direct connection and production uses DATABASE_URL.
const migrationUrl = process.env.MIGRATE_DATABASE_URL ?? resolveUnpooledDatabaseUrl();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: migrationUrl ?? "" },
});

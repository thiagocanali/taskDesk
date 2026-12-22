import { config } from "dotenv";
import { defineConfig } from "prisma/config";

for (const file of [".env.development.local", ".env.local", ".env.development", ".env"]) {
  config({ path: new URL(`../../${file}`, import.meta.url) });
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Client generation works without runtime secrets; migration commands reject an empty URL.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});

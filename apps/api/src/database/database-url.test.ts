import { describe, expect, it } from "vitest";
import { resolveDatabaseUrl, resolveUnpooledDatabaseUrl } from "./database-url.js";

const URLs = {
  DATABASE_URL: "postgresql://user:pass@main.example/db",
  DATABASE_URL_UNPOOLED: "postgresql://user:pass@main-direct.example/db",
  DATABASE_URL_PREVIEW: "postgresql://user:pass@preview.example/db",
  DATABASE_URL_UNPOOLED_PREVIEW: "postgresql://user:pass@preview-direct.example/db",
  DATABASE_URL_DEVELOPMENT: "postgresql://user:pass@development.example/db",
  DATABASE_URL_UNPOOLED_DEVELOPMENT: "postgresql://user:pass@development-direct.example/db",
};

describe("database URL resolution by environment", () => {
  it("always uses the primary URL in production, ignoring branch variables", () => {
    const env = { ...URLs, VERCEL_ENV: "production", NODE_ENV: "production" };
    expect(resolveDatabaseUrl(env)).toBe(URLs.DATABASE_URL);
    expect(resolveUnpooledDatabaseUrl(env)).toBe(URLs.DATABASE_URL_UNPOOLED);
  });

  it("uses the preview branch in Vercel preview", () => {
    const env = { ...URLs, VERCEL_ENV: "preview" };
    expect(resolveDatabaseUrl(env)).toBe(URLs.DATABASE_URL_PREVIEW);
    expect(resolveUnpooledDatabaseUrl(env)).toBe(URLs.DATABASE_URL_UNPOOLED_PREVIEW);
  });

  it("uses the development branch for Vercel development and local servers", () => {
    for (const env of [{ ...URLs, VERCEL_ENV: "development" }, { ...URLs, NODE_ENV: "development" }, { ...URLs, NODE_ENV: "test" }]) {
      expect(resolveDatabaseUrl(env)).toBe(URLs.DATABASE_URL_DEVELOPMENT);
      expect(resolveUnpooledDatabaseUrl(env)).toBe(URLs.DATABASE_URL_UNPOOLED_DEVELOPMENT);
    }
  });

  it("falls back to the integration URL when a branch variable is absent or blank", () => {
    expect(resolveDatabaseUrl({ DATABASE_URL: URLs.DATABASE_URL, DATABASE_URL_PREVIEW: " ", VERCEL_ENV: "preview" })).toBe(URLs.DATABASE_URL);
    expect(resolveDatabaseUrl({ DATABASE_URL: URLs.DATABASE_URL, DATABASE_URL_DEVELOPMENT: "", NODE_ENV: "development" })).toBe(URLs.DATABASE_URL);
  });

  it("falls back to the single DATABASE_URL used by CI and fresh checkouts", () => {
    const env = { DATABASE_URL: URLs.DATABASE_URL, NODE_ENV: "test" };
    expect(resolveDatabaseUrl(env)).toBe(URLs.DATABASE_URL);
    expect(resolveUnpooledDatabaseUrl(env)).toBe(URLs.DATABASE_URL);
  });

  it("never uses branch variables when production is implied by NODE_ENV without Vercel", () => {
    const env = { ...URLs, NODE_ENV: "production" };
    expect(resolveDatabaseUrl(env)).toBe(URLs.DATABASE_URL);
    expect(resolveUnpooledDatabaseUrl(env)).toBe(URLs.DATABASE_URL_UNPOOLED);
  });

  it("returns undefined when no database URL is configured", () => {
    expect(resolveDatabaseUrl({})).toBeUndefined();
    expect(resolveUnpooledDatabaseUrl({})).toBeUndefined();
  });
});

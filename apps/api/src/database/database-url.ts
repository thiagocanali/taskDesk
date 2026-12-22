function nonEmpty(value: string | undefined): string | undefined {
  return value && value.trim() ? value : undefined;
}

/**
 * The Neon integration injects one DATABASE_URL for every Vercel environment.
 * Non-production environments prefer their own branch-scoped variable so
 * preview and local development never touch production data. Production
 * ignores the branch variables entirely.
 */
export function resolveDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.VERCEL_ENV === "production") return nonEmpty(env.DATABASE_URL);
  if (env.VERCEL_ENV === "preview") {
    return nonEmpty(env.DATABASE_URL_PREVIEW) ?? nonEmpty(env.DATABASE_URL);
  }
  if (env.VERCEL_ENV === "development" || env.NODE_ENV !== "production") {
    return nonEmpty(env.DATABASE_URL_DEVELOPMENT) ?? nonEmpty(env.DATABASE_URL);
  }
  return nonEmpty(env.DATABASE_URL);
}

/** Direct (non-pooler) connection for migrations in non-production environments. */
export function resolveUnpooledDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.VERCEL_ENV === "production") return nonEmpty(env.DATABASE_URL_UNPOOLED) ?? nonEmpty(env.DATABASE_URL);
  if (env.VERCEL_ENV === "preview") {
    return nonEmpty(env.DATABASE_URL_UNPOOLED_PREVIEW) ?? nonEmpty(env.DATABASE_URL_UNPOOLED) ?? nonEmpty(env.DATABASE_URL_PREVIEW);
  }
  if (env.VERCEL_ENV === "development" || env.NODE_ENV !== "production") {
    return nonEmpty(env.DATABASE_URL_UNPOOLED_DEVELOPMENT)
      ?? nonEmpty(env.DATABASE_URL_UNPOOLED)
      ?? nonEmpty(env.DATABASE_URL_DEVELOPMENT)
      ?? nonEmpty(env.DATABASE_URL);
  }
  return nonEmpty(env.DATABASE_URL_UNPOOLED) ?? nonEmpty(env.DATABASE_URL);
}

import { PrismaClient } from "@prisma/client";

/**
 * Automatically disables PostgreSQL prepared statements when connecting through
 * Supabase's PgBouncer pooler (`pooler.supabase.com` or port `6543`) so parallel
 * Prisma queries never collide with `PostgresError 26000: prepared statement does not exist`.
 */
export function normalizeDatabaseUrlForPooler(
  rawUrl: string | undefined
): string | undefined {
  if (!rawUrl) return undefined;

  try {
    const parsed = new URL(rawUrl);
    const isPooledHost =
      parsed.hostname.includes("pooler.supabase.com") ||
      parsed.port === "6543";

    if (isPooledHost) {
      if (!parsed.searchParams.has("pgbouncer")) {
        parsed.searchParams.set("pgbouncer", "true");
      }
      if (!parsed.searchParams.has("statement_cache_size")) {
        parsed.searchParams.set("statement_cache_size", "0");
      }
    }

    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: normalizeDatabaseUrlForPooler(process.env.DATABASE_URL),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// DATABASE_URL dipakai bila diset (lokal / deploy manual). Di Vercel, integrasi
// Supabase menyuntikkan POSTGRES_PRISMA_URL (pooler + pgbouncer=true).
const datasourceUrl = process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL;

export const db =
  globalForPrisma.prisma ?? new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined);

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

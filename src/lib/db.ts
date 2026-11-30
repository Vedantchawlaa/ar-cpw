import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

// Prisma talks to Postgres through the `pg` driver (driver adapter) instead of its own engine.
// Through Supabase's pooler, the built-in engine in `pgbouncer=true` mode needed several
// round trips per query (~1 s each from India to the Tokyo database); `pg` needs one
// (~0.2 s), and it never uses named prepared statements, so it is safe with the pooler.
function poolUrl(url: string | undefined) {
  if (!url) throw new Error("DATABASE_URL is not set");
  const u = new URL(url);
  // Prisma-only options that `pg` does not understand
  for (const key of ["pgbouncer", "connection_limit", "pool_timeout", "schema", "sslmode"]) u.searchParams.delete(key);
  return u.toString();
}

const prismaClientSingleton = () => {
  const pool = new Pool({
    connectionString: poolUrl(process.env.DATABASE_URL),
    // Supabase requires TLS; its certificate is not in Node's default CA list
    ssl: { rejectUnauthorized: false },
    max: Number(process.env.DB_POOL_MAX) || 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 20_000,
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
};

type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

export const prisma = globalForPrisma.prisma ?? prismaClientSingleton();

export const db = prisma;

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default db;

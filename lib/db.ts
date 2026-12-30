// One small Postgres pool. Everything goes through parameterised queries.
import pg from "pg";
import { SUPABASE_CA } from "./supabase-ca";

const holder = globalThis as { santaPool?: pg.Pool };

export function pool(): pg.Pool {
  if (!holder.santaPool) {
    const url = new URL(process.env.DATABASE_URL ?? "");
    // The options below decide how TLS works, so drop any setting in the URL that would override them.
    url.searchParams.delete("sslmode");
    // Supabase's session pooler allows only a few clients in total. Its transaction pooler shares them,
    // which suits short-lived servers, and we never keep state on a connection between transactions.
    if (url.hostname.endsWith(".pooler.supabase.com") && url.port === "5432") url.port = "6543";
    holder.santaPool = new pg.Pool({
      connectionString: url.toString(),
      ssl: { ca: SUPABASE_CA },
      max: 3,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 8000,
    });
    holder.santaPool.on("error", () => console.error("An idle database connection dropped."));
  }
  return holder.santaPool;
}

/** Do some work while holding a lock, so two requests can't both squeeze under the same limit. */
export async function locked<T>(work: (db: pg.PoolClient) => Promise<T>): Promise<T> {
  const db = await pool().connect();
  try {
    await db.query("begin");
    await db.query("select pg_advisory_xact_lock(20261231)");
    const value = await work(db);
    await db.query("commit");
    return value;
  } catch (error) {
    await db.query("rollback").catch(() => {});
    throw error;
  } finally {
    db.release();
  }
}

import { Pool } from "pg";

// Un seul pool par process. En dev, Next recharge les modules à chaque édition :
// sans ce cache global on ouvre une connexion par sauvegarde et Postgres refuse au bout de 100.
const globalForDb = globalThis as unknown as { miamPool?: Pool };

export const pool =
  globalForDb.miamPool ??
  new Pool({
    connectionString:
      process.env.DATABASE_URL ?? "postgres://miam:miam@localhost:54329/miam",
    max: 10,
  });

if (process.env.NODE_ENV !== "production") globalForDb.miamPool = pool;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const res = await pool.query(text, params);
  return res.rows as T[];
}

export async function one<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await sql<T>(text, params);
  return rows[0] ?? null;
}

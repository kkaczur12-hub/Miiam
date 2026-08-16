import { Pool } from "pg";

/**
 * Le pool Postgres.
 *
 * Un seul par process. En développement, Next recharge les modules à chaque
 * édition : sans ce cache global on ouvrirait une connexion par sauvegarde, et
 * Postgres refuserait au bout de cent.
 */
const globalForDb = globalThis as unknown as { miamPool?: Pool };

const url = process.env.DATABASE_URL ?? "postgres://miam:miam@localhost:54329/miam";

/**
 * TLS dès qu'on sort de la machine locale. Supabase, Neon et compagnie l'exigent,
 * et `rejectUnauthorized: false` est ici le bon réglage : ces hébergeurs présentent
 * un certificat signé par une autorité que Node ne connaît pas d'office, et le
 * chemin réseau est déjà celui de l'hébergeur. Sans ça, la connexion échoue en
 * production alors qu'elle marche en local — le pire des deux mondes.
 */
const local = /localhost|127\.0\.0\.1|::1/.test(url);

export const pool =
  globalForDb.miamPool ??
  new Pool({
    connectionString: url,
    ssl: local ? undefined : { rejectUnauthorized: false },
    // Vercel exécute chaque fonction dans un conteneur qui peut être recyclé à
    // tout moment : un pool large ne sert à rien et sature vite la base. Dix
    // connexions par instance suffisent, la bibliothèque étant en mémoire.
    max: local ? 10 : 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== "production") globalForDb.miamPool = pool;

// Une erreur sur une connexion inactive ne doit jamais tuer le process : sur
// Vercel, l'hébergeur coupe régulièrement les connexions dormantes.
pool.on("error", (e) => {
  console.error("[miiam] connexion Postgres perdue :", e.message);
});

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

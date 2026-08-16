/**
 * Applique les migrations SQL de db/migrations dans l'ordre alphabétique.
 * Relançable : chaque fichier appliqué est enregistré dans _migrations.
 */
import "./_env";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const DIR = join(process.cwd(), "db", "migrations");

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  await client.query(`create table if not exists _migrations (
    nom text primary key,
    applique_le timestamptz not null default now()
  )`);

  const { rows } = await client.query<{ nom: string }>("select nom from _migrations");
  const deja = new Set(rows.map((r) => r.nom));

  const fichiers = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
  let appliquees = 0;

  for (const f of fichiers) {
    if (deja.has(f)) continue;
    const sql = readFileSync(join(DIR, f), "utf8");
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("insert into _migrations (nom) values ($1)", [f]);
      await client.query("commit");
      console.log(`✓ ${f}`);
      appliquees++;
    } catch (e) {
      await client.query("rollback");
      console.error(`✗ ${f}\n  ${(e as Error).message}`);
      process.exit(1);
    }
  }

  console.log(
    appliquees === 0
      ? `Rien à faire (${fichiers.length} migration(s) déjà appliquée(s))`
      : `${appliquees} migration(s) appliquée(s)`
  );
  await client.end();
}

main();

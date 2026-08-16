/**
 * Écrit data/ingredients-disponibles.txt : la seule liste de slugs que les agents
 * de génération de recettes ont le droit d'utiliser. Un slug inventé fait échouer le lot.
 */
import "./_env";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const { rows } = await client.query<{
    slug: string;
    nom: string;
    rayon: string;
    unite_achat: string;
    famille_proteine: string | null;
    placard: boolean;
  }>(
    `select slug, nom, rayon, unite_achat, famille_proteine, placard
     from ingredients order by rayon, nom`
  );

  const lignes = [
    "# Ingrédients disponibles — n'utilise AUCUN autre slug.",
    "# format : slug | nom | rayon | unité | famille_proteine | placard",
    "",
  ];

  let rayonCourant = "";
  for (const r of rows) {
    if (r.rayon !== rayonCourant) {
      rayonCourant = r.rayon;
      lignes.push(`\n## ${rayonCourant}`);
    }
    lignes.push(
      `${r.slug} | ${r.nom} | ${r.rayon} | ${r.unite_achat} | ${r.famille_proteine ?? "-"} | ${r.placard ? "placard" : "-"}`
    );
  }

  const chemin = join(process.cwd(), "data", "ingredients-disponibles.txt");
  writeFileSync(chemin, lignes.join("\n") + "\n", "utf8");
  console.log(`${rows.length} ingrédients écrits dans ${chemin}`);
  await client.end();
}

main();

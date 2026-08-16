/**
 * Les 9 enseignes de l'écran 1. Relançable (upsert).
 *
 * coef_prix module le prix moyen national des ingrédients selon l'enseigne :
 * c'est ce qui fait qu'un menu « prévu pour Lidl » n'affiche pas le même total
 * qu'un menu Grand Frais, sans dépendre d'aucun scraping de prix.
 */
import "./_env";
import { Client } from "pg";

const MAGASINS = [
  { id: "lidl", nom: "Lidl", couleur: "#0050AA", couleur_texte: "#FFF200", coef: 0.85 },
  { id: "carrefour", nom: "Carrefour", couleur: "#004E9F", couleur_texte: "#FFFFFF", coef: 1.0 },
  { id: "leclerc", nom: "E.Leclerc", couleur: "#0066B3", couleur_texte: "#FFFFFF", coef: 0.92 },
  { id: "auchan", nom: "Auchan", couleur: "#E2001A", couleur_texte: "#FFFFFF", coef: 0.96 },
  { id: "intermarche", nom: "Intermarché", couleur: "#E2001A", couleur_texte: "#FFFFFF", coef: 0.98 },
  { id: "aldi", nom: "Aldi", couleur: "#00447C", couleur_texte: "#FF7A00", coef: 0.84 },
  { id: "superu", nom: "Super U", couleur: "#E30613", couleur_texte: "#FFFFFF", coef: 1.02 },
  { id: "grandfrais", nom: "Grand Frais", couleur: "#009540", couleur_texte: "#FFFFFF", coef: 1.15 },
  { id: "franprix", nom: "Franprix", couleur: "#E30613", couleur_texte: "#FFFFFF", coef: 1.2 },
];

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  for (const [i, m] of MAGASINS.entries()) {
    await client.query(
      `insert into magasins (id, nom, couleur, couleur_texte, coef_prix, ordre)
       values ($1,$2,$3,$4,$5,$6)
       on conflict (id) do update set
         nom = excluded.nom, couleur = excluded.couleur,
         couleur_texte = excluded.couleur_texte,
         coef_prix = excluded.coef_prix, ordre = excluded.ordre`,
      [m.id, m.nom, m.couleur, m.couleur_texte, m.coef, i]
    );
  }

  console.log(`${MAGASINS.length} magasins en base`);
  await client.end();
}

main();

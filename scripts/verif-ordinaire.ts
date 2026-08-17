import "./_env";
import { legumeParPortion, reserveAuxPetitsBudgets } from "../src/lib/ordinaire";
import { bibliotheque } from "../src/lib/requetes";

async function main() {
  const toutes = await bibliotheque();
  const ordinaires = toutes.filter((r) => r.ordinaire);
  const reserves = ordinaires.filter(reserveAuxPetitsBudgets);
  const ouverts = ordinaires.filter((r) => !reserveAuxPetitsBudgets(r));

  console.log(`Bibliothèque : ${toutes.length} recettes`);
  console.log(`Marquées « ordinaire » : ${ordinaires.length}`);
  console.log(`  → réservées petit budget / étudiant : ${reserves.length}`);
  console.log(`  → visibles par tous (elles ont un légume) : ${ouverts.length}`);

  // Le contrôle qui compte : aucune recette NON marquée ne doit être écartée.
  const degats = toutes.filter((r) => !r.ordinaire && reserveAuxPetitsBudgets(r));
  console.log(`\nRecettes non marquées écartées par erreur : ${degats.length} (doit être 0)`);

  console.log("\nRéservées :");
  for (const r of reserves)
    console.log(`  - ${r.titre} — ${Math.round(legumeParPortion(r))} g de légume`);
  console.log("\nOuvertes à tous :");
  for (const r of ouverts)
    console.log(`  - ${r.titre} — ${Math.round(legumeParPortion(r))} g de légume`);
  process.exit(0);
}
main();

import "./_env";
import { reserveAuxPetitsBudgets } from "../src/lib/ordinaire";
import { planifier } from "../src/lib/planifier";
import { bibliotheque, magasinParId } from "../src/lib/requetes";
import { REPONSES_DEFAUT, type Reponses } from "../src/lib/types";

/**
 * Ce que les 40 plats ordinaires rapportent vraiment.
 *
 * On compare le même profil, la même semaine, la même enseigne, avec et sans le
 * lot. Budget volontairement inatteignable pour que le moteur monte au dernier
 * palier de pression : c'est le panier le moins cher qu'il sache composer.
 */
async function main() {
  const toutes = await bibliotheque();
  const sansLeLot = toutes.filter((r) => !reserveAuxPetitsBudgets(r));
  const magasin = await magasinParId("aldi");
  const coef = magasin?.coef_prix ?? 1;

  console.log("Panier minimum, enseigne Aldi, 15 repas sur 5 jours\n");
  for (const foyer of [1, 2, 4]) {
    const r: Reponses = {
      ...REPONSES_DEFAUT,
      magasin: "aldi",
      foyer,
      objectif: "petit_budget",
      budget: 20,
    };
    // Cinq semaines : une seule mesure ne dirait rien, le tirage varie.
    let avec = 0;
    let sans = 0;
    let nbOrd = 0;
    const semaines = ["2026-08-17", "2026-08-24", "2026-08-31", "2026-09-07", "2026-09-14"];
    for (const s of semaines) {
      const a = planifier(toutes, r, s, coef, {});
      const b = planifier(sansLeLot, r, s, coef, {});
      avec += a.courses.resteAAcheter;
      sans += b.courses.resteAAcheter;
      nbOrd += [...a.resultat.recettes.values()].filter((x) => x.ordinaire).length;
    }
    const n = semaines.length;
    const ecart = (sans - avec) / n;
    console.log(
      `foyer ${foyer} : sans le lot ${(sans / n).toFixed(2)} € → avec ${(avec / n).toFixed(2)} € ` +
        `(${ecart >= 0 ? "−" : "+"}${Math.abs(ecart).toFixed(2)} €, ${((Math.abs(ecart) / (sans / n)) * 100).toFixed(1)} %) · ` +
        `${(nbOrd / n).toFixed(1)} plat(s) ordinaire(s) retenu(s) par semaine`
    );
  }
  process.exit(0);
}
main();

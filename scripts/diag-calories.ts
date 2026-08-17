import "./_env";
import { planifier } from "../src/lib/planifier";
import { bibliotheque, magasinParId } from "../src/lib/requetes";
import { kcalCible, kcalCreneau } from "../src/lib/nutrition";
import { REPONSES_DEFAUT, type Creneau, type Reponses } from "../src/lib/types";

/**
 * Où manquent les calories, créneau par créneau.
 *
 * Le total ne dit pas où agir : un manque au petit-déjeuner et un manque au dîner
 * demandent deux lots de recettes différents. On compare donc, pour chaque créneau,
 * ce que le moteur sert à ce qu'il visait, et on regarde ce que la bibliothèque
 * filtrée peut offrir au mieux.
 */
const PROFILS: { nom: string; r: Partial<Reponses> }[] = [
  { nom: "Micro-ondes seul", r: { equipement: ["micro_ondes"], foyer: 1, budget: 40 } },
  { nom: "Air fryer seul", r: { equipement: ["air_fryer"], foyer: 2 } },
  { nom: "Végé sans gluten", r: { equipement: ["plaque", "four"], regime: ["vegetarien", "sans_gluten"] } },
  { nom: "Pescé sans lactose", r: { equipement: ["plaque"], regime: ["pescetarien", "sans_lactose"] } },
];

const TYPE_POUR: Record<Creneau, string> = {
  petit_dejeuner: "petit_dejeuner",
  dejeuner: "boite_froide",
  diner: "diner",
};

async function main() {
  const toutes = await bibliotheque();
  const magasin = await magasinParId("lidl");
  const coef = magasin?.coef_prix ?? 1;

  for (const { nom, r: partiel } of PROFILS) {
    const r: Reponses = { ...REPONSES_DEFAUT, magasin: "lidl", ...partiel };
    const plan = planifier(toutes, r, "2026-08-17", coef, {});
    const { menu, recettes } = plan.resultat;

    console.log(`\n${nom} — cible ${kcalCible(r.objectif, r.appetit)} kcal/jour`);
    for (const creneau of r.repas) {
      const vise = kcalCreneau(r.objectif, r.repas, creneau, r.appetit);
      const servis = menu.jours.flatMap((j) =>
        j.repas.filter((p) => p.creneau === creneau).map((p) => recettes.get(p.recipe_id)?.kcal_portion ?? 0)
      );
      const moyen = Math.round(servis.reduce((s, x) => s + x, 0) / Math.max(1, servis.length));

      // Ce que la bibliothèque filtrée peut offrir au mieux pour ce créneau.
      const dispo = toutes.filter(
        (x) =>
          x.type_repas === TYPE_POUR[creneau] &&
          x.materiel.every((m) => r.equipement.includes(m)) &&
          r.regime.every((reg) => x.regime.includes(reg)) &&
          !x.allergenes.some((a) => r.allergies.includes(a))
      );
      const maxi = Math.round(Math.max(0, ...dispo.map((x) => x.kcal_portion)));
      const auDessus = dispo.filter((x) => x.kcal_portion >= vise).length;
      const manque = vise - moyen;

      console.log(
        `  ${creneau.padEnd(15)} visé ${String(vise).padStart(4)} · servi ${String(moyen).padStart(4)}` +
          ` · ${manque > 0 ? `manque ${String(manque).padStart(3)}` : `+${-manque}`.padStart(9)}` +
          ` · ${String(dispo.length).padStart(3)} dispo dont ${String(auDessus).padStart(3)} au-dessus de la cible` +
          ` · plafond ${maxi}`
      );
    }
  }
  process.exit(0);
}
main();

import { NextResponse } from "next/server";
import { coutPortion } from "@/lib/courses";
import { plancherBudget } from "@/lib/planifier";
import { bibliotheque, magasinParId } from "@/lib/requetes";
import { REPONSES_DEFAUT, type Creneau, type Reponses } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Le montant minimum réellement atteignable pour un foyer et un nombre de repas.
 *
 * Sert à borner le curseur de l'écran 3. Laisser quelqu'un choisir 30 € quand le
 * minimum est à 65 €, c'est promettre au premier écran ce qu'on démentira au
 * dixième — et la promesse du prix est tout ce que ce produit vend.
 *
 * L'équipement n'est demandé qu'à l'écran suivant : on estime donc sur la
 * configuration la plus courante (plaque et four). Le verdict définitif est
 * recalculé sur le vrai profil au moment du menu.
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;

  const foyer = Math.min(Math.max(Number(params.get("foyer")) || 2, 1), 8);
  const repas = (params.get("repas")?.split(",").filter(Boolean) ?? [
    "petit_dejeuner",
    "dejeuner",
    "diner",
  ]) as Creneau[];

  const toutes = await bibliotheque();
  if (toutes.length === 0) return NextResponse.json({ plancher: 30 });

  const magasin = await magasinParId(params.get("magasin") ?? "");
  const coef = magasin?.coef_prix ?? 1;
  const ajustees = toutes.map((r) => ({ ...r, cout_portion: coutPortion(r, coef) }));

  const reponses: Reponses = {
    ...REPONSES_DEFAUT,
    foyer,
    repas: repas.length ? repas : ["diner"],
    objectif: "petit_budget",
  };

  const plancher = plancherBudget(ajustees, reponses, semaineCourante(), coef);

  return NextResponse.json({
    plancher,
    // Le confortable : là où on cesse de sacrifier le plaisir au prix.
    confortable: plancher + 25,
    foyer,
    nb_repas: repas.length,
  });
}

function semaineCourante(): string {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

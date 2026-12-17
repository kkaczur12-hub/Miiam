import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  annulerPreparationSemaine,
  enregistrerPreparationSemaine,
  lirePlacardPour,
  lirePreparationSemaine,
  stockComplet,
  viderPlacard,
} from "../src/lib/placard";
import { dateSemaineSuivante, preparerStock, restesDurables } from "../src/lib/preparation-semaine";
import type { LigneCourses } from "../src/lib/types";

function ligne(id: string, grammes: number, extra: Partial<LigneCourses> = {}): LigneCourses {
  return {
    ingredient_id: id, nom: id, emoji: "🥣", rayon: "epicerie_salee",
    quantite_g: grammes, quantite_affichee: `${grammes} g`, prix: 2,
    recettes: [], placard: false, coche: false, ...extra,
  };
}

function simulerNavigateur(t: TestContext) {
  const natif = new Map<string, string>();
  const panne = { acces: false, ecriture: false };
  const localStorage = {
    getItem: (cle: string) => natif.get(cle) ?? null,
    setItem(cle: string, valeur: string) {
      if (panne.ecriture) throw new DOMException("Stockage plein", "QuotaExceededError");
      natif.set(cle, valeur);
    },
    removeItem(cle: string) {
      if (panne.ecriture) throw new DOMException("Stockage plein", "QuotaExceededError");
      natif.delete(cle);
    },
  };
  const initial = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      get localStorage() {
        if (panne.acces) throw new DOMException("Stockage bloqué", "SecurityError");
        return localStorage;
      },
    },
  });
  t.after(() => {
    panne.acces = false;
    panne.ecriture = false;
    viderPlacard();
    if (initial) Object.defineProperty(globalThis, "window", initial);
    else Reflect.deleteProperty(globalThis, "window");
  });
  return { natif, panne };
}

test("seuls les achats cochés, durables et quantifiables donnent lieu à un report", () => {
  const lignes = [
    ligne("riz", 1_000),
    ligne("petits-pois", 700, { rayon: "surgeles" }),
    ligne("pates", 500), // non coché même si le rang était auparavant coché ailleurs
    ligne("salade", 250, { rayon: "fruits_legumes" }),
    ligne("poisson", 400, { rayon: "poissonnerie" }),
    ligne("huile", 1_000, { placard: true }),
    ligne("farine", 1_000, { dejaPossede: true }),
    ligne("lentilles", 500), // quantité réelle du vide-frigo inconnue
    ligne("semoule", 500), // report inférieur à 5 g
    ligne("cereales", 500), // besoin absent : ne pas inventer 500 g de reste
  ];
  const coches = Object.fromEntries(lignes.filter((l) => l.ingredient_id !== "pates").map((l) => [l.ingredient_id, true]));
  const besoins = { riz: 350, "petits-pois": 530, pates: 300, salade: 130, poisson: 200,
    huile: 50, farine: 200, lentilles: 200, semoule: 496 };
  const candidats = restesDurables(lignes, coches, besoins, { riz: 100 }, ["lentilles"]);
  assert.deepEqual(Object.fromEntries(candidats.map((l) => [l.id, l.grammes])), { riz: 750, "petits-pois": 170 });
  assert.equal(candidats.find((l) => l.id === "riz")?.nom, "riz");
});

test("décocher retire le surplus et recalculer deux fois le panier n'accumule rien", () => {
  const lignes = [ligne("riz", 1_000), ligne("pates", 500)];
  const besoins = { riz: 400, pates: 220 };
  const pris = { riz: 150 };
  const tous = restesDurables(lignes, { riz: true, pates: true }, besoins, pris);
  assert.deepEqual(Object.fromEntries(tous.map((l) => [l.id, l.grammes])), { riz: 750, pates: 280 });

  const coches = { riz: true, pates: false };
  const restes = restesDurables(lignes, coches, besoins, pris);
  const avant = { riz: 150, epices: 60 };
  const quantites = { riz: 300 };
  const un = preparerStock(avant, lignes, pris, [], restes, quantites);
  const deux = preparerStock(avant, lignes, pris, [], restes, quantites);
  assert.deepEqual(un, deux);
  assert.deepEqual(un.stock, { riz: 300, epices: 60 });
  assert.deepEqual(un.produits, [{ id: "riz", grammes: 300, nom: "riz", emoji: "🥣" }]);
  assert.deepEqual(avant, { riz: 150, epices: 60 });
});

test("omettre un reste, une quantité invalide ou un produit non proposé ne gonfle pas le stock", () => {
  const lignes = [ligne("riz", 1_000), ligne("pates", 500), ligne("semoule", 500), ligne("avoine", 500)];
  const besoins = { riz: 400, pates: 220, semoule: 250, avoine: 100 };
  const pris = { riz: 150, avoine: 150 };
  const coches = { riz: true, pates: true, semoule: true, avoine: true };
  const restes = restesDurables(lignes, coches, besoins, pris, ["avoine"]);
  const { stock, produits } = preparerStock({ avoine: 600 }, lignes, pris, ["avoine"], restes, {
    riz: 0, pates: 290, semoule: Number.NaN, avoine: 500, fantome: 900,
  });
  assert.deepEqual(stock, { avoine: 600 });
  assert.deepEqual(produits, []);
});

test("l'échéance est bien le lundi suivant, même au changement d'heure ou d'année", () => {
  assert.equal(dateSemaineSuivante("2026-03-23"), "2026-03-30");
  assert.equal(dateSemaineSuivante("2026-12-28"), "2027-01-04");
  assert.equal(dateSemaineSuivante("2026-12-22"), null);
  assert.equal(dateSemaineSuivante("2026-02-30"), null);
});

const SEMAINE = "2026-12-14";
const SUIVANTE = "2026-12-21";
const PRODUIT_RIZ = { id: "riz", nom: "riz", emoji: "🥣", grammes: 350 };

test("le report ne change ni les entrées du menu source ni ses cases", (t) => {
  const { natif } = simulerNavigateur(t);
  natif.set("miam.placard", JSON.stringify({ riz: 150 }));
  const horsPlacard = {
    "miam.reponses": "profil à préserver",
    "miam.semaine": "semaine à préserver",
    [`miam.coches.${SEMAINE}`]: "cases à préserver",
    "miam.menu_cache": "menu à préserver",
  };
  for (const [cle, valeur] of Object.entries(horsPlacard)) natif.set(cle, valeur);
  const brouillon = lirePreparationSemaine(SEMAINE);
  assert.equal(brouillon.report, null);
  assert.deepEqual(stockComplet(SEMAINE), { riz: 150 });
  assert.equal(enregistrerPreparationSemaine(SEMAINE, brouillon.empreinte, { riz: 350 }, [PRODUIT_RIZ]), true);
  assert.deepEqual(stockComplet(SEMAINE), { riz: 150 });
  assert.deepEqual(stockComplet(SUIVANTE), { riz: 350 });
  assert.deepEqual(lirePreparationSemaine(SEMAINE).report, [PRODUIT_RIZ]);
  assert.equal(lirePreparationSemaine(SEMAINE).persistant, true);
  for (const [cle, valeur] of Object.entries(horsPlacard)) assert.equal(natif.get(cle), valeur, cle);
});

test("un double clic ne cumule pas les restes, une révision passe par l'annulation confirmée", (t) => {
  simulerNavigateur(t);
  const brouillon = lirePreparationSemaine(SEMAINE);
  assert.equal(enregistrerPreparationSemaine(SEMAINE, brouillon.empreinte, { riz: 350 }, [PRODUIT_RIZ]), true);
  const enregistre = lirePreparationSemaine(SEMAINE);
  assert.equal(enregistre.annulationPossible, true);
  assert.equal(enregistrerPreparationSemaine(SEMAINE, brouillon.empreinte, { riz: 350 }, [PRODUIT_RIZ]), false);
  assert.equal(enregistrerPreparationSemaine(SEMAINE, enregistre.empreinte, { riz: 350 }, [PRODUIT_RIZ]), false);
  assert.equal(annulerPreparationSemaine(SEMAINE, brouillon.empreinte), false);
  assert.equal(annulerPreparationSemaine(SEMAINE, enregistre.empreinte), true);
  assert.equal(annulerPreparationSemaine(SEMAINE, enregistre.empreinte), false);
  assert.deepEqual(lirePlacardPour(SUIVANTE), {});

  // Après correction du caddie, seul le produit encore coché peut être enregistré.
  const lignes = [ligne("riz", 1_000), ligne("pates", 500)];
  const restes = restesDurables(lignes, { riz: false, pates: true }, { riz: 500, pates: 300 }, {});
  const recalcule = preparerStock({}, lignes, {}, [], restes, { riz: 350, pates: 150 });
  const revision = lirePreparationSemaine(SEMAINE);
  assert.equal(enregistrerPreparationSemaine(SEMAINE, revision.empreinte, recalcule.stock, recalcule.produits), true);
  assert.deepEqual(lirePlacardPour(SUIVANTE), { pates: 150 });
});

test("une vue ancienne ne peut ni remplacer ni annuler un report plus récent", (t) => {
  const { natif } = simulerNavigateur(t);
  const premier = lirePreparationSemaine(SEMAINE);
  const prochainObsolete = lirePreparationSemaine(SUIVANTE);
  assert.equal(enregistrerPreparationSemaine(SEMAINE, premier.empreinte, { riz: 350 }, [PRODUIT_RIZ]), true);
  const premierEnregistre = lirePreparationSemaine(SEMAINE);
  const produit = { ...PRODUIT_RIZ, grammes: 475 };
  assert.equal(enregistrerPreparationSemaine(SUIVANTE, prochainObsolete.empreinte, { riz: 475 }, [produit]), false);
  const prochain = lirePreparationSemaine(SUIVANTE);
  assert.equal(enregistrerPreparationSemaine(SUIVANTE, prochain.empreinte, { riz: 475 }, [produit]), true);
  assert.deepEqual(stockComplet(SEMAINE), {}, "le report anticipé de B ne modifie toujours pas le panier de A");
  assert.deepEqual(stockComplet(SUIVANTE), { riz: 350 });
  const avantEssai = natif.get("miam.placard.v2");
  const ancienRelu = lirePreparationSemaine(SEMAINE);
  assert.equal(ancienRelu.dernier, SUIVANTE);
  assert.equal(enregistrerPreparationSemaine(SEMAINE, ancienRelu.empreinte, { riz: 350 }, [PRODUIT_RIZ]), false);
  assert.equal(annulerPreparationSemaine(SEMAINE, premierEnregistre.empreinte), false);
  assert.equal(annulerPreparationSemaine(SEMAINE, ancienRelu.empreinte), false);
  assert.equal(natif.get("miam.placard.v2"), avantEssai);
  const dernier = lirePreparationSemaine(SUIVANTE);
  assert.equal(annulerPreparationSemaine(SUIVANTE, dernier.empreinte), true);
  assert.deepEqual(lirePlacardPour(SUIVANTE), { riz: 350 });
  assert.deepEqual(lirePreparationSemaine(SEMAINE).report, [PRODUIT_RIZ]);
});

test("le placard daté préexistant est conservé après une préparation et son annulation", (t) => {
  const { natif } = simulerNavigateur(t);
  natif.set("miam.placard.v2", JSON.stringify({ semaine: SEMAINE, avant: { riz: 120 }, apres: { riz: 180 } }));
  const suite = lirePreparationSemaine(SUIVANTE);
  const produit = { ...PRODUIT_RIZ, grammes: 210 };
  assert.equal(suite.dernier, SEMAINE);
  assert.deepEqual(suite.avant, { riz: 180 });
  assert.equal(enregistrerPreparationSemaine(SUIVANTE, suite.empreinte, { riz: 210 }, [produit]), true);
  const fait = lirePreparationSemaine(SUIVANTE);
  assert.equal(annulerPreparationSemaine(SUIVANTE, fait.empreinte), true);
  assert.deepEqual(lirePlacardPour(SEMAINE), { riz: 120 });
  assert.deepEqual(lirePlacardPour(SUIVANTE), { riz: 180 });
});

test("une modification du vide-frigo invalide une préparation ouverte", (t) => {
  const { natif } = simulerNavigateur(t);
  const brouillon = lirePreparationSemaine(SEMAINE);
  natif.set("miam.videfrigo", JSON.stringify(["riz"]));
  assert.equal(enregistrerPreparationSemaine(SEMAINE, brouillon.empreinte, { riz: 350 }, [PRODUIT_RIZ]), false);
  assert.equal(natif.has("miam.placard.v2"), false);
});

test("un quota plein ne rétablit pas un ancien placard au milieu du parcours", (t) => {
  const { natif, panne } = simulerNavigateur(t);
  const ancien = { semaine: "2026-12-07", avant: {}, apres: { riz: 150 } };
  natif.set("miam.placard.v2", JSON.stringify(ancien));
  const brouillon = lirePreparationSemaine(SEMAINE);
  panne.ecriture = true;
  assert.equal(enregistrerPreparationSemaine(SEMAINE, brouillon.empreinte, { riz: 350 }, [PRODUIT_RIZ]), true);
  assert.deepEqual(lirePlacardPour(SEMAINE), { riz: 150 });
  assert.deepEqual(lirePlacardPour(SUIVANTE), { riz: 350 });
  assert.deepEqual(JSON.parse(natif.get("miam.placard.v2")!), ancien);
  const enregistre = lirePreparationSemaine(SEMAINE);
  assert.equal(enregistre.persistant, false, "le repli mémoire ne doit pas laisser croire à une sauvegarde durable");
  assert.equal(annulerPreparationSemaine(SEMAINE, enregistre.empreinte), true);
  assert.deepEqual(lirePlacardPour(SUIVANTE), { riz: 150 });
});

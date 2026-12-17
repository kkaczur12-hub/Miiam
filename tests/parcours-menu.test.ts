import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { commencerParcoursMenu, lireParcoursMenu, validerEtapeMenu } from "../src/lib/parcours-menu";

const local = new Map<string, string>();

beforeEach(() => {
  local.clear();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => local.get(key) ?? null,
        setItem: (key: string, value: string) => local.set(key, value),
        removeItem: (key: string) => local.delete(key),
      },
    },
  });
});
afterEach(() => Reflect.deleteProperty(globalThis, "window"));

test("un cache ou une visite directe n'est pas la preuve d'un menu", () => {
  local.set("miam.menu_cache", JSON.stringify({ reponse: { menu: { nb_recettes: 15 } } }));
  local.set("miam.etapes", JSON.stringify(["visite", "menu", "mur"]));
  assert.deepEqual(lireParcoursMenu(), { existe: false, commence: false, derniere: -1, reprendre: "/commencer" });
  assert.equal(validerEtapeMenu(7), false);
});

test("une réponse partielle reprend au bon écran ; les sauts sont refusés", () => {
  local.set("miam.reponses", JSON.stringify({ magasin: "aldi" }));
  commencerParcoursMenu();
  assert.equal(lireParcoursMenu().reprendre, "/q/1");
  assert.equal(validerEtapeMenu(7), false);
  assert.equal(validerEtapeMenu(1), true);
  assert.equal(validerEtapeMenu(2), true);
  assert.equal(validerEtapeMenu(1), true);
  assert.equal(lireParcoursMenu().reprendre, "/q/3");
  assert.equal(lireParcoursMenu().existe, false);
});

test("le dernier écran validé autorise le calcul et un retour conserve le parcours", () => {
  local.set("miam.reponses", JSON.stringify({ magasin: "lidl" }));
  commencerParcoursMenu();
  for (let i = 1; i <= 7; i++) assert.equal(validerEtapeMenu(i), true);
  commencerParcoursMenu();
  assert.equal(lireParcoursMenu().existe, true);
  assert.equal(lireParcoursMenu().reprendre, "/menu");
});

test("un questionnaire réellement terminé sur l’ancienne version reste reconnu", () => {
  local.set("miam.reponses", JSON.stringify({ magasin: "leclerc" }));
  local.set("miam.etapes", JSON.stringify(["questionnaire", "menu"]));
  assert.equal(lireParcoursMenu().existe, true);
});

test("une formule ou des choix corrompus ne créent pas un menu fictif", () => {
  local.set("miam.parcours-menu.v1", "99");
  local.set("miam.abonne", "1");
  local.set("miam.reponses", JSON.stringify({ magasin: "" }));
  assert.equal(lireParcoursMenu().existe, false);
  assert.equal(lireParcoursMenu().reprendre, "/commencer");
});

import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { stockage } from "../src/lib/stockage";

/** Pas de dépendance navigateur : on simule les exceptions de l'API Storage. */
function simulerNavigateur(t: TestContext, entrees: [string, string][] = []) {
  const natif = new Map(entrees);
  const panne = { acces: false, ecriture: false, suppression: false };
  const localStorage = {
    getItem: (cle: string) => natif.get(cle) ?? null,
    setItem(cle: string, valeur: string) {
      if (panne.ecriture) throw new DOMException("Stockage plein", "QuotaExceededError");
      natif.set(cle, valeur);
    },
    removeItem(cle: string) {
      if (panne.suppression) throw new DOMException("Stockage bloqué", "SecurityError");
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
    if (initial) Object.defineProperty(globalThis, "window", initial);
    else Reflect.deleteProperty(globalThis, "window");
  });
  return { natif, panne };
}

test("un nouveau choix prime sur le choix persistant quand le quota est plein", (t) => {
  const cle = "choix";
  const { natif, panne } = simulerNavigateur(t, [[cle, "Lidl"]]);
  panne.ecriture = true;
  stockage.setItem(cle, "Aldi");
  assert.equal(natif.get(cle), "Lidl");
  assert.equal(stockage.getItem(cle), "Aldi");

  panne.ecriture = false;
  stockage.setItem(cle, "Leclerc");
  assert.equal(natif.get(cle), "Leclerc");
  natif.set(cle, "Carrefour");
  assert.equal(stockage.getItem(cle), "Carrefour");
});

test("une suppression refusée ne fait pas réapparaître l'ancienne valeur", (t) => {
  const cle = "selection";
  const { natif, panne } = simulerNavigateur(t, [[cle, "Aldi"]]);
  panne.suppression = true;
  stockage.removeItem(cle);
  assert.equal(natif.get(cle), "Aldi");
  assert.equal(stockage.getItem(cle), null);

  panne.suppression = false;
  stockage.removeItem(cle);
  assert.equal(natif.has(cle), false);
  natif.set(cle, "Lidl");
  assert.equal(stockage.getItem(cle), "Lidl");
});

test("un navigateur qui refuse l'accès au stockage reste utilisable", (t) => {
  const cle = "reponses";
  const { panne } = simulerNavigateur(t);
  panne.acces = true;
  assert.equal(stockage.getItem(cle), null);
  stockage.setItem(cle, "Intermarché");
  assert.equal(stockage.getItem(cle), "Intermarché");
  stockage.removeItem(cle);
  assert.equal(stockage.getItem(cle), null);
});

test("une valeur connue reste lisible en panne, mais un effacement ailleurs prévaut", (t) => {
  const cle = "pref";
  const { natif, panne } = simulerNavigateur(t, [[cle, "plaque"]]);
  assert.equal(stockage.getItem(cle), "plaque");
  panne.acces = true;
  assert.equal(stockage.getItem(cle), "plaque");
  panne.acces = false;
  natif.delete(cle);
  assert.equal(stockage.getItem(cle), null);
  panne.acces = true;
  assert.equal(stockage.getItem(cle), null);
});

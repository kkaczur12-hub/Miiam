/**
 * Le localStorage, sans jamais lever d'exception.
 *
 * Safari en navigation privée stricte, un navigateur intégré d'application, un
 * stockage plein ou des données de site bloquées : dans tous ces cas,
 * `localStorage.setItem` lève une exception. Elle tombait au milieu d'un geste — le
 * premier tap sur un logo d'enseigne levait avant la navigation, et le tunnel mourait
 * sur son tout premier écran.
 *
 * Ici, une lecture qui échoue rend `null`, une écriture qui échoue est gardée en
 * mémoire pour la durée de l'onglet. Le produit reste utilisable de bout en bout ; il
 * oubliera simplement tout à la fermeture, ce qui est le contrat d'une navigation
 * privée.
 */
const memoire = new Map<string, string>();

function natif(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export const stockage = {
  getItem(cle: string): string | null {
    try {
      const v = natif()?.getItem(cle);
      if (v !== null && v !== undefined) return v;
    } catch {}
    return memoire.get(cle) ?? null;
  },
  setItem(cle: string, valeur: string): void {
    memoire.set(cle, valeur);
    try {
      natif()?.setItem(cle, valeur);
    } catch {}
  },
  removeItem(cle: string): void {
    memoire.delete(cle);
    try {
      natif()?.removeItem(cle);
    } catch {}
  },
};

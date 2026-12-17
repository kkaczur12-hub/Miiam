/**
 * Le localStorage, sans jamais lever d'exception.
 *
 * Safari en navigation privée stricte, un navigateur intégré d'application, un
 * stockage plein ou des données de site bloquées : dans tous ces cas,
 * `localStorage.setItem` lève une exception. Elle tombait au milieu d'un geste — le
 * premier tap sur un logo d'enseigne levait avant la navigation, et le tunnel mourait
 * sur son tout premier écran.
 *
 * Une écriture refusée reste en mémoire pour la durée de l'onglet et prend le pas
 * sur l'ancienne valeur native, éventuellement toujours lisible. Une suppression
 * refusée prévaut aussi : elle ne doit pas faire revenir ce qu'on vient d'effacer.
 * En fonctionnement normal, le stockage natif reste la source de vérité, notamment
 * quand un autre onglet modifie ou efface une clé.
 */
const memoire = new Map<string, { valeur: string | null; nonPersistante: boolean }>();

export const stockage = {
  getItem(cle: string): string | null {
    if (typeof window === "undefined") return null;
    const memorisee = memoire.get(cle);
    if (memorisee?.nonPersistante) return memorisee.valeur;

    try {
      const valeur = window.localStorage.getItem(cle);
      if (valeur === null) memoire.delete(cle);
      else memoire.set(cle, { valeur, nonPersistante: false });
      return valeur;
    } catch {
      return memorisee?.valeur ?? null;
    }
  },
  setItem(cle: string, valeur: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(cle, valeur);
      memoire.set(cle, { valeur, nonPersistante: false });
    } catch {
      memoire.set(cle, { valeur, nonPersistante: true });
    }
  },
  removeItem(cle: string): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(cle);
      memoire.delete(cle);
    } catch {
      memoire.set(cle, { valeur: null, nonPersistante: true });
    }
  },
};

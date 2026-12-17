"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  annulerPreparationSemaine,
  enregistrerPreparationSemaine,
  lirePreparationSemaine,
  lireVideFrigo,
  type ProduitReport,
} from "@/lib/placard";
import { dateSemaineSuivante, preparerStock, restesDurables } from "@/lib/preparation-semaine";
import type { LigneCourses } from "@/lib/types";
import { lireCoches, lireSemaine } from "@/lib/menu-client";
import { Icone } from "./Icones";
import styles from "./PreparationSemaine.module.css";

interface Props {
  semaine: string;
  lignes: readonly LigneCourses[];
  coches: Readonly<Record<string, boolean>>;
  besoins: Readonly<Record<string, number>>;
  prisAuStock: Readonly<Record<string, number>>;
  disabled?: boolean;
}

interface Choix {
  actif: boolean;
  texte: string;
}

const dates = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const nombres = new Intl.NumberFormat("fr-FR");

function instantane(semaine: string) {
  return { semaine, etat: lirePreparationSemaine(semaine), videFrigo: lireVideFrigo() };
}

function quantite(p: ProduitReport) {
  return `${nombres.format(p.grammes)} ${p.unite ?? "g"}`;
}

/** Pas de changement de menu, aucune écriture tant que le report n'est pas confirmé. */
export function PreparationSemaine({ semaine, lignes, coches, besoins, prisAuStock, disabled }: Props) {
  const [snapshot, setSnapshot] = useState<ReturnType<typeof instantane> | null>(null);
  const [revision, setRevision] = useState<{ signature: string; choix: Map<string, Choix> } | null>(null);
  const [annonce, setAnnonce] = useState("");
  const [erreur, setErreur] = useState("");
  const titre = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const relire = () => setSnapshot(instantane(semaine));
    relire();
    window.addEventListener("storage", relire);
    window.addEventListener("pageshow", relire);
    return () => {
      window.removeEventListener("storage", relire);
      window.removeEventListener("pageshow", relire);
    };
  }, [semaine]);

  const suivante = dateSemaineSuivante(semaine);
  if (!suivante || snapshot?.semaine !== semaine) return null;
  const { etat, videFrigo } = snapshot;
  const date = dates.format(new Date(`${suivante}T12:00:00Z`));
  const achetables = lignes.filter((l) => !l.dejaPossede && !l.placard);
  const fini = achetables.length > 0 && achetables.every(
    (l) => Object.hasOwn(coches, l.ingredient_id) && coches[l.ingredient_id] === true,
  );
  const restes = fini ? restesDurables(lignes, coches, besoins, prisAuStock, videFrigo) : [];
  const signature = JSON.stringify([semaine, etat.empreinte, restes, Object.entries(prisAuStock).sort()]);
  const vue = revision?.signature === signature ? revision : null;
  const majPossible = etat.dernier === null || etat.dernier < semaine;
  if (!etat.report && (!fini || restes.length === 0 || !majPossible) && !annonce && !erreur) return null;

  function ouvrir() {
    setErreur("");
    setAnnonce("");
    setRevision({
      signature,
      choix: new Map(restes.map((r) => [r.id, { actif: true, texte: String(r.grammes) }])),
    });
    requestAnimationFrame(() => titre.current?.focus({ preventScroll: true }));
  }

  function revenir() {
    setErreur("");
    setRevision(null);
    requestAnimationFrame(() => titre.current?.focus({ preventScroll: true }));
  }

  function modifier(id: string, patch: Partial<Choix>) {
    setErreur("");
    setRevision((avant) => {
      if (!avant || avant.signature !== signature) return avant;
      const precedent = avant.choix.get(id);
      return precedent ? { ...avant, choix: new Map(avant.choix).set(id, { ...precedent, ...patch }) } : avant;
    });
  }

  function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (disabled || !fini || !vue || !majPossible) return;
    if (navigator.onLine === false) {
      setErreur("Reconnecte-toi puis actualise la liste avant de reporter les produits.");
      return;
    }
    if (lireSemaine() !== semaine) {
      setErreur("La semaine affichée a changé. Rouvre ta liste avant de reporter les produits.");
      return;
    }
    const cases = lireCoches(semaine);
    if (!cases || !achetables.every((l) => Object.hasOwn(cases, l.ingredient_id) && cases[l.ingredient_id] === true)) {
      setErreur("Le caddie a changé. Vérifie de nouveau tes achats avant de reporter les produits.");
      return;
    }
    const confirmes: Array<[string, number]> = [];
    for (const r of restes) {
      const choix = vue.choix.get(r.id);
      if (!choix?.actif) continue;
      const q = Number(choix.texte);
      if (!Number.isInteger(q) || q < 5 || q > r.grammes) {
        setErreur(`Vérifie la quantité de « ${r.nom} » (entre 5 et ${quantite(r)}).`);
        return;
      }
      confirmes.push([r.id, q]);
    }
    const { stock, produits } = preparerStock(etat.avant, lignes, prisAuStock, videFrigo, restes, Object.fromEntries(confirmes));
    if (produits.length === 0) {
      setErreur("Sélectionne au moins un produit à garder ou choisis « Pas maintenant ».");
      return;
    }
    if (!enregistrerPreparationSemaine(semaine, etat.empreinte, stock, produits)) {
      setSnapshot(instantane(semaine));
      setRevision(null);
      setErreur("Le placard a changé depuis cette vérification. Vérifie à nouveau avant de reporter tes produits.");
      return;
    }
    setRevision(null);
    setErreur("");
    setSnapshot(instantane(semaine));
    setAnnonce(`${produits.length} produit${produits.length > 1 ? "s gardés" : " gardé"} pour la prochaine liste.`);
    requestAnimationFrame(() => titre.current?.focus({ preventScroll: true }));
  }

  function annuler() {
    const annule = annulerPreparationSemaine(semaine, etat.empreinte);
    setSnapshot(instantane(semaine));
    if (!annule) {
      setErreur("Le placard a changé depuis ce report. Il n’a pas été modifié.");
      return;
    }
    setErreur("");
    setAnnonce("Report annulé. Ton panier de cette semaine reste inchangé.");
    requestAnimationFrame(() => titre.current?.focus({ preventScroll: true }));
  }

  return (
    <section className={styles.carte} aria-labelledby="titre-preparation-semaine" id="preparation-semaine">
      <div className={styles.entete}>
        <span className={styles.picto} aria-hidden="true">
          <Icone nom={etat.report ? "coche" : "panier"} />
        </span>
        <div>
          <p>Pour la prochaine liste</p>
          <h2 ref={titre} id="titre-preparation-semaine" tabIndex={-1}>
            {etat.report ? "Déjà mis de côté" : vue ? "Que gardes-tu ?" : "Moins à racheter la semaine prochaine"}
          </h2>
        </div>
      </div>

      {etat.report ? (
        <>
          <p className={styles.texte}>
            À partir du <strong>{date}</strong>, ces quantités sont déduites si tu en as besoin. Rien ne change pour cette semaine.
          </p>
          <details className={styles.details}>
            <summary>{etat.report.length} produit{etat.report.length > 1 ? "s" : ""} dans ton placard</summary>
            <ul>
              {etat.report.map((r) => (
                <li key={r.id}><span>{r.nom}</span><strong>{quantite(r)}</strong></li>
              ))}
            </ul>
          </details>
          {!etat.persistant && (
            <p className={styles.note}>Ton navigateur bloque le stockage. Le report reste disponible dans cet onglet uniquement.</p>
          )}
          {etat.annulationPossible && (
            <button type="button" className={styles.secondaire} disabled={disabled} onClick={annuler}>Annuler ce report</button>
          )}
        </>
      ) : vue && fini ? (
        <form onSubmit={valider}>
          <p className={styles.texte}>
            Voici ce qu’il resterait des paquets achetés après les repas prévus. Décoche ou réduis selon ce que tu pourras garder jusqu’au <strong>{date}</strong>.
          </p>
          <p className={styles.note}>Pas de restes de plats ni de produits frais. Pour les produits ouverts, vérifie l’emballage.</p>
          <fieldset className={styles.lignes} disabled={disabled}>
            <legend className="sr-only">Produits à garder pour la prochaine liste</legend>
            {restes.map((r) => {
              const choix = vue.choix.get(r.id);
              if (!choix) return null;
              const unite = r.unite ?? "g";
              return (
                <div className={styles.ligne} key={r.id}>
                  <label>
                    <input type="checkbox" checked={choix.actif} onChange={(e) => modifier(r.id, { actif: e.target.checked })} />
                    <span aria-hidden="true">{r.emoji}</span>
                    <span>{r.nom}<small>Reste estimé : {quantite(r)}</small></span>
                  </label>
                  <span className={styles.quantite}>
                    <input type="number" step={1} min={5} max={r.grammes} inputMode="numeric"
                      aria-label={`Quantité à garder de ${r.nom} en ${unite}`}
                      value={choix.texte} disabled={!choix.actif} required
                      onChange={(e) => modifier(r.id, { texte: e.target.value })} />
                    <span aria-hidden="true">{unite}</span>
                  </span>
                </div>
              );
            })}
          </fieldset>
          <div className={styles.actions}>
            <button type="submit" className={styles.primaire} disabled={disabled}>Enregistrer pour la prochaine liste</button>
            <button type="button" className={styles.secondaire} onClick={revenir}>Pas maintenant</button>
          </div>
        </form>
      ) : majPossible && fini && restes.length > 0 && (
        <>
          <p className={styles.texte}>
            {restes.length === 1
              ? "Il peut rester un produit dans ton placard."
              : `Il peut rester ${restes.length} produits dans ton placard.`} Vérifie ce que tu peux garder pour la prochaine liste.
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.primaire} disabled={disabled} onClick={ouvrir}>Vérifier mes restes</button>
          </div>
        </>
      )}
      <p className={styles.annonce} role="status">{annonce}</p>
      {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}
    </section>
  );
}

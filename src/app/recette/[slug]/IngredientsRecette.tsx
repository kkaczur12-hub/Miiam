"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icone } from "@/components/Icones";
import { euros } from "@/lib/courses";
import { MAX_PORTIONS, quantiteRecette, urlRecette, type IngredientFiche, type Origine } from "./portions";
import styles from "./recette.module.css";

interface Props {
  slug: string;
  origine: Origine;
  debloque: boolean;
  ingredients: IngredientFiche[];
  nbIngredients: number;
  portionsInitiales: number;
  portionsBase: number;
  prixPortion: number;
  magasin?: string;
  appetit?: string;
  nbEtapes: number;
  children: ReactNode;
}

/** Ajustement local à cette recette. Ne modifie ni le foyer ni le panier de la semaine. */
export function IngredientsRecette({
  slug, origine, debloque, ingredients, nbIngredients, portionsInitiales, portionsBase, prixPortion,
  magasin, appetit, nbEtapes, children,
}: Props) {
  const [portions, setPortions] = useState(portionsInitiales);
  const aCuisiner = debloque && nbEtapes > 0;
  const restantes = nbIngredients - ingredients.length;
  const ajuste = portions !== portionsBase || !!appetit;

  function changer(n: number) {
    if (n < 1 || n > MAX_PORTIONS) return;
    setPortions(n);
    // Garder le réglage si on recharge ou si on revient du pas-à-pas,
    // sans ajouter une entrée d'historique à chaque pression.
    const url = new URL(window.location.href);
    url.searchParams.set("portions", String(n));
    window.history.replaceState(null, "", url);
  }

  return (
    <>
      <section className={styles.ingredients} aria-labelledby="titre-ingredients">
        <div className={styles.entete}>
          <h2 id="titre-ingredients">Ingrédients</h2>
          <div className={styles.reglage} role="group" aria-label="Nombre de portions">
            <button type="button" onClick={() => changer(portions - 1)} disabled={portions <= 1} aria-label="Retirer une portion">−</button>
            <output aria-live="polite">{portions} {portions === 1 ? "part" : "parts"}</output>
            <button type="button" onClick={() => changer(portions + 1)} disabled={portions >= MAX_PORTIONS} aria-label="Ajouter une portion">+</button>
          </div>
        </div>

        <p className={styles.estimation} aria-live="polite">
          <strong>≈ {euros(prixPortion * portions)}</strong> d’ingrédients{magasin ? ` · ${magasin}` : ""}
          {appetit && <> · {appetit}</>}
        </p>
        <p className={styles.precision}>Coût estimé des quantités utilisées, pas des paquets entiers.</p>

        <ul className={styles.liste}>
          {ingredients.map((i) => (
            <li key={i.nom}>
              <span aria-hidden>{i.emoji}</span>
              <span>{i.nom}</span>
              <strong className="chiffre">{quantiteRecette(i, portions)}</strong>
            </li>
          ))}
        </ul>
        {restantes > 0 && (
          <p className={styles.verrou}>
            <Icone nom="cadenas" className="h-4 w-4 shrink-0" />
            <span>Encore {restantes} ingrédient{restantes > 1 ? "s" : ""} dans la recette complète</span>
          </p>
        )}
        {ajuste && (
          <p className={styles.precision}>
            La liste ci-dessus est ajustée. Les quantités dans le texte des étapes restent celles de la recette pour {portionsBase} parts.
          </p>
        )}
      </section>

      {children}

      {!debloque && origine === "accueil" && (
        <p className={styles.essai}>
          Envie de voir tes repas de la semaine ? <Link href="/commencer">Créer mon menu gratuit</Link>
        </p>
      )}

      {(!debloque || aCuisiner) && (
        <footer className={styles.actions}>
          <Link
            href={aCuisiner ? urlRecette(slug, origine, portions, true) : "/debloquer"}
            className={styles.action}
            aria-describedby="details-action"
          >
            <Icone nom={aCuisiner ? "poele" : "cadenasOuvert"} className="h-5 w-5 shrink-0" />
            {aCuisiner ? "Cuisiner pas à pas" : "Débloquer la recette"}
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
          <p id="details-action">
            {aCuisiner
              ? `${nbEtapes} étape${nbEtapes > 1 ? "s" : ""} · ${portions} portion${portions > 1 ? "s" : ""}`
              : "Accès payant · Recette complète et mode cuisine"}
          </p>
        </footer>
      )}
    </>
  );
}

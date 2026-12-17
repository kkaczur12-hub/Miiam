import Link from "next/link";
import type { RepasMaquette } from "@/components/MaquetteTelephone";
import { euros } from "@/lib/courses";
import styles from "./SectionHero.module.css";

type HeroProps = {
  repas: RepasMaquette[];
  prixExemple: number | null;
  nbRepas: number;
  nbRecettes: number;
  enseigne: string;
};

/** Le ticket reprend le panier calculé par semaineVitrine, jamais un tarif fixe. */
export function SectionHero({ prixExemple, nbRepas, nbRecettes, enseigne }: HeroProps) {
  const exempleDisponible =
    prixExemple !== null && Number.isFinite(prixExemple) && prixExemple > 0 && nbRepas > 0;

  return (
    <section className={styles.hero} aria-labelledby="titre-accueil">
      <div className={styles.copy}>
        {nbRecettes > 0 && (
          <p className={styles.eyebrow}>
            <svg viewBox="0 0 34 27" width="32" height="25" fill="none"
              stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"
              strokeWidth="1.9" aria-hidden="true">
              <path d="M3 13q1 10 14 10t14-10ZM0.9 13h32M11 25.2h12" />
              <path d="M10 9c2-3-3-4-.5-7m8 7c2-4-3-4-.5-8m8 8c2-3-3-4-.5-7" />
            </svg>
            {nbRecettes.toLocaleString("fr-FR")} recettes
          </p>
        )}
        <h1 className={styles.headline} id="titre-accueil">
          Tes menus.{" "}
          <em>
            Ton budget.
            <svg viewBox="0 0 365 23" preserveAspectRatio="none" aria-hidden="true">
              <path d="M2 14C84 5 238-2 361 8C369 9 360 17 349 17C240 10 129 14 6 22L17 18L1 20Z" />
            </svg>
          </em>
        </h1>
        <p className={styles.lead}>
          Miiam compose tes repas du lundi au vendredi selon tes goûts et estime le prix
          des courses dans ton magasin.
        </p>
        <div className={styles.start}>
          <Link href="/commencer" className={styles.cta} aria-describedby="apercu-gratuit">
            Créer mon menu
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12h17M13 5l7 7-7 7" />
            </svg>
          </Link>
          <p className={styles.free} id="apercu-gratuit">
            2 jours de menus gratuits <span aria-hidden="true">·</span> Sans carte
          </p>
        </div>
      </div>
      <figure className={styles.visual}>
        {/* WebP déjà optimisé, cadrage fixe avant même que la photo arrive. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.photo}
          src="/miiam/hero.webp"
          width={1392}
          height={928}
          alt="Poulet grillé, orzo, légumes rôtis et citron dans une assiette verte."
          fetchPriority="high"
          loading="eager"
        />
        {exempleDisponible && (
          <figcaption className={styles.ticket}>
            <span className={styles.ticketTitle}>Exemple de panier</span>
            <strong className={styles.total}>{euros(prixExemple)}</strong>
            <span className={styles.details}>
              {nbRepas} repas · 1 personne
            </span>
            <span className={styles.fineprint}>
              {enseigne ? `Estimation chez ${enseigne}` : "Montant estimé"}
              <br />hors basiques du placard
            </span>
          </figcaption>
        )}
      </figure>
    </section>
  );
}

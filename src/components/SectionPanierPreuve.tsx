import Image from "next/image";
import Link from "next/link";
import { euros } from "@/lib/courses";
import type { Plan } from "@/lib/planifier";
import { LIBELLE_RAYON, NB_JOURS, NOMS_JOURS, type Ingredient } from "@/lib/types";
import s from "./SectionPanierPreuve.module.css";

type Props = {
  /** Le même calcul que le ticket de l'accueil (semaineVitrine, une personne). */
  exemple: Plan | null;
  enseigne: string;
};

const nombre = new Intl.NumberFormat("fr-FR");
const grammes = (g: number) => `${nombre.format(g)} g`;

/** Prend un vrai écart de conditionnement, sans convertir une pièce en fraction. */
function exempleConditionnement({ resultat, courses }: Plan) {
  const ingredients = new Map<string, Ingredient>();
  for (const jour of resultat.menu.jours) {
    for (const repas of jour.repas) {
      for (const { ingredient } of resultat.recettes.get(repas.recipe_id)?.ingredients ?? []) {
        ingredients.set(ingredient.id, ingredient);
      }
    }
  }

  return courses.lignes
    .flatMap((ligne) => {
      const ingredient = ingredients.get(ligne.ingredient_id);
      const utilise = courses.besoins[ligne.ingredient_id] ?? 0;
      if (
        !ingredient ||
        ingredient.unite_achat !== "g" ||
        ingredient.pas_achat_g < 80 ||
        ligne.placard ||
        ligne.dejaPossede ||
        (ligne.prisAuPlacard ?? 0) > 0 ||
        utilise <= 0 ||
        ligne.quantite_g <= utilise
      ) {
        return [];
      }
      return [{ ingredient, ligne, utilise }];
    })
    .sort((a, b) => {
      // Un paquet d’épicerie bien identifiable parle mieux qu'un arbitrage sur
      // le poids des légumes. Cette préférence ne change ni le menu ni son prix.
      const preference = (i: Ingredient) =>
        /spaghetti|pates|riz|lentilles/.test(i.slug) ? 2 : i.rayon === "epicerie_salee" ? 1 : 0;
      return preference(b.ingredient) - preference(a.ingredient) || a.ligne.quantite_g - b.ligne.quantite_g;
    })[0];
}

export function SectionPanierPreuve({ exemple, enseigne }: Props) {
  if (
    !exemple ||
    !enseigne ||
    exemple.resultat.menu.nb_recettes < NB_JOURS ||
    !Number.isFinite(exemple.courses.resteAAcheter) ||
    exemple.courses.resteAAcheter <= 0
  ) {
    return null;
  }

  const { resultat, courses } = exemple;
  const diners = resultat.menu.jours.flatMap((jour) => {
    const diner = jour.repas.find((p) => p.creneau === "diner");
    const recette = diner && resultat.recettes.get(diner.recipe_id);
    const nomJour = NOMS_JOURS[jour.jour];
    return recette && nomJour && Number.isFinite(recette.cout_portion) ? [{ nomJour, recette }] : [];
  });
  if (diners.length !== NB_JOURS) return null;

  const conditionnement = exempleConditionnement(exemple);
  const aAcheter = courses.lignes.filter(
    (l) => !l.placard && !l.dejaPossede && l.quantite_g > 0,
  ).length;

  return (
    <section id="exemple-panier" className={s.section} aria-labelledby="titre-exemple-panier">
      <div className={s.intro}>
        <div>
          <p className={s.surtitre}><span aria-hidden="true" /> Un exemple, pas une promesse</p>
          <h2 id="titre-exemple-panier">De l’assiette à la caisse.</h2>
        </div>
        <p>
          Voici {nombre.format(resultat.menu.nb_recettes)} repas calculés par Miiam pour une personne,
          du lundi au vendredi. Une portion et un panier, ce n’est pas le même prix.
        </p>
      </div>

      <div className={s.comparatif}>
        <div className={s.menu}>
          <div className={s.enTeteMenu}>
            <h3>Les cinq dîners</h3>
            <span>Prix à la portion</span>
          </div>
          <ul className={s.diners} role="list">
            {diners.map(({ nomJour, recette }) => (
              <li key={nomJour} className={s.diner}>
                <span className={s.vignette} aria-hidden="true">
                  {recette.image_url?.startsWith("/plats/") ? (
                    <Image
                      src={recette.image_url}
                      alt=""
                      width={48}
                      height={48}
                      sizes="(min-width: 640px) 48px, 40px"
                    />
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4.25" />
                    </svg>
                  )}
                </span>
                <div className={s.repas}>
                  <span>{nomJour}</span>
                  <p>{recette.titre}</p>
                </div>
                <span className={s.portion}>
                  {euros(recette.cout_portion)}
                  <span className="sr-only"> par portion</span>
                </span>
              </li>
            ))}
          </ul>
          <p className={s.noteMenu}>
            Le prix à la portion ne compte que les quantités utilisées dans le plat.
          </p>
        </div>

        <div className={s.scene}>
          <Image
            src="/miiam/panier.webp"
            alt=""
            fill
            sizes="(min-width: 768px) 38rem, calc(100vw - 2.5rem)"
            className={s.photo}
          />
          <span className={s.photoNote} aria-hidden="true">Illustration</span>
          <div className={s.ticket}>
            <div className={s.enteteTicket}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3.5 9h17l-2.25 11h-12.5L3.5 9Zm3-1 3.2-5m7.8 5-3.2-5M9 12l.7 5m5.3-5-.7 5" />
              </svg>
              <h3>Panier estimé · {enseigne}</h3>
            </div>
            <p className={s.total}>{euros(courses.resteAAcheter)}</p>
            <p className={s.lignesTicket}>
              <strong>{nombre.format(aAcheter)} ingrédients à acheter</strong>
              {" · "}Hors fonds de placard.
            </p>
            {conditionnement ? (
              <div className={s.detailTicket}>
                <p className={s.ingredient}>
                  {conditionnement.ingredient.nom}
                  <span>{LIBELLE_RAYON[conditionnement.ligne.rayon]}</span>
                </p>
                <dl className={s.quantites}>
                  <div>
                    <dt>Utilisés au menu</dt>
                    <dd>{grammes(conditionnement.utilise)}</dd>
                  </div>
                  <div>
                    <dt>À acheter</dt>
                    <dd>{conditionnement.ligne.quantite_affichee}</dd>
                  </div>
                </dl>
                <div className={s.jauge} aria-hidden="true">
                  <div style={{ width: `${(conditionnement.utilise / conditionnement.ligne.quantite_g) * 100}%` }} />
                </div>
              </div>
            ) : null}
            <p className={s.noteTicket}>
              Le panier compte les formats entiers à acheter. Le total peut varier en magasin.
            </p>
          </div>
        </div>
      </div>

      <div className={s.action}>
        <p>
          <strong>Et avec ton budget&nbsp;?</strong>
          <span>Deux jours à découvrir gratuitement, sans carte.</span>
        </p>
        <Link href="/commencer">
          Composer mon menu
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </Link>
      </div>
    </section>
  );
}

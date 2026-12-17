import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BoutonFavori } from "@/components/BoutonFavori";
import { EtapesRecette } from "@/components/EtapesRecette";
import { Icone } from "@/components/Icones";
import { accesServeur, NOM_COOKIE } from "@/lib/comptes";
import { coutPortion, euros } from "@/lib/courses";
import { magasinParId, recetteParSlug } from "@/lib/requetes";
import {
  CRENEAU_DU_TYPE,
  LIBELLE_ALLERGENE,
  LIBELLE_AMBIANCE,
  LIBELLE_APPETIT,
  LIBELLE_CRENEAU,
  LIBELLE_MATERIEL,
} from "@/lib/types";
import { IngredientsRecette } from "./IngredientsRecette";
import { contexteRecette, ingredientPourUnePart } from "./portions";
import styles from "./recette.module.css";

export const dynamic = "force-dynamic";

const RETOURS = {
  accueil: { href: "/#recettes-titre", nom: "Recettes", label: "Revenir aux recettes de l’accueil" },
  favoris: { href: "/favoris", nom: "Favoris", label: "Revenir aux favoris" },
  menu: { href: "/menu", nom: "Menu", label: "Revenir au menu" },
};

export default async function FicheRecette({ params, searchParams }: PageProps<"/recette/[slug]">) {
  const { slug } = await params;
  const r = await recetteParSlug(slug);
  if (!r) notFound();

  const jar = await cookies();
  const magasin = await magasinParId(jar.get("miam_magasin")?.value ?? "");
  const base = r.portions_base || 2;
  const { origine, portions, coefficient, faim } = contexteRecette(
    await searchParams, jar.get("miam_appetit")?.value, base,
  );
  const retour = RETOURS[origine];

  // Exactement la même formule et le même arrondi que la carte du menu.
  const prixPortion = Math.round(coutPortion(r, magasin?.coef_prix ?? 1) * coefficient * 100) / 100;
  const parPart = (n: number) => Math.round(n * coefficient);
  const temps = r.temps_prep_min + r.temps_cuisson_min;

  // Seule la session signée autorise la fiche complète. Filtrer AVANT tout
  // passage au navigateur, y compris pour le calculateur de portions.
  const { debloque } = accesServeur(jar.get(NOM_COOKIE)?.value);
  const toutesEtapes = r.etapes ?? [];
  const etapes = debloque ? toutesEtapes : toutesEtapes.slice(0, 1);
  const ingredients = (debloque ? r.ingredients : r.ingredients.slice(0, 2))
    .map((ligne) => ingredientPourUnePart(ligne, base, coefficient));

  return (
    <main className={`lecture ${styles.fiche}`}>
      <div className={styles.photo}>
        {r.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.image_url} alt={r.titre} width={768} height={1024} fetchPriority="high" />
        ) : (
          <Icone nom="assiette" className="h-20 w-20 text-sapin/40" />
        )}
        <div className={styles.outils}>
          <Link href={retour.href} aria-label={retour.label}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20 12H4m7-7-7 7 7 7" />
            </svg>
            {retour.nom}
          </Link>
          <BoutonFavori slug={r.slug} titre={r.titre} />
        </div>
      </div>

      <article className={styles.texte}>
        <header>
          <p className={styles.rubrique}>
            <span>{LIBELLE_CRENEAU[CRENEAU_DU_TYPE[r.type_repas]]}</span>
            {r.tags.map((t) => <span key={t}>{LIBELLE_AMBIANCE[t]}</span>)}
          </p>
          <h1 className={styles.titre}>{r.titre}</h1>
          <dl className={styles.reperes} aria-label="Temps total et estimations par portion">
            <Chiffre valeur={euros(prixPortion)} libelle="Coût / portion" />
            <Chiffre valeur={`${temps} min`} libelle="Temps total" />
            <Chiffre valeur={String(parPart(r.kcal_portion))} libelle="kcal / portion" />
            <Chiffre valeur={`${parPart(r.proteines_portion)} g`} libelle="Protéines" />
            <Chiffre valeur={`${parPart(r.glucides_portion)} g`} libelle="Glucides" />
            <Chiffre valeur={`${parPart(r.lipides_portion)} g`} libelle="Lipides" />
          </dl>

          <div className={styles.notes}>
            <p>
              <Icone nom="horloge" />
              <span>
                {r.temps_prep_min} min de préparation · {r.temps_cuisson_min ? `${r.temps_cuisson_min} min de cuisson` : "Sans cuisson"}
              </span>
            </p>
            {r.materiel.length > 0 && (
              <p>
                <Icone nom="poele" />
                <span><strong>Matériel :</strong> {r.materiel.map((m) => LIBELLE_MATERIEL[m]).join(", ")}</span>
              </p>
            )}
            {r.allergenes.length > 0 && (
              <p>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v6m0 4h.01" />
                </svg>
                <span><strong>Allergènes :</strong> {r.allergenes.map((a) => LIBELLE_ALLERGENE[a]).join(", ")}</span>
              </p>
            )}
          </div>
        </header>

        <IngredientsRecette
          key={`${r.slug}:${portions}`}
          slug={r.slug}
          origine={origine}
          debloque={debloque}
          ingredients={ingredients}
          nbIngredients={r.ingredients.length}
          portionsInitiales={portions}
          portionsBase={base}
          prixPortion={prixPortion}
          magasin={magasin?.nom}
          appetit={faim === "normale" ? undefined : LIBELLE_APPETIT[faim]}
          nbEtapes={toutesEtapes.length}
        >
          <EtapesRecette etapes={etapes} nbEtapes={toutesEtapes.length} astuce={debloque ? r.astuce : null} />
        </IngredientsRecette>
      </article>
    </main>
  );
}

function Chiffre({ valeur, libelle }: { valeur: string; libelle: string }) {
  return (
    <div>
      <dt>{libelle}</dt>
      <dd className="chiffre">{valeur}</dd>
    </div>
  );
}

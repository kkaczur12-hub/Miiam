import { cookies } from "next/headers";
import { accesServeur, NOM_COOKIE } from "@/lib/comptes";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BoutonFavori } from "@/components/BoutonFavori";
import { EtapesRecette } from "@/components/EtapesRecette";
import { COULEUR_AMBIANCE } from "@/lib/couleurs";
import { coutPortion, euros, formaterQuantite } from "@/lib/courses";
import { magasinParId, recetteParSlug } from "@/lib/requetes";
import { COEF_APPETIT, LIBELLE_ALLERGENE, LIBELLE_AMBIANCE, type Appetit, type Etape } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Écran 11 — la fiche recette.
 * Photo, titre, étiquettes, puis six chiffres qui se lisent d'un coup d'œil.
 */
export default async function FicheRecette({ params, searchParams }: PageProps<"/recette/[slug]">) {
  const { slug } = await params;
  const depuisAccueil = (await searchParams).depuis === "accueil";
  const r = await recetteParSlug(slug);
  if (!r) notFound();

  // Le prix doit être exactement celui affiché sur le menu : même enseigne,
  // même coefficient. L'enseigne vient du cookie posé au premier écran.
  const jar = await cookies();
  const magasin = await magasinParId(jar.get("miam_magasin")?.value ?? "");
  const appetit = jar.get("miam_appetit")?.value as Appetit | undefined;
  const coefAppetit = (appetit && COEF_APPETIT[appetit]) || 1;
  const prixPortion = Math.round(coutPortion(r, magasin?.coef_prix ?? 1) * coefAppetit * 100) / 100;

  const temps = r.temps_prep_min + r.temps_cuisson_min;
  const toutesEtapes = (r.etapes ?? []) as Etape[];

  // Les étapes payantes ne quittent pas le serveur pour un visiteur non abonné :
  // les envoyer floutées en CSS laisserait la barrière tomber d'un clic droit.
  // On ne transmet que la première, celle qu'on montre volontairement.
  // La session signée fait autorité, jamais le cookie `miam_abonne` : celui-ci est posé
  // par le navigateur, donc falsifiable, et une ligne dans la console suffisait à obtenir
  // les ingrédients et la préparation des 890 recettes.
  const { debloque: abonne } = accesServeur((await cookies()).get(NOM_COOKIE)?.value);
  const etapes = abonne ? toutesEtapes : toutesEtapes.slice(0, 1);

  // Les ingrédients aussi sont derrière le mur : c'est ce qui permet de cuisiner
  // sans l'app. On en montre deux — assez pour juger ce qu'il y a dedans.
  const ingredients = abonne ? r.ingredients : r.ingredients.slice(0, 2);
  const ingredientsCaches = r.ingredients.length - ingredients.length;

  return (
    <main className="lecture mx-auto w-full max-w-md pb-24">
      {/* La photo est haute de 36 % de l'écran, plus jamais d'un rapport fixe.
          Elle était en `aspect-[3/4]` : sur un téléphone de 390 px de large, cela faisait
          520 px de photo, soit 62 % d'un écran de 844 px. Le titre n'apparaissait qu'à
          552 px du haut, et les macros — la raison pour laquelle cette fiche est crédible —
          arrivaient tout en bas de l'écran. En unités de hauteur d'écran dynamique (dvh, pour que la barre d'outils du
          navigateur ne fasse pas sauter la photo au scroll), elle s'adapte
          au téléphone au lieu de suivre sa propre largeur, et les bornes l'empêchent d'être
          ridicule sur un petit écran ou envahissante sur une tablette. */}
      <div className="relative">
        {r.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={r.image_url}
            alt={r.titre}
            width={768}
            height={1024}
            // La plus grande image de l'écran, donc celle qui décide du ressenti de
            // vitesse. Sans cette priorité, le navigateur la met en file derrière les
            // fichiers de la page et la fiche reste grise une seconde de trop.
            fetchPriority="high"
            className="h-[36dvh] min-h-[190px] max-h-[320px] w-full object-cover"
          />
        ) : (
          <div className="flex h-[36dvh] min-h-[190px] max-h-[320px] w-full items-center justify-center bg-creme-profond text-6xl">
            🍽️
          </div>
        )}

        {/* Les deux boutons flottants respectent l'encoche : posés à 16 px du haut, ils
            passaient sous la barre d'état une fois l'app installée sur l'écran d'accueil. */}
        <Link
          href={depuisAccueil ? "/#recettes-titre" : "/menu"}
          aria-label={depuisAccueil ? "Revenir aux recettes de l’accueil" : "Revenir au menu"}
          className="absolute left-4 flex h-10 w-10 items-center justify-center rounded-full bg-creme/90 text-sapin shadow-carte backdrop-blur"
          style={{ top: "max(1rem, env(safe-area-inset-top))" }}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>

        <div className="absolute right-4" style={{ top: "max(1rem, env(safe-area-inset-top))" }}>
          <BoutonFavori slug={r.slug} titre={r.titre} />
        </div>
      </div>

      <div className="-mt-7 rounded-t-carte bg-creme px-5 pt-6">
        <h1 className="text-[1.875rem] leading-tight text-sapin">{r.titre}</h1>

        {r.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {r.tags.map((t) => (
              <span
                key={t}
                className={`rounded-full px-3 py-1 text-sm font-medium ${COULEUR_AMBIANCE[t]}`}
              >
                {LIBELLE_AMBIANCE[t]}
              </span>
            ))}
          </div>
        )}

        {/* Les six chiffres. Ce bloc est la raison pour laquelle on est crédible sur les macros. */}
        <div className="mt-5 grid grid-cols-3 overflow-hidden rounded-carte bg-carte shadow-carte">
          <Chiffre valeur={`${arrondi(r.proteines_portion)} g`} libelle="Protéines" />
          <Chiffre valeur={`${arrondi(r.glucides_portion)} g`} libelle="Glucides" />
          <Chiffre valeur={`${arrondi(r.lipides_portion)} g`} libelle="Lipides" />
          <Chiffre valeur={String(Math.round(r.kcal_portion))} libelle="Calories" fort />
          <Chiffre valeur={euros(prixPortion)} libelle="€ / pers." fort />
          <Chiffre valeur={`${temps} min`} libelle="Temps" fort />
        </div>

        {r.allergenes.length > 0 && (
          <p className="mt-4 text-sm text-texte-doux">
            <span className="font-semibold text-texte">Allergènes :</span>{" "}
            {r.allergenes.map((a) => LIBELLE_ALLERGENE[a]).join(", ")}
          </p>
        )}

        <h2 className="mt-7 text-xl text-sapin">
          Ingrédients{" "}
          <span className="text-base font-normal text-texte-doux">
            pour {r.portions_base} personnes
          </span>
        </h2>
        <ul className="mt-3 divide-y divide-trait rounded-carte bg-carte px-4 shadow-carte">
          {ingredients.map(({ ingredient, quantite_g }) => (
            <li key={ingredient.id} className="flex items-center gap-3 py-3">
              <span className="text-xl leading-none">{ingredient.emoji}</span>
              <span className="flex-1 text-texte">{ingredient.nom}</span>
              <span className="chiffre text-texte-doux">
                {formaterQuantite(ingredient, quantite_g)}
              </span>
            </li>
          ))}

          {ingredientsCaches > 0 && (
            <li className="space-y-2.5 py-3" aria-hidden>
              {Array.from({ length: Math.min(3, ingredientsCaches) }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="h-5 w-5 shrink-0 rounded-full bg-creme-profond" />
                  <span
                    className="h-3 rounded-full bg-creme-profond"
                    style={{ width: `${58 - i * 12}%` }}
                  />
                </div>
              ))}
            </li>
          )}
        </ul>

        {ingredientsCaches > 0 && (
          <p className="mt-2 text-center text-sm text-texte-doux">
            {ingredientsCaches} autre{ingredientsCaches > 1 ? "s" : ""} ingrédient
            {ingredientsCaches > 1 ? "s" : ""} avec les quantités exactes.
          </p>
        )}

        <EtapesRecette
          etapes={etapes}
          nbEtapes={toutesEtapes.length}
          astuce={abonne ? r.astuce : null}
          titre={r.titre}
          slug={r.slug}
        />
      </div>
    </main>
  );
}

function Chiffre({ valeur, libelle, fort }: { valeur: string; libelle: string; fort?: boolean }) {
  return (
    <div className="border-b border-r border-trait px-2 py-3 text-center last:border-r-0 [&:nth-child(3n)]:border-r-0 [&:nth-child(n+4)]:border-b-0">
      <div className={`chiffre ${fort ? "text-[1.375rem] text-sapin" : "text-[1.125rem] text-texte"}`}>
        {valeur}
      </div>
      <div className="mt-0.5 text-[0.75rem] text-texte-doux">{libelle}</div>
    </div>
  );
}

function arrondi(n: number) {
  return Math.round(n);
}

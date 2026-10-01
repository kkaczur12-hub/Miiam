import { GrilleMagasins } from "@/components/GrilleMagasins";
import { Logo } from "@/components/Logo";
import { magasins as lireMagasins } from "@/lib/requetes";

export const dynamic = "force-dynamic";

/**
 * Écran 1 du tunnel — la page d'accueil EST le choix du magasin.
 *
 * Ancien contenu de `src/app/page.tsx`, déplacé tel quel : la landing marketing
 * vit désormais à la racine, et c'est ici qu'atterrit son bouton d'appel à
 * l'action. Rien ne change dans le tunnel lui-même : `GrilleMagasins` gère déjà
 * le cookie, le localStorage et la mesure du tunnel, un clic mène à `/q/1`.
 *
 * La liste passe par `requetes.ts` et non par une requête écrite ici. Cette page était
 * la dernière du tunnel à interroger la base en direct, et c'est ce qui la faisait rendre
 * un 500 quand la base manquait — le premier écran du parcours, donc tout le parcours.
 * Son SQL oubliait au passage le `::float` sur `coef_prix`, qui arrivait donc en chaîne
 * de caractères.
 */
/** Seuls les chemins internes sont acceptés : un `?retour=https://…` serait une redirection ouverte. */
const RETOURS = new Set(["/menu", "/compte", "/preferences", "/courses"]);

export default async function Commencer({
  searchParams,
}: {
  searchParams: Promise<{ retour?: string }>;
}) {
  const magasins = await lireMagasins();
  const brut = (await searchParams).retour;
  const retour = brut && RETOURS.has(brut) ? brut : undefined;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-10 pt-8">
      <Logo className="text-[2.125rem] text-sapin" />

      <h1 className="mt-8 text-[2.125rem] leading-[1.06] text-sapin">
        Où fais-tu tes courses&nbsp;?
      </h1>
      <p className="mt-2 text-texte-doux">
        On adapte les recettes et les prix à ton magasin.
      </p>

      <div className="mt-7">
        <GrilleMagasins magasins={magasins} retour={retour} />
      </div>

      <p className="mt-5 text-center text-sm text-texte-doux">
        Tu pourras changer à tout moment.
      </p>
    </main>
  );
}

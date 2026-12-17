"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Confettis, demanderConfettis } from "@/components/Confettis";
import { EcranSansMenu } from "@/components/EcranSansMenu";
import { useParcoursMenu } from "@/lib/parcours-menu";
import { Logo } from "@/components/Logo";
import { Mascotte } from "@/components/Mascotte";

const ETAPES = [
  "Analyse de ton budget",
  "Création de ton plan de repas",
  "Calcul du panier estimé",
];

/**
 * Écran 9. La requête prend quelques millisecondes ; l'attente affichée dure
 * quatre secondes. Ce n'est pas de la décoration : voir le travail se faire
 * augmente fortement la valeur perçue du résultat. Ne pas supprimer cette étape.
 */
export default function Generation() {
  const router = useRouter();
  const parcours = useParcoursMenu();
  const [etape, setEtape] = useState(0);

  useEffect(() => {
    if (!parcours.pret || !parcours.existe) return;
    const minuteries = [
      setTimeout(() => setEtape(1), 1300),
      setTimeout(() => setEtape(2), 2600),
      setTimeout(() => setEtape(3), 3900),
      setTimeout(() => {
        // La récompense de l'attente : les confettis tombent à l'arrivée du menu.
        demanderConfettis();
        router.replace("/menu");
      }, 4400),
    ];
    return () => minuteries.forEach(clearTimeout);
  }, [router, parcours.pret, parcours.existe]);

  if (!parcours.pret) return <main className="min-h-dvh bg-creme" aria-busy="true" />;
  if (!parcours.existe) return <EcranSansMenu {...parcours} />;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-8">
      <Logo className="h-7 w-auto text-sapin opacity-60" />
      <h1 className="sr-only">On prépare ton menu</h1>

      {/* Les quatre secondes d'attente sont volontaires : elles donnent au résultat le
          poids d'un travail. Autant les meubler avec quelqu'un plutôt qu'avec du vide. */}
      <Mascotte pose="content" taille="grande" className="mt-8" />

      <div className="mt-12 w-full max-w-xs space-y-5" role="status" aria-label="Préparation de ton menu">
        {ETAPES.map((texte, i) => {
          const faite = i < etape;
          const enCours = i === etape;
          return (
            <div
              key={texte}
              className={`flex items-center gap-3.5 transition-opacity duration-500 ${
                faite || enCours ? "opacity-100" : "opacity-35"
              }`}
            >
              <Pastille faite={faite} enCours={enCours} />
              <span className={`text-[1.0625rem] ${faite || enCours ? "text-sapin" : "text-texte-doux"}`}>
                {texte}
              </span>
            </div>
          );
        })}
      </div>
    </main>
  );
}

function Pastille({ faite, enCours }: { faite: boolean; enCours: boolean }) {
  if (faite)
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sapin text-creme">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6L9 17l-5-5" />
        </svg>
      </span>
    );

  if (enCours)
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-menthe-trait">
        <span className="h-3 w-3 motion-safe:animate-spin rounded-full border-2 border-sapin border-t-transparent" />
      </span>
    );

  return <span className="h-7 w-7 shrink-0 rounded-full border-2 border-trait" />;
}

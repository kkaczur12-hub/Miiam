"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BlocConcours } from "@/components/Concours";
import { noterIntention, useConcours } from "@/lib/concours-client";

/**
 * Le bouton de la page `/concours`.
 *
 * Sans compte, on garde l'intention et on emmène vers le menu : c'est le vrai chemin,
 * et la case du tirage attendra, déjà cochée, sur l'écran de déverrouillage. Avec un
 * compte, on montre directement l'état et le geste — inutile de refaire le tunnel.
 */
export function ActionConcours({ ouvert }: { ouvert: boolean }) {
  const router = useRouter();
  const c = useConcours();

  if (!ouvert) {
    return (
      <p className="mt-6 rounded-carte bg-creme-profond px-4 py-3.5 text-center text-[0.9375rem] text-texte-doux">
        Le tirage a eu lieu. Merci à tous les participants !
      </p>
    );
  }

  if (c.pret && c.connecte && !c.indisponible) return <BlocConcours />;

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => {
          noterIntention();
          router.push("/commencer");
        }}
        className="action flex h-14 w-full items-center justify-center rounded-full text-[1.0625rem] font-semibold text-creme"
      >
        Je participe
      </button>
      <p className="mt-3 text-center text-[0.875rem] text-texte-doux">
        Déjà un compte ?{" "}
        <Link href="/debloquer?connexion=1" className="font-semibold text-sapin underline underline-offset-4">
          Connecte-toi
        </Link>
      </p>
    </div>
  );
}

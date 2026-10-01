"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BlocConcours } from "@/components/Concours";
import { libelleLot } from "@/lib/concours";
import { noterIntention, useConcours } from "@/lib/concours-client";

/**
 * L'action de la page `/concours`.
 *
 * Sans compte, le bouton reste collé en bas, sous le pouce, pendant tout le défilement :
 * on garde l'intention et on emmène vers le menu — c'est le vrai chemin, et la case du
 * tirage attendra, déjà cochée, sur l'écran de déverrouillage. Avec un compte, on
 * montre directement l'état et le geste : inutile de refaire le tunnel.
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

  function participer() {
    noterIntention();
    router.push("/commencer");
  }

  return (
    <>
      <p className="mt-5 text-center text-[0.875rem] text-texte-doux">
        Déjà un compte ?{" "}
        <Link href="/debloquer?connexion=1" className="font-semibold text-sapin underline underline-offset-4">
          Connecte-toi pour participer
        </Link>
      </p>

      <div className="fixed inset-x-0 bottom-0 z-40 zone-sure bg-gradient-to-t from-creme via-creme to-creme/0 px-5 pt-8">
        <div className="mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={participer}
            className="action flex w-full items-center gap-3 rounded-full py-3.5 pl-6 pr-3 text-creme transition-transform active:scale-[0.985]"
          >
            <span className="min-w-0 flex-1 whitespace-nowrap text-left">
              <span className="block text-[clamp(0.9375rem,4.3vw,1.0625rem)] font-semibold">
                Je participe
              </span>
              <span className="block truncate text-[0.8125rem] opacity-85">
                Pour gagner {libelleLot()}
              </span>
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-creme/20">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </button>
        </div>
      </div>
    </>
  );
}

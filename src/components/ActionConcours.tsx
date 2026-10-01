"use client";

import { useState } from "react";
import { BlocConcours, InscriptionConcours, MerciConcours } from "@/components/Concours";
import { CONCOURS } from "@/lib/concours";
import { useConcours } from "@/lib/concours-client";

/**
 * L'action de la page `/concours`.
 *
 * Sans compte : l'inscription gratuite, sur place, et un bouton collé sous le pouce qui
 * y ramène pendant tout le défilement. Avec un compte : l'état et le geste, directement.
 */
export function ActionConcours({ ouvert }: { ouvert: boolean }) {
  const c = useConcours();
  const [fait, setFait] = useState(false);

  if (!ouvert) {
    return (
      <p className="mt-6 rounded-carte bg-creme-profond px-4 py-3.5 text-center text-[0.9375rem] text-texte-doux">
        Le tirage a eu lieu. Merci à tous les participants !
      </p>
    );
  }

  if (fait) {
    return (
      <div className="mt-6">
        <MerciConcours tickets={c.tickets || CONCOURS.ticketGratuit} />
      </div>
    );
  }

  if (c.pret && c.connecte && !c.indisponible) return <BlocConcours />;

  return (
    <>
      <div className="mt-6">
        <InscriptionConcours
          onFait={async () => {
            await c.relire();
            setFait(true);
            document.getElementById("participer")?.scrollIntoView({ behavior: "smooth" });
          }}
        />
      </div>

      {/* Le bouton sous le pouce ramène au formulaire, où qu'on soit dans la page. */}
      <div className="fixed inset-x-0 bottom-0 z-40 zone-sure bg-gradient-to-t from-creme via-creme to-creme/0 px-5 pt-8">
        <div className="mx-auto w-full max-w-md">
          <a
            href="#participer"
            className="action flex w-full items-center gap-3 rounded-full py-3.5 pl-6 pr-3 text-creme transition-transform active:scale-[0.985]"
          >
            <span className="min-w-0 flex-1 whitespace-nowrap text-left">
              <span className="block text-[clamp(0.9375rem,4.3vw,1.0625rem)] font-semibold">
                Je participe gratuitement
              </span>
              <span className="block truncate text-[0.8125rem] opacity-85">
                1 ticket offert, sans carte
              </span>
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-creme/20">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M6 13l6 6 6-6" />
              </svg>
            </span>
          </a>
        </div>
      </div>
    </>
  );
}

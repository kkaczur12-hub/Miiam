"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarreOnglets } from "@/components/BarreOnglets";
import { Logo } from "@/components/Logo";
import { avancerSemaine, estAbonne, resilier } from "@/lib/menu-client";
import { lireReponses } from "@/lib/reponses";

const LIBELLE_FORMULE: Record<string, string> = {
  annuel: "Abonnement annuel — 39 € par an",
  mensuel: "Abonnement mensuel — 9,99 € par mois",
  vie: "Accès à vie — 79 € payés une fois",
};

export default function Compte() {
  const router = useRouter();
  const [abonne, setAbonne] = useState(false);
  const [formule, setFormule] = useState<string | null>(null);
  const [magasin, setMagasin] = useState("");
  const [confirmation, setConfirmation] = useState(false);

  useEffect(() => {
    setAbonne(estAbonne());
    setFormule(window.localStorage.getItem("miam.formule"));
    setMagasin(lireReponses().magasin);
  }, []);

  function resiliation() {
    // « Résiliable en un clic » : on tient la promesse, sans écran de rétention,
    // sans question, sans délai. Un client qui résilie coûte zéro ;
    // un client qui conteste son prélèvement coûte 15 € et abîme le compte bancaire.
    resilier();
    setAbonne(false);
    setFormule(null);
    setConfirmation(false);
  }

  return (
    <>
      <main className="mx-auto w-full max-w-md px-5 pb-32 pt-6">
        <Logo className="h-6 w-auto text-sapin" />
        <h1 className="mt-7 text-[2rem] leading-tight text-sapin">Compte</h1>

        <div className="mt-7 rounded-carte bg-carte p-5 shadow-carte">
          <p className="text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
            Abonnement
          </p>
          {abonne ? (
            <>
              <p className="mt-1.5 text-lg text-sapin">
                {formule ? LIBELLE_FORMULE[formule] ?? "Abonnement actif" : "Abonnement actif"}
              </p>
              {formule !== "vie" &&
                (confirmation ? (
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={resiliation}
                      className="flex-1 rounded-full bg-corail py-3 font-semibold text-white"
                    >
                      Confirmer
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmation(false)}
                      className="flex-1 rounded-full border border-trait py-3 font-semibold text-texte"
                    >
                      Annuler
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmation(true)}
                    className="mt-4 w-full rounded-full border border-trait py-3 font-medium text-texte-doux"
                  >
                    Résilier mon abonnement
                  </button>
                ))}
            </>
          ) : (
            <>
              <p className="mt-1.5 text-lg text-texte">Gratuit</p>
              <p className="mt-1 text-[0.9375rem] text-texte-doux">
                Tu vois ton menu complet. La liste de courses et les étapes des recettes
                sont réservées aux abonnés.
              </p>
              <Link
                href="/paywall?de=courses"
                className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-sapin font-semibold text-creme"
              >
                Voir les formules
              </Link>
            </>
          )}
        </div>

        <div className="mt-4 rounded-carte bg-carte p-5 shadow-carte">
          <p className="text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
            Magasin
          </p>
          <p className="mt-1.5 text-lg capitalize text-texte">{magasin || "Non choisi"}</p>
          <Link
            href="/"
            className="mt-3 inline-block text-[0.9375rem] text-sapin underline underline-offset-4"
          >
            Changer de magasin
          </Link>
        </div>

        <Link
          href="/preferences"
          className="mt-4 flex items-center justify-between rounded-carte bg-carte p-5 shadow-carte"
        >
          <span>
            <span className="block text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
              Préférences
            </span>
            <span className="mt-1.5 block text-lg text-texte">Repas, budget, équipement, régime</span>
          </span>
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-texte-doux" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </Link>

        <button
          type="button"
          onClick={() => {
            if (!abonne) {
              router.push("/paywall?de=semaine");
              return;
            }
            avancerSemaine();
            router.push("/menu");
          }}
          className="mt-4 flex h-14 w-full items-center justify-center rounded-full border border-trait bg-carte font-semibold text-sapin shadow-carte"
        >
          Générer la semaine suivante
        </button>

        <p className="mt-8 text-center text-sm text-texte-doux">
          Résiliation en un clic, à tout moment.
        </p>
      </main>

      <BarreOnglets />
    </>
  );
}

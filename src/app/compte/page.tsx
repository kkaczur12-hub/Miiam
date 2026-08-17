"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarreOnglets } from "@/components/BarreOnglets";
import { Logo } from "@/components/Logo";
import { Icone } from "@/components/Icones";
import { euros } from "@/lib/courses";
import { libelleSemaine, lireHistorique, type SemainePassee } from "@/lib/historique";
import { deconnecter, useCompte } from "@/lib/compte-client";
import { avancerSemaine, estDebloque, useAcces, resilier } from "@/lib/menu-client";
import { lireReponses } from "@/lib/reponses";

const LIBELLE_FORMULE: Record<string, string> = {
  annuel: "Abonnement annuel — 39 € par an",
  mensuel: "Abonnement mensuel — 9,99 € par mois",
  vie: "Accès à vie — 79 € payés une fois",
};

export default function Compte() {
  const router = useRouter();
  const acces = useAcces();
  const compte = useCompte();
  const [abonne, setAbonne] = useState(false);
  const [formule, setFormule] = useState<string | null>(null);
  const [magasin, setMagasin] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  const [historique, setHistorique] = useState<SemainePassee[]>([]);

  useEffect(() => {
    setAbonne(estDebloque());
    setFormule(window.localStorage.getItem("miam.formule"));
    setMagasin(lireReponses().magasin);
    setHistorique(lireHistorique());
  }, []);

  /**
   * Revenir sur une semaine passée. On ne stocke pas les menus, seulement leur
   * graine : le moteur étant déterministe, replacer la date suffit à reconstruire
   * la semaine. Si les réglages ont changé entre-temps, le menu ne sera pas
   * identique — c'est la contrepartie assumée de ne rien stocker.
   */
  function revoir(semaine: string) {
    window.localStorage.setItem("miam.semaine", semaine);
    window.localStorage.removeItem("miam.remplacements");
    router.push("/menu");
  }

  function resiliation() {
    // « Résiliable en un clic » : on tient la promesse, sans écran de rétention,
    // sans question, sans délai. Un client qui résilie coûte zéro ;
    // un client qui conteste son prélèvement coûte 15 € et abîme le compte bancaire.
    resilier();
    setAbonne(false);
    setFormule(null);
    setConfirmation(false);
  }

  /**
   * Se déconnecter, sans rien perdre.
   *
   * On efface la session et le miroir local, mais **jamais** les réponses, les favoris,
   * les plats refusés ni le placard : ce sont les réglages de l'appareil, pas ceux du
   * compte, et les effacer punirait quelqu'un qui voulait simplement changer de compte.
   */
  async function seDeconnecter() {
    await deconnecter();
    setAbonne(false);
    setFormule(null);
    router.replace("/");
  }

  return (
    <>
      <main className="mx-auto w-full max-w-md px-5 pb-32 pt-6">
        <Logo className="h-8 w-auto text-sapin" />
        <h1 className="mt-7 text-[2rem] leading-tight text-sapin">Compte</h1>

        <div className="mt-7 rounded-carte bg-carte p-5 shadow-carte">
          <p className="text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
            Abonnement
          </p>
          {abonne ? (
            <>
              <p className="mt-1.5 text-lg text-sapin">
                {acces.essai && !acces.abonne
                  ? `Essai gratuit — ${acces.joursRestants} ${acces.joursRestants > 1 ? "jours restants" : "jour restant"}`
                  : formule
                    ? LIBELLE_FORMULE[formule] ?? "Abonnement actif"
                    : "Abonnement actif"}
              </p>
              {acces.email && (
                <p className="mt-1 text-[0.9375rem] text-texte-doux">{acces.email}</p>
              )}
              {acces.essai && !acces.abonne && acces.fin && (
                <p className="mt-1 text-[0.9375rem] text-texte-doux">
                  Sans action de ta part, l&apos;abonnement démarre le{" "}
                  {acces.fin.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}. Tu
                  recevras un e-mail avant.
                </p>
              )}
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
                    {acces.essai && !acces.abonne
                      ? "Arrêter l'essai"
                      : "Résilier mon abonnement"}
                  </button>
                ))}
            </>
          ) : (
            <>
              <p className="mt-1.5 text-lg text-texte">Gratuit</p>
              <p className="mt-1 text-[0.9375rem] text-texte-doux">
                Tu vois les deux premiers jours de ta semaine. Les jours suivants, les
                ingrédients, la préparation et la liste de courses demandent un compte.
              </p>
              <Link
                href="/debloquer"
                className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-sapin font-semibold text-creme"
              >
                Débloquer ma semaine
              </Link>
            </>
          )}

          {/* La déconnexion n'apparaît que s'il y a un compte : un bouton
              « se déconnecter » sur un écran où personne n'est connecté ne fait que
              poser une question. Elle est séparée de la résiliation, qui est un autre
              geste — on peut vouloir quitter cet appareil sans quitter le produit. */}
          {compte.pret && compte.connecte && (
            <div className="mt-5 border-t border-trait pt-4">
              <p className="text-[0.9375rem] text-texte-doux">
                Connecté avec <span className="text-texte">{compte.email}</span>
              </p>
              <button
                type="button"
                onClick={seDeconnecter}
                className="mt-2 text-[0.9375rem] text-texte-doux underline underline-offset-4"
              >
                Se déconnecter
              </button>
            </div>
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
              router.push("/debloquer");
              return;
            }
            avancerSemaine();
            router.push("/menu");
          }}
          className="mt-4 flex h-14 w-full items-center justify-center rounded-full border border-trait bg-carte font-semibold text-sapin shadow-carte"
        >
          Générer la semaine suivante
        </button>

        {historique.length > 1 && (
          <section className="mt-8">
            <h2 className="mb-3 px-1 text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
              Tes semaines
            </h2>
            <ul className="space-y-2">
              {historique.map((s) => (
                <li key={s.semaine}>
                  <button
                    type="button"
                    onClick={() => revoir(s.semaine)}
                    className="flex w-full items-center gap-3 rounded-carte bg-carte p-4 text-left shadow-carte transition-transform active:scale-[0.99]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-texte">
                        {libelleSemaine(s.semaine)}
                      </span>
                      <span className="block truncate text-[0.8125rem] text-texte-doux">
                        {s.plats.join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="chiffre block text-[0.9375rem] text-sapin">
                        {euros(s.cout, 0)}
                      </span>
                      <span className="block text-[0.75rem] text-texte-doux">
                        {s.nbRepas} repas
                      </span>
                    </span>
                    <Icone nom="recharger" className="h-4 w-4 shrink-0 text-texte-doux" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-8 text-center text-sm text-texte-doux">
          Résiliation en un clic, à tout moment.
        </p>
      </main>

      <BarreOnglets />
    </>
  );
}

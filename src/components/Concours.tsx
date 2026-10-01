"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icone } from "@/components/Icones";
import {
  CONCOURS,
  concoursOuvert,
  libelleLot,
  libelleTirage,
  libelleTirageCourt,
  ticketsFormule,
} from "@/lib/concours";
import {
  aRefuse,
  noterRefus,
  participer,
  quitter,
  useConcours,
} from "@/lib/concours-client";

/** « 1 ticket », « 5 tickets ». */
export function libelleTickets(n: number): string {
  return `${n} ticket${n > 1 ? "s" : ""}`;
}

/**
 * La phrase de consentement, la même partout : sur la case de l'écran de paiement,
 * sous le bouton de la feuille d'invitation et sur le compte.
 */
function Consentement() {
  return (
    <>
      J&apos;ai 18 ans ou plus et j&apos;accepte le{" "}
      <Link href="/concours#reglement" className="underline underline-offset-2" target="_blank">
        règlement
      </Link>
      .
    </>
  );
}

/**
 * Le concours sur l'écran de déverrouillage : ce qu'on gagne, combien de tickets donne
 * la formule choisie, et la case pour participer.
 *
 * **La case n'est jamais pré-cochée par défaut.** Elle ne l'est que si la personne a
 * déjà dit oui sur `/concours` — c'est alors sa propre réponse qu'on lui rend.
 */
export function CarteConcours({
  formule,
  coche,
  onChange,
}: {
  formule: string;
  coche: boolean;
  onChange: (v: boolean) => void;
}) {
  if (!concoursOuvert()) return null;
  const tickets = ticketsFormule(formule);

  return (
    <div className="mt-3 overflow-hidden rounded-douce border-2 border-ambre/30 bg-ambre-pale">
      <div className="flex items-start gap-3 px-4 pb-2 pt-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-carte text-ambre">
          <Icone nom="cadeau" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-ambre">
            Concours · {libelleTirageCourt()}
          </p>
          <p className="mt-0.5 text-[1rem] font-semibold leading-snug text-texte">
            Abonne-toi et tente de gagner {libelleLot()}
            {CONCOURS.valeurLot && <span className="text-texte-doux"> ({CONCOURS.valeurLot} €)</span>}.
          </p>
          <p className="mt-1 text-[0.8125rem] leading-snug text-texte-doux">
            Avec la formule choisie : <b className="text-texte">{libelleTickets(tickets)}</b>
            {formule === "mensuel"
              ? `. L'annuel en donne ${CONCOURS.tickets.annuel}, l'accès à vie ${CONCOURS.tickets.vie}.`
              : formule === "annuel"
                ? `, ${CONCOURS.tickets.annuel} fois plus de chances qu'au mois. À vie : ${CONCOURS.tickets.vie}.`
                : `, le maximum : ${CONCOURS.tickets.vie} fois plus de chances qu'au mois.`}
          </p>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-3 border-t border-ambre/20 bg-carte/60 px-4 py-3">
        <input
          type="checkbox"
          checked={coche}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-vert-vif)]"
        />
        <span className="text-[0.8125rem] leading-snug text-texte">
          <span className="font-semibold">Je participe au tirage.</span> <Consentement />
        </span>
      </label>
    </div>
  );
}

/**
 * La question posée à un abonné qui ne participe pas encore.
 *
 * Elle apparaît une fois sur le menu — juste après le paiement, ou à la première
 * ouverture pour un abonné de plus longue date — et « Non merci » est retenu : on ne
 * harcèle pas quelqu'un qui a déjà répondu.
 */
export function InvitationConcours() {
  const c = useConcours();
  const [ferme, setFerme] = useState(true);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState(false);

  useEffect(() => {
    if (!c.pret) return;
    setFerme(!c.ouvert || !c.connecte || c.participe || Boolean(c.indisponible) || aRefuse(CONCOURS.id));
  }, [c.pret, c.ouvert, c.connecte, c.participe, c.indisponible]);

  if (ferme && !fait) return null;

  const tickets = c.tickets || ticketsFormule(c.formule);

  async function oui() {
    setEnCours(true);
    setErreur(null);
    const r = await participer();
    setEnCours(false);
    if (!r.ok) {
      setErreur(r.message);
      return;
    }
    c.setEtat(r.etat);
    setFait(true);
  }

  function non() {
    noterRefus(CONCOURS.id);
    setFerme(true);
    setFait(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-sapin-encre/40 animate-fondu" role="dialog" aria-modal="true" aria-labelledby="titre-concours">
      <div className="zone-sure w-full max-w-md animate-monte rounded-t-carte bg-carte px-5 pt-6 shadow-flottant">
        {fait ? (
          <>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-menthe text-sapin">
              <Icone nom="coche" className="h-7 w-7" />
            </span>
            <p id="titre-concours" className="mt-3 text-center text-xl font-semibold text-sapin">
              C&apos;est noté, tu participes !
            </p>
            <p className="mt-1.5 text-center text-[0.9375rem] leading-snug text-texte-doux">
              {tickets > 0
                ? `Tu as ${libelleTickets(tickets)} pour le tirage du ${libelleTirage()}.`
                : `Tes tickets s'activent au premier paiement, à la fin de ton essai. Tirage le ${libelleTirage()}.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setFait(false);
                setFerme(true);
              }}
              className="action mt-5 h-14 w-full rounded-full font-semibold text-creme"
            >
              Voir mon menu
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ambre-pale text-ambre">
                <Icone nom="cadeau" className="h-5 w-5" />
              </span>
              <p id="titre-concours" className="text-lg font-semibold leading-tight text-sapin">
                Tu participes au tirage ?
              </p>
            </div>
            <p className="mt-3 text-[0.9375rem] leading-snug text-texte-doux">
              Tente de gagner <span className="font-semibold text-texte">{libelleLot()}</span>
              {CONCOURS.valeurLot ? ` (${CONCOURS.valeurLot} €)` : ""}, rien qu&apos;avec ton
              abonnement. Tirage au sort le {libelleTirage()}
              {CONCOURS.instagram ? `, annoncé sur ${CONCOURS.instagram}` : ""}.
            </p>
            <p className="mt-2 rounded-douce bg-menthe px-3.5 py-2.5 text-[0.875rem] leading-snug text-sapin">
              {c.formule === "mensuel"
                ? `Ton abonnement mensuel vaut ${libelleTickets(CONCOURS.tickets.mensuel)}. L'annuel en donne ${CONCOURS.tickets.annuel}, l'accès à vie ${CONCOURS.tickets.vie}.`
                : c.formule
                  ? `Ton abonnement vaut ${libelleTickets(ticketsFormule(c.formule))}, ${ticketsFormule(c.formule)} fois plus de chances qu'au mois.`
                  : `Mensuel : 1 ticket. Annuel : ${CONCOURS.tickets.annuel}. À vie : ${CONCOURS.tickets.vie}.`}
              {c.statut === "trialing" && " Ils s'activent au premier paiement, à la fin de l'essai."}
            </p>

            {erreur && <p className="mt-2 text-center text-[0.875rem] text-corail">{erreur}</p>}

            <button
              type="button"
              onClick={oui}
              disabled={enCours}
              className="action mt-4 h-14 w-full rounded-full font-semibold text-creme disabled:opacity-50"
            >
              {enCours ? "…" : "Oui, je participe"}
            </button>
            <p className="mt-2 text-center text-[0.75rem] leading-snug text-texte-doux">
              <Consentement />
            </p>
            <button
              type="button"
              onClick={non}
              className="mt-1 h-12 w-full text-[0.9375rem] font-medium text-texte-doux"
            >
              Non merci
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Le concours dans l'écran du compte : où on en est, et de quoi changer d'avis. */
export function BlocConcours() {
  const c = useConcours();
  const [instagram, setInstagram] = useState("");
  const [accepte, setAccepte] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (c.instagram) setInstagram(`@${c.instagram}`);
  }, [c.instagram]);

  // Ni avant d'avoir lu l'état, ni pour un visiteur sans compte, ni une fois le
  // tirage passé pour quelqu'un qui n'y était pas : rien à dire.
  if (!c.pret || !c.connecte || c.indisponible) return null;
  if (!c.ouvert && !c.participe) return null;

  async function rejoindre() {
    if (!accepte) {
      setErreur("Coche la case pour confirmer.");
      return;
    }
    setEnCours(true);
    setErreur(null);
    const r = await participer(instagram);
    setEnCours(false);
    if (!r.ok) setErreur(r.message);
    else c.setEtat(r.etat);
  }

  async function partir() {
    setEnCours(true);
    const r = await quitter();
    setEnCours(false);
    if (r.ok) c.setEtat(r.etat);
  }

  return (
    <div className="mt-4 rounded-carte bg-carte p-5 shadow-carte">
      <p className="flex items-center gap-1.5 text-[0.75rem] font-bold uppercase tracking-wider text-ambre">
        <Icone nom="cadeau" className="h-4 w-4" />
        Concours
      </p>

      {c.participe ? (
        <>
          <p className="mt-1.5 text-lg text-sapin">
            {c.tickets > 0 ? `Tu participes avec ${libelleTickets(c.tickets)}` : "Tu participes au tirage"}
          </p>
          <p className="mt-1 text-[0.9375rem] leading-snug text-texte-doux">
            Tirage le {libelleTirage()}.{CONCOURS.lot && ` Lot : ${CONCOURS.lot}.`}
            {c.tickets === 0 &&
              (c.statut === "trialing"
                ? " Tes tickets s'activent au premier paiement, à la fin de ton essai."
                : ` Il faut un abonnement payé pour avoir des tickets : ${CONCOURS.tickets.mensuel} au mois, ${CONCOURS.tickets.annuel} à l'année, ${CONCOURS.tickets.vie} à vie.`)}
            {c.formule === "mensuel" &&
              c.tickets > 0 &&
              ` Passe à l'annuel pour en avoir ${CONCOURS.tickets.annuel}.`}
          </p>
          {c.tickets === 0 && c.statut !== "trialing" && (
            <Link
              href="/debloquer"
              className="action mt-3 flex h-12 w-full items-center justify-center rounded-full font-semibold text-creme"
            >
              M&apos;abonner pour avoir mes tickets
            </Link>
          )}
          {c.ouvert && (
            <button
              type="button"
              onClick={partir}
              disabled={enCours}
              className="mt-3 text-[0.9375rem] text-texte-doux underline underline-offset-4"
            >
              Ne plus participer
            </button>
          )}
        </>
      ) : (
        <>
          <p className="mt-1.5 text-lg text-sapin">Tente de gagner {libelleLot()}</p>
          <p className="mt-1 text-[0.9375rem] leading-snug text-texte-doux">
            Tirage le {libelleTirage()}. Mensuel : {CONCOURS.tickets.mensuel} ticket, annuel :{" "}
            {CONCOURS.tickets.annuel}, à vie : {CONCOURS.tickets.vie}.
          </p>
          <input
            type="text"
            inputMode="text"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="@ton_instagram (facultatif)"
            aria-label="Ton pseudo Instagram, facultatif"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            className="mt-3 h-12 w-full rounded-full border border-trait bg-creme px-4 text-base text-texte outline-none placeholder:text-texte-doux focus:border-vert-vif"
          />
          <label className="mt-3 flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={accepte}
              onChange={(e) => {
                setAccepte(e.target.checked);
                setErreur(null);
              }}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-vert-vif)]"
            />
            <span className="text-[0.875rem] leading-snug text-texte">
              <Consentement />
            </span>
          </label>
          {erreur && <p className="mt-2 text-[0.875rem] text-corail">{erreur}</p>}
          <button
            type="button"
            onClick={rejoindre}
            disabled={enCours}
            className="action mt-3 h-12 w-full rounded-full font-semibold text-creme disabled:opacity-50"
          >
            Je participe
          </button>
        </>
      )}
    </div>
  );
}

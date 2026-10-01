"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icone } from "@/components/Icones";
import { connecter, inscrire, LONGUEUR_MOT_DE_PASSE_MIN } from "@/lib/compte-client";
import {
  CONCOURS,
  concoursOuvert,
  libelleLot,
  libelleTirage,
  libelleTirageCourt,
  ticketsFormule,
  totalAvec,
} from "@/lib/concours";
import {
  aRefuse,
  noterRefus,
  oublierIntention,
  participer,
  quitter,
  useConcours,
} from "@/lib/concours-client";

/** « 1 ticket », « 5 tickets ». */
export function libelleTickets(n: number): string {
  return `${n} ticket${n > 1 ? "s" : ""}`;
}

const T = CONCOURS.tickets;
const GRATUIT = CONCOURS.ticketGratuit;

/** « +1 au mois, +5 à l'année, +15 à vie » — la phrase qui fait monter en gamme. */
export const PHRASE_BONUS = `+${T.mensuel} au mois, +${T.annuel} à l'année, +${T.vie} à vie`;

/**
 * La phrase de consentement, la même partout : sur l'inscription gratuite, sur la case
 * de l'écran de paiement, sous le bouton de la feuille d'invitation et sur le compte.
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
            Tente de gagner {libelleLot()}
            {CONCOURS.valeurLot && <span className="text-texte-doux"> ({CONCOURS.valeurLot} €)</span>}.
          </p>
          <p className="mt-1 text-[0.8125rem] leading-snug text-texte-doux">
            Avec cette formule :{" "}
            <b className="text-texte">{libelleTickets(totalAvec(formule))}</b> au lieu de{" "}
            {GRATUIT}, soit {totalAvec(formule)} fois plus de chances qu&apos;en gratuit.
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
 * L'inscription gratuite au tirage : un compte, une case, un ticket.
 *
 * C'est le chemin de la bio Instagram. On ne demande rien d'autre que le compte — pas de
 * carte, pas de questionnaire — et on propose ensuite, sans l'imposer, de découvrir son
 * menu ou d'ajouter des tickets. Quelqu'un qui a déjà un compte se connecte au même
 * endroit plutôt que de buter sur « cet e-mail existe déjà ».
 */
export function InscriptionConcours({ onFait }: { onFait: () => void }) {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [connexion, setConnexion] = useState(false);
  const [instagram, setInstagram] = useState("");
  const [accepte, setAccepte] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champEmail = useRef<HTMLInputElement>(null);

  async function envoyer() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setErreur("Il manque une adresse e-mail valide.");
      champEmail.current?.focus();
      return;
    }
    if (motDePasse.length < LONGUEUR_MOT_DE_PASSE_MIN) {
      setErreur(`Le mot de passe fait au moins ${LONGUEUR_MOT_DE_PASSE_MIN} caractères.`);
      return;
    }
    if (!accepte) {
      setErreur("Coche la case pour confirmer ta participation.");
      return;
    }
    setEnCours(true);
    setErreur(null);
    const compte = connexion
      ? await connecter(email.trim(), motDePasse)
      : await inscrire(email.trim(), motDePasse);
    if (!compte.ok) {
      setEnCours(false);
      if (compte.code === "existe" && !connexion) {
        setConnexion(true);
        setErreur("Tu as déjà un compte : entre ton mot de passe pour participer.");
      } else {
        setErreur(compte.message);
      }
      return;
    }
    const r = await participer(instagram);
    setEnCours(false);
    if (!r.ok) {
      setErreur(r.message);
      return;
    }
    oublierIntention();
    onFait();
  }

  return (
    <div id="participer" className="scroll-mt-6 rounded-carte border-2 border-vert-vif bg-carte p-5 shadow-carte">
      <p className="text-[0.75rem] font-bold uppercase tracking-wider text-vert-vif">
        Participation gratuite
      </p>
      <p className="mt-1 text-xl font-semibold leading-tight text-sapin">
        Ton ticket offert en 20 secondes
      </p>
      <p className="mt-1 text-[0.875rem] leading-snug text-texte-doux">
        Sans carte, sans abonnement. N&apos;oublie pas de taguer un ami sous le post Instagram.
      </p>

      <input
        ref={champEmail}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="Ton e-mail"
        aria-label="Ton e-mail"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setErreur(null);
        }}
        className="mt-4 h-13 w-full rounded-full border border-trait bg-creme px-5 py-3.5 text-base text-texte outline-none placeholder:text-texte-doux focus:border-vert-vif"
      />
      <input
        type="password"
        autoComplete={connexion ? "current-password" : "new-password"}
        placeholder={connexion ? "Ton mot de passe" : `Un mot de passe (${LONGUEUR_MOT_DE_PASSE_MIN} caractères)`}
        aria-label="Mot de passe"
        value={motDePasse}
        onChange={(e) => {
          setMotDePasse(e.target.value);
          setErreur(null);
        }}
        className="mt-2.5 h-13 w-full rounded-full border border-trait bg-creme px-5 py-3.5 text-base text-texte outline-none placeholder:text-texte-doux focus:border-vert-vif"
      />
      {/* Le pseudo sert à retrouver le commentaire qui tague un ami, condition du
          règlement. Facultatif ici : le gagnant peut aussi le donner après le tirage. */}
      <input
        type="text"
        inputMode="text"
        autoCapitalize="none"
        autoCorrect="off"
        placeholder="@ton_instagram"
        aria-label="Ton pseudo Instagram"
        value={instagram}
        onChange={(e) => setInstagram(e.target.value)}
        className="mt-2.5 h-13 w-full rounded-full border border-trait bg-creme px-5 py-3.5 text-base text-texte outline-none placeholder:text-texte-doux focus:border-vert-vif"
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

      {erreur && (
        <p role="alert" className="mt-3 rounded-douce bg-corail-pale px-3.5 py-2.5 text-center text-[0.875rem] text-corail">
          {erreur}
        </p>
      )}

      <button
        type="button"
        onClick={envoyer}
        disabled={enCours}
        className="action mt-4 h-14 w-full rounded-full text-[1.0625rem] font-semibold text-creme disabled:opacity-50"
      >
        {enCours ? "…" : "Je récupère mon ticket gratuit"}
      </button>
      <button
        type="button"
        onClick={() => {
          setConnexion(!connexion);
          setErreur(null);
        }}
        className="mt-2 h-10 w-full text-center text-[0.875rem] text-texte-doux underline underline-offset-4"
      >
        {connexion ? "Je n'ai pas encore de compte" : "J'ai déjà un compte"}
      </button>
    </div>
  );
}

/**
 * Après l'inscription gratuite : le ticket est là, et on montre les deux suites
 * possibles — découvrir le produit, ou multiplier ses chances.
 */
export function MerciConcours({ tickets }: { tickets: number }) {
  const router = useRouter();
  return (
    <div className="rounded-carte bg-carte p-5 text-center shadow-carte animate-monte">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-menthe text-sapin">
        <Icone nom="coche" className="h-7 w-7" />
      </span>
      <p className="mt-3 text-xl font-semibold text-sapin">
        C&apos;est noté, tu as {libelleTickets(tickets)} !
      </p>
      <p className="mt-1.5 text-[0.9375rem] leading-snug text-texte-doux">
        Tirage le {libelleTirage()}. Tu veux plus de chances ? Abonne-toi : {PHRASE_BONUS}.
      </p>
      <button
        type="button"
        onClick={() => router.push("/commencer")}
        className="action mt-4 h-14 w-full rounded-full font-semibold text-creme"
      >
        Découvrir mon menu de la semaine
      </button>
      <Link
        href="/debloquer"
        className="mt-2 flex h-12 w-full items-center justify-center rounded-full border border-trait font-semibold text-sapin"
      >
        Ajouter des tickets
      </Link>
    </div>
  );
}

/**
 * La question posée une fois sur le menu à quelqu'un de connecté qui ne participe pas
 * encore — juste après le paiement, ou à la première ouverture. « Non merci » est
 * retenu : on ne harcèle pas quelqu'un qui a déjà répondu.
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

  const enEssai = c.statut === "trialing";
  const total = c.tickets || totalAvec(c.formule);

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
              Tu as {libelleTickets(c.tickets || GRATUIT)} pour le tirage du {libelleTirage()}.
              {enEssai &&
                ` Les ${ticketsFormule(c.formule)} de ta formule s'ajoutent au premier paiement, à la fin de l'essai.`}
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
              {CONCOURS.valeurLot ? ` (${CONCOURS.valeurLot} €)` : ""}. Tirage au sort le{" "}
              {libelleTirage()}
              {CONCOURS.instagram ? `, annoncé sur ${CONCOURS.instagram}` : ""}.
            </p>
            <p className="mt-2 rounded-douce bg-menthe px-3.5 py-2.5 text-[0.875rem] leading-snug text-sapin">
              {c.formule
                ? `Avec ton abonnement : ${libelleTickets(total)}, ${total} fois plus de chances qu'en gratuit.`
                : `${libelleTickets(GRATUIT)} offert. Abonné : ${PHRASE_BONUS}.`}
              {enEssai && " Ceux de ta formule s'ajoutent au premier paiement, à la fin de l'essai."}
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

  // Les tickets de la formule ne sont pas encore comptés : gratuit, ou essai en cours.
  const sansBonus = c.tickets <= GRATUIT;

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
            Tu participes avec {libelleTickets(c.tickets || GRATUIT)}
          </p>
          <p className="mt-1 text-[0.9375rem] leading-snug text-texte-doux">
            Tirage le {libelleTirage()}.{CONCOURS.lot && ` Lot : ${CONCOURS.lot}.`}
            {sansBonus &&
              (c.statut === "trialing"
                ? ` Les ${ticketsFormule(c.formule)} de ta formule s'ajoutent au premier paiement, à la fin de ton essai.`
                : ` Plus de chances en t'abonnant : ${PHRASE_BONUS}.`)}
            {c.formule === "mensuel" &&
              !sansBonus &&
              ` Passe à l'annuel pour en avoir ${totalAvec("annuel")}.`}
          </p>
          {sansBonus && c.statut !== "trialing" && c.ouvert && (
            <Link
              href="/debloquer"
              className="action mt-3 flex h-12 w-full items-center justify-center rounded-full font-semibold text-creme"
            >
              Ajouter des tickets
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
            Tirage le {libelleTirage()}. {libelleTickets(GRATUIT)} offert, et {PHRASE_BONUS} avec un
            abonnement.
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
            Je participe gratuitement
          </button>
        </>
      )}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ActionConcours } from "@/components/ActionConcours";
import { Icone } from "@/components/Icones";
import { Logo } from "@/components/Logo";
import { Mascotte } from "@/components/Mascotte";
import { CONCOURS, concoursOuvert, libelleTirage } from "@/lib/concours";
import { LEGAL, ouManquant } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Concours Miiam — tente de gagner avec ton abonnement",
  description:
    "Le grand tirage Miiam : abonne-toi et participe. 1 ticket au mois, 5 tickets à l'année. Règlement complet.",
};

/**
 * Le concours, la page que la bio Instagram envoie à tout le monde.
 *
 * Trois choses dans l'ordre où on les cherche en arrivant d'Instagram : ce qu'on
 * gagne, comment on participe, combien de chances on a. Puis le règlement complet,
 * sur la même page : il doit être accessible gratuitement et sans compte, et une page
 * séparée que personne n'ouvre ne protège ni l'organisateur ni les participants.
 */
export default function Concours() {
  const ouvert = concoursOuvert();
  const lot = CONCOURS.lot;

  return (
    <main className="mx-auto w-full max-w-md flex-1 pb-16">
      <header className="relative overflow-hidden bg-sapin px-5 pb-10 pt-6 text-creme">
        <Link href="/" aria-label="Accueil Miiam">
          <Logo className="text-[1.75rem] text-creme" />
        </Link>

        <p className="mt-8 text-[0.75rem] font-bold uppercase tracking-[0.18em] text-ambre-pale">
          Concours Instagram
        </p>
        <h1 className="mt-2 text-[2.25rem] leading-[1.05]">
          {lot ? <>Tente de gagner {lot}</> : <>Le grand tirage Miiam</>}
        </h1>
        <p className="manuscrit mt-2 text-[1.5rem] text-creme/85">
          {ouvert ? `Tirage le ${libelleTirage()}.` : "Les inscriptions sont closes."}
        </p>
        <Mascotte
          pose="neutre-clair"
          taille="petite"
          className="pointer-events-none absolute right-5 top-4"
        />
      </header>

      <div className="px-5">
        {/* Les chances, chiffrées. C'est la seule question qu'on se pose vraiment. */}
        <div className="relative z-10 -mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-carte bg-carte p-4 shadow-carte">
            <p className="text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
              Mensuel
            </p>
            <p className="chiffre mt-1 whitespace-nowrap text-[1.5rem] leading-none text-sapin">1 ticket</p>
            <p className="mt-1.5 text-[0.8125rem] text-texte-doux">4,99 € par mois</p>
          </div>
          <div className="relative rounded-carte border-2 border-vert-vif bg-menthe p-4 shadow-carte">
            <span className="absolute -top-2.5 right-3 rounded-full bg-corail px-2 py-0.5 text-[0.6875rem] font-bold text-white">
              ×5 chances
            </span>
            <p className="text-[0.75rem] font-bold uppercase tracking-wider text-sapin">Annuel</p>
            <p className="chiffre mt-1 whitespace-nowrap text-[1.5rem] leading-none text-sapin">5 tickets</p>
            <p className="mt-1.5 text-[0.8125rem] text-texte-doux">39 € par an</p>
          </div>
        </div>

        <ol className="mt-6 space-y-3">
          {[
            {
              titre: "Génère ton menu",
              texte: "Gratuit, en une minute : ton magasin, ton budget, tes goûts.",
            },
            {
              titre: "Abonne-toi et coche « je participe »",
              texte: "Les tickets s'activent au premier paiement — à la fin de l'essai de 3 jours si tu le prends.",
            },
            {
              titre: `Tirage le ${libelleTirage()}`,
              texte: `Au hasard, parmi tous les tickets.${
                CONCOURS.instagram ? ` Résultat annoncé sur ${CONCOURS.instagram},` : ""
              } le gagnant est prévenu par e-mail.`,
            },
          ].map((e, i) => (
            <li key={e.titre} className="flex gap-3 rounded-carte bg-carte p-4 shadow-carte">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sapin text-[0.9375rem] font-bold text-creme">
                {i + 1}
              </span>
              <span>
                <span className="block font-semibold text-sapin">{e.titre}</span>
                <span className="mt-0.5 block text-[0.875rem] leading-snug text-texte-doux">
                  {e.texte}
                </span>
              </span>
            </li>
          ))}
        </ol>

        <ActionConcours ouvert={ouvert} />

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.8125rem] text-texte-doux">
          <Icone nom="coche" className="h-4 w-4 text-vert-vif" />
          Résiliation en un clic, à tout moment.
        </p>

        <Reglement />
      </div>
    </main>
  );
}

/** Le règlement complet. Chaque article répond à une question qu'un participant se posera. */
function Reglement() {
  const t = CONCOURS.tickets;
  const article = "mt-1 text-texte-doux";
  return (
    <section id="reglement" className="lecture mt-12 scroll-mt-6">
      <h2 className="text-[1.5rem] text-sapin">Règlement du jeu</h2>
      <p className="mt-1 text-[0.875rem] text-texte-doux">
        {CONCOURS.nom} — consultable gratuitement sur cette page, à tout moment.
      </p>

      <div className="mt-5 space-y-5 text-[0.9375rem] leading-relaxed text-texte">
        <div>
          <h3 className="font-semibold text-sapin">1. Organisateur</h3>
          <p className={article}>
            Le jeu est organisé par {ouManquant(LEGAL.raisonSociale, "raison sociale")} (
            {ouManquant(LEGAL.formeJuridique, "forme juridique")}, SIREN{" "}
            {ouManquant(LEGAL.siren, "SIREN")}), {ouManquant(LEGAL.adresse, "adresse")}, éditeur de
            l&apos;application {LEGAL.marque} ({LEGAL.domaine}).
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">2. Durée</h3>
          <p className={article}>
            Les inscriptions sont ouvertes dès la publication de ce règlement et jusqu&apos;au{" "}
            {libelleTirage()} (heure de Paris), moment du tirage au sort.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">3. Qui peut participer</h3>
          <p className={article}>
            Toute personne physique majeure résidant en France, titulaire d&apos;un compte{" "}
            {LEGAL.marque}, qui s&apos;est inscrite au tirage depuis l&apos;application en
            acceptant le présent règlement. Une seule participation par personne : plusieurs
            comptes au nom d&apos;une même personne entraînent l&apos;annulation de toutes ses
            participations. Les membres de l&apos;organisation sont exclus.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">4. Tickets et chances de gain</h3>
          <p className={article}>
            La participation est réservée aux abonnés. Le nombre de tickets dépend de
            l&apos;abonnement payé et actif au moment du tirage : formule mensuelle (4,99 € par
            mois) : {t.mensuel} ticket ; formule annuelle (39 € par an) : {t.annuel} tickets ;
            accès à vie (79 €) : {t.vie} tickets. La période d&apos;essai gratuit ne donne pas de
            ticket : ils s&apos;activent au premier paiement. Un abonnement résilié, impayé ou
            remboursé avant le tirage ne donne aucun ticket. Chaque ticket a la même chance
            d&apos;être tiré : avec {t.annuel} tickets, on a {t.annuel / t.mensuel} fois plus de chances
            qu&apos;avec {t.mensuel}.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">5. Le lot</h3>
          <p className={article}>
            Un gagnant remporte : {ouManquant(CONCOURS.lot, "lot")}, d&apos;une valeur
            commerciale de {ouManquant(CONCOURS.valeurLot, "valeur du lot")} € TTC. Le lot est
            nominatif, ni échangeable, ni remboursable, ni convertible en argent. En cas de force
            majeure, l&apos;organisateur peut le remplacer par un lot de valeur équivalente.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">6. Le tirage</h3>
          <p className={article}>
            Le tirage est effectué le {libelleTirage()} par un programme informatique, parmi
            l&apos;ensemble des tickets valides à cet instant. Il utilise une graine aléatoire
            conservée avec la liste des participants et de leurs tickets, ce qui permet de le
            rejouer à l&apos;identique et d&apos;en vérifier le résultat. Deux suppléants sont
            tirés dans le même ordre.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">7. Annonce et remise du lot</h3>
          <p className={article}>
            Le gagnant est prévenu par e-mail à l&apos;adresse de son compte dans les 7 jours
            suivant le tirage
            {CONCOURS.instagram
              ? `, et le résultat est annoncé sur le compte Instagram ${CONCOURS.instagram} (pseudo seulement, avec son accord)`
              : ""}
            . Sans réponse sous 15 jours, le lot revient au premier suppléant, puis au second.
            Le gagnant peut devoir justifier de son identité et de sa majorité.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">8. Données personnelles</h3>
          <p className={article}>
            Le tirage utilise l&apos;e-mail du compte, l&apos;abonnement et, si tu l&apos;as
            donné, ton pseudo Instagram. Ces données servent uniquement au déroulement du jeu
            et sont supprimées six mois après la remise du lot. Tu peux te désinscrire à tout
            moment depuis l&apos;écran Compte, et exercer tes droits comme indiqué dans la{" "}
            <Link href="/confidentialite" className="underline underline-offset-4">
              politique de confidentialité
            </Link>
            .
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">9. Instagram</h3>
          <p className={article}>
            Ce jeu n&apos;est ni organisé, ni parrainé, ni géré par Instagram ou Meta, qui ne
            peuvent être tenus pour responsables de son déroulement. Les participants
            dégagent Meta de toute responsabilité.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sapin">10. Litiges</h3>
          <p className={article}>
            Le présent règlement est soumis au droit français. La participation vaut
            acceptation pleine et entière du règlement. Toute réclamation doit être adressée à
            l&apos;organisateur, via la page{" "}
            <Link href="/contact" className="underline underline-offset-4">
              contact
            </Link>
            , dans le mois qui suit le tirage.
          </p>
        </div>
      </div>
    </section>
  );
}

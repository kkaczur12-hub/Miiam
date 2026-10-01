import type { Metadata } from "next";
import Link from "next/link";
import { ActionConcours } from "@/components/ActionConcours";
import { OuvrirReglement } from "@/components/OuvrirReglement";
import { Icone } from "@/components/Icones";
import { Logo } from "@/components/Logo";
import { CompteARebours, ImageLot } from "@/components/ConcoursVisuels";
import { CONCOURS, concoursOuvert, libelleTirage, totalAvec } from "@/lib/concours";
import { euros } from "@/lib/courses";
import { LEGAL, ouManquant } from "@/lib/legal";
import { bibliotheque, magasins } from "@/lib/requetes";
import { semaineVitrine } from "@/lib/vitrine";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Gagne ${CONCOURS.lot ?? "le lot"} — le grand tirage Miiam`,
  description: `Participe gratuitement et tente de gagner ${CONCOURS.lot ?? "le lot"}. 1 ticket offert, jusqu'à ${totalAvec("vie")} avec un abonnement. Tirage le ${libelleTirage()}.`,
};

/**
 * Le concours, la page que la bio Instagram envoie à tout le monde.
 *
 * Dans l'ordre où on se pose les questions en arrivant d'Instagram : qu'est-ce qu'on
 * gagne, jusqu'à quand, combien de chances j'ai, et pourquoi l'abonnement vaut le coup
 * même sans gagner — c'est lui qui fait économiser sur les courses dès la première
 * semaine. Puis le règlement complet, sur la même page : il doit être accessible
 * gratuitement et sans compte.
 *
 * Le chiffre des courses est celui de l'accueil, calculé sur une vraie semaine
 * (`src/lib/vitrine.ts`) : un concours ne justifie pas d'inventer un prix.
 */
export default async function Concours() {
  const ouvert = concoursOuvert();
  const lot = CONCOURS.lot;
  const t = CONCOURS.tickets;

  let prixSemaine: number | null = null;
  let enseigne = "";
  try {
    const v = semaineVitrine(await bibliotheque(), await magasins());
    prixSemaine = v.exemple?.courses.resteAAcheter ?? null;
    enseigne = v.magasin?.nom ?? "";
  } catch {
    // Sans la bibliothèque, on retire le chiffre plutôt que d'en inventer un.
  }

  const formules = [
    { id: "gratuit", nom: "Gratuit", prix: "0 €", periode: "juste un compte", tickets: CONCOURS.ticketGratuit },
    { id: "mensuel", nom: "Mensuel", prix: "4,99 €", periode: "par mois", tickets: totalAvec("mensuel") },
    { id: "annuel", nom: "Annuel", prix: "39 €", periode: "par an", tickets: totalAvec("annuel"), populaire: true },
    { id: "vie", nom: "À vie", prix: "79 €", periode: "une fois", tickets: totalAvec("vie") },
  ];

  return (
    <main className="mx-auto w-full max-w-md flex-1 pb-40">
      {/* Le lot, en grand. C'est la seule chose qu'on lit en arrivant d'une story. */}
      <header className="relative overflow-hidden bg-sapin px-5 pb-12 pt-6 text-creme">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-vert-vif/40 blur-3xl" aria-hidden />
        <Link href="/" aria-label="Accueil Miiam" className="relative">
          <Logo className="text-[1.75rem] text-creme" />
        </Link>

        <div className="relative mt-6 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-corail px-3 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-white">
              <Icone nom="cadeau" className="h-3.5 w-3.5" />
              Concours
            </p>
            <h1 className="mt-3 text-[2.5rem] leading-[0.98]">
              Gagne {lot ? lot.replace(/^un /, "un\u00a0") : "le lot"}
            </h1>
            {CONCOURS.valeurLot && (
              <p className="mt-2 text-[0.9375rem] text-creme/80">
                Valeur <span className="font-semibold text-creme">{CONCOURS.valeurLot} €</span>
              </p>
            )}
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-creme/12 px-3 py-1.5 text-[0.8125rem] font-semibold text-creme">
              <Icone nom="coche" className="h-4 w-4 text-ambre-pale" />
              Participation gratuite
            </p>
          </div>
          <ImageLot className="h-[12.5rem] w-[6.25rem] shrink-0" />
        </div>

        {ouvert ? (
          <div className="relative mt-6">
            <p className="text-[0.8125rem] font-semibold text-creme/80">
              Tirage le {libelleTirage()} — plus que :
            </p>
            <div className="mt-2">
              <CompteARebours clair />
            </div>
          </div>
        ) : (
          <p className="manuscrit relative mt-5 text-[1.5rem] text-creme/85">
            Les inscriptions sont closes.
          </p>
        )}
      </header>

      <div className="px-5">
        {/* Les chances. Le multiplicateur est ce qui fait choisir la formule. */}
        <section className="relative z-10 -mt-6 rounded-carte bg-carte p-4 shadow-carte">
          <p className="text-center text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
            Tes tickets pour le tirage
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {formules.map((f) => (
              <div
                key={f.id}
                className={`relative flex flex-col items-center rounded-douce px-1.5 pb-3 pt-4 text-center ${
                  f.populaire ? "border-2 border-vert-vif bg-menthe" : "border border-trait bg-creme"
                }`}
              >
                {f.populaire && (
                  <span className="absolute -top-2.5 whitespace-nowrap rounded-full bg-vert-vif px-2 py-0.5 text-[0.625rem] font-bold text-creme">
                    Conseillé
                  </span>
                )}
                <span className="text-[0.75rem] font-bold uppercase tracking-wide text-sapin">{f.nom}</span>
                <span className="chiffre mt-1.5 text-[2rem] leading-none text-sapin">{f.tickets}</span>
                <span className="text-[0.75rem] text-texte-doux">
                  ticket{f.tickets > 1 ? "s" : ""}
                </span>
                <span className="mt-2 whitespace-nowrap text-[0.75rem] font-semibold text-texte">{f.prix}</span>
                <span className="whitespace-nowrap text-[0.6875rem] text-texte-doux">{f.periode}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-[0.8125rem] leading-snug text-texte-doux">
            Le ticket gratuit, tout le monde l&apos;a. Avec l&apos;accès à vie, c&apos;est{" "}
            <span className="font-semibold text-corail">{totalAvec("vie")} fois plus de chances</span>.
            Chaque ticket a la même chance d&apos;être tiré.
          </p>
        </section>

        {/* Pourquoi s'abonner même sans gagner : l'argent économisé chaque semaine. */}
        <section className="mt-5 rounded-carte bg-ambre-pale p-5">
          <p className="flex items-center gap-2 font-semibold text-sapin">
            <Icone nom="euro" className="h-5 w-5 text-ambre" />
            Et même sans gagner, tu gagnes.
          </p>
          <p className="mt-2 text-[0.9375rem] leading-snug text-texte">
            {prixSemaine !== null ? (
              <>
                Miiam compose ta semaine selon ton budget :{" "}
                <span className="font-semibold">15 repas pour {euros(prixSemaine, 0)} de courses</span>
                {enseigne ? ` chez ${enseigne}` : ""}, liste triée par rayon, le même panier comparé
                dans 9 enseignes.
              </>
            ) : (
              <>
                Miiam compose ta semaine selon ton budget, avec ta liste de courses triée par rayon et
                le même panier comparé dans 9 enseignes.
              </>
            )}
          </p>
          <p className="mt-2 text-[0.9375rem] leading-snug text-texte">
            L&apos;annuel revient à <span className="font-semibold">0,75 € par semaine</span> : moins
            qu&apos;un café, pour savoir avant d&apos;entrer au magasin ce que tu vas payer.
          </p>
        </section>

        <ol className="mt-6 space-y-3">
          {[
            {
              titre: "Crée ton compte : 1 ticket offert",
              texte: "Ton e-mail, un mot de passe, une case. Sans carte, sans abonnement.",
            },
            {
              titre: "Tague au moins un ami sous le post",
              texte: "En commentaire de la publication du concours sur Instagram. C'est obligatoire : on le vérifie pour le gagnant.",
            },
            {
              titre: "Multiplie tes chances",
              texte: `Abonne-toi : +${t.mensuel} au mois, +${t.annuel} à l'année, +${t.vie} à vie. Ils s'ajoutent au premier paiement — à la fin des 3 jours d'essai si tu le prends.`,
            },
            {
              titre: `Rendez-vous le ${libelleTirage()}`,
              texte: `Tirage au hasard parmi tous les tickets. ${
                CONCOURS.instagram ? `Résultat en live sur ${CONCOURS.instagram}, le` : "Le"
              } gagnant est prévenu par e-mail.`,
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

        <section className="mt-10">
          <h2 className="text-[1.375rem] text-sapin">Les questions qu&apos;on nous pose</h2>
          <div className="mt-3 space-y-2">
            {[
              {
                q: "Je dois vraiment taguer un ami ?",
                r: "Oui : commente la publication du concours sur Instagram en mentionnant au moins un ami. Pour le gagnant, on vérifie le commentaire ; sans lui, l'iPhone passe au suivant.",
              },
              {
                q: "C'est vraiment gratuit ?",
                r: "Oui. Créer ton compte te donne 1 ticket, sans carte et sans abonnement. Tu peux même découvrir ton menu de la semaine gratuitement.",
              },
              {
                q: "Comment augmenter mes chances ?",
                r: `En t'abonnant : +${t.mensuel} ticket au mois (${totalAvec("mensuel")} au total), +${t.annuel} à l'année (${totalAvec("annuel")}), +${t.vie} avec l'accès à vie (${totalAvec("vie")}).`,
              },
              {
                q: "Et si je résilie ?",
                r: "Tu peux résilier en un clic depuis ton compte. Tu gardes ton ticket gratuit ; les tickets de l'abonnement ne comptent que s'il est payé et actif au moment du tirage.",
              },
              {
                q: "Le tirage est-il vraiment au hasard ?",
                r: "Oui, par un programme dont la graine aléatoire et la liste des tickets sont conservées : on peut rejouer le tirage et retomber sur le même gagnant.",
              },
            ].map((f) => (
              <details key={f.q} className="group rounded-douce bg-carte px-4 py-3 shadow-carte">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-sapin">
                  {f.q}
                  <span className="text-texte-doux transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-[0.9375rem] leading-snug text-texte-doux">{f.r}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[0.8125rem] text-texte-doux">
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
    // Replié par défaut et en petit : il doit être là, complet et gratuit, mais il n'a
    // pas à occuper six écrans d'une page dont le rôle est de donner envie. Il s'ouvre
    // tout seul quand on arrive par un lien « règlement » (`OuvrirReglement`).
    <details id="reglement" className="lecture group mt-10 scroll-mt-6 rounded-douce border border-trait bg-carte/60 px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[0.875rem] font-semibold text-texte-doux">
        <span>Règlement du jeu</span>
        <span className="text-[0.75rem] font-normal underline underline-offset-2 group-open:hidden">
          Lire
        </span>
        <span className="hidden text-[0.75rem] font-normal underline underline-offset-2 group-open:inline">
          Fermer
        </span>
      </summary>
      <OuvrirReglement />
      <p className="mt-2 text-[0.75rem] text-texte-doux">
        {CONCOURS.nom} — consultable gratuitement sur cette page, à tout moment.
      </p>

      <div className="mt-3 space-y-3 text-[0.75rem] leading-relaxed text-texte">
        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">1. Organisateur</h3>
          <p className={article}>
            Le jeu est organisé par {ouManquant(LEGAL.raisonSociale, "raison sociale")} (
            {ouManquant(LEGAL.formeJuridique, "forme juridique")}, SIREN{" "}
            {ouManquant(LEGAL.siren, "SIREN")}), {ouManquant(LEGAL.adresse, "adresse")}, éditeur de
            l&apos;application {LEGAL.marque} ({LEGAL.domaine}).
          </p>
        </div>

        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">2. Durée</h3>
          <p className={article}>
            Les inscriptions sont ouvertes dès la publication de ce règlement et jusqu&apos;au{" "}
            {libelleTirage()} (heure de Paris), moment du tirage au sort.
          </p>
        </div>

        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">3. Qui peut participer</h3>
          <p className={article}>
            Toute personne physique majeure résidant en France, titulaire d&apos;un compte{" "}
            {LEGAL.marque}, qui s&apos;est inscrite au tirage depuis l&apos;application en
            acceptant le présent règlement, et qui a commenté la publication du concours
            sur Instagram en y mentionnant au moins un autre compte. La participation est
            gratuite et sans obligation d&apos;achat. Une seule participation par personne : plusieurs
            comptes au nom d&apos;une même personne entraînent l&apos;annulation de toutes ses
            participations. Les membres de l&apos;organisation sont exclus.
          </p>
        </div>

        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">4. Tickets et chances de gain</h3>
          <p className={article}>
            Toute personne inscrite reçoit {CONCOURS.ticketGratuit} ticket, gratuitement. Un
            abonnement payé et actif au moment du tirage en ajoute : formule mensuelle (4,99 €
            par mois) : +{t.mensuel} ; formule annuelle (39 € par an) : +{t.annuel} ; accès à vie
            (79 €) : +{t.vie}. La période d&apos;essai gratuit n&apos;en ajoute pas : ils
            s&apos;ajoutent au premier paiement. Un abonnement résilié, impayé ou remboursé avant
            le tirage n&apos;en ajoute aucun ; un abonnement remboursé dans les 14 jours qui suivent
            le tirage, au titre du droit de rétractation, annule les tickets qu&apos;il avait
            apportés, et si c&apos;est le gagnant, le lot revient au premier suppléant. Chaque
            ticket a la même chance d&apos;être tiré.
          </p>
        </div>

        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">5. Le lot</h3>
          <p className={article}>
            Un gagnant remporte : {ouManquant(CONCOURS.lot, "lot")}, d&apos;une valeur
            commerciale de {ouManquant(CONCOURS.valeurLot, "valeur du lot")} € TTC. Le lot est
            nominatif, ni échangeable, ni remboursable, ni convertible en argent. En cas de force
            majeure, l&apos;organisateur peut le remplacer par un lot de valeur équivalente.
          </p>
        </div>

        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">6. Le tirage</h3>
          <p className={article}>
            Le tirage est effectué le {libelleTirage()} par un programme informatique, parmi
            l&apos;ensemble des tickets valides à cet instant. Il utilise une graine aléatoire
            conservée avec la liste des participants et de leurs tickets, ce qui permet de le
            rejouer à l&apos;identique et d&apos;en vérifier le résultat. Deux suppléants sont
            tirés dans le même ordre.
          </p>
        </div>

        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">7. Annonce et remise du lot</h3>
          <p className={article}>
            Le gagnant est prévenu par e-mail à l&apos;adresse de son compte dans les 7 jours
            suivant le tirage
            {CONCOURS.instagram
              ? `, et le résultat est annoncé sur le compte Instagram ${CONCOURS.instagram} (pseudo seulement, avec son accord)`
              : ""}
            . Le gagnant indique alors son compte Instagram (s&apos;il ne l&apos;a pas déjà
            donné) : si aucun commentaire de ce compte, mentionnant un autre compte, ne figure
            sous la publication du concours, la participation n&apos;est pas valable et le lot
            revient au premier suppléant. Sans réponse sous 15 jours, le lot revient au premier
            suppléant, puis au second.
            Le gagnant peut devoir justifier de son identité et de sa majorité.
          </p>
        </div>

        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">8. Données personnelles</h3>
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
          <h3 className="text-[0.8125rem] font-semibold text-sapin">9. Instagram</h3>
          <p className={article}>
            Ce jeu n&apos;est ni organisé, ni parrainé, ni géré par Instagram ou Meta, qui ne
            peuvent être tenus pour responsables de son déroulement. Les participants
            dégagent Meta de toute responsabilité.
          </p>
        </div>

        <div>
          <h3 className="text-[0.8125rem] font-semibold text-sapin">10. Litiges</h3>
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
    </details>
  );
}

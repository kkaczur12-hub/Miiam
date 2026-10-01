"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CarteConcours, libelleTickets } from "@/components/Concours";
import { concoursOuvert, dateTirage, ticketsFormule } from "@/lib/concours";
import { BandeauRecettes } from "@/components/BandeauRecettes";
import { Icone, type NomIcone } from "@/components/Icones";
import { LogoMagasin } from "@/components/LogoMagasin";
import { euros } from "@/lib/courses";
import { Mascotte } from "@/components/Mascotte";
import {
  connecter,
  inscrire,
  LONGUEUR_MOT_DE_PASSE_MIN,
  useCompte,
} from "@/lib/compte-client";
import { demarrerEssai, JOURS_ESSAI, useAcces, useMenu } from "@/lib/menu-client";
import { lireIntention, oublierIntention, participer } from "@/lib/concours-client";
import { suivre } from "@/lib/suivi";

/**
 * L'écran de déverrouillage.
 *
 * Il tient sur un écran et demi, pas davantage. C'était sa version longue le vrai
 * problème : quatre pavés de bénéfices, un tableau de facturation et trois blocs de
 * réassurance faisaient scroller trois fois quelqu'un qui avait déjà décidé. Une
 * page de vente qui se déroule est une page de vente qu'on abandonne.
 *
 * Ce qui reste, dans l'ordre où on le cherche :
 *  1. la preuve — les photos de SA semaine, ses chiffres à lui ;
 *  2. le champ, tout de suite ;
 *  3. le prix, en trois lignes ;
 *  4. le bouton, toujours sous le pouce.
 *
 * Un principe qui ne bouge pas : **on ne raconte rien de faux.** Pas de
 * « +5 600 foyers nous font confiance » tant que ce n'est pas vrai.
 */

/**
 * Les trois formules.
 *
 * Le PRD veut le prix **par semaine** comme ancrage — « 0,75 €, c'est le prix de
 * rien » — mais il prévient aussi contre le piège : la vraie somme prélevée doit
 * rester lisible, « pas grise sur crème en corps 9 ». On garde donc le montant
 * réellement débité en gros, et l'équivalent hebdomadaire juste à côté, dans la
 * même taille que le reste. On garde tout l'effet psychologique et on ne prend
 * aucun risque : c'est cette clarté qui transforme un futur litige bancaire en
 * simple résiliation.
 */
const FORMULES = [
  {
    id: "annuel",
    prix: "39 €",
    periode: "/ an",
    // 39 € contre 12 × 4,99 € = 59,88 € : l'économie est réelle, pas un prix barré
    // inventé. Le chiffre a suivi la baisse du mensuel — il annonçait 67 % quand le
    // mois valait 9,99 €, et le laisser tel quel aurait été une réduction fausse
    // affichée sur une page qui encaisse. C'est exactement ce qu'un litige bancaire
    // retient contre un marchand.
    semaine: "0,75 € par semaine",
    equivalent: "35 % de moins qu'au mois",
    badge: "−35 %",
  },
  {
    id: "mensuel",
    prix: "4,99 €",
    periode: "/ mois",
    semaine: "1,15 € par semaine",
    equivalent: "sans engagement",
  },
  {
    id: "vie",
    prix: "79 €",
    periode: "une fois",
    semaine: "payé une seule fois",
    equivalent: "rentabilisé en 2 ans",
  },
] as const;

const PREUVES: { icone: NomIcone; texte: string }[] = [
  { icone: "coche", texte: "Annulation en un clic" },
  { icone: "cadenasOuvert", texte: "Sans engagement" },
  { icone: "cadenas", texte: "Paiement sécurisé" },
];

export default function Debloquer() {
  const { data } = useMenu();
  const acces = useAcces();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  /**
   * « J'ai déjà un compte ».
   *
   * On ouvre sur la création, parce que c'est le cas de la quasi-totalité des gens qui
   * arrivent ici : ils viennent de générer leur premier menu. Mais un écran qui ne
   * propose que l'inscription enferme dehors celui qui revient sur un autre téléphone —
   * et c'est justement la personne à qui le compte devait servir.
   */
  const [connexion, setConnexion] = useState(false);
  const [formule, setFormule] = useState<string>("annuel");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [concours, setConcours] = useState(false);
  const [sansEssai, setSansEssai] = useState(false);
  const champEmail = useRef<HTMLInputElement>(null);
  const champMotDePasse = useRef<HTMLInputElement>(null);
  const zoneErreur = useRef<HTMLParagraphElement>(null);

  // Venu de `/concours` en ayant dit « je participe » : on lui rend sa réponse.
  // Revenu de Stripe sans session (autre navigateur, cookie perdu) : son paiement est
  // enregistré, il lui suffit de se connecter.
  useEffect(() => {
    if (lireIntention()) setConcours(true);
    const p = new URLSearchParams(window.location.search);
    if (p.get("connexion")) setConnexion(true);
    if (p.get("connexion") === "paiement") {
      setErreur("Ton paiement est bien enregistré. Connecte-toi pour retrouver ta semaine.");
    }
  }, []);

  // L'erreur s'affichait sous les formules, souvent cachée par le bouton fixe : on
  // tapait, rien ne se passait, et le message attendait hors de l'écran. On l'amène
  // à la vue.
  useEffect(() => {
    if (erreur) zoneErreur.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [erreur]);

  // La même règle que `maquettePaiement()` côté serveur, réécrite ici plutôt
  // qu'importée : `comptes.ts` fait du crypto Node, et cet écran est un composant
  // client. Les deux expressions sont figées à la construction et donnent donc
  // toujours le même verdict.
  const maquette =
    process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_PAYWALL_MOCK === "1";
  const compte = useCompte();

  useEffect(() => {
    if (!compte.pret || !compte.connecte || !compte.email) return;
    setEmail((actuel) => actuel || compte.email);
    setConnexion(true);
  }, [compte.pret, compte.connecte, compte.email]);
  const emailValide = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const motDePasseValide = motDePasse.length >= LONGUEUR_MOT_DE_PASSE_MIN;

  const nbRepas = data?.menu.nb_recettes ?? 15;
  const nbArticles = data?.courses.nbArticles ?? 0;
  const cout = data?.courses.resteAAcheter ?? 0;
  const magasin = data?.magasin;
  const enseignes = data?.comparaison ?? [];
  const economise = data?.menu.temps_economise_min ?? 0;
  const cuisine = data?.menu.temps_cuisine_min ?? 0;

  /**
   * Le quatrième chiffre ne doit jamais être un zéro.
   *
   * « 0 min épargnées » s'affichait comme argument de vente dès qu'on n'avait pas choisi
   * le déjeuner : sans déjeuner, pas de reste de la veille, donc rien d'épargné. Le
   * calcul était juste, l'affichage se tirait une balle dans le pied. On montre alors le
   * temps de cuisine, qui est mesuré lui aussi et toujours vrai.
   */
  const montreEconomie = economise > 0;

  // Toute la semaine, pas trois plats : le bandeau défile, donc il peut tout montrer.
  const photos = Object.values(data?.recettes ?? {});

  // Un essai déjà consommé ne se represente pas : promettre « gratuit 3 jours » à
  // quelqu'un qui vient de les épuiser serait un mensonge, et Stripe facturerait
  // immédiatement. On bascule le discours sans changer l'écran.
  const essaiDisponible = !acces.termine && !acces.abonne;

  const finEssai = new Date();
  finEssai.setDate(finEssai.getDate() + JOURS_ESSAI);
  const dateFin = finEssai.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
  const choisie = FORMULES.find((f) => f.id === formule)!;
  // L'accès à vie est un paiement unique : il n'a pas d'essai, il est débité tout de
  // suite. L'écran promettait pourtant « 0 € aujourd'hui » quand on le choisissait.
  const essaiPossible = essaiDisponible && formule !== "vie";
  // Un essai qui finit après le tirage laisserait les tickets payants hors du tirage :
  // ils ne comptent qu'une fois payés. On propose alors de payer tout de suite, sans
  // l'imposer — l'essai reste le choix par défaut.
  const finEssaiApresTirage =
    concoursOuvert() && Date.now() + JOURS_ESSAI * 86_400_000 > dateTirage().getTime();
  const essaiFormule = essaiPossible && !sansEssai;

  async function soumettre() {
    if (!emailValide) {
      setErreur("Il manque une adresse valide.");
      champEmail.current?.focus();
      return;
    }
    if (!motDePasseValide) {
      setErreur(`Le mot de passe fait au moins ${LONGUEUR_MOT_DE_PASSE_MIN} caractères.`);
      champMotDePasse.current?.focus();
      return;
    }
    setEnCours(true);
    setErreur(null);

    // Le compte d'abord, le paiement ensuite.
    //
    // C'est l'ordre qui compte : si l'on créait le compte au retour de Stripe, une
    // personne qui abandonne le paiement repartirait sans rien, et une personne dont le
    // webhook arrive en retard verrait un écran encore verrouillé. Le compte porte
    // l'identité et le début de l'essai ; le paiement ne fait que s'y rattacher.
    //
    // Le compte est indispensable pour payer : c'est lui que le paiement déverrouille.
    // On continuait sans lui quand la base ne répondait pas, et la personne payait
    // pour rester devant le mur. On le dit maintenant, et on ne débite rien.
    const issue = connexion
      ? await connecter(email.trim(), motDePasse)
      : await inscrire(email.trim(), motDePasse);

    // Seule exception : la maquette de développement, qui n'encaisse rien.
    if (!issue.ok && !(maquette && issue.code === "indisponible")) {
      // Un e-mail déjà pris n'est pas une erreur, c'est quelqu'un qui revient : on
      // l'emmène sur la connexion au lieu de le laisser buter sur un message.
      if (issue.code === "existe" && !connexion) {
        setConnexion(true);
        setErreur("Tu as déjà un compte. Entre ton mot de passe pour te connecter.");
        champMotDePasse.current?.focus();
      } else {
        setErreur(issue.message);
      }
      setEnCours(false);
      return;
    }

    // Le tirage, si la case est cochée. Une inscription au concours qui échoue ne
    // doit jamais bloquer le paiement : on la retentera depuis le menu.
    if (concours && issue.ok) {
      const r = await participer();
      if (r.ok) oublierIntention();
    }

    if (issue.ok && issue.etat.debloque && issue.etat.abonnementActif) {
      // Déjà abonné : rien à payer, on ouvre.
      suivre("essai");
      router.replace("/menu");
      return;
    }

    if (maquette) {
      // Le contournement de développement, et rien d'autre.
      //
      // Stripe est branché depuis : cette branche ne sert plus qu'à travailler en local
      // sans payer avec une vraie carte à chaque essai. Elle déverrouille exactement ce
      // que le vrai paiement déverrouille, donc le reste du produit reste testable de
      // bout en bout.
      //
      // `NEXT_PUBLIC_PAYWALL_MOCK` était protégée par une consigne — « ne jamais la
      // poser en production » — et une consigne ne protège pas d'une conséquence
      // irréversible : la variable est inlinée à la construction, donc l'oubli
      // n'aurait pas pu se corriger à chaud. La condition porte désormais aussi sur
      // `NODE_ENV`, ce qui rend cette branche morte dans toute construction déployée.
      demarrerEssai(email.trim());
      suivre("essai");
      router.replace("/menu");
      return;
    }

    try {
      // La durée de l'essai n'est plus envoyée : c'est le serveur qui sait s'il reste dû.
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formule, sansEssai: essaiPossible && sansEssai }),
      });
      const json = await r.json();
      if (json.url) {
        window.location.href = json.url;
        return;
      }
      if (json.code === "deja") {
        router.replace("/menu");
        return;
      }
      setErreur(json.erreur ?? "Le paiement n'a pas pu démarrer.");
    } catch {
      setErreur("Pas de réseau. Vérifie ta connexion et réessaie.");
    }
    setEnCours(false);
  }

  return (
    <>
      <main className="mx-auto w-full max-w-md pb-40">
        <header className="relative">
          <div
            className="absolute inset-0 bg-creme-profond bg-cover bg-center"
            style={{ backgroundImage: "url(/fonds/fond-hero.jpg)" }}
            aria-hidden
          />
          <div className="absolute inset-0 bg-creme/40" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-creme to-transparent" aria-hidden />

          <div className="relative px-5 pb-7 pt-5">
            <Link
              href="/menu"
              aria-label="Revenir au menu"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-carte/90 text-sapin shadow-carte backdrop-blur"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </Link>

            <h1 className="mt-5 text-[2.5rem] leading-[1.02] text-sapin">
              Ta semaine
              <br />
              est prête&nbsp;!
            </h1>
            <p className="manuscrit mt-1 text-[1.5rem] text-sapin/75">
              Il ne reste plus qu&apos;à cuisiner.
            </p>
          </div>
        </header>

        <div className="px-5">
          {/* La preuve : ses photos, ses chiffres. Une carte, quatre nombres, trois
              images — c'est tout ce qu'il faut pour croire au produit. */}
          <div className="-mt-2 overflow-hidden rounded-carte bg-carte shadow-carte">
            <div className="p-1">
              <BandeauRecettes recettes={photos} />
            </div>

            <div className="grid grid-cols-4 gap-1 px-2 pb-4 pt-2">
              <Stat icone="assiette" fond="bg-menthe text-sapin" valeur={String(nbRepas)} libelle="repas" />
              <Stat icone="panier" fond="bg-ambre-pale text-ambre" valeur={String(nbArticles)} libelle="articles" />
              <Stat icone="euro" fond="bg-corail-pale text-corail" valeur={euros(cout, 0)} libelle="de courses" />
              <Stat
                icone="horloge"
                fond="bg-lagune-pale text-lagune"
                valeur={formaterDuree(montreEconomie ? economise : cuisine)}
                libelle={montreEconomie ? "épargnées" : "de cuisine"}
              />
            </div>

            {magasin && (
              <p className="flex items-center justify-center gap-2 border-t border-trait px-4 pb-2 pt-2.5 text-[0.875rem] text-texte-doux">
                Prévue pour
                <LogoMagasin
                  id={magasin.id}
                  nom={magasin.nom}
                  couleur={magasin.couleur}
                  className="h-5 w-9"
                />
                <span className="font-semibold text-texte">{magasin.nom}</span>
              </p>
            )}

            {/* Les neuf enseignes, sous le magasin choisi.
                « Prévue pour Aldi » répond à une question et en ouvre une autre : et si
                je fais mes courses ailleurs ? Cette ligne y répond sans un mot, et elle
                énonce une chose devenue littéralement vraie depuis qu'on a corrigé le
                tirage — c'est le MÊME panier qui est chiffré dans les neuf, pas neuf
                menus différents. L'enseigne choisie est en pleine couleur, les autres
                estompées : on lit d'un coup d'œil où l'on est et qu'on n'y est pas
                enfermé. */}
            {enseignes.length > 1 && (
              <div className="border-t border-trait px-4 pb-3 pt-2.5">
                <p className="text-center text-[0.75rem] text-texte-doux">
                  Le même panier chiffré dans {enseignes.length} enseignes
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                  {enseignes.map((e) => (
                    <LogoMagasin
                      key={e.id}
                      id={e.id}
                      nom={e.nom}
                      couleur={e.couleur}
                      className={`h-4 w-8 transition-opacity ${
                        e.id === magasin?.id ? "opacity-100" : "opacity-40"
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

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
            className="mt-4 h-14 w-full rounded-full border border-trait bg-carte px-5 text-[1.0625rem] text-texte shadow-carte outline-none placeholder:text-texte-doux focus:border-vert-vif"
          />

          {/* Le mot de passe.
              `autoComplete` distingue les deux cas et ce n'est pas cosmétique : sur
              « new-password » le gestionnaire du téléphone propose d'en générer un, sur
              « current-password » il propose celui qu'il a enregistré. Se tromper de
              valeur fait remplir le champ avec le mauvais, ou rien du tout. */}
          <input
            ref={champMotDePasse}
            type="password"
            autoComplete={connexion ? "current-password" : "new-password"}
            placeholder={connexion ? "Ton mot de passe" : `Un mot de passe (${LONGUEUR_MOT_DE_PASSE_MIN} caractères)`}
            aria-label="Mot de passe"
            minLength={LONGUEUR_MOT_DE_PASSE_MIN}
            value={motDePasse}
            onChange={(e) => {
              setMotDePasse(e.target.value);
              setErreur(null);
            }}
            className="mt-2.5 h-14 w-full rounded-full border border-trait bg-carte px-5 text-[1.0625rem] text-texte shadow-carte outline-none placeholder:text-texte-doux focus:border-vert-vif"
          />

          <button
            type="button"
            onClick={() => {
              setConnexion(!connexion);
              setErreur(null);
            }}
            className="mt-2 w-full text-center text-[0.9375rem] text-texte-doux underline underline-offset-4"
          >
            {connexion ? "Créer un compte plutôt" : "J'ai déjà un compte"}
          </button>

          <div className="mt-2.5 space-y-2">
            {FORMULES.map((f) => {
              const actif = formule === f.id;
              return (
                // La mascotte dépasse du bord supérieur de la formule choisie.
                //
                // Elle ne suit pas la souris et ne s'anime pas : elle marque simplement
                // laquelle des trois est sélectionnée, en plus de la bordure et du fond.
                // C'est un troisième signal pour la même information, ce qui aide quand on
                // regarde l'écran au soleil ou qu'on distingue mal les verts.
                //
                // `pointer-events-none` est indispensable : posée au-dessus du bouton,
                // elle en avalerait le clic sur toute sa surface.
                <div key={f.id} className="relative">
                  {actif && (
                    <Mascotte
                      pose="cache"
                      taille="petite"
                      className="pointer-events-none absolute right-4 top-0 -translate-y-[62%]"
                    />
                  )}
                <button
                  type="button"
                  onClick={() => setFormule(f.id)}
                  aria-pressed={actif}
                  className={`relative flex w-full items-center gap-3 rounded-douce border-2 px-4 py-3 text-left transition-colors ${
                    actif ? "border-vert-vif bg-menthe" : "border-trait bg-carte"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-1.5">
                      <span className="chiffre text-[1.375rem] leading-none text-sapin">
                        {f.prix}
                      </span>
                      <span className="text-[0.9375rem] text-texte-doux">{f.periode}</span>
                      {"badge" in f && f.badge && (
                        <span className="rounded-full bg-corail px-2 py-0.5 text-[0.6875rem] font-bold text-white">
                          {f.badge}
                        </span>
                      )}
                    </span>
                    {/* Les tickets du concours, sur chaque formule : c'est ce qui fait
                        passer du mensuel à l'annuel pendant le concours. */}
                    {concoursOuvert() && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-ambre-pale px-2 py-0.5 text-[0.6875rem] font-bold text-ambre">
                        <Icone nom="cadeau" className="h-3 w-3" />
                        +{libelleTickets(ticketsFormule(f.id))} iPhone
                      </span>
                    )}
                    {/* Le prix par semaine, l'ancrage du PRD. « Environ » parce
                        qu'un mois ne fait pas quatre semaines rondes — et écrire
                        un chiffre faux sur un écran de paiement se paie cher. */}
                    <span className="mt-0.5 block text-[0.8125rem] leading-tight">
                      <span className="font-semibold text-vert-vif">
                        {f.id === "vie" ? f.semaine : `soit environ ${f.semaine}`}
                      </span>
                      <span className="text-texte-doux"> · {f.equivalent}</span>
                    </span>
                  </span>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                      actif ? "border-vert-vif bg-vert-vif" : "border-trait"
                    }`}
                  >
                    {actif && <span className="h-2 w-2 rounded-full bg-carte" />}
                  </span>
                </button>
                </div>
              );
            })}
          </div>

          {essaiPossible && finEssaiApresTirage && (
            <label className="mt-2.5 flex cursor-pointer items-start gap-3 rounded-douce border border-ambre/40 bg-ambre-pale px-3.5 py-3">
              <input
                type="checkbox"
                checked={sansEssai}
                onChange={(e) => setSansEssai(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-vert-vif)]"
              />
              <span className="text-[0.8125rem] leading-snug text-texte">
                <span className="font-semibold">Payer maintenant, sans essai</span> : tes{" "}
                {ticketsFormule(formule)} tickets comptent pour le tirage du{" "}
                {dateTirage().toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" })}.
                Avec l&apos;essai, ils arriveraient après.
              </span>
            </label>
          )}

          {/* La facturation en une ligne. Le détail complet noyait l'essentiel :
              aucun débit aujourd'hui, un e-mail avant, et la date exacte. */}
          <p className="mt-2.5 flex items-start gap-2 rounded-douce bg-menthe px-3.5 py-2.5 text-[0.8125rem] leading-snug text-sapin">
            <Icone nom="cadenas" className="mt-0.5 h-4 w-4 shrink-0" />
            {essaiFormule ? (
              <span>
                <span className="font-semibold">Aucun débit aujourd&apos;hui.</span> Un e-mail
                avant toute facturation, puis {choisie.prix} {choisie.periode} le {dateFin}.
              </span>
            ) : essaiPossible && sansEssai ? (
              <span>
                <span className="font-semibold">
                  {choisie.prix} {choisie.periode}, débité aujourd&apos;hui.
                </span>{" "}
                Tes tickets comptent tout de suite.
              </span>
            ) : formule === "vie" ? (
              <span>
                <span className="font-semibold">79 € débités aujourd&apos;hui, une seule fois.</span>{" "}
                Plus jamais rien à payer.
              </span>
            ) : (
              <span>
                <span className="font-semibold">
                  {choisie.prix} {choisie.periode}, débité aujourd&apos;hui.
                </span>{" "}
                Tu as déjà utilisé ton essai gratuit.
              </span>
            )}
          </p>

          <CarteConcours formule={formule} coche={concours} onChange={setConcours} />

          <p
            ref={zoneErreur}
            role="alert"
            className={erreur ? "mt-2.5 rounded-douce bg-corail-pale px-3.5 py-2.5 text-center text-[0.9375rem] text-corail" : "sr-only"}
          >
            {erreur}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[0.75rem] text-texte-doux">
            {PREUVES.map((p) => (
              <span key={p.texte} className="flex items-center gap-1.5">
                <Icone nom={p.icone} className="h-3.5 w-3.5 text-vert-vif" />
                {p.texte}
              </span>
            ))}
          </div>

          <p className="mt-3 text-center text-[0.75rem] leading-snug text-texte-doux">
            En continuant, tu acceptes les{" "}
            <Link href="/cgv" className="underline underline-offset-2">
              conditions de vente
            </Link>{" "}
            et la{" "}
            <Link href="/confidentialite" className="underline underline-offset-2">
              politique de confidentialité
            </Link>
            .
          </p>
        </div>
      </main>

      {/* Le bouton reste sous le pouce pendant tout le défilement : c'est l'action
          qui rapporte, elle ne doit jamais demander de remonter la page. */}
      <div className="fixed inset-x-0 bottom-0 z-40 zone-sure bg-gradient-to-t from-creme via-creme to-creme/0 px-5 pt-8">
        <div className="mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={soumettre}
            disabled={enCours}
            className="action flex w-full items-center gap-3 rounded-full py-3.5 pl-5 pr-3 text-creme transition-transform active:scale-[0.985] disabled:opacity-50"
          >
            <Icone nom="cadenasOuvert" className="h-5 w-5 shrink-0" />
            {/* Sur un iPhone SE, le libellé se cassait sur quatre lignes : la taille suit
                la largeur de l'écran, et rien ne passe à la ligne. */}
            <span className="min-w-0 flex-1 whitespace-nowrap text-center">
              <span className="block text-[clamp(0.9375rem,4.3vw,1.0625rem)] font-semibold">
                {enCours ? "…" : `Débloquer mes ${nbRepas} repas`}
              </span>
              <span className="block text-[clamp(0.75rem,3.4vw,0.8125rem)] opacity-85">
                {essaiFormule
                  ? `Essai gratuit ${JOURS_ESSAI} j · 0 € aujourd'hui`
                  : `${choisie.prix} ${choisie.periode}`}
              </span>
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-creme/20">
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

function Stat({
  icone,
  fond,
  valeur,
  libelle,
}: {
  icone: NomIcone;
  fond: string;
  valeur: string;
  libelle: string;
}) {
  return (
    <div className="min-w-0 text-center">
      <span
        className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full ${fond}`}
        aria-hidden
      >
        <Icone nom={icone} className="h-4 w-4" />
      </span>
      <div className="chiffre mt-1 truncate text-[1.0625rem] leading-tight text-sapin">
        {valeur}
      </div>
      <div className="text-[0.6875rem] leading-tight text-texte-doux">{libelle}</div>
    </div>
  );
}

/** « 2 h 47 » plutôt que « 167 min » : personne ne compte son temps en minutes. */
function formaterDuree(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

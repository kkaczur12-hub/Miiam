"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BandeauHorsLigne, BarreActivite } from "@/components/BarreActivite";
import { BarreOnglets } from "@/components/BarreOnglets";
import { Mascotte } from "@/components/Mascotte";
import { ComparateurMagasins } from "@/components/ComparateurMagasins";
import { Icone } from "@/components/Icones";
import { NotePrix } from "@/components/NotePrix";
import { VideFrigo } from "@/components/VideFrigo";
import { euros } from "@/lib/courses";
import {
  ecrireCoches,
  estDebloque,
  lireCoches,
  lireSemaine,
  useMenu,
  viderCoches,
} from "@/lib/menu-client";
import { rangerLesCourses, seConserve } from "@/lib/placard";
import { LIBELLE_RAYON, ORDRE_RAYONS, type LigneCourses, type Rayon } from "@/lib/types";

/**
 * La liste de courses : la fonction que les gens utilisent réellement, dans le magasin,
 * une main sur le caddie. Trois exigences en découlent et priment sur tout le reste :
 *
 *  - **de grosses zones de clic.** Toute la ligne est cliquable, pas seulement la case.
 *  - **l'état survit à tout.** Chaque geste est sauvegardé immédiatement, rangé par
 *    semaine : on peut verrouiller son téléphone, changer d'application, revenir.
 *  - **le total suit le doigt.** Le « reste à acheter » baisse à chaque article pris,
 *    parce que c'est le chiffre qu'on regarde en faisant ses courses.
 *
 * Elle n'existe que pour un menu déjà généré : sans recettes, il n'y a rien à acheter.
 */
export default function Courses() {
  const { data, erreur, chargement, occupe, horsLigne, recharger } = useMenu();
  const router = useRouter();
  const [semaine, setSemaine] = useState<string | null>(null);
  const [coches, setCoches] = useState<Record<string, boolean>>({});
  const [autorise, setAutorise] = useState<boolean | null>(null);
  const [articlesFrigo, setArticlesFrigo] = useState<
    { id: string; slug: string; nom: string; emoji: string }[]
  >([]);
  const [range, setRange] = useState(false);

  useEffect(() => {
    fetch("/api/ingredients?pour=videfrigo")
      .then((r) => r.json())
      .then((j) => setArticlesFrigo(j.ingredients ?? []))
      .catch(() => setArticlesFrigo([]));
  }, []);

  useEffect(() => {
    const s = lireSemaine();
    setSemaine(s);
    setCoches(lireCoches(s));
  }, []);

  // Le mur de paiement se déclenche ici, pas avant.
  useEffect(() => {
    if (!data) return;
    if (estDebloque()) {
      setAutorise(true);
      return;
    }
    router.replace("/debloquer");
  }, [data, router]);

  // Autorisé, mais la liste est vide : les deux sources d'accès ne disent pas la
  // même chose. Le drapeau du navigateur dit « payé », la réponse du serveur a été
  // calculée alors qu'il disait encore « verrouillé » — il retient les vingt-cinq
  // lignes dans ce cas, et l'écran s'ouvrait donc sur ses seuls titres, sans rien
  // à acheter. C'est ce qu'on voyait en revenant de Stripe.
  //
  // On redemande la liste une fois plutôt que d'afficher un vide : la cause est
  // temporaire, et l'écran se répare tout seul avant que la personne ait le temps
  // de croire que le produit est cassé. Une seule tentative, sinon deux sources
  // durablement en désaccord feraient tourner la page en boucle.
  const relanceFaite = useRef(false);
  useEffect(() => {
    if (!autorise || !data || chargement) return;
    if (data.courses.lignes.length > 0) return;
    if (relanceFaite.current) return;
    relanceFaite.current = true;
    recharger();
  }, [autorise, data, chargement, recharger]);

  const parRayon = useMemo(() => {
    const map = new Map<Rayon, LigneCourses[]>();
    for (const l of data?.courses.lignes ?? []) {
      const liste = map.get(l.rayon) ?? [];
      liste.push(l);
      map.set(l.rayon, liste);
    }
    return map;
  }, [data]);

  // Rien à afficher et le réseau est tombé sans qu'on ait jamais rien enregistré.
  // C'est le seul cas où cet écran ne peut rien faire — et il faut le dire, plutôt
  // que de rester crème et vide comme avant, ce qui se lisait comme une panne.
  if (erreur && !data) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-creme px-8 text-center">
        <p className="text-texte-doux">
          Ta liste n&apos;a pas pu être chargée, et aucune version n&apos;était enregistrée
          sur ce téléphone.
        </p>
        <button
          type="button"
          onClick={recharger}
          disabled={occupe}
          className="action rounded-full px-6 py-3 font-semibold text-creme"
        >
          Réessayer
        </button>
      </main>
    );
  }

  // La relance ci-dessus a eu lieu et la liste est toujours vide. On le dit au lieu
  // d'afficher les seuls titres au-dessus d'un blanc : « 0 sur 0 articles pris » et
  // un rien en dessous, c'est un écran qui ment sur son propre état.
  if (autorise && data && !chargement && !occupe && data.courses.lignes.length === 0) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-creme px-8 text-center">
        <Mascotte pose="dort" taille="moyenne" />
        <p className="text-texte-doux">
          Ta liste est vide, ce qui n&apos;est pas normal avec un menu à l&apos;écran.
          Recharge-la — et si elle reste vide, regénère ton menu.
        </p>
        <button
          type="button"
          onClick={recharger}
          className="action rounded-full px-6 py-3 font-semibold text-creme"
        >
          Recharger la liste
        </button>
      </main>
    );
  }

  if (chargement || !data || autorise !== true || !semaine) {
    return <main className="min-h-dvh bg-creme" />;
  }

  function basculer(id: string) {
    const suivant = { ...coches, [id]: !coches[id] };
    if (!suivant[id]) delete suivant[id];
    setCoches(suivant);
    ecrireCoches(semaine!, suivant);
  }

  function toutDecocher() {
    setCoches({});
    viderCoches(semaine!);
  }

  /**
   * Ranger les courses : ce qui reste des paquets entamés part au placard et sera
   * déduit de la semaine suivante. C'est le geste qui transforme l'arrondi au
   * conditionnement — le vrai coupable du prix d'une semaine solo — en économie
   * dès la deuxième semaine.
   */
  function ranger() {
    rangerLesCourses(
      semaine!,
      data!.courses.lignes,
      data!.courses.besoins ?? {},
      data!.courses.prisAuStock ?? {}
    );
    setRange(true);
  }

  const lignes = data.courses.lignes;
  const pris = lignes.filter((l) => coches[l.ingredient_id]).length;
  const fini = pris === lignes.length && lignes.length > 0;

  const restant = lignes
    .filter((l) => !l.placard && !coches[l.ingredient_id])
    .reduce((s, l) => s + l.prix, 0);

  // Une fourchette, pas un chiffre au centime : les prix varient d'un magasin à l'autre
  // et annoncer « 11,37 € » exactement serait une promesse qu'on ne peut pas tenir.
  const bas = Math.max(0, Math.floor(restant * 0.9));
  const haut = Math.ceil(restant * 1.1);

  async function partager() {
    const texte = [
      `Ma liste de courses Miiam — ${euros(data!.courses.resteAAcheter)}`,
      "",
      ...ORDRE_RAYONS.filter((r) => parRayon.has(r)).flatMap((r) => [
        `— ${LIBELLE_RAYON[r]} —`,
        ...parRayon.get(r)!.map((l) => `${l.emoji} ${l.nom} · ${l.quantite_affichee}`),
        "",
      ]),
    ].join("\n");

    if (navigator.share) {
      try {
        await navigator.share({ title: "Ma liste de courses", text: texte });
        return;
      } catch {
        // Partage annulé par la personne : on ne fait rien de plus.
        return;
      }
    }
    await navigator.clipboard.writeText(texte);
  }

  return (
    <>
      <BarreActivite actif={occupe} />
      <BandeauHorsLigne actif={horsLigne} />
      <main className="mx-auto w-full max-w-md px-5 pb-56 pt-6">
        <h1 className="text-[2rem] leading-tight text-sapin">Ta liste de courses</h1>
        <p className="mt-2 text-texte-doux">
          {data.courses.nbArticles} produits, triés par rayon
          {data.magasin ? `, prévus pour ${data.magasin.nom}` : ""}.
        </p>

        {/* L'avancement. En magasin, savoir combien il reste vaut mieux que
            n'importe quel autre chiffre — c'est ce qui dit quand on peut partir. */}
        <div className="mt-5">
          <div className="flex items-baseline justify-between">
            <span className="text-[0.9375rem] text-texte-doux">
              <span className="chiffre text-texte">
                {pris} sur {lignes.length}
              </span>{" "}
              {/* L'accord se fait sur le total, pas sur le compteur : « 0 sur 33
                  article pris » est grammaticalement défendable mais se lit mal. */}
              {lignes.length > 1 ? "articles pris" : "article pris"}
            </span>
            {pris > 0 && (
              <button
                type="button"
                onClick={toutDecocher}
                className="text-[0.875rem] text-texte-doux underline underline-offset-4"
              >
                Tout décocher
              </button>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-trait">
            <div
              className="h-full rounded-full bg-sapin transition-[width] duration-300 ease-out"
              style={{ width: `${lignes.length ? (pris / lignes.length) * 100 : 0}%` }}
              role="progressbar"
              aria-valuenow={pris}
              aria-valuemin={0}
              aria-valuemax={lignes.length}
              aria-label="Articles pris"
            />
          </div>
        </div>

        <VideFrigo articles={articlesFrigo} onChangement={recharger} compact />

        {data.courses.economiePlacard > 0 && (
          <p className="mt-3 flex items-start gap-2 rounded-douce bg-lagune-pale px-4 py-3 text-[0.9375rem] leading-snug text-lagune">
            <Icone nom="coche" className="mt-0.5 h-4 w-4 shrink-0" />
            {/* Formulation choisie avec soin : « X € de cette liste sont déjà chez
                toi » est exactement vrai, là où « X € en moins » serait un
                contrefactuel douteux — sans placard, le moteur aurait composé un
                menu différent, et moins cher. On énonce ce qu'on mesure, pas une
                comparaison avec une semaine qui n'a jamais existé. */}
            <span>
              <span className="font-semibold">{euros(data.courses.economiePlacard)}</span> de
              cette liste sont déjà chez toi — tu ne les rachètes pas.
            </span>
          </p>
        )}

        <div className="mt-7 space-y-6">
          {ORDRE_RAYONS.filter((r) => parRayon.has(r)).map((rayon) => {
            const dansLeRayon = parRayon.get(rayon)!;
            const rayonFini = dansLeRayon.every((l) => coches[l.ingredient_id]);
            return (
              <section key={rayon}>
                <h2 className="flex items-center gap-2 px-1 text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
                  {LIBELLE_RAYON[rayon]}
                  {rayonFini && (
                    <span className="rounded-full bg-menthe px-2 py-0.5 normal-case tracking-normal text-sapin">
                      rayon fait
                    </span>
                  )}
                </h2>
                <ul
                  className={`mt-2 divide-y divide-trait overflow-hidden rounded-carte bg-carte shadow-carte transition-opacity ${
                    rayonFini ? "opacity-60" : ""
                  }`}
                >
                  {dansLeRayon.map((l) => {
                    const coche = !!coches[l.ingredient_id];
                    return (
                      <li key={l.ingredient_id}>
                        {/* Toute la ligne est la zone de clic : au magasin, on vise mal. */}
                        <button
                          type="button"
                          onClick={() => basculer(l.ingredient_id)}
                          aria-pressed={coche}
                          className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors active:bg-creme"
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                              coche ? "border-sapin bg-sapin text-creme" : "border-trait"
                            }`}
                          >
                            {coche && (
                              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M20 6L9 17l-5-5" />
                              </svg>
                            )}
                          </span>

                          <span className="text-xl leading-none">{l.emoji}</span>

                          <span className={`min-w-0 flex-1 transition-opacity ${coche ? "opacity-40" : ""}`}>
                            <span
                              className={`block font-medium text-texte ${coche ? "line-through" : ""}`}
                            >
                              {l.nom}
                              {l.placard && (
                                <span className="ml-2 rounded-full bg-creme-profond px-2 py-0.5 text-[0.6875rem] font-normal no-underline text-texte-doux">
                                  placard
                                </span>
                              )}
                            </span>
                            {/* Le nom de la recette d'origine évite la question
                                « c'est pour quoi, ces 150 g d'épinards ? » et permet
                                d'enlever une ligne quand on a déjà l'ingrédient. */}
                            <span className="block truncate text-[0.8125rem] text-texte-doux">
                              {l.recettes.slice(0, 2).join(", ")}
                              {l.recettes.length > 2 && ` +${l.recettes.length - 2}`}
                            </span>
                          </span>

                          <span className={`shrink-0 text-right transition-opacity ${coche ? "opacity-40" : ""}`}>
                            <span className="chiffre block text-[0.9375rem] text-texte">
                              {l.quantite_affichee}
                            </span>
                            <span className="block text-[0.8125rem] text-texte-doux">
                              {euros(l.prix)}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>

        {/* Le geste qui fait baisser la semaine suivante. Il n'a de sens qu'au
            retour du magasin, donc il vit en bas de la liste, pas en haut. */}
        {(() => {
          const reportables = data.courses.lignes.filter(
            (l) => !l.dejaPossede && !l.placard && seConserve(l.rayon) && l.quantite_g > 0
          ).length;
          if (reportables === 0) return null;
          return (
            <section className="mt-8 rounded-carte bg-carte p-4 shadow-carte">
              {range ? (
                <p className="flex items-center gap-2 font-semibold text-vert-vif">
                  <Icone nom="coche" className="h-5 w-5 shrink-0" />
                  Rangé. On déduira ces restes de ta semaine prochaine.
                </p>
              ) : (
                <>
                  <p className="font-semibold text-texte">Tu as fait tes courses&nbsp;?</p>
                  <p className="mt-1 text-[0.9375rem] leading-snug text-texte-doux">
                    On retient ce qui reste des {reportables} paquets qui se gardent — riz,
                    pâtes, conserves, surgelés — et on le déduit de ta liste de la semaine
                    prochaine. C&apos;est là qu&apos;on récupère l&apos;argent perdu à
                    racheter un paquet déjà entamé.
                  </p>
                  <button
                    type="button"
                    onClick={ranger}
                    className="action mt-3.5 flex h-12 w-full items-center justify-center gap-2 rounded-full font-semibold text-creme"
                  >
                    <Icone nom="panier" className="h-4 w-4" />
                    J&apos;ai fait mes courses
                  </button>
                </>
              )}
            </section>
          );
        })()}

        <section className="mt-8">
          <h2 className="px-1 text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
            Où faire ces courses
          </h2>
          <ComparateurMagasins
            comparaison={data.comparaison ?? []}
            magasinActuel={data.magasin?.id ?? null}
            onChangement={recharger}
          />
          <NotePrix />
        </section>
      </main>

      {/* Le bloc qui compte, fixé à l'écran, au-dessus de la barre d'onglets. */}
      <div className="fixed inset-x-0 bottom-[4.5rem] z-30 px-5">
        <div className="relative mx-auto w-full max-w-md rounded-carte bg-sapin px-5 py-4 text-creme shadow-flottant">
          {/* Elle n'apparaît qu'une fois tout coché : c'est une récompense, pas une
              décoration. Posée au-dessus du bord du bloc, elle est en dehors du flux —
              donc sans effet sur la hauteur de la carte, qui est fixée à l'écran. */}
          {fini && (
            <Mascotte
              pose="caddie"
              taille="petite"
              className="pointer-events-none absolute -top-1 right-4 -translate-y-full"
            />
          )}
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[0.8125rem] opacity-75">
                {fini ? "Tout est dans le caddie" : "Reste à acheter"}
              </div>
              <div className="chiffre text-[1.75rem] leading-tight">
                {fini ? "C'est bon 🎉" : `≈ ${bas} - ${haut} €`}
              </div>
            </div>
            <button
              type="button"
              onClick={partager}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-creme/15 px-4 py-2.5 text-[0.9375rem] font-medium transition-colors active:bg-creme/25"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 15V3m0 0L8 7m4-4l4 4" />
                <path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
              </svg>
              Partager
            </button>
          </div>
          <p className="mt-1 text-[0.8125rem] opacity-75">
            {fini
              ? "Bonnes courses. La liste reste cochée si tu reviens."
              : "Hors ce que tu as déjà dans tes placards."}
          </p>
        </div>
      </div>

      <BarreOnglets />
    </>
  );
}

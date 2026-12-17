"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { BarreActivite } from "@/components/BarreActivite";
import { BarreOnglets } from "@/components/BarreOnglets";
import { ComparateurMagasins } from "@/components/ComparateurMagasins";
import { Icone } from "@/components/Icones";
import { LogoMagasin } from "@/components/LogoMagasin";
import { Mascotte } from "@/components/Mascotte";
import { NotePrix } from "@/components/NotePrix";
import { VideFrigo } from "@/components/VideFrigo";
import { euros } from "@/lib/courses";
import { ecrireCoches, estDebloque, lireCoches, lireSemaine, useMenu, viderCoches } from "@/lib/menu-client";
import { rangerLesCourses, seConserve } from "@/lib/placard";
import { LIBELLE_RAYON, ORDRE_RAYONS, type LigneCourses, type Rayon } from "@/lib/types";

type Filtre = "a-prendre" | "tout" | "caddie";
type Annulation = { avant: Record<string, boolean>; texte: string };
type Partage = { message: string; texte?: string };

const FILTRES: { id: Filtre; titre: string }[] = [
  { id: "a-prendre", titre: "À prendre" },
  { id: "tout", titre: "Toute la liste" },
  { id: "caddie", titre: "Caddie" },
];

const FORMAT_DATE = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
const TITRE = { fontFamily: '"Miiam Editorial", Georgia, serif' };
const BOUTON = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sapin px-4 py-2.5 text-center text-sm font-bold text-creme transition-colors hover:bg-sapin-clair";

function aAcheter(ligne: LigneCourses) {
  return !ligne.dejaPossede && !ligne.placard;
}

function regrouper(lignes: LigneCourses[]) {
  const groupes = new Map<Rayon, LigneCourses[]>();
  for (const ligne of lignes) {
    const groupe = groupes.get(ligne.rayon) ?? [];
    groupe.push(ligne);
    groupes.set(ligne.rayon, groupe);
  }
  return groupes;
}

function libelleSemaine(semaine: string) {
  const lundi = new Date(`${semaine}T12:00:00`);
  if (Number.isNaN(lundi.getTime())) return "Liste de la semaine";
  return `Semaine du ${FORMAT_DATE.format(lundi)}`;
}

export default function Courses() {
  const { data, erreur, chargement, occupe, horsLigne, recharger } = useMenu();
  const router = useRouter();
  const [semaine, setSemaine] = useState<string | null>(null);
  const [coches, setCoches] = useState<Record<string, boolean>>({});
  const cochesCourantes = useRef<Record<string, boolean>>({});
  const [autorise, setAutorise] = useState<boolean | null>(null);
  const [articlesFrigo, setArticlesFrigo] = useState<
    { id: string; slug: string; nom: string; emoji: string }[]
  >([]);
  const [range, setRange] = useState(false);
  const [filtre, setFiltre] = useState<Filtre>("a-prendre");
  const [rayonChoisi, setRayonChoisi] = useState<Rayon | "tous">("tous");
  const [annulation, setAnnulation] = useState<Annulation | null>(null);
  const [partage, setPartage] = useState<Partage | null>(null);
  const partageEnCours = useRef(false);
  const liste = useRef<HTMLDivElement>(null);
  const selectRayon = useRef<HTMLSelectElement>(null);
  const copierManuellement = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const s = lireSemaine();
    const stockees = lireCoches(s);
    const sauvegardees = stockees && typeof stockees === "object" && !Array.isArray(stockees)
      ? Object.fromEntries(Object.entries(stockees).filter(([, coche]) => coche === true))
      : {};
    setSemaine(s);
    cochesCourantes.current = sauvegardees;
    setCoches(sauvegardees);
  }, []);

  useEffect(() => {
    if (!data) return;
    if (estDebloque()) {
      setAutorise(true);
      return;
    }
    router.replace("/debloquer");
  }, [data, router]);

  useEffect(() => {
    if (!autorise || horsLigne || articlesFrigo.length > 0) return;
    const controller = new AbortController();
    fetch("/api/ingredients?pour=videfrigo", { signal: controller.signal })
      .then((r) => r.ok ? r.json() : null)
      .then((j) => {
        if (!controller.signal.aborted) setArticlesFrigo(j?.ingredients ?? []);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [autorise, horsLigne, articlesFrigo.length]);

  // Le serveur peut avoir calculé la liste juste avant le rafraîchissement de
  // l'accès. On relit une seule fois après le retour ; pas de boucle ni de
  // réinitialisation des cases déjà enregistrées.
  const relanceFaite = useRef(false);
  useEffect(() => {
    if (!autorise || !data || chargement || occupe || horsLigne) return;
    if (data.menu.nb_recettes === 0 || data.courses.lignes.length || relanceFaite.current) return;
    relanceFaite.current = true;
    void recharger();
  }, [autorise, data, chargement, occupe, horsLigne, recharger]);

  useEffect(() => {
    if (partage?.texte) {
      copierManuellement.current?.focus();
      copierManuellement.current?.select();
    }
  }, [partage]);

  const parRayon = useMemo(() => regrouper(data?.courses.lignes ?? []), [data]);

  if (erreur && !data) {
    return (
      <EtatListe titre="Ta liste n’a pas pu se charger.">
        <p>Cette liste n’est pas disponible pour l’instant. Réessaie sans refaire tes choix.</p>
        <button type="button" onClick={recharger} disabled={occupe} className={BOUTON}>Réessayer</button>
        <Link href="/menu" className="text-sm font-bold text-sapin underline underline-offset-4">Revenir au menu</Link>
      </EtatListe>
    );
  }

  if (chargement || !data || autorise !== true || !semaine) {
    return <ListeEnCours />;
  }

  if (data.courses.lignes.length === 0) {
    const sansRepas = data.menu.nb_recettes === 0;
    if (!sansRepas && !horsLigne && (occupe || !relanceFaite.current)) return <ListeEnCours />;
    return (
      <EtatListe titre={sansRepas ? "Pas encore de courses à prévoir." : "Ta liste n’est pas disponible."}>
        <p>
          {sansRepas
            ? "Il faut un menu avec des repas pour créer une liste de courses."
            : "Recharge la liste ou reviens à ton menu pour retrouver tes courses."}
        </p>
        {!sansRepas && (
          <button type="button" onClick={recharger} disabled={occupe} className={BOUTON}>Recharger la liste</button>
        )}
        <Link href="/menu" className={sansRepas ? BOUTON : "text-sm font-bold text-sapin underline underline-offset-4"}>
          Revenir au menu
        </Link>
        <BarreOnglets />
      </EtatListe>
    );
  }

  const lignes = data.courses.lignes;
  const courses = data.courses;
  const achetables = lignes.filter(aAcheter);
  const reste = achetables.filter((l) => !coches[l.ingredient_id]);
  const pris = achetables.length - reste.length;
  const fini = achetables.length > 0 && reste.length === 0;
  const restantEstime = Math.round(reste.reduce((s, l) => s + l.prix, 0) * 100) / 100;
  const nbMarques = lignes.filter((l) => coches[l.ingredient_id]).length;
  const reportables = lignes.filter(
    (l) => aAcheter(l) && seConserve(l.rayon) && l.quantite_g > 0
  ).length;

  const visibles = filtre === "tout"
    ? lignes
    : filtre === "caddie"
      ? achetables.filter((l) => coches[l.ingredient_id])
      : reste;
  const groupes = regrouper(visibles);
  const rayonsVisibles = ORDRE_RAYONS.filter(
    (r) => groupes.has(r) && (rayonChoisi === "tous" || rayonChoisi === r)
  );
  const compteurs = { "a-prendre": reste.length, tout: lignes.length, caddie: pris };
  const date = libelleSemaine(semaine);
  const ecart = Math.round((courses.resteAAcheter - data.budget.cible) * 100) / 100;

  function sauvegarder(suivantes: Record<string, boolean>) {
    if (!semaine) return;
    cochesCourantes.current = suivantes;
    setCoches(suivantes);
    if (Object.keys(suivantes).length > 0) ecrireCoches(semaine, suivantes);
    else viderCoches(semaine);
  }

  function basculer(ligne: LigneCourses, e: MouseEvent<HTMLButtonElement>) {
    const avant = cochesCourantes.current;
    const ajoute = !avant[ligne.ingredient_id];
    const suivant = { ...avant };
    if (ajoute) suivant[ligne.ingredient_id] = true;
    else delete suivant[ligne.ingredient_id];

    // Dans un filtre, la ligne activée disparaît. Au clavier, on garde le focus
    // dans la liste au lieu de renvoyer la personne au début du document.
    if (filtre !== "tout" && e.detail === 0) {
      const cases = Array.from(liste.current?.querySelectorAll<HTMLButtonElement>("[data-case-courses]") ?? []);
      const i = cases.indexOf(e.currentTarget);
      const prochaine = cases[i + 1] ?? cases[i - 1];
      window.requestAnimationFrame(() => {
        if (prochaine?.isConnected) prochaine.focus({ preventScroll: true });
        else selectRayon.current?.focus({ preventScroll: true });
      });
    }

    sauvegarder(suivant);
    setAnnulation({ avant, texte: ajoute ? `${ligne.nom} dans le caddie.` : `${ligne.nom} décoché.` });
  }

  function toutDecocher() {
    const avant = cochesCourantes.current;
    sauvegarder({});
    setAnnulation({ avant, texte: "Toutes les cases ont été décochées." });
  }

  function annuler() {
    if (!annulation) return;
    sauvegarder(annulation.avant);
    setAnnulation(null);
  }

  function ranger() {
    if (!semaine) return;
    rangerLesCourses(semaine, lignes, courses.besoins ?? {}, courses.prisAuStock ?? {});
    setRange(true);
  }

  async function partager() {
    if (partageEnCours.current) return;
    partageEnCours.current = true;
    setPartage(null);

    const texte = [
      `Ma liste Miiam · ${date} · Panier estimé ${euros(courses.resteAAcheter)}`,
      "",
      ...ORDRE_RAYONS.filter((r) => parRayon.has(r)).flatMap((r) => [
        `— ${LIBELLE_RAYON[r]} —`,
        ...parRayon.get(r)!.map((l) => {
          const note = l.dejaPossede
            ? ""
            : l.placard
              ? " · fond de placard"
              : cochesCourantes.current[l.ingredient_id] ? " · déjà pris" : "";
          return `${l.emoji} ${l.nom} · ${l.quantite_affichee}${note}`;
        }),
        "",
      ]),
    ].join("\n");

    try {
      if (navigator.share) {
        try {
          await navigator.share({ title: "Ma liste de courses Miiam", text: texte });
          return;
        } catch (e) {
          if (e instanceof Error && e.name === "AbortError") return;
          // Une feuille de partage indisponible ne doit pas empêcher la copie.
        }
      }
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(texte);
          setPartage({ message: "Liste copiée." });
          return;
        } catch {
          // Certains navigateurs intégrés interdisent la copie automatique.
        }
      }
      setPartage({ message: "Copie le texte ci-dessous pour partager ta liste.", texte });
    } finally {
      partageEnCours.current = false;
    }
  }

  return (
    <>
      <BarreActivite actif={occupe} />
      <main className="mx-auto w-full max-w-[30rem] px-5 pt-4 sm:pt-8" style={{
        paddingBottom: "calc(12rem + env(safe-area-inset-bottom))",
      }}>
        <header className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Link href="/menu" className="inline-flex min-h-11 items-center gap-1.5 rounded-[0.625rem] text-sm font-semibold text-sapin hover:underline">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 12H4m7-7-7 7 7 7" />
              </svg>
              Mon menu
            </Link>
            <button type="button" onClick={partager} className="inline-flex min-h-11 items-center gap-1.5 rounded-[0.625rem] border border-sapin/15 px-2.5 text-sm font-semibold text-sapin transition-colors hover:bg-menthe">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 15V3m0 0L8 7m4-4l4 4M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
              </svg>
              Partager
            </button>
          </div>
          <p aria-live="polite" className={partage ? "mt-2 text-sm font-medium text-sapin" : "sr-only"}>{partage?.message}</p>
          {partage?.texte && (
            <textarea
              ref={copierManuellement}
              aria-label="Liste à copier"
              readOnly
              value={partage.texte}
              rows={4}
              className="mt-2 w-full resize-y rounded-xl border border-trait bg-carte p-2 text-sm text-texte"
            />
          )}
          <p className="mt-3 text-[0.6875rem] font-bold tracking-[0.15em] text-sapin uppercase">{date}</p>
          <h1 className="mt-1 text-[clamp(2rem,7.8vw,3rem)] leading-[1.05] tracking-[-0.06em] text-sapin" style={TITRE}>
            Ta liste de courses
          </h1>
          <p className="mt-2 text-sm text-texte-doux">
            {achetables.length === 1 ? "1 produit dans la liste" : `${achetables.length} produits hors placard`}
            {data.magasin ? ` · ${data.magasin.nom}` : " · Triés par rayon"}
          </p>
        </header>

        {horsLigne && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#cda37a]/60 bg-ambre-pale px-3 py-2 text-[#693c12]">
            <div className="min-w-0 flex-1 text-xs leading-snug" role="status">
              <strong className="block text-sm">Hors ligne</strong>
              Dernière liste enregistrée. Tu peux toujours cocher tes courses.
            </div>
            <button
              type="button"
              onClick={recharger}
              disabled={occupe}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#693c12]/25 px-2 text-xs font-bold"
            >
              <span aria-hidden="true"><Icone nom="recharger" className="h-4 w-4" /></span>
              Actualiser
            </button>
          </div>
        )}

        <section aria-labelledby="titre-estim-courses" className="rounded-[1.125rem] border border-sapin/15 bg-carte shadow-carte">
          <div className="relative overflow-hidden rounded-t-[1.0625rem] bg-sapin px-4 pb-3.5 pt-4 text-creme">
            <span aria-hidden="true" className="pointer-events-none absolute -right-5 bottom-0 h-9 w-36 -rotate-[14deg] bg-[repeating-linear-gradient(90deg,transparent_0_3px,currentColor_3px_4px,transparent_4px_7px,currentColor_7px_9px)] text-creme/10" />
            <div className="relative flex items-start justify-between gap-2">
              <div>
                <h2 id="titre-estim-courses" className="text-[0.6875rem] font-bold tracking-[0.13em] text-creme uppercase">Panier estimé</h2>
                <p className="chiffre mt-1 text-4xl leading-none text-[#d5fa79]">{euros(courses.resteAAcheter)}</p>
              </div>
              {data.magasin && (
                <span aria-hidden="true" className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg bg-carte">
                  <LogoMagasin key={data.magasin.id} id={data.magasin.id} nom={data.magasin.nom} couleur={data.magasin.couleur} className="h-5 w-9" />
                </span>
              )}
            </div>
            <p className="relative mt-2 text-xs leading-snug text-creme/85">Hors fonds de placard · le prix en caisse peut varier.</p>
          </div>
          <div className="px-4 pb-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <p className="text-sm text-texte-doux" aria-live="polite">
                <span className="chiffre text-sapin">{pris} / {achetables.length}</span> dans le caddie
              </p>
              {nbMarques > 0 && (
                <button type="button" onClick={toutDecocher} className="inline-flex min-h-11 items-center rounded-md px-1 text-xs font-semibold text-sapin underline underline-offset-4">
                  Tout décocher
                </button>
              )}
            </div>
            {achetables.length > 0 && (
              <div role="progressbar" aria-valuenow={pris} aria-valuemin={0} aria-valuemax={achetables.length} aria-label="Produits dans le caddie"
                className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-creme-profond">
                <div
                  className="h-full rounded-full bg-vert-vif motion-safe:transition-[width] motion-safe:duration-200"
                  style={{ width: `${pris * 100 / achetables.length}%` }}
                />
              </div>
            )}
            <p className="mt-2 text-xs leading-snug text-texte-doux">
              Budget fixé : <strong className="text-sapin">{euros(data.budget.cible, Number.isInteger(data.budget.cible) ? 0 : 2)}</strong>
              {ecart > 0 && <span className="font-semibold text-[#8b3c23]"> · {euros(ecart)} au-dessus</span>}
            </p>
          </div>
        </section>

        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3">
          <a href="#titre-placard-courses" className="inline-flex min-h-11 items-center gap-1 text-[0.75rem] font-semibold text-sapin underline-offset-2 hover:underline">
            <span aria-hidden="true"><Icone nom="panier" className="h-4 w-4" /></span>
            Gérer mon placard
          </a>
          <a href="#titre-comparer-courses" className="inline-flex min-h-11 items-center gap-1 text-[0.75rem] font-semibold text-sapin underline-offset-2 hover:underline">
            <span aria-hidden="true"><Icone nom="ticket" className="h-4 w-4" /></span>
            Comparer les prix
          </a>
        </div>

        <section aria-labelledby="titre-rayons" className="mt-1">
          <h2 id="titre-rayons" className="sr-only">Produits par rayon</h2>
          <div role="group" aria-label="Afficher les produits" className="grid grid-cols-3 gap-1 rounded-xl border border-sapin/15 bg-creme-profond p-1">
            {FILTRES.map(({ id, titre }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filtre === id}
                onClick={() => setFiltre(id)}
                className={`min-h-11 min-w-0 rounded-lg px-1 py-1 text-[0.75rem] font-bold leading-tight transition-colors ${
                  filtre === id ? "bg-sapin text-creme" : "text-sapin hover:bg-carte"
                }`}
              >
                <span>{titre}</span>
                <span className={`ml-1 inline-block tabular-nums ${filtre === id ? "text-[#d5fa79]" : "text-texte-doux"}`}>
                  {compteurs[id]}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-2 flex min-w-0 items-center gap-2">
            <label htmlFor="rayon-courses" className="shrink-0 text-xs font-bold text-sapin">Rayon</label>
            <select
              ref={selectRayon}
              id="rayon-courses"
              value={rayonChoisi}
              onChange={(e) => setRayonChoisi(e.target.value as Rayon | "tous")}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-sapin/15 bg-carte px-2.5 py-1.5 text-sm font-semibold text-sapin"
            >
              <option value="tous">Tous les rayons</option>
              {ORDRE_RAYONS.filter((r) => parRayon.has(r) || rayonChoisi === r).map((r) => (
                <option key={r} value={r}>{LIBELLE_RAYON[r]} ({groupes.get(r)?.length ?? 0})</option>
              ))}
            </select>
          </div>

          <div ref={liste} className="mt-4 space-y-5 [&_button]:scroll-mb-36">
            {rayonsVisibles.length === 0 ? (
              <div className="rounded-[0.875rem] border border-trait bg-carte p-4 text-sm text-texte-doux">
                <p className="font-bold text-sapin">
                  {rayonChoisi !== "tous" ? "Aucun produit dans ce rayon."
                    : filtre === "caddie" ? "Ton caddie est encore vide."
                    : fini ? "Tout est dans le caddie." : "Rien à acheter hors fonds de placard."}
                </p>
                <button
                  type="button"
                  onClick={() => { setFiltre("tout"); setRayonChoisi("tous"); }}
                  className="inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-sapin underline underline-offset-4"
                >
                  Voir toute la liste
                </button>
              </div>
            ) : rayonsVisibles.map((rayon) => {
              const dansLeRayon = groupes.get(rayon)!;
              const aPrendreRayon = parRayon.get(rayon)?.filter((l) => aAcheter(l) && !coches[l.ingredient_id]).length ?? 0;
              return (
                <section key={rayon} aria-labelledby={`courses-rayon-${rayon}`}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <h3 id={`courses-rayon-${rayon}`} className="text-[1rem] font-extrabold tracking-[-0.035em] text-sapin">
                      {LIBELLE_RAYON[rayon]}
                    </h3>
                    <span className="text-xs font-medium text-texte-doux">{aPrendreRayon} à prendre</span>
                  </div>
                  <ul className="divide-y divide-trait rounded-[0.875rem] border border-trait bg-carte">
                    {dansLeRayon.map((l) => (
                      <li key={l.ingredient_id}>
                        <ArticleCourses ligne={l} coche={!!coches[l.ingredient_id]} onBasculer={(e) => basculer(l, e)} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="titre-placard-courses" className="mt-7 border-t border-trait pt-4">
          <h2 id="titre-placard-courses" className="scroll-mt-5 text-[1.25rem] text-sapin">Avant et après les courses</h2>
          {horsLigne ? (
            <p className="mt-2 text-sm text-texte-doux">Il faut une connexion pour modifier ce que tu as déjà chez toi.</p>
          ) : (
            <VideFrigo articles={articlesFrigo} onChangement={recharger} compact />
          )}

          {courses.economiePlacard > 0 && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-menthe px-3 py-3 text-sm leading-snug text-sapin">
              <span aria-hidden="true"><Icone nom="coche" className="mt-0.5 h-4 w-4" /></span>
              <span>Ton stock couvre <strong>{euros(courses.economiePlacard)}</strong> de ce panier estimé.</span>
            </p>
          )}

          {reportables > 0 && (
            <div className="mt-3 rounded-[0.875rem] border border-trait bg-carte p-4">
              {range ? (
                <p role="status" className="flex items-start gap-2 text-sm font-semibold leading-snug text-sapin">
                  <span aria-hidden="true"><Icone nom="coche" className="h-5 w-5" /></span>
                  Restes enregistrés pour la prochaine liste.
                </p>
              ) : (
                <>
                  <p className="text-sm font-bold text-sapin">Tes courses sont terminées&nbsp;?</p>
                  <p className="mt-1 text-sm leading-snug text-texte-doux">
                    Quand tu as terminé, Miiam estime ce qu’il reste des paquets qui se conservent
                    pour ne pas te les faire racheter à la prochaine liste.
                  </p>
                  <button type="button" onClick={ranger} disabled={occupe} className={`${BOUTON} mt-3 w-full`}>
                    <span aria-hidden="true"><Icone nom="panier" className="h-4 w-4" /></span>
                    J’ai fait mes courses
                  </button>
                </>
              )}
            </div>
          )}
        </section>

        <section aria-labelledby="titre-comparer-courses" className="mt-6 border-t border-trait pt-4">
          <h2 id="titre-comparer-courses" className="scroll-mt-5 text-[1.25rem] text-sapin">Comparer les enseignes</h2>
          {horsLigne && (
            <p className="mt-2 text-sm text-texte-doux">Estimations enregistrées. Connecte-toi au réseau pour changer d’enseigne.</p>
          )}
          <fieldset disabled={horsLigne || occupe} className="min-w-0">
            <ComparateurMagasins
              comparaison={data.comparaison ?? []}
              magasinActuel={data.magasin?.id ?? null}
              onChangement={recharger}
              compact
            />
          </fieldset>
          <NotePrix compact />
        </section>
      </main>

      <div
        className="pointer-events-none fixed inset-x-0 z-30 px-5"
        style={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
      >
        <div className="pointer-events-auto mx-auto flex w-full max-w-[27.5rem] items-center justify-between gap-2 rounded-xl border border-sapin/20 bg-sapin px-3 py-2 text-creme shadow-flottant">
          <div className="min-w-0">
            <p className="text-[0.6875rem] font-semibold leading-tight text-creme/85">
              {fini ? "Tout est dans le caddie" : "Reste estimé · hors placard"}
            </p>
            <p className="chiffre mt-0.5 text-[1.4rem] leading-none text-[#d5fa79]">{euros(restantEstime)}</p>
          </div>
          {annulation ? (
            <button
              type="button"
              onClick={annuler}
              className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-creme/15 px-2.5 text-xs font-bold text-creme transition-colors hover:bg-creme/25"
              aria-label="Annuler la dernière modification des cases"
            >
              Annuler
            </button>
          ) : fini ? (
            <Mascotte pose="caddie" taille="minuscule" className="shrink-0" />
          ) : (
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-creme/15 text-[#d5fa79]">
              <Icone nom="panier" className="h-4 w-4" />
            </span>
          )}
          <p role="status" className="sr-only">{annulation?.texte}</p>
        </div>
      </div>
      <BarreOnglets />
    </>
  );
}

function ArticleCourses({
  ligne: l,
  coche,
  onBasculer,
}: {
  ligne: LigneCourses;
  coche: boolean;
  onBasculer: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const classe = "flex w-full min-w-0 items-center gap-2 rounded-xl px-2.5 py-3 text-left sm:gap-3 sm:px-3";
  const recettes = l.recettes.slice(0, 2).join(", ");
  const info = (
    <>
      <span className="shrink-0 text-lg leading-none" aria-hidden="true">{l.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className={`block wrap-break-word text-sm font-semibold leading-tight ${coche ? "text-texte-doux line-through" : "text-texte"}`}>
          {l.nom}
        </span>
        {recettes && (
          <span className="mt-0.5 block truncate text-[0.6875rem] leading-snug text-texte-doux" title={l.recettes.join(", ")}>
            {recettes}{l.recettes.length > 2 && ` +${l.recettes.length - 2}`}
          </span>
        )}
      </span>
      <span className="w-[36%] max-w-[6.5rem] shrink-0 text-right">
        <span className="chiffre block wrap-break-word text-[0.8125rem] leading-tight text-sapin">
          {l.dejaPossede ? "Déjà chez toi" : l.quantite_affichee}
        </span>
        {!l.dejaPossede && (
          <span className="mt-0.5 block text-[0.6875rem] leading-snug text-texte-doux">
            {l.placard ? "Fond de placard" : euros(l.prix)}
          </span>
        )}
      </span>
    </>
  );

  if (l.dejaPossede) {
    return (
      <div className={`${classe} min-h-14 bg-menthe/50`}>
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-menthe text-sapin" aria-hidden="true">
          <Icone nom="coche" className="h-4 w-4" />
        </span>
        {info}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onBasculer}
      aria-pressed={coche}
      data-case-courses=""
      className={`${classe} min-h-14 transition-colors active:bg-menthe ${coche ? "bg-creme/60" : "hover:bg-creme/60"}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
          coche ? "border-sapin bg-sapin text-[#d5fa79]" : "border-sapin/35 bg-carte"
        }`}
      >
        {coche && (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor"
            strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12 4 4L19 6" />
          </svg>
        )}
      </span>
      {info}
    </button>
  );
}

function EtatListe({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[30rem] flex-col items-center justify-center gap-3 px-5 pb-24 pt-12 text-center">
      <Mascotte pose="dort" taille="moyenne" />
      <h1 className="text-[clamp(2rem,7.8vw,3rem)] leading-tight text-sapin" style={TITRE}>{titre}</h1>
      <div className="flex max-w-sm flex-col items-center gap-3 text-sm leading-relaxed text-texte-doux">
        {children}
      </div>
    </main>
  );
}

function ListeEnCours() {
  return (
    <main aria-label="Chargement de la liste de courses" aria-busy="true"
      className="mx-auto w-full max-w-[30rem] px-5 pt-8 motion-safe:animate-pulse">
      <div className="h-9 w-44 rounded-lg bg-creme-profond" />
      <div className="mt-4 h-32 rounded-[1.125rem] bg-menthe" />
      <div className="mt-6 space-y-2">
        {[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-xl bg-carte" />)}
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { BarreOnglets } from "@/components/BarreOnglets";
import { euros } from "@/lib/courses";
import { useFavoris } from "@/lib/favoris";
import { useParcoursMenu } from "@/lib/parcours-menu";
import { LIBELLE_AMBIANCE, type Ambiance, type TypeRepas } from "@/lib/types";
import styles from "./favoris.module.css";

interface RecetteFavorite {
  slug: string;
  titre: string;
  type_repas: TypeRepas;
  temps_prep_min: number;
  temps_cuisson_min: number;
  tags: Ambiance[];
  kcal_portion: number;
  cout_portion: number;
  image_url: string | null;
}

type Tri = "recents" | "rapides" | "economiques";
type Requete = {
  cle: string;
  statut: "attente" | "ok" | "erreur";
  recettes: RecetteFavorite[];
};
const MOMENTS: Record<TypeRepas, string> = {
  petit_dejeuner: "Petit-déjeuner",
  boite_froide: "Déjeuner",
  diner: "Dîner",
};
const TAILLE_LOT = 70;
const estSlug = (valeur: unknown): valeur is string =>
  typeof valeur === "string" && valeur.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(valeur);
const aPropriete = (objet: object, cle: PropertyKey) => Object.prototype.hasOwnProperty.call(objet, cle);
const estNombre = (valeur: unknown) =>
  typeof valeur === "number" && Number.isFinite(valeur) && valeur >= 0;
const duree = (recette: RecetteFavorite) => recette.temps_prep_min + recette.temps_cuisson_min;
const normaliser = (texte: string) =>
  texte.toLocaleLowerCase("fr").normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("œ", "oe").trim();

function estRecette(valeur: unknown): valeur is RecetteFavorite {
  if (!valeur || typeof valeur !== "object") return false;
  const r = valeur as Record<string, unknown>;
  return estSlug(r.slug) && typeof r.titre === "string" &&
    typeof r.type_repas === "string" && aPropriete(MOMENTS, r.type_repas) &&
    [r.temps_prep_min, r.temps_cuisson_min, r.kcal_portion, r.cout_portion].every(estNombre) &&
    Array.isArray(r.tags) && r.tags.every((tag) => typeof tag === "string" && aPropriete(LIBELLE_AMBIANCE, tag)) &&
    (r.image_url === null || typeof r.image_url === "string");
}

async function chargerLot(slugs: string[], signal: AbortSignal): Promise<RecetteFavorite[]> {
  const parametres = new URLSearchParams({ slugs: slugs.join(",") });
  const reponse = await fetch(`/api/recettes?${parametres}`, { signal, cache: "no-store" });
  if (!reponse.ok) throw new Error("Favoris indisponibles");
  const corps: { recettes?: unknown } | null = await reponse.json();
  if (!Array.isArray(corps?.recettes) || !corps.recettes.every(estRecette)) {
    throw new Error("Réponse de favoris invalide");
  }
  return corps.recettes;
}

export default function Favoris() {
  const { favoris, basculer } = useFavoris();
  const parcours = useParcoursMenu();
  const [pret, setPret] = useState(false);
  const [tentative, setTentative] = useState(0);
  const [requete, setRequete] = useState<Requete>({ cle: "", statut: "attente", recettes: [] });
  const [recherche, setRecherche] = useState("");
  const [tri, setTri] = useState<Tri>("recents");
  const [retiree, setRetiree] = useState<{ slug: string; titre: string } | null>(null);
  const [annonce, setAnnonce] = useState("");
  const boutonAnnuler = useRef<HTMLButtonElement>(null);
  const champRecherche = useRef<HTMLInputElement>(null);
  const titreCarnet = useRef<HTMLHeadingElement>(null);
  const focusAnnulation = useRef(false);

  const slugs = useMemo(
    () => Array.isArray(favoris) ? [...new Set(favoris.filter(estSlug))] : [],
    [favoris],
  );
  const cle = `${tentative}:${slugs.join(",")}`;

  useEffect(() => setPret(true), []);

  useEffect(() => {
    if (!pret || slugs.length === 0) return;
    let actif = true;
    const demande = new AbortController();
    const delai = window.setTimeout(() => demande.abort(), 12_000);
    const lots = Array.from({ length: Math.ceil(slugs.length / TAILLE_LOT) }, (_, index) =>
      slugs.slice(index * TAILLE_LOT, (index + 1) * TAILLE_LOT),
    );
    Promise.all(lots.map((lot) => chargerLot(lot, demande.signal)))
      .then((reponses) => {
        if (actif) setRequete({ cle, statut: "ok", recettes: reponses.flat() });
      })
      .catch(() => {
        if (actif) setRequete((ancienne) => ({ ...ancienne, cle, statut: "erreur" }));
      })
      .finally(() => window.clearTimeout(delai));

    // Une ancienne réponse ne doit pas faire revenir une recette retirée.
    return () => {
      actif = false;
      window.clearTimeout(delai);
      demande.abort();
    };
  }, [cle, pret, slugs]);

  useEffect(() => {
    if (retiree && focusAnnulation.current) {
      focusAnnulation.current = false;
      boutonAnnuler.current?.focus();
    }
  }, [retiree]);

  const disponibles = useMemo(() => {
    const parSlug = new Map(requete.recettes.map((recette) => [recette.slug, recette]));
    return [...slugs].reverse().flatMap((slug) => parSlug.get(slug) ?? []);
  }, [requete.recettes, slugs]);
  const recettes = useMemo(() => {
    const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
    const resultats = disponibles.filter(({ titre }) => {
      const texte = normaliser(titre);
      return mots.every((mot) => texte.includes(mot));
    });
    if (tri === "rapides") resultats.sort((a, b) => duree(a) - duree(b));
    if (tri === "economiques") resultats.sort((a, b) => a.cout_portion - b.cout_portion);
    return resultats;
  }, [disponibles, recherche, tri]);

  const vide = pret && slugs.length === 0;
  const charge = !pret || (vide ? !parcours.pret : requete.cle !== cle);
  const actionMenu = !parcours.pret || parcours.existe
    ? { href: "/menu", libelle: "Voir mon menu" }
    : { href: parcours.reprendre, libelle: parcours.commence ? "Reprendre mon menu" : "Créer mon menu" };
  const erreur = !vide && requete.cle === cle && requete.statut === "erreur";
  const manquantes = !charge && !erreur ? slugs.length - disponibles.length : 0;

  function retirer(recette: RecetteFavorite, evenement: MouseEvent<HTMLButtonElement>) {
    focusAnnulation.current = evenement.detail === 0;
    basculer(recette.slug);
    setRetiree({ slug: recette.slug, titre: recette.titre });
    setAnnonce(`${recette.titre} : recette retirée du carnet.`);
  }

  function annuler(evenement: MouseEvent<HTMLButtonElement>) {
    if (!retiree) return;
    if (!slugs.includes(retiree.slug)) basculer(retiree.slug);
    setAnnonce(`${retiree.titre} : recette remise dans le carnet.`);
    setRetiree(null);
    if (evenement.detail === 0) titreCarnet.current?.focus();
  }

  return (
    <>
      <main className={styles.page} aria-labelledby="titre-carnet">
        <header className={styles.entete}>
          <div className={styles.rubrique}><span><Coeur /></span> Favoris</div>
          <h1 id="titre-carnet" ref={titreCarnet} tabIndex={-1}>Mon carnet</h1>
          <p>Les recettes que tu as envie de refaire.</p>
        </header>

        {vide && !charge && (
          <section className={styles.vide} aria-labelledby="carnet-vide">
            <Carnet />
            <div className={styles.videTexte}>
              <p className={styles.surtitre}>À toi de jouer</p>
              <h2 id="carnet-vide">Garde les bonnes recettes</h2>
              <p>Touche le cœur sur une fiche recette pour la ranger dans ton carnet.</p>
              <Link href={actionMenu.href} className={styles.action}>{actionMenu.libelle} <Fleche /></Link>
            </div>
          </section>
        )}

        {charge && disponibles.length === 0 && (
          <section className={styles.attente} aria-busy="true">
            <p role="status">Ouverture de ton carnet…</p>
            <div className={styles.squelette} aria-hidden="true"><i /><span><i /><i /></span></div>
          </section>
        )}

        {erreur && (
          <div className={styles.message}>
            <p role="status">
              {disponibles.length
                ? "Impossible d’actualiser le carnet. Tes recettes déjà chargées restent visibles."
                : "Impossible d’ouvrir ton carnet. Tes favoris sont toujours enregistrés sur cet appareil."}
            </p>
            <button type="button" className={styles.secondaire} onClick={() => setTentative((n) => n + 1)}>
              Réessayer
            </button>
          </div>
        )}

        {manquantes > 0 && (
          <div className={styles.message}>
            <p role="status">
              {manquantes === 1 ? "Une recette n’est plus disponible." : `${manquantes} recettes ne sont plus disponibles.`}
            </p>
            {disponibles.length === 0 && <Link href={actionMenu.href} className={styles.secondaire}>{actionMenu.libelle}</Link>}
          </div>
        )}

        {disponibles.length > 0 && (
          <section className={styles.collection} aria-labelledby="recettes-carnet">
            <div className={styles.ligne}>
              <h2 id="recettes-carnet">Mes recettes</h2>
              <p role="status" className={styles.compte}>
                {recettes.length}{recherche.trim() && ` / ${disponibles.length}`}
                <span className={styles.sr}> {recettes.length === 1 ? "recette" : "recettes"}</span>
              </p>
            </div>
            <div className={styles.outils}>
              <label>
                Rechercher
                <span className={styles.champ}>
                  <Loupe />
                  <input type="search" ref={champRecherche} value={recherche} placeholder="Ex. : gratin"
                    onChange={(e) => setRecherche(e.target.value)} />
                </span>
              </label>
              <label>
                Trier par
                <select value={tri} onChange={(e) => setTri(e.target.value as Tri)}>
                  <option value="recents">Ajout récent</option>
                  <option value="rapides">Temps le plus court</option>
                  <option value="economiques">Prix par portion</option>
                </select>
              </label>
            </div>

            {recettes.length > 0 ? (
              <ul className={styles.liste}>
                {recettes.map((r) => (
                  <li className={styles.carte} key={r.slug}>
                    <Link href={`/recette/${r.slug}?depuis=favoris`} prefetch={false} aria-labelledby={`favori-${r.slug}`} className={styles.recette}>
                      <div className={styles.photo} aria-hidden="true">
                        <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.25">
                          <circle cx="16" cy="16" r="13" /><circle cx="16" cy="16" r="9" />
                        </svg>
                        {r.image_url && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.image_url} alt="" width={140} height={164} loading="lazy"
                            decoding="async" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
                        )}
                      </div>
                      <div className={styles.contenu}>
                        <span className={styles.etiquette}>{MOMENTS[r.type_repas]}{r.tags[0] && ` · ${LIBELLE_AMBIANCE[r.tags[0]]}`}</span>
                        <h3 id={`favori-${r.slug}`}>{r.titre}</h3>
                        <div className={styles.reperes}>
                          <span><strong>{euros(r.cout_portion)}</strong><small> / portion</small></span>
                          <span>{duree(r)} min</span>
                          <span>{Math.round(r.kcal_portion)} kcal</span>
                        </div>
                      </div>
                    </Link>
                    <button type="button" className={styles.retirer} onClick={(e) => retirer(r, e)}
                      aria-label={`Retirer ${r.titre} des favoris`}>
                      <Coeur plein />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.message}>
                <p>Aucune recette ne correspond à ta recherche.</p>
                <button type="button" className={styles.secondaire} onClick={() => {
                  setRecherche("");
                  champRecherche.current?.focus();
                }}>
                  Tout afficher
                </button>
              </div>
            )}
            <p className={styles.note}>Le coût par portion est une estimation, pas le total du panier.</p>
          </section>
        )}

        <p className={styles.sr} role="status">{annonce}</p>
        {retiree && (
          <div className={styles.annulation}>
            <span>Recette retirée.</span>
            <button type="button" ref={boutonAnnuler} onClick={annuler}>Annuler</button>
            <button type="button" aria-label="Fermer la notification" onClick={(e) => {
              setRetiree(null);
              if (e.detail === 0) titreCarnet.current?.focus();
            }}>×</button>
          </div>
        )}
      </main>
      <BarreOnglets />
    </>
  );
}

function Coeur({ plein = false }: { plein?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill={plein ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20s-7-4.6-7-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.6C19 15.4 12 20 12 20z" />
    </svg>
  );
}

function Loupe() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 4 4" strokeLinecap="round" />
    </svg>
  );
}

function Fleche() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </svg>
  );
}

function Carnet() {
  return (
    <svg className={styles.dessin} viewBox="0 0 250 154" fill="none" aria-hidden="true">
      <path d="M32 65c23-50 128-58 168-23 39 34 17 89-58 101-64 10-131-32-110-78Z" fill="#204b37" />
      <path d="M46 63c20-11 60-7 82 10l-18 59c-24-15-51-21-84-17l15-44 5-8Zm82 10c26-20 59-22 90-11l4 55c-46-11-89-1-112 15l18-59Z"
        fill="#d9f582" stroke="#133a2b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M48 54c32-5 60 0 84 19 29-20 56-23 84-17l-3 49c-28-4-70 2-103 27-21-19-50-26-82-23l20-55Z"
        fill="#faf5ec" stroke="#133a2b" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="m132 73-22 59M52 72c20-2 37 2 52 10M46 84c20-1 35 3 48 10m53-12c18-9 36-12 55-12m-60 25c16-7 28-10 42-11"
        stroke="#537158" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M120 45s-26-6-28-20c-1-9 9-14 17-8 2-9 14-13 20-6 10 11-9 34-9 34Z" fill="#d9f582" />
      <path d="m150 20 5-10m4 24 13-4m-87 4-9-5" stroke="#d9f582" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

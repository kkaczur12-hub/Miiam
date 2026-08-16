"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BarreOnglets } from "@/components/BarreOnglets";
import { euros } from "@/lib/courses";
import { ecrireCoches, estAbonne, lireCoches, useMenu } from "@/lib/menu-client";
import { LIBELLE_RAYON, ORDRE_RAYONS, type LigneCourses, type Rayon } from "@/lib/types";

/**
 * La liste de courses : la fonction que les gens utilisent réellement au magasin.
 * Grosses zones de clic, état sauvegardé, triée dans l'ordre de circulation du rayon.
 */
export default function Courses() {
  const { data, chargement } = useMenu();
  const router = useRouter();
  const [coches, setCoches] = useState<Record<string, boolean>>({});
  const [autorise, setAutorise] = useState<boolean | null>(null);

  useEffect(() => setCoches(lireCoches()), []);

  // Le mur de paiement se déclenche ici, pas avant.
  useEffect(() => {
    if (!data) return;
    if (estAbonne()) {
      setAutorise(true);
      return;
    }
    const info = `${data.courses.nbArticles} produits, triés par rayon, pour ${euros(
      data.courses.resteAAcheter
    )}${data.magasin ? ` chez ${data.magasin.nom}` : ""}.`;
    router.replace(`/paywall?de=courses&info=${encodeURIComponent(info)}`);
  }, [data, router]);

  const parRayon = useMemo(() => {
    const map = new Map<Rayon, LigneCourses[]>();
    for (const l of data?.courses.lignes ?? []) {
      const liste = map.get(l.rayon) ?? [];
      liste.push(l);
      map.set(l.rayon, liste);
    }
    return map;
  }, [data]);

  if (chargement || !data || autorise !== true) {
    return <main className="min-h-dvh bg-creme" />;
  }

  function basculer(id: string) {
    const suivant = { ...coches, [id]: !coches[id] };
    setCoches(suivant);
    ecrireCoches(suivant);
  }

  const restant = data.courses.lignes
    .filter((l) => !l.placard && !coches[l.ingredient_id])
    .reduce((s, l) => s + l.prix, 0);

  // Une fourchette, pas un chiffre au centime : les prix varient d'un magasin à l'autre
  // et annoncer « 11,37 € » exactement serait une promesse qu'on ne peut pas tenir.
  const bas = Math.max(0, Math.floor(restant * 0.9));
  const haut = Math.ceil(restant * 1.1);

  async function partager() {
    const texte = [
      `Ma liste de courses Miam — ${euros(data!.courses.resteAAcheter)}`,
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
      <main className="mx-auto w-full max-w-md px-5 pb-56 pt-6">
        <h1 className="text-[2rem] leading-tight text-sapin">Ta liste de courses</h1>
        <p className="mt-2 text-texte-doux">
          {data.courses.nbArticles} produits, triés par rayon
          {data.magasin ? `, prévus pour ${data.magasin.nom}` : ""}.
        </p>

        <div className="mt-7 space-y-6">
          {ORDRE_RAYONS.filter((r) => parRayon.has(r)).map((rayon) => (
            <section key={rayon}>
              <h2 className="px-1 text-[0.75rem] font-bold uppercase tracking-wider text-texte-doux">
                {LIBELLE_RAYON[rayon]}
              </h2>
              <ul className="mt-2 divide-y divide-trait overflow-hidden rounded-carte bg-carte shadow-carte">
                {parRayon.get(rayon)!.map((l) => {
                  const coche = !!coches[l.ingredient_id];
                  return (
                    <li key={l.ingredient_id}>
                      <button
                        type="button"
                        onClick={() => basculer(l.ingredient_id)}
                        aria-pressed={coche}
                        className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-creme"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                            coche ? "border-sapin bg-sapin text-creme" : "border-trait"
                          }`}
                        >
                          {coche && (
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                          )}
                        </span>

                        <span className="text-xl leading-none">{l.emoji}</span>

                        <span className={`min-w-0 flex-1 ${coche ? "opacity-40" : ""}`}>
                          <span className="block font-medium text-texte">
                            {l.nom}
                            {l.placard && (
                              <span className="ml-2 rounded-full bg-creme-profond px-2 py-0.5 text-[0.6875rem] font-normal text-texte-doux">
                                placard
                              </span>
                            )}
                          </span>
                          {/* Le nom de la recette d'origine évite la question
                              « c'est pour quoi, ces 150 g d'épinards ? ». */}
                          <span className="block truncate text-[0.8125rem] text-texte-doux">
                            {l.recettes.slice(0, 2).join(", ")}
                            {l.recettes.length > 2 && ` +${l.recettes.length - 2}`}
                          </span>
                        </span>

                        <span className={`shrink-0 text-right ${coche ? "opacity-40" : ""}`}>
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
          ))}
        </div>
      </main>

      {/* Le bloc qui compte, fixé à l'écran. */}
      <div className="fixed inset-x-0 bottom-[4.5rem] z-30 px-5">
        <div className="mx-auto w-full max-w-md rounded-carte bg-sapin px-5 py-4 text-creme shadow-flottant">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[0.8125rem] opacity-75">Reste à acheter</div>
              <div className="chiffre text-[1.75rem] leading-tight">
                ≈ {bas} - {haut} €
              </div>
            </div>
            <button
              type="button"
              onClick={partager}
              className="flex items-center gap-1.5 rounded-full bg-creme/15 px-4 py-2.5 text-[0.9375rem] font-medium"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 15V3m0 0L8 7m4-4l4 4" />
                <path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
              </svg>
              Partager
            </button>
          </div>
          <p className="mt-1 text-[0.8125rem] opacity-75">
            Hors ce que tu as déjà dans tes placards.
          </p>
        </div>
      </div>

      <BarreOnglets />
    </>
  );
}

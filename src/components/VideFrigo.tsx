"use client";

import { useEffect, useState } from "react";
import { Icone } from "@/components/Icones";
import { lireVideFrigo, ecrireVideFrigo } from "@/lib/placard";

interface Article {
  id: string;
  slug: string;
  nom: string;
  emoji: string;
}

/**
 * Le vide-frigo : ce qu'on a déjà, coché en dix secondes.
 *
 * Une seule question posée honnêtement — « qu'est-ce que tu as déjà ? » — vaut
 * plusieurs euros par semaine et supprime le gaspillage le plus bête, celui du
 * paquet racheté par-dessus le paquet entamé.
 *
 * **On ne demande pas de quantité.** Demander « combien de grammes de riz te
 * reste-t-il ? », c'est demander à quelqu'un d'aller peser son riz : personne ne
 * le fera, et une estimation fausse ferait sous-acheter la semaine. Une case
 * cochée signifie donc « j'en ai assez pour la semaine », ce qui est presque
 * toujours vrai des produits qu'on propose ici — de l'épicerie, pas du frais.
 */
export function VideFrigo({
  articles,
  onChangement,
  compact = false,
}: {
  articles: Article[];
  onChangement?: () => void;
  compact?: boolean;
}) {
  const [choisis, setChoisis] = useState<string[]>([]);
  const [ouvert, setOuvert] = useState(!compact);
  const [pret, setPret] = useState(false);

  useEffect(() => {
    setChoisis(lireVideFrigo());
    setPret(true);
  }, []);

  if (!pret || articles.length === 0) return null;

  function basculer(id: string) {
    const suivant = choisis.includes(id) ? choisis.filter((x) => x !== id) : [...choisis, id];
    setChoisis(suivant);
    ecrireVideFrigo(suivant);
  }

  function valider() {
    setOuvert(false);
    onChangement?.();
  }

  if (compact && !ouvert) {
    return (
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="mt-3 flex w-full items-center gap-3 rounded-carte bg-carte p-4 text-left shadow-carte"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lagune-pale text-lagune">
          <Icone nom="panier" className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-texte">
            {choisis.length > 0
              ? `${choisis.length} ingrédient${choisis.length > 1 ? "s" : ""} déjà chez toi`
              : "Tu as déjà des choses chez toi ?"}
          </span>
          <span className="block text-[0.9375rem] text-texte-doux">
            Coche-les, on les retire de la liste
          </span>
        </span>
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-texte-doux" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-carte bg-carte p-4 shadow-carte">
      <p className="font-semibold text-texte">Qu&apos;est-ce que tu as déjà&nbsp;?</p>
      <p className="mt-0.5 text-[0.9375rem] leading-snug text-texte-doux">
        On le retire de ta liste et le prix baisse d&apos;autant. Uniquement des produits
        qui se gardent — pas de frais, pour ne pas te faire manquer.
      </p>

      <div className="mt-3.5 flex flex-wrap gap-2">
        {articles.map((a) => {
          const actif = choisis.includes(a.id);
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => basculer(a.id)}
              aria-pressed={actif}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-[0.9375rem] transition-colors ${
                actif
                  ? "border-lagune bg-lagune-pale font-medium text-lagune"
                  : "border-trait bg-carte text-texte"
              }`}
            >
              <span aria-hidden>{a.emoji}</span>
              {a.nom}
              {actif && <Icone nom="coche" className="h-3.5 w-3.5" />}
            </button>
          );
        })}
      </div>

      {compact && (
        <button
          type="button"
          onClick={valider}
          className="action mt-4 flex h-12 w-full items-center justify-center rounded-full font-semibold text-creme"
        >
          {choisis.length > 0
            ? `Recalculer sans ces ${choisis.length} ingrédient${choisis.length > 1 ? "s" : ""}`
            : "Fermer"}
        </button>
      )}
    </div>
  );
}

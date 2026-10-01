import Link from "next/link";
import { Icone } from "@/components/Icones";
import { CONCOURS, concoursOuvert, libelleTirageCourt } from "@/lib/concours";

/**
 * Le bandeau du concours, tout en haut de l'accueil, tant que les inscriptions sont
 * ouvertes. Une ligne, un lien : il ne doit pas voler la vedette au bouton
 * « Commencer », seulement dire qu'il y a un lot à gagner au bout.
 */
export function BandeauConcours() {
  if (!concoursOuvert() || !CONCOURS.lot) return null;
  return (
    <Link
      href="/concours"
      className="flex items-center justify-center gap-2 bg-sapin px-4 py-2.5 text-center text-[0.8125rem] text-creme"
    >
      <Icone nom="cadeau" className="h-4 w-4 shrink-0 text-ambre-pale" />
      <span className="min-w-0 truncate">
        <span className="font-semibold">Gagne {CONCOURS.lot}</span>
        <span className="hidden opacity-80 min-[400px]:inline"> · tirage le {libelleTirageCourt()}</span>
      </span>
      <span aria-hidden className="shrink-0 font-semibold text-ambre-pale">→</span>
    </Link>
  );
}

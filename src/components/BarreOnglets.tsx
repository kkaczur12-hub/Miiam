"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Après le résultat, quatre entrées et pas une de plus.
 *
 * Le PRD proposait Plan · Préférences · Favoris · Compte. On garde le nombre —
 * c'est ça, la règle — mais on échange Préférences contre **Courses**.
 *
 * La raison est l'usage réel : la liste de courses est la seule fonction qu'on
 * ouvre debout, une main sur le caddie, toutes les semaines. La laisser au bas
 * d'un écran de sept cartes de jours, c'est la cacher derrière un scroll au
 * moment précis où on en a besoin. Les préférences, elles, se règlent une fois
 * et se retrouvent très bien depuis le compte et depuis l'en-tête du plan.
 */
const ONGLETS = [
  { href: "/menu", libelle: "Plan", icone: PlanIcone },
  { href: "/courses", libelle: "Courses", icone: PanierIcone },
  { href: "/favoris", libelle: "Favoris", icone: CoeurIcone },
  { href: "/compte", libelle: "Compte", icone: CompteIcone },
];

export function BarreOnglets() {
  const chemin = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-trait bg-creme/90 backdrop-blur-md zone-sure">
      <div className="mx-auto flex w-full max-w-md">
        {ONGLETS.map(({ href, libelle, icone: Icone }) => {
          const actif = chemin === href || chemin.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              aria-current={actif ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 pt-2.5 text-[0.6875rem] transition-colors ${
                actif ? "text-sapin" : "text-texte-doux"
              }`}
            >
              <Icone actif={actif} />
              <span className={actif ? "font-semibold" : ""}>{libelle}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// Icônes au trait fin, jamais pleines — c'est la règle de la direction artistique.
const T = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

function PlanIcone({ actif }: { actif: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...T} strokeWidth={actif ? 1.9 : 1.5}>
      <rect x="3" y="4.5" width="18" height="16" rx="3" />
      <path d="M3 9.5h18M8 4.5v-2M16 4.5v-2M8 13.5h3M8 17h6" />
    </svg>
  );
}

function PanierIcone({ actif }: { actif: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...T} strokeWidth={actif ? 1.9 : 1.5}>
      <path d="M4 8h16l-1.4 10.2a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8L4 8z" />
      <path d="M8.5 8V6a3.5 3.5 0 0 1 7 0v2" />
    </svg>
  );
}

function CoeurIcone({ actif }: { actif: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...T} strokeWidth={actif ? 1.9 : 1.5}>
      <path d="M12 20s-7-4.6-7-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7 2.6C19 15.4 12 20 12 20z" />
    </svg>
  );
}

function CompteIcone({ actif }: { actif: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...T} strokeWidth={actif ? 1.9 : 1.5}>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

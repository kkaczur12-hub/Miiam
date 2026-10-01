/**
 * Les icônes du produit : trait fin, jamais pleines.
 *
 * Elles remplacent les emojis partout sauf sur les ingrédients, où le PRD les
 * réserve — un emoji d'aliment est chaleureux et universel, un emoji d'interface
 * dépend de la police du téléphone et se rend mal une fois sur trois.
 */

const T = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export type NomIcone =
  | "assiette"
  | "panier"
  | "euro"
  | "horloge"
  | "poele"
  | "ticket"
  | "liste"
  | "recharger"
  | "cadenas"
  | "cadenasOuvert"
  | "coche"
  | "flecheBas"
  | "feuille"
  | "cadeau";

export function Icone({ nom, className = "h-5 w-5" }: { nom: NomIcone; className?: string }) {
  const c = { ...T, className, viewBox: "0 0 24 24" };

  switch (nom) {
    case "cadeau":
      return (
        <svg {...c}>
          <rect x="3.5" y="8.5" width="17" height="4" rx="1" />
          <path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5M12 8.5v12" />
          <path d="M12 8.5S10.8 4 8.3 4a2 2 0 0 0 0 4.5H12zM12 8.5S13.2 4 15.7 4a2 2 0 0 1 0 4.5H12z" />
        </svg>
      );
    case "assiette":
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="12" cy="12" r="4.5" />
        </svg>
      );
    case "panier":
      return (
        <svg {...c}>
          <path d="M4 8h16l-1.4 10.2a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8L4 8z" />
          <path d="M8.5 8V6a3.5 3.5 0 0 1 7 0v2" />
        </svg>
      );
    case "euro":
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M15.5 9.2A4 4 0 0 0 9 12a4 4 0 0 0 6.5 2.8M7.8 11h5M7.8 13h5" />
        </svg>
      );
    case "horloge":
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 1.8" />
        </svg>
      );
    // Poêle redessinée plus franche : la première version était si fine qu'elle
    // disparaissait sur le dégradé vert du bouton « Cuisiner », là où elle est
    // justement la plus utilisée.
    case "poele":
      return (
        <svg {...c} strokeWidth={2}>
          <path d="M2.8 12.5h13.4v2.2a5.7 5.7 0 0 1-5.7 5.7H8.5a5.7 5.7 0 0 1-5.7-5.7v-2.2z" />
          <path d="M16.2 14.2h4.4" />
          <path d="M7.5 9.4V7.8M11.5 9.4V7.2" />
        </svg>
      );
    case "ticket":
      return (
        <svg {...c}>
          <path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4v-17z" />
          <path d="M9 8h6M9 11.5h6M9 15h3" />
        </svg>
      );
    case "liste":
      return (
        <svg {...c}>
          <path d="M9 6.5h11M9 12h11M9 17.5h11" />
          <path d="M4 6.2l1 1 1.8-2M4 11.7l1 1 1.8-2M4 17.2l1 1 1.8-2" />
        </svg>
      );
    case "recharger":
      return (
        <svg {...c}>
          <path d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2" />
          <path d="M19 3v5h-5M5 21v-5h5" />
        </svg>
      );
    case "cadenas":
      return (
        <svg {...c}>
          <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.5" />
          <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
        </svg>
      );
    case "cadenasOuvert":
      return (
        <svg {...c}>
          <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.5" />
          <path d="M8 10.5V7a4 4 0 0 1 7.8-1.3" />
        </svg>
      );
    case "coche":
      return (
        <svg {...c}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8.5 12.2l2.4 2.3 4.6-4.8" />
        </svg>
      );
    // La flèche qui descend : le prix qui baisse. Elle ne sert qu'aux gains.
    case "flecheBas":
      return (
        <svg {...c}>
          <path d="M12 4.5v15" />
          <path d="M6 13.5l6 6 6-6" />
        </svg>
      );
    case "feuille":
      return (
        <svg {...c}>
          <path d="M20 4c0 8-4.6 12-10 12a5 5 0 0 1-5-5C5 6.4 9.6 4 20 4z" />
          <path d="M14 8c-4 2-6 5-7.5 11" />
        </svg>
      );
  }
}

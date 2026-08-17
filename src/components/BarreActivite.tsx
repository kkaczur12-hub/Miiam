"use client";

/**
 * La barre d'activité : un fil qui traverse le haut de l'écran pendant qu'un menu
 * se recalcule.
 *
 * Elle répond à un défaut précis. Six gestes régénèrent le menu — changer un plat,
 * en bannir un, accepter un échange, tout échanger, basculer en fin de mois,
 * passer à la semaine suivante — et aucun ne produisait le moindre retour visuel :
 * le squelette ne s'affichait qu'au tout premier chargement, donc rien ne bougeait
 * pendant une seconde et le bouton restait cliquable. Les gens cliquaient deux fois.
 *
 * On ne remet pas un squelette à sa place : effacer un menu déjà lu pour le
 * redessiner presque identique est plus désorientant que de ne rien montrer. Un fil
 * en haut suffit à dire « ça travaille », et les boutons se désactivent pendant ce
 * temps-là.
 */
export function BarreActivite({ actif }: { actif: boolean }) {
  if (!actif) return null;
  return (
    <div
      role="status"
      aria-label="Le menu se recalcule"
      className="fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-vert-vif/15"
    >
      <div className="h-full w-1/3 animate-[glisse_1.1s_ease-in-out_infinite] rounded-full bg-vert-vif" />
    </div>
  );
}

/**
 * Le bandeau hors réseau.
 *
 * Il n'apparaît que si l'on affiche un menu tiré du cache faute de réseau — le cas
 * du sous-sol de supermarché. Dire lequel des deux se produit compte : un prix
 * peut-être périmé annoncé comme frais est un mensonge, et un écran vide sans
 * explication se lit comme une panne.
 */
export function BandeauHorsLigne({ actif }: { actif: boolean }) {
  if (!actif) return null;
  return (
    <p className="flex items-center justify-center gap-2 bg-ambre-pale px-4 py-2 text-center text-[0.875rem] font-medium text-ambre">
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className="h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <path d="M3 3l18 18M8.5 16.5a5 5 0 017 0M5 13a10 10 0 0114 0" />
      </svg>
      Pas de réseau — voici ta dernière liste enregistrée
    </p>
  );
}

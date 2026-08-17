import Link from "next/link";

/**
 * L'écran d'attente d'une fiche recette.
 *
 * Il répond à une lenteur ressentie, et il en supprime la cause principale.
 *
 * La fiche est en `force-dynamic` : elle lit le cookie pour savoir si les
 * ingrédients et la préparation sont déverrouillés, donc elle ne peut pas être
 * pré-rendue. Taper un plat déclenchait un aller-retour serveur pendant lequel
 * **rien ne bougeait** — l'écran du menu restait figé, sans le moindre signe que
 * quelque chose se passait, et on tapait une seconde fois.
 *
 * Ce fichier change deux choses à la fois :
 *
 *  1. Le toucher devient immédiat : ce squelette s'affiche à l'instant du clic.
 *  2. Next peut enfin **préparer la page à l'avance**. Sans frontière d'attente,
 *     une route dynamique n'est pas préchargée du tout ; avec elle, le survol ou
 *     l'approche du lien dans la liste amorce le travail côté serveur.
 *
 * La géométrie recopie celle de la vraie fiche — même hauteur de photo, même
 * décalage de la carte crème, même grille de six chiffres. C'est le point
 * important : un squelette aux mauvaises dimensions fait sauter la page au moment
 * où le contenu arrive, ce qui donne l'impression que l'écran a bégayé.
 */
export default function Chargement() {
  return (
    <main className="min-h-dvh bg-creme pb-24" aria-busy="true" aria-live="polite">
      <span className="sr-only">La recette se charge</span>

      <div className="animate-pulse">
        {/* La photo, à la hauteur exacte de la vraie. */}
        <div className="relative">
          <div className="h-[36dvh] min-h-[190px] max-h-[320px] w-full bg-creme-profond" />
          {/* Le retour au menu existe pendant l'attente. Sur une 4G de sous-sol, un
              écran gris sans porte de sortie se lit comme un plantage. */}
          <Link
            href="/menu"
            aria-label="Revenir au menu"
            className="absolute left-4 flex h-10 w-10 items-center justify-center rounded-full bg-creme/90 text-sapin shadow-carte backdrop-blur"
            style={{ top: "max(1rem, env(safe-area-inset-top))" }}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </Link>
        </div>

        <div className="-mt-7 rounded-t-carte bg-creme px-5 pt-6">
          {/* Le titre : deux lignes, la seconde plus courte, comme un vrai titre qui revient à la ligne. */}
          <div className="h-7 w-4/5 rounded-lg bg-creme-profond" />
          <div className="mt-2 h-7 w-2/5 rounded-lg bg-creme-profond" />

          {/* Les étiquettes d'ambiance. */}
          <div className="mt-4 flex gap-2">
            <div className="h-7 w-24 rounded-full bg-creme-profond" />
            <div className="h-7 w-20 rounded-full bg-creme-profond" />
          </div>

          {/* Les six chiffres : le bloc qui rend les macros crédibles, donc celui
              dont l'absence se remarque le plus. */}
          <div className="mt-5 grid grid-cols-3 overflow-hidden rounded-carte bg-carte shadow-carte">
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className={`flex flex-col items-center gap-2 py-3.5 ${
                  i % 3 !== 2 ? "border-r border-trait" : ""
                } ${i < 3 ? "border-b border-trait" : ""}`}
              >
                <div className="h-5 w-10 rounded bg-creme-profond" />
                <div className="h-3 w-12 rounded bg-creme-profond" />
              </div>
            ))}
          </div>

          {/* Les ingrédients. */}
          <div className="mt-7 h-6 w-40 rounded-lg bg-creme-profond" />
          <div className="mt-3 divide-y divide-trait rounded-carte bg-carte px-4 shadow-carte">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex items-center gap-3 py-3.5">
                <div className="h-5 w-5 shrink-0 rounded-full bg-creme-profond" />
                <div
                  className="h-4 flex-1 rounded bg-creme-profond"
                  // Des largeurs inégales : cinq barres identiques se lisent comme un
                  // tableau, pas comme une liste d'ingrédients.
                  style={{ maxWidth: `${[70, 52, 64, 45, 58][i]}%` }}
                />
                <div className="h-4 w-14 shrink-0 rounded bg-creme-profond" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

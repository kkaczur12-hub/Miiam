import Link from "next/link";
import { Mascotte } from "@/components/Mascotte";
import { ApparitionScroll } from "@/components/ApparitionScroll";

/**
 * Le rappel d'action final : un bloc sapin qui tranche avec le crème du reste
 * de la page, pour que le dernier geste avant le pied de page soit sans
 * ambiguïté. Un seul bouton, qui mène au tunnel — jamais de formulaire ici.
 */
export function SectionCTAFinal() {
  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8">
      <ApparitionScroll className="relative overflow-hidden rounded-carte bg-sapin px-6 py-10 sm:px-14 sm:py-14">
        <div className="relative z-10 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[1.875rem] leading-tight text-creme sm:text-[2.25rem]">
              Ta semaine est prête.
            </h2>
            <p className="manuscrit mt-1 text-[1.5rem] text-creme/80">
              Il ne reste plus qu&apos;à cuisiner.
            </p>

            <Link
              href="/commencer"
              className="mt-6 flex h-14 w-full max-w-xs items-center justify-center gap-2 rounded-full bg-creme font-semibold text-sapin transition-transform active:scale-[0.985]"
            >
              Commencer gratuitement
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          </div>

          {/* La variante à contour crème, obligatoire ici : le fond est vert sapin, et la
              pose normale s'y noierait — seul le corps crème surnage, l'anse disparaît.
              Masquée sur téléphone, où l'espace va au bouton. */}
          <Mascotte pose="neutre-clair" taille="grande" className="hidden shrink-0 sm:block" />
        </div>
      </ApparitionScroll>
    </section>
  );
}

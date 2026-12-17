import Link from "next/link";
import { Mascotte } from "@/components/Mascotte";
import s from "./ParcoursLanding.module.css";

export function SectionCTAFinal() {
  return (
    <section className={s.fin} aria-labelledby="titre-action">
      <div className={s.fond}>
        <div className={s.panier} aria-hidden="true">
          <svg viewBox="0 0 220 166" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3.5">
            <path d="M37 69 21 59m26-3-7-13M32 84l-15-1m158-48 5-15m7 25 14-10m-9 24 16-2" />
            <path d="M63 152q35 8 95 1" opacity=".55" />
          </svg>
          <Mascotte pose="neutre-clair" taille="grande" />
        </div>
        <div className={s.texte}>
          <h2 id="titre-action">On mange quoi <span>lundi&nbsp;?</span></h2>
          <Link href="/commencer" className={s.bouton}>
            Créer mon menu
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12h16M14 6l6 6-6 6" />
            </svg>
          </Link>
          <p>2 jours de menus gratuits · Sans carte</p>
        </div>
      </div>
    </section>
  );
}

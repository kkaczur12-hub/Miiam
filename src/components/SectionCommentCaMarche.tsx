import s from "./ParcoursLanding.module.css";

/* Les trois vignettes racontent le même panier. Leurs mouvements sont décoratifs :
   tout le sens est aussi dans les titres et les phrases, même sans les animations. */
function Budget() {
  return (
    <g transform="rotate(-7 80 66)">
      <rect x="22" y="33" width="108" height="70" rx="9" fill="currentColor" />
      <rect x="26" y="28" width="108" height="70" rx="9" fill="var(--papier)" />
      <path d="M37 68h86M37 78v4m13-4v4m14-4v4m14-4v4m14-4v4m14-4v4m14-4v4" />
      <path d="M39 43h10m-5 5h5m61-5h10m-5-5v10" strokeWidth="3.5" />
      <g className={s.curseur}>
        <path d="M67 52h26V67L80 78 67 67Z" fill="currentColor" />
        <circle cx="80" cy="40" r="24" fill="var(--citron)" />
        <path d="M88 31c-12-10-23 13-9 19 3 1 7 0 9-2m-20-10h15m-15 6h13" strokeWidth="3.4" />
      </g>
    </g>
  );
}

function Repas() {
  return (
    <>
      <g className={s.fumee} strokeWidth="3">
        <path d="M54 52c-12-12 8-11-2-22M75 48c-12-12 8-11-2-22M95 52c-12-12 8-11-2-22" />
      </g>
      <g className={s.couvercle}>
        <path d="M62 34a11 11 0 1 1 22 0" fill="var(--papier)" />
        <path d="M33 59c3-35 77-35 80 0" fill="var(--citron)" />
        <path d="M45 51q3-6 12-9" />
        <rect x="25" y="57" width="96" height="7" rx="3.5" fill="var(--papier)" />
      </g>
      <path d="M32 70H15c-10 0-5 16 17 14m82-14h17c10 0 5 16-17 14" strokeWidth="4" />
      <path d="M27 64h92l-4 30q-2 12-17 12H48q-15 0-17-12Z" fill="var(--citron)" />
      <path d="M38 74l2 15q1 7 9 7" />
      <path d="M33 111h82" strokeWidth="4" />
    </>
  );
}

function Courses() {
  return (
    <g transform="rotate(6 80 65)">
      <path d="m88 75 13-52c3-16 29-10 24 6l-12 62" fill="var(--citron)" />
      <path d="m104 28 9 8m-12 4 9 8m-12 4 9 8" />
      <path d="M114 81c-12-16-3-31 6-26 6-17 17-11 17 0 12-4 17 8-1 18l-9 10" fill="var(--papier)" />
      <path d="m120 77 9-15" />
      <path d="M63 68h76l-7 32q-1 5-9 5H64Z" fill="var(--citron)" />
      <path d="M106 78v15m12-15v15" />
      <g transform="rotate(-13 55 65)">
        <path d="M21 21h73v84l-8-5-7 5-7-5-7 5-7-5-7 5-7-5-7 5-8-5-8 5Z" fill="var(--papier)" />
        <path d="M33 33h48m-27 16h26M54 65h21M54 81h25" />
        {[49, 65, 81].map((y) => (
          <path
            key={y}
            className={s.coche}
            pathLength="1"
            d={`M33 ${y}l4 4 8-9`}
            strokeWidth="4"
            stroke="var(--color-vert-vif)"
          />
        ))}
      </g>
    </g>
  );
}

const ETAPES = [
  {
    Illustration: Budget,
    titre: "Fixe ton budget",
    texte: "Choisis ton magasin, le nombre de personnes et les repas à prévoir. Pas besoin de clavier.",
  },
  {
    Illustration: Repas,
    titre: "Découvre ton menu",
    texte: "Miiam estime le prix du panier pour les cinq jours, paquets entiers compris. Tu vois gratuitement les plats de lundi et mardi.",
  },
  {
    Illustration: Courses,
    titre: "Passe aux courses",
    texte: "Avec la version payante, débloque la semaine complète, les recettes pas à pas et ta liste à cocher, rayon par rayon.",
  },
];

export function SectionCommentCaMarche() {
  return (
    <section id="comment-ca-marche" className={s.parcours} aria-labelledby="comment-titre">
      <div className={s.entete}>
        <p>Comment ça marche&nbsp;?</p>
        <h2 id="comment-titre">Du budget au panier.</h2>
      </div>
      <input id="pause-parcours" type="checkbox" className={s.pause} aria-label="Mettre en pause les illustrations" />
      <label htmlFor="pause-parcours" className={s.controle}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="currentColor">
          <path d="M4 3h3v12H4zM11 3h3v12h-3z" />
          <path d="M4 2v14l11-7z" />
        </svg>
      </label>
      <ol className={s.etapes}>
        {ETAPES.map(({ Illustration, titre, texte }, i) => (
          <li key={titre}>
            <svg
              viewBox="0 0 152 125"
              width="152"
              height="125"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Illustration />
            </svg>
            <div>
              <h3><span aria-hidden="true">0{i + 1}.</span> {titre}</h3>
              <p>{texte}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

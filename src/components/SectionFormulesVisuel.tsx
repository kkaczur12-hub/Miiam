import styles from "./SectionFormulesVisuel.module.css";

/** Animation décorative : les coches du ticket se rangent dans les cinq jours. */
export function SectionFormulesVisuel() {
  return (
    <div className={styles.bandeau} data-formules-visuel>
      {/* Le paysage est illustratif, pas une photo de la liste de ce compte. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/miiam/formules.webp"
        className={styles.photo}
        data-formules-photo
        alt=""
        width={1400}
        height={500}
        fetchPriority="high"
      />
      <input
        id="formules-pause"
        type="checkbox"
        className={styles.pause}
        aria-label="Mettre l’illustration en pause"
      />
      <label htmlFor="formules-pause" className={styles.controle} title="Pause ou reprise de l’illustration">
        <svg viewBox="0 0 18 18" width="17" height="17" fill="currentColor" aria-hidden="true">
          <path d="M4.5 3.5h2.75v11H4.5zm6.25 0h2.75v11h-2.75z" />
          <path d="M5.5 3v12l9-6-9-6Z" />
        </svg>
      </label>
      <svg
        className={styles.scene}
        data-formules-motion
        viewBox="0 0 180 104"
        fill="none"
        stroke="#173d30"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M54 55c13 1 13-18 29-19 8-.5 11 4 17 10" strokeDasharray="2.4 4.5" opacity=".55" />
        <path d="m88 60 6 4-5 5M75 64h18" opacity=".56" />

        <g transform="rotate(-9 30 55)">
          <path d="M15 18h42v69l-6-3.5L46 87l-6-3.5-6 3.5-6-3.5-6 3.5-7-3.5Z" fill="#173d30" opacity=".17" stroke="none" />
          <path d="M12 14h42v69l-6-3.5-6 3.5-5.73-3.5L30 83l-5.5-3.5L18 83l-6-3.5Z" fill="#fffdf3" />
          <path d="M21 25h23M22 30h12" opacity=".55" />
          <path d="M12 36h42" strokeDasharray="1.25 3.5" />
          <g strokeWidth="1.5">
            <path d="M20 43h8v8h-8zM20 54h8v8h-8zM20 65h8v8h-8z" />
            <path d="M34 47h11M34 58h9M34 69h11" opacity=".6" />
          </g>
          <g className={styles.coches} stroke="#2f7d4f" strokeWidth="2.1">
            <path pathLength="1" d="m20.6 46.5 2.8 2.6 5-6" />
            <path pathLength="1" d="m20.6 57.5 2.8 2.6 5-6" />
            <path pathLength="1" d="m20.6 68.5 2.8 2.6 5-6" />
          </g>
        </g>

        <g className={styles.signal}>
          <circle cx="55" cy="55" r="5.3" fill="#d5fa79" strokeWidth="1.5" />
          <path d="m53 55 1.5 1.4 2.5-2.8" strokeWidth="1.4" />
        </g>

        <g transform="rotate(5 131 55)">
          <rect x="95" y="27" width="76" height="59" rx="8" fill="#173d30" opacity=".17" stroke="none" />
          <rect x="91" y="24" width="76" height="59" rx="8" fill="#fffdf3" />
          <path d="M99 24h60a8 8 0 0 1 8 8v7H91v-7a8 8 0 0 1 8-8Z" fill="#173d30" />
          <path d="M103 20v8m52-8v8" stroke="#173d30" strokeWidth="2.3" />
          <circle cx="103" cy="29" r="1.6" fill="#d5fa79" stroke="none" />
          <circle cx="155" cy="29" r="1.6" fill="#d5fa79" stroke="none" />
          <path d="M114 31h30" stroke="#d5fa79" strokeWidth="1.4" />
          <path d="M111 45v32m12-32v32m12-32v32m12-32v32" opacity=".18" />
          <g className={styles.jours} stroke="none">
            <rect x="99" y="49" width="8" height="20" rx="2.25" fill="#2f7d4f" />
            <rect x="111.8" y="56" width="8" height="16" rx="2.25" fill="#d5fa79" />
            <rect x="123.8" y="47" width="8" height="23" rx="2.25" fill="#2f7d4f" />
            <rect x="135.8" y="55" width="8" height="18" rx="2.25" fill="#dfebbc" />
            <rect x="148" y="50" width="8" height="20" rx="2.25" fill="#2f7d4f" />
          </g>
          <path d="M102 57h2m12 6h2m10-9h2m10 8h2m10-4h2" stroke="#173d30" strokeWidth="1" opacity=".56" />
        </g>
        <path className={styles.etincelle} d="M167 5v9m-4.5-4.5h9M175 15v4m-2-2h4" stroke="#397453" />
      </svg>
    </div>
  );
}

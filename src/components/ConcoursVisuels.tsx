"use client";

import { useEffect, useState } from "react";
import { CONCOURS, dateTirage } from "@/lib/concours";

/**
 * Le compte à rebours jusqu'au tirage.
 *
 * Rendu vide côté serveur puis rempli au montage : l'heure du serveur et celle du
 * téléphone ne sont jamais la même seconde, et les afficher toutes deux ferait un
 * décalage d'hydratation à chaque visite.
 */
export function CompteARebours({ clair = false }: { clair?: boolean }) {
  const [reste, setReste] = useState<number | null>(null);

  useEffect(() => {
    const maj = () => setReste(Math.max(0, dateTirage().getTime() - Date.now()));
    maj();
    const t = setInterval(maj, 1000);
    return () => clearInterval(t);
  }, []);

  const s = Math.floor((reste ?? 0) / 1000);
  const blocs = [
    { v: Math.floor(s / 86400), l: "jours" },
    { v: Math.floor((s % 86400) / 3600), l: "heures" },
    { v: Math.floor((s % 3600) / 60), l: "min" },
    { v: s % 60, l: "sec" },
  ];

  return (
    <div className="flex gap-2" aria-label="Temps restant avant le tirage" role="timer">
      {blocs.map((b) => (
        <div
          key={b.l}
          className={`flex w-[3.75rem] flex-col items-center rounded-douce py-2 ${
            clair ? "bg-creme/12 text-creme" : "bg-carte text-sapin shadow-carte"
          }`}
        >
          <span className="chiffre text-[1.5rem] leading-none tabular-nums">
            {reste === null ? "–" : String(b.v).padStart(2, "0")}
          </span>
          <span className="mt-1 text-[0.625rem] font-semibold uppercase tracking-wider opacity-75">
            {b.l}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Le lot, en image.
 *
 * Si l'organisateur a déposé sa propre photo du téléphone (`CONCOURS.photoLot`, un
 * fichier dans `public/`), c'est elle qu'on montre : la photo du vrai lot, celui qui
 * sera envoyé, est à la fois la plus convaincante et la seule qui ne pose aucun
 * problème de droits.
 *
 * Sinon, un dessin. **Jamais les photos officielles d'Apple** : elles sont protégées
 * par le droit d'auteur et réservées à la presse ; s'en servir pour faire la publicité
 * d'un jeu, c'est la mise en demeure assurée. Le dessin reprend ce qui se reconnaît —
 * le dos en titane, le bloc photo à trois objectifs — sans logo ni marque.
 */
export function ImageLot({ className = "" }: { className?: string }) {
  if (CONCOURS.photoLot) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={CONCOURS.photoLot}
        alt={CONCOURS.lot ?? "Le lot du concours"}
        className={`object-contain drop-shadow-[0_24px_40px_rgba(0,0,0,0.45)] ${className}`}
      />
    );
  }
  return <IllustrationTelephone className={className} />;
}

function IllustrationTelephone({ className = "" }: { className?: string }) {
  return (
    <div className={`relative ${className}`} aria-hidden>
      <div className="absolute inset-0 scale-125 rounded-full bg-ambre/25 blur-3xl" />
      <svg viewBox="0 0 200 400" className="relative h-full w-full rotate-[8deg] drop-shadow-[0_30px_40px_rgba(0,0,0,0.55)]">
        <defs>
          <linearGradient id="titane" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e9e4dc" />
            <stop offset="0.45" stopColor="#a39d93" />
            <stop offset="1" stopColor="#57534d" />
          </linearGradient>
          <linearGradient id="dos" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#d8d2c8" />
            <stop offset="0.5" stopColor="#bdb6aa" />
            <stop offset="1" stopColor="#8e877c" />
          </linearGradient>
          <linearGradient id="reflet" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="verre" cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#4a5568" />
            <stop offset="0.35" stopColor="#1a202c" />
            <stop offset="1" stopColor="#05060a" />
          </radialGradient>
        </defs>

        {/* Le cadre en titane, puis le dos en verre dépoli */}
        <rect x="4" y="4" width="192" height="392" rx="38" fill="url(#titane)" />
        <rect x="9" y="9" width="182" height="382" rx="33" fill="url(#dos)" />
        <rect x="9" y="9" width="182" height="382" rx="33" fill="url(#reflet)" opacity="0.5" />

        {/* Les boutons latéraux */}
        <rect x="0" y="92" width="5" height="26" rx="2" fill="#7d776e" />
        <rect x="0" y="128" width="5" height="40" rx="2" fill="#7d776e" />
        <rect x="195" y="120" width="5" height="56" rx="2" fill="#7d776e" />

        {/* Le bloc photo */}
        <rect x="20" y="20" width="96" height="100" rx="26" fill="#a49d92" />
        <rect x="22" y="22" width="92" height="96" rx="24" fill="#b9b2a6" opacity="0.6" />
        {[
          [44, 46],
          [44, 94],
          [90, 70],
        ].map(([cx, cy]) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="20" fill="#6c665d" />
            <circle cx={cx} cy={cy} r="17" fill="#141416" />
            <circle cx={cx} cy={cy} r="12" fill="url(#verre)" />
            <circle cx={cx - 4} cy={cy - 4} r="3" fill="#fff" opacity="0.35" />
          </g>
        ))}
        {/* Flash et capteur */}
        <circle cx="92" cy="34" r="6" fill="#f3efe6" />
        <circle cx="92" cy="106" r="5" fill="#2a2a2e" />
      </svg>
    </div>
  );
}

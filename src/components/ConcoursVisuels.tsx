"use client";

import { useEffect, useState } from "react";
import { dateTirage } from "@/lib/concours";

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
 * Un téléphone dessiné, pas photographié.
 *
 * Ni logo ni photo de produit : ce sont des œuvres et des marques protégées, et les
 * utiliser dans une publicité sans accord est exactement ce que la marque attaque.
 * Nommer le lot est permis — c'est même obligatoire dans le règlement —, le montrer
 * avec ses visuels officiels ne l'est pas. Un dessin aux couleurs du produit suffit
 * à faire rêver.
 */
export function IllustrationTelephone({ className = "" }: { className?: string }) {
  return (
    <div className={`relative ${className}`} aria-hidden>
      {/* Le halo */}
      <div className="absolute inset-0 -z-0 scale-125 rounded-full bg-ambre/30 blur-3xl" />
      <div className="relative h-full w-full rotate-[8deg] rounded-[2.2rem] bg-gradient-to-br from-[#d9d4cc] via-[#8d877e] to-[#3b3833] p-[3px] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)]">
        <div className="relative h-full w-full overflow-hidden rounded-[2.05rem] bg-[#0d0d0f]">
          {/* L'écran */}
          <div className="absolute inset-[6px] overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-[#1d5440] via-[#133a2b] to-[#0b241a]">
            <div className="absolute left-1/2 top-2 h-[14px] w-[38%] -translate-x-1/2 rounded-full bg-black" />
            <div className="absolute inset-x-0 top-[22%] text-center">
              <div className="chiffre text-[2.6rem] font-semibold leading-none text-creme/95">18</div>
              <div className="mt-1 text-[0.7rem] font-semibold uppercase tracking-[0.3em] text-ambre-pale">
                Pro
              </div>
            </div>
            <div className="absolute inset-x-4 bottom-5 grid grid-cols-4 gap-2 opacity-80">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} className="aspect-square rounded-[0.55rem] bg-creme/15" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

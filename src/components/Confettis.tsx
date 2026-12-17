"use client";

import { useEffect, useRef } from "react";

/**
 * Les confettis de la génération.
 *
 * Ils ne durent qu'une seconde et demie, et ils ne se déclenchent qu'une fois par
 * menu : l'écran d'attente de quatre secondes fabrique déjà de l'anticipation, les
 * confettis en sont la récompense. Répétés à chaque affichage, ils deviendraient
 * une nuisance ; ici c'est `sessionStorage` qui garantit qu'ils ne tombent qu'au
 * moment où le menu vient d'être fabriqué.
 *
 * Écrit à la main sur un canvas, sans dépendance : une bibliothèque de confettis
 * pèse plus lourd que tout le reste de la page, pour trente lignes de physique.
 * Le canvas est `pointer-events-none` — on doit pouvoir toucher l'écran pendant.
 */

const COULEURS = ["#133a2b", "#2f7d4f", "#c77d1a", "#d9552f", "#e4efe4", "#9a3b57"];

export function Confettis({ actif }: { actif: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!actif) return;

    // Quelqu'un qui a activé « réduire les animations » ne veut pas de confettis.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const largeur = canvas.offsetWidth;
    const hauteur = canvas.offsetHeight;
    canvas.width = largeur * dpr;
    canvas.height = hauteur * dpr;
    ctx.scale(dpr, dpr);

    // Deux bouquets partant des coins bas, comme un vrai popper — plutôt qu'une
    // pluie venue du haut, qui évoque la neige et non la fête.
    const morceaux = Array.from({ length: 90 }, (_, i) => {
      const depuisGauche = i % 2 === 0;
      const angle = (depuisGauche ? -60 : -120) + (Math.random() * 40 - 20);
      const vitesse = 9 + Math.random() * 9;
      const rad = (angle * Math.PI) / 180;
      return {
        x: depuisGauche ? largeur * 0.08 : largeur * 0.92,
        y: hauteur * 0.78,
        vx: Math.cos(rad) * vitesse,
        vy: Math.sin(rad) * vitesse,
        taille: 5 + Math.random() * 6,
        rotation: Math.random() * Math.PI,
        vitesseRotation: (Math.random() - 0.5) * 0.35,
        couleur: COULEURS[Math.floor(Math.random() * COULEURS.length)],
        rond: Math.random() > 0.65,
      };
    });

    const debut = performance.now();
    const DUREE = 1600;
    let image = 0;

    function dessiner(maintenant: number) {
      const ecoule = maintenant - debut;
      const restant = 1 - ecoule / DUREE;
      if (restant <= 0) {
        ctx!.clearRect(0, 0, largeur, hauteur);
        return;
      }

      ctx!.clearRect(0, 0, largeur, hauteur);

      for (const m of morceaux) {
        m.x += m.vx;
        m.y += m.vy;
        m.vy += 0.42; // gravité
        m.vx *= 0.988; // frottement de l'air
        m.rotation += m.vitesseRotation;

        ctx!.save();
        ctx!.globalAlpha = Math.max(0, Math.min(1, restant * 1.6));
        ctx!.translate(m.x, m.y);
        ctx!.rotate(m.rotation);
        ctx!.fillStyle = m.couleur;
        if (m.rond) {
          ctx!.beginPath();
          ctx!.arc(0, 0, m.taille / 2, 0, Math.PI * 2);
          ctx!.fill();
        } else {
          // Le rectangle s'aplatit au fil de la rotation : ça suffit à donner
          // l'illusion d'un morceau de papier qui tourne dans l'espace.
          ctx!.fillRect(-m.taille / 2, -m.taille / 4, m.taille, m.taille / 2);
        }
        ctx!.restore();
      }

      image = requestAnimationFrame(dessiner);
    }

    image = requestAnimationFrame(dessiner);
    return () => cancelAnimationFrame(image);
  }, [actif]);

  if (!actif) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
}

const CLE_FETE = "miam.feter";
let feteEnMemoire = false;

/** Une décoration ne doit jamais bloquer la navigation. */
export function demanderConfettis() {
  if (typeof window === "undefined") return;
  feteEnMemoire = true;
  try {
    window.sessionStorage.setItem(CLE_FETE, "1");
  } catch {
    // Une navigation interne conserve le signal en mémoire.
  }
}

export function consommerConfettis(): boolean {
  if (typeof window === "undefined") return false;
  const enMemoire = feteEnMemoire;
  feteEnMemoire = false;
  try {
    const veut = window.sessionStorage.getItem(CLE_FETE) === "1";
    if (veut) window.sessionStorage.removeItem(CLE_FETE);
    return enMemoire || veut;
  } catch {
    return enMemoire;
  }
}

import type { NextConfig } from "next";

/**
 * En-têtes de sécurité et de cache.
 *
 * Rien d'exotique : le strict nécessaire pour un site public qui reçoit du trafic
 * depuis TikTok et qui, demain, encaissera des paiements.
 */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,

  async headers() {
    return [
      {
        source: "/:chemin*",
        headers: [
          // Empêche le navigateur de deviner un type MIME — la faille la plus
          // bête pour transformer un fichier téléversé en script exécuté.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Personne n'a besoin d'encadrer ce site. Ça bloque le détournement
          // de clic, y compris sur le bouton de paiement.
          { key: "X-Frame-Options", value: "DENY" },
          // On n'envoie l'URL complète qu'à nous-mêmes. Les liens venant de
          // TikTok portent des identifiants de créateur, ils ne doivent pas
          // fuiter vers les domaines tiers.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Le produit ne demande ni caméra, ni micro, ni position.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      {
        // Les photos de plats sont immuables : leur nom contient l'identifiant
        // de la recette, et une nouvelle photo change de nom. On les met donc
        // en cache un an, ce qui vide la bande passante du second chargement.
        source: "/plats/:fichier*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/(fonds|logos|icons|illustrations)/:fichier*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000" },
        ],
      },
    ];
  },
};

export default nextConfig;

import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

const ETAPES = [
  "visite",
  "magasin",
  "questionnaire",
  "menu",
  "mur",
  "essai",
  "paiement",
] as const;

type Etape = (typeof ETAPES)[number];

/**
 * Une étape du tunnel, enregistrée une seule fois par visiteur.
 *
 * Le `visiteur` est un identifiant anonyme tiré dans le navigateur : aucune donnée
 * personnelle, aucun cookie tiers, aucune bannière de consentement à afficher.
 * C'est aussi pour ça qu'on ne passe par aucun outil externe — les quatre ratios
 * du PRD tiennent dans une table et une vue.
 */
export async function POST(req: Request) {
  try {
    const { etape, visiteur, source, magasin } = (await req.json()) as {
      etape?: string;
      visiteur?: string;
      source?: string;
      magasin?: string;
    };

    if (!etape || !ETAPES.includes(etape as Etape) || !visiteur) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    // Le paiement ne s'enregistre que depuis le webhook Stripe. Ouvert ici, n'importe
    // qui pouvait poster des « paiements » sous la source de son choix — et c'est la
    // source qui sert à rémunérer les créateurs.
    if (etape === "paiement") {
      return NextResponse.json({ ok: false }, { status: 403 });
    }

    await sql(
      `insert into evenements (etape, visiteur, source, magasin_id)
       values ($1::etape_tunnel, $2, $3, $4)
       on conflict (visiteur, etape) do nothing`,
      [etape, visiteur.slice(0, 64), source?.slice(0, 64) ?? null, magasin?.slice(0, 32) ?? null]
    );

    return NextResponse.json({ ok: true });
  } catch {
    // Le suivi ne doit jamais casser le produit : on avale l'erreur.
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

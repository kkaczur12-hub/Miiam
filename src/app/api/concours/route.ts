import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { NOM_COOKIE, ouvrir } from "@/lib/comptes";
import { concoursOuvert, CONCOURS } from "@/lib/concours";
import {
  etatParticipation,
  inscrireAuConcours,
  nettoyerInstagram,
  quitterLeConcours,
} from "@/lib/concours-serveur";

export const dynamic = "force-dynamic";

/**
 * Le concours : où en est la personne connectée, et l'inscription au tirage.
 *
 *  - `GET`                                         → ouvert ? inscrit ? combien de tickets ?
 *  - `POST { action: "participer", reglement: true, instagram? }` → s'inscrire
 *  - `POST { action: "quitter" }`                   → se désinscrire
 *
 * Le nombre de tickets n'est jamais envoyé par le navigateur : il se lit sur
 * l'abonnement payé, en base.
 */
export async function GET() {
  const ouvert = concoursOuvert();
  const compte = ouvrir((await cookies()).get(NOM_COOKIE)?.value);
  if (!compte) return NextResponse.json({ ouvert, connecte: false, concours: CONCOURS.id });

  try {
    const etat = await etatParticipation(compte.id);
    if (!etat) return NextResponse.json({ ouvert, connecte: false, concours: CONCOURS.id });
    return NextResponse.json({ ouvert, connecte: true, concours: CONCOURS.id, ...etat });
  } catch {
    // Le concours ne doit jamais casser l'écran qui l'affiche.
    return NextResponse.json({ ouvert, connecte: true, indisponible: true, concours: CONCOURS.id });
  }
}

export async function POST(req: Request) {
  const corps = ((await req.json().catch(() => null)) ?? {}) as {
    action?: string;
    reglement?: boolean;
    instagram?: string;
  };

  const compte = ouvrir((await cookies()).get(NOM_COOKIE)?.value);
  if (!compte) {
    return NextResponse.json(
      { erreur: "Crée ton compte pour participer au tirage.", code: "compte" },
      { status: 401 }
    );
  }

  try {
    if (corps.action === "quitter") {
      await quitterLeConcours(compte.id);
    } else if (corps.action === "participer") {
      if (!concoursOuvert()) {
        return NextResponse.json({ erreur: "Les inscriptions sont closes." }, { status: 409 });
      }
      // Le consentement est explicite et horodaté en base : une case pré-cochée ou un
      // consentement supposé ne vaudraient rien devant une réclamation.
      if (corps.reglement !== true) {
        return NextResponse.json(
          { erreur: "Il faut avoir 18 ans et accepter le règlement.", code: "reglement" },
          { status: 400 }
        );
      }
      await inscrireAuConcours(compte.id, nettoyerInstagram(corps.instagram));
    } else {
      return NextResponse.json({ erreur: "Action inconnue." }, { status: 400 });
    }

    const etat = await etatParticipation(compte.id);
    return NextResponse.json({ ouvert: concoursOuvert(), connecte: true, concours: CONCOURS.id, ...etat });
  } catch {
    return NextResponse.json(
      { erreur: "L'inscription au tirage est momentanément indisponible. Réessaie dans un instant." },
      { status: 503 }
    );
  }
}

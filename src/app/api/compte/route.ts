import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  connecter,
  cookieEffacement,
  cookieSession,
  debloque,
  inscrire,
  NOM_COOKIE,
  ouvrir,
  rafraichir,
  signatureDisponible,
} from "@/lib/comptes";

export const dynamic = "force-dynamic";

/**
 * Le compte : une seule route pour les quatre gestes.
 *
 *  - `GET`                      → qui est connecté, et a-t-il accès
 *  - `POST { action: "inscription" }`  → créer le compte et démarrer l'essai
 *  - `POST { action: "connexion" }`    → se connecter
 *  - `POST { action: "deconnexion" }`  → effacer la session
 *
 * Un seul fichier parce qu'un seul sujet : quatre routes pour quatre lignes de logique
 * chacune se relisent moins bien qu'une.
 *
 * **On ne renvoie jamais l'empreinte du mot de passe**, ni rien qui permette de la
 * deviner. Le client reçoit l'e-mail, l'état d'accès et les jours d'essai restants.
 */

function reponse(compte: Awaited<ReturnType<typeof rafraichir>>) {
  if (!compte) return { connecte: false as const };
  return {
    connecte: true as const,
    email: compte.email,
    debloque: debloque(compte),
    abonnement: compte.abonnement,
    abonnement_actif: compte.abonnement_actif,
    essai_debut: compte.essai_debut,
  };
}

export async function GET() {
  const jar = await cookies();
  const session = ouvrir(jar.get(NOM_COOKIE)?.value);
  if (!session) return NextResponse.json({ connecte: false });

  // On tente de rafraîchir depuis la base : c'est ce qui raccourcit le délai entre une
  // résiliation et sa prise d'effet. Si la base ne répond pas, le cookie fait foi.
  const lu = await rafraichir(session.id);
  if (lu === null) {
    // Le compte a été supprimé : la session meurt avec lui.
    const res = NextResponse.json({ connecte: false });
    const c = cookieEffacement();
    res.cookies.set(c.name, c.value, c.options);
    return res;
  }
  const frais = lu ?? session;
  const res = NextResponse.json(reponse(frais));
  const c = cookieSession(frais);
  res.cookies.set(c.name, c.value, c.options);
  return res;
}

export async function POST(req: Request) {
  const { action, email, motDePasse } = (await req.json().catch(() => ({}))) as {
    action?: string;
    email?: string;
    motDePasse?: string;
  };

  if (action === "deconnexion") {
    const res = NextResponse.json({ connecte: false });
    const c = cookieEffacement();
    res.cookies.set(c.name, c.value, c.options);
    return res;
  }

  if (action !== "inscription" && action !== "connexion") {
    return NextResponse.json({ erreur: "Action inconnue." }, { status: 400 });
  }

  // Sans secret de signature on ne peut pas sceller de session. On refuse plutôt que de
  // signer avec une valeur devinable : n'importe qui pourrait alors fabriquer une session
  // valide et déverrouiller le contenu payant.
  if (!signatureDisponible()) {
    return NextResponse.json(
      {
        erreur:
          "Les comptes ne sont pas encore configurés sur ce serveur. Tu peux utiliser le produit sans compte.",
        code: "indisponible",
      },
      { status: 503 }
    );
  }

  const r =
    action === "inscription"
      ? await inscrire(email ?? "", motDePasse ?? "")
      : await connecter(email ?? "", motDePasse ?? "");

  if (!r.ok) {
    return NextResponse.json({ erreur: r.message, code: r.code }, { status: r.code === "indisponible" ? 503 : 400 });
  }

  const res = NextResponse.json(reponse(r.compte));
  const c = cookieSession(r.compte);
  res.cookies.set(c.name, c.value, c.options);
  return res;
}

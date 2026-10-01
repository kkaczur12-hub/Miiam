import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { cookieSession, NOM_COOKIE, ouvrir, type SessionCompte } from "@/lib/comptes";
import { sql } from "@/lib/db";
import { schemaPret } from "@/lib/schema";
import { stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Vérifie une session Stripe Checkout au retour du paiement, et ouvre l'accès.
 *
 * Sans cette route, le chemin réel était cassé : Stripe redirige vers
 * `/menu?paiement=ok&session=…`, mais rien ne posait le cookie d'accès. La
 * personne payait et restait devant le mur. Le webhook, lui, arrive quelques
 * secondes plus tard et n'a aucun moyen de toucher CE navigateur.
 *
 * On ne fait jamais confiance au seul paramètre d'URL : c'est Stripe qu'on
 * interroge sur l'identifiant de session, et on n'ouvre l'accès que si la session
 * est réellement payée ou en essai.
 */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ ouvert: false }, { status: 400 });

  const client = stripe();
  if (!client) return NextResponse.json({ ouvert: false }, { status: 503 });

  // **Le retour de paiement n'ouvre que le compte de celui qui revient.**
  //
  // Cette route rattachait par l'e-mail quand aucun compte ne correspondait, et scellait
  // une session pour la ligne trouvée. Deux conséquences, toutes deux reproduites :
  // payer un essai à 0 € avec l'e-mail de quelqu'un d'autre rendait une session sur SON
  // compte ; et l'URL de retour, gardée dans l'historique, rouvrait l'accès à volonté.
  // On exige désormais que le compte du paiement soit celui du cookie. Si ce n'est pas
  // le cas (autre navigateur, cookie perdu), rien n'est perdu : le webhook a inscrit le
  // paiement en base, et se connecter suffit à le retrouver.
  const moi = ouvrir((await cookies()).get(NOM_COOKIE)?.value);
  if (!moi) return NextResponse.json({ ouvert: false, connexion: true });

  try {
    await schemaPret();
    const session = await client.checkout.sessions.retrieve(id, {
      expand: ["subscription"],
    });

    const compteId = session.client_reference_id ?? session.metadata?.compte_id ?? null;
    if (!compteId || compteId !== moi.id) {
      return NextResponse.json({ ouvert: false, connexion: true });
    }

    const abo = session.subscription;
    const statutAbo = abo && typeof abo !== "string" ? abo.status : null;

    // Pour un abonnement, seul le statut de l'abonnement compte. `payment_status`
    // reste « paid » pour toujours une fois la première facture réglée : s'y fier
    // rouvrait l'accès d'un abonné résilié qui retrouvait ce lien dans son historique.
    const ouvert =
      session.mode === "payment"
        ? session.payment_status === "paid"
        : statutAbo === "active" || statutAbo === "trialing";

    if (!ouvert) return NextResponse.json({ ouvert: false });

    const email = moi.email;
    const clientId =
      typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
    const formule =
      session.mode === "payment" ? "vie" : (session.metadata?.formule ?? null);
    const statut = session.mode === "payment" ? "paye" : statutAbo;

    // Le webhook fait foi sur la durée, mais il peut arriver après ce retour :
    // on écrit ici aussi pour que le compte soit ouvert dès la première seconde.
    const CHAMPS = "id, email, essai_debut, abonnement, abonnement_actif";
    const r = await sql(
      `update users
       set stripe_customer_id = coalesce($2, stripe_customer_id),
           abonnement = coalesce($3, abonnement),
           abonnement_statut = coalesce($4, abonnement_statut),
           abonnement_actif = true,
           -- C'est ici que l'essai commence, pas à l'inscription : la carte vient
           -- d'être enregistrée. Le coalesce protège un essai déjà entamé.
           essai_debut = coalesce(essai_debut, now())
       where id = $1
       returning ${CHAMPS}`,
      [moi.id, clientId, formule, statut]
    );
    const ligne: Record<string, unknown> | null = r[0] ?? null;

    const reponse = NextResponse.json({
      ouvert: true,
      email,
      formule,
    });

    // **Re-sceller la session signée.** C'est le geste qui manquait, et c'est lui qui
    // rendait l'onglet Courses vide juste après un paiement réussi.
    //
    // Le serveur ne tranche que sur cette session — depuis qu'on a bouché la faille où
    // un simple `miam_abonne=1` posé à la console ouvrait 890 recettes. Mais la session
    // est un **instantané** : elle porte l'abonnement tel qu'il était à la signature.
    // Celle de la personne qui vient de payer avait été scellée à l'inscription, donc
    // elle disait « non payé », et le serveur continuait à retenir les lignes de la
    // liste de courses et les ingrédients — alors que le planning, lui, se déverrouillait
    // par le drapeau du navigateur. D'où le symptôme exact : la semaine s'ouvre, les
    // courses restent vides. L'accès finissait par arriver, quand un appel à
    // `/api/compte` re-scellait la session au passage : c'était ça, la lenteur.
    if (ligne) {
      const compte: SessionCompte = {
        id: String(ligne.id),
        email: String(ligne.email),
        essai_debut:
          ligne.essai_debut instanceof Date
            ? ligne.essai_debut.toISOString()
            : (ligne.essai_debut as string | null),
        abonnement: (ligne.abonnement as string | null) ?? null,
        abonnement_actif: Boolean(ligne.abonnement_actif),
      };
      const c = cookieSession(compte);
      reponse.cookies.set(c.name, c.value, c.options);
    }

    // Le cookie d'affichage, que l'interface lit pour savoir s'il faut griser un
    // bouton. Le rendu serveur ne le croit plus — il ne fait donc qu'éviter un
    // aller-retour, il n'ouvre rien par lui-même.
    reponse.cookies.set("miam_abonne", "1", {
      path: "/",
      maxAge: 31_536_000,
      sameSite: "lax",
    });

    return reponse;
  } catch (e) {
    console.error("[miiam] vérification de session :", (e as Error).message);
    return NextResponse.json({ ouvert: false }, { status: 502 });
  }
}

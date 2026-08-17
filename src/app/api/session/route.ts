import { NextResponse } from "next/server";
import { cookieSession, type SessionCompte } from "@/lib/comptes";
import { sql } from "@/lib/db";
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

  try {
    const session = await client.checkout.sessions.retrieve(id, {
      expand: ["subscription"],
    });

    const abo = session.subscription;
    const statutAbo = abo && typeof abo !== "string" ? abo.status : null;

    const ouvert =
      session.payment_status === "paid" ||
      statutAbo === "active" ||
      statutAbo === "trialing";

    if (!ouvert) return NextResponse.json({ ouvert: false });

    const email = session.customer_details?.email ?? session.customer_email ?? null;
    const clientId =
      typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;

    // Le webhook fait foi sur la durée, mais il peut arriver après ce retour :
    // on écrit ici aussi pour que le compte existe dès la première seconde.
    //
    // **L'identifiant de compte passe avant l'e-mail.** Stripe laisse le client modifier
    // son adresse sur la page de paiement ; s'y fier faisait débiter quelqu'un et laisser
    // son compte verrouillé, parce que l'abonnement atterrissait sur une autre ligne.
    // `client_reference_id` est posé par nous et le client ne peut pas y toucher.
    const compteId = session.client_reference_id ?? session.metadata?.compte_id ?? null;

    // La ligne telle qu'elle est après écriture : c'est elle qui sert à re-sceller la
    // session, plus bas. On la demande en `returning` plutôt que par une seconde requête.
    const CHAMPS = "id, email, essai_debut, abonnement, abonnement_actif";
    let ligne: Record<string, unknown> | null = null;

    if (compteId) {
      const r = await sql(
        `update users
         set stripe_customer_id = coalesce($2, stripe_customer_id),
             abonnement_actif = true,
             -- C'est ici que l'essai commence, pas à l'inscription : la carte vient
             -- d'être enregistrée. Le coalesce protège un essai déjà entamé.
             essai_debut = coalesce(essai_debut, now())
         where id = $1
         returning ${CHAMPS}`,
        [compteId, clientId]
      );
      ligne = r[0] ?? null;
    }

    // Deux cas mènent ici : personne n'a de compte, ou l'identifiant de compte n'a
    // retrouvé aucune ligne. Le second ne devrait pas arriver — cet identifiant vient
    // de notre propre base — mais s'il arrivait, ne rien faire laisserait quelqu'un
    // **payé et verrouillé**, qui est la pire panne que ce produit puisse avoir. On
    // rattache alors par l'e-mail plutôt que de perdre le paiement.
    if (!ligne && email) {
      const r = await sql(
        `insert into users (email, stripe_customer_id, abonnement_actif, essai_debut)
         values ($1, $2, true, now())
         on conflict (email) do update set
           stripe_customer_id = coalesce(excluded.stripe_customer_id, users.stripe_customer_id),
           abonnement_actif = true,
           essai_debut = coalesce(users.essai_debut, excluded.essai_debut)
         returning ${CHAMPS}`,
        [email, clientId]
      );
      ligne = r[0] ?? null;
    }

    const reponse = NextResponse.json({
      ouvert: true,
      email,
      formule: session.mode === "payment" ? "vie" : null,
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

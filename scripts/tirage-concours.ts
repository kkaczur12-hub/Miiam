/**
 * Le tirage au sort du concours.
 *
 * Usage :
 *   npx tsx scripts/tirage-concours.ts --essai            # simule, n'écrit rien
 *   npx tsx scripts/tirage-concours.ts                    # tire et consigne le procès-verbal
 *   npx tsx scripts/tirage-concours.ts --graine <hex>     # rejoue un tirage passé
 *
 * **Rejouable, donc défendable.** Le hasard vient d'une graine de 32 octets tirée par
 * le système, et le résultat se déduit de la graine et de la liste triée des
 * participants. Les deux sont consignés dans `concours_tirages` : n'importe qui peut
 * relancer le calcul avec `--graine` et retomber sur les mêmes gagnants. Un tirage
 * qu'on ne peut pas rejouer est un tirage qu'on ne peut pas défendre.
 *
 * **Les tickets sont comptés maintenant**, pas à l'inscription : abonnement payé et
 * actif à l'instant du tirage, relu chez Stripe quand la base ne connaît pas le statut.
 * 1 ticket offert à chaque inscrit, plus 1 au mois, 5 à l'année, 15 à vie — voir
 * `src/lib/concours.ts`.
 *
 * Avec la base de production : DATABASE_URL="…" STRIPE_SECRET_KEY="…" npx tsx …
 */
import "./_env";
import { createHmac, randomBytes } from "node:crypto";
import { CONCOURS, ticketsPour } from "../src/lib/concours";
import { completerDepuisStripe, participants } from "../src/lib/concours-serveur";
import { pool, sql } from "../src/lib/db";

const args = process.argv.slice(2);
const essai = args.includes("--essai");
const iGraine = args.indexOf("--graine");
const graine = iGraine >= 0 ? args[iGraine + 1] : randomBytes(32).toString("hex");
const iSupp = args.indexOf("--suppleants");
const NB_SUPPLEANTS = iSupp >= 0 ? Number(args[iSupp + 1]) : 2;

interface Ticketé {
  id: string;
  email: string;
  instagram: string | null;
  formule: string | null;
  tickets: number;
}

/**
 * Un nombre uniforme dans [0, n), dérivé de la graine et du rang du tirage.
 *
 * 256 bits de HMAC ramenés modulo n : le biais vaut au plus n / 2^256, c'est-à-dire
 * rien, pour quelques milliers de tickets.
 */
function rang(k: number, n: number): number {
  const h = createHmac("sha256", graine).update(`${CONCOURS.id}:${k}`).digest("hex");
  return Number(BigInt(`0x${h}`) % BigInt(n));
}

async function main() {
  if (!/^[0-9a-f]{16,}$/i.test(graine)) {
    console.error("La graine doit être une chaîne hexadécimale d'au moins 16 caractères.");
    process.exit(1);
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    console.warn(
      "⚠ STRIPE_SECRET_KEY absente : les abonnements sont lus en base, sans vérification chez Stripe.\n" +
        "  Pour le vrai tirage, lance-le avec la clé de production."
    );
  }

  const lignes = await participants();
  const complets = [];
  // Chaque abonnement est relu chez Stripe au moment du tirage : c'est Stripe, pas notre
  // base, qui sait si l'essai a été annulé ou si la carte est passée.
  for (const l of lignes)
    complets.push({ ...(await completerDepuisStripe(l, { force: true })), instagram: l.instagram });

  // Trié par identifiant : l'ordre fait partie du calcul, il doit être reproductible.
  const pool_: Ticketé[] = complets
    .map((l) => ({
      id: l.id,
      email: l.email,
      instagram: l.instagram,
      formule: l.abonnement,
      tickets: ticketsPour(l),
    }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));

  const valides = pool_.filter((p) => p.tickets > 0);
  const total = valides.reduce((s, p) => s + p.tickets, 0);

  console.log(`\n${CONCOURS.nom} (${CONCOURS.id})`);
  console.log(`  inscrits        ${lignes.length}`);
  console.log(`  avec tickets    ${valides.length}`);
  console.log(`  tickets en jeu  ${total}`);
  console.log(`  graine          ${graine}\n`);

  if (total === 0) {
    console.log("Aucun ticket valide : pas de tirage possible.");
    await pool.end();
    return;
  }

  const restants = [...valides];
  const gagnants: (Ticketé & { place: number })[] = [];
  for (let k = 0; k < 1 + NB_SUPPLEANTS && restants.length > 0; k++) {
    const n = restants.reduce((s, p) => s + p.tickets, 0);
    let r = rang(k, n);
    let i = 0;
    while (r >= restants[i].tickets) {
      r -= restants[i].tickets;
      i++;
    }
    const [g] = restants.splice(i, 1);
    gagnants.push({ ...g, place: k + 1 });
  }

  for (const g of gagnants) {
    const role = g.place === 1 ? "GAGNANT   " : `suppléant ${g.place - 1}`;
    console.log(
      `  ${role}  ${g.email}  ${g.instagram ? "@" + g.instagram : ""}  (${g.formule ?? "gratuit"}, ${g.tickets} ticket${g.tickets > 1 ? "s" : ""})`
    );
  }

  if (essai) {
    console.log("\n(simulation : rien n'a été consigné)\n");
  } else {
    await sql(
      `insert into concours_tirages (concours, graine, tickets_total, participants, gagnants)
       values ($1, $2, $3, $4, $5)`,
      [
        CONCOURS.id,
        graine,
        total,
        JSON.stringify(valides.map((p) => ({ id: p.id, tickets: p.tickets }))),
        JSON.stringify(gagnants.map((g) => ({ place: g.place, id: g.id, email: g.email }))),
      ]
    );
    console.log("\nProcès-verbal consigné dans concours_tirages.\n");
  }
  await pool.end();
}

main().catch(async (e) => {
  console.error(e);
  await pool.end();
  process.exit(1);
});

/**
 * Refuse un déploiement dont les mentions légales sont incomplètes.
 *
 * Les mentions légales sont obligatoires pour un site marchand français (LCEN, article 6),
 * et elles ne se voient pas : personne ne relit `/mentions-legales` avant de lancer. Le
 * risque n'est donc pas de mal les remplir, c'est de découvrir « édité par
 * [À COMPLÉTER : raison sociale] » sur la page de paiement, trois semaines après le
 * lancement, parce qu'un client l'a signalé.
 *
 * Ce contrôle sort en erreur tant qu'il manque un champ. Il est volontairement séparé du
 * build : bloquer `npm run build` empêcherait de travailler en local sur un projet dont
 * l'entreprise n'est pas encore immatriculée.
 *
 * Usage : npx tsx scripts/verif-legal.ts   (ou npm run verif:legal)
 */
import { CONCOURS_MANQUANT, concoursOuvert } from "../src/lib/concours";
import { LEGAL, MANQUANTES } from "../src/lib/legal";

// Le concours tant qu'il est ouvert : un règlement sans lot ni organisateur identifié
// n'est pas un règlement, et c'est la page qu'Instagram enverra à tout le monde.
if (concoursOuvert() && CONCOURS_MANQUANT.length > 0) {
  console.error("\n✗ Le règlement du concours est incomplet, dans src/lib/concours.ts :\n");
  for (const m of CONCOURS_MANQUANT) console.error(`   · ${m}`);
  console.error("");
  if (MANQUANTES.length === 0) process.exit(1);
}

const LIBELLES: Record<string, string> = {
  raisonSociale: "la raison sociale, telle qu'immatriculée",
  formeJuridique: "la forme juridique (SAS, SASU, EURL, entreprise individuelle…)",
  siren: "le numéro SIREN, neuf chiffres",
  adresse: "l'adresse complète du siège social",
  directeurPublication: "le nom du directeur de la publication, une personne physique",
  email: "l'e-mail de contact — et il doit réellement recevoir le courrier",
};

if (MANQUANTES.length === 0) {
  console.log(`✓ Mentions légales complètes pour ${LEGAL.marque} (${LEGAL.domaine}).`);
  process.exit(0);
}

console.error(
  `\n✗ ${MANQUANTES.length} information(s) légale(s) manquante(s) dans src/lib/legal.ts.\n`
);
console.error("  Elles s'affichent en clair aux visiteurs sur les pages suivantes :");
console.error("  /mentions-legales · /cgv · /confidentialite · /remboursements · /contact\n");
for (const champ of MANQUANTES) {
  console.error(`   · ${champ.padEnd(22)} ${LIBELLES[champ] ?? ""}`);
}
console.error(
  "\n  Les mentions légales sont obligatoires pour un site marchand (LCEN, art. 6).\n" +
    "  Un visiteur qui ne trouve pas qui vend ne paie pas.\n"
);
process.exit(1);

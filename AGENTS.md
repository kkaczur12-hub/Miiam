# MIIAM

Générateur de menus de la semaine. Web app française, mobile d'abord, pensée pour du
trafic TikTok. **La promesse, c'est l'argent, pas le menu** : « je mange bien toute la
semaine pour 12 € ». Le PRD complet est dans `prd.MD` — il fait autorité.

## Démarrer

```bash
docker compose up -d          # Postgres 16 sur le port 54329
npm run migrate               # applique db/migrations/*.sql
npm run seed:magasins         # les 9 enseignes
npm run seed:ingredients      # les 200 ingrédients (data/ingredients/*.json)
npm run seed:recettes         # les recettes (data/recettes/*.json)
npm run dev
```

Variables dans `.env.local` (jamais commité) : `DATABASE_URL`, `FAL_KEY`, et les clés
Stripe quand le compte existera.

## Les trois règles qui priment sur tout le reste

1. **Simplicité absolue.** Aucun champ à taper. Une seule question par écran.
   Le bouton est toujours en bas, atteignable au pouce.
2. **Le budget d'abord.** Le prix est sur le résultat, sur chaque plat, sur la liste.
3. **Le résultat en moins de 60 secondes** entre le clic et l'écran final.

Si un écran a besoin d'être expliqué, il est raté.

## Architecture

| Où | Quoi |
| --- | --- |
| `src/app/page.tsx` | Écran 1 : la page d'accueil EST le choix du magasin |
| `src/app/q/[etape]` | Écrans 2 à 8 : le questionnaire, une question par écran |
| `src/app/generation` | Écran 9 : l'attente de 4 s, volontaire |
| `src/app/menu` | Écran 10 : le résultat, deux jours ouverts, le reste verrouillé |
| `src/app/recette/[slug]` | Écran 11 : la fiche recette |
| `src/app/debloquer` | Écran 12 : e-mail, formule, essai de 3 jours |
| `src/lib/planifier.ts` | La boucle qui fait tenir le budget |
| `src/app/courses` | La liste de courses, réservée aux abonnés |
| `src/lib/moteur.ts` | L'algorithme de sélection (PRD 3.3) |
| `src/lib/nutrition.ts` | Cible calorique, Mifflin-St Jeor, répartition de la journée |
| `src/lib/courses.ts` | Agrégation, arrondi au format d'achat, tri par rayon |
| `src/lib/requetes.ts` | Bibliothèque en mémoire — aucun appel modèle en production |

## Les invariants à ne pas casser

- **Aucun appel à un modèle IA en production.** Générer un menu, c'est une lecture en
  mémoire. C'est ce qui permet d'encaisser des dizaines de milliers de visiteurs.
- **Les macros et le coût ne viennent jamais du modèle.** Ils sont recalculés en code
  depuis les quantités et la table CIQUAL, dans `scripts/seed-recettes.ts`. Idem pour
  les allergènes et les régimes compatibles, déduits des ingrédients.
- **Le matériel est un filtre dur.** Une recette n'est proposée que si l'utilisateur
  possède *tout* son matériel. D'où les quotas : 50 % des dîners à la plaque seule.
- **Le déjeuner est le dîner de la veille**, cuisiné en double. Ne jamais recompter son
  coût : le dîner doublé l'a déjà payé. C'est le bug qui gonfle le total de 50 %.
- **Le chiffre en tête du menu est le montant des courses**, pas celui de la nourriture
  consommée. C'est ce qu'on paie en caisse, et c'est la promesse du produit.
- **Le budget est une contrainte, pas une décoration.** `src/lib/planifier.ts` construit
  le menu, monte la vraie liste de courses, compare au budget, et relance en pesant plus
  lourd sur le prix tant qu'on dépasse. S'il n'y arrive pas, il le dit à l'écran et
  explique quoi changer. Le curseur de l'écran 3 est borné au minimum réellement
  atteignable pour le foyer — un solo qui veut trois repas ne peut pas choisir 30 €,
  parce que 30 € n'existe pas : seul, on achète des paquets entiers pour des portions
  uniques. C'est arithmétique, pas éditorial.
- **La semaine s'arrête le vendredi.** `NB_JOURS = 5` dans `src/lib/types.ts`. Deux
  raisons : cinq jours au lieu de sept, c'est près de 30 % de courses en moins — ce qui
  fait entrer un foyer d'une personne dans un budget crédible — et le week-end, personne
  ne suit un planning. Le dîner du vendredi n'est jamais doublé, puisque samedi n'existe pas.
- **On montre, puis on demande.** Les deux premières journées sont entières, photos et
  prix compris ; les trois autres, les ingrédients, la préparation et la liste de courses
  sont derrière le mur. Le PRD voulait tout montrer et ne jamais demander d'e-mail : il a
  raison sur la première moitié — on ne vend rien à du trafic froid sans preuve — et tort
  sur la seconde, puisqu'il identifie lui-même la rétention comme sa faiblesse n°1 tout en
  se privant du seul canal de retour. Le contenu payant ne quitte pas le serveur pour un
  visiteur non déverrouillé : la barrière n'est pas un flou CSS.
- **L'essai dure 3 jours.** Assez pour cuisiner deux dîners et faire une vraie course,
  c'est-à-dire assez pour juger le produit sur ce qu'il promet.
- **Aucun menu de navigation avant le résultat.** La barre à quatre onglets
  (Plan · Préférences · Favoris · Compte) n'apparaît qu'à partir de l'écran du menu.

## Scripts de génération

Tous relançables, tous écrivant en base au fur et à mesure.

```bash
npx tsx scripts/export-ingredients.ts   # data/ingredients-disponibles.txt pour les agents
npx tsx scripts/seed-recettes.ts --dry-run   # valide sans écrire
npx tsx scripts/gen-images.ts --limit 5      # photos GPT Image 2, qualité basse
npx tsx scripts/gen-marque.ts                # logo, icônes, illustrations, qualité medium
```

`gen-images.ts` ne traite que les recettes sans `image_url`, télécharge l'image depuis
fal et l'écrit sur le stockage local avant d'inscrire l'URL en base : les liens fal
expirent, on ne les stocke jamais.

## Direction artistique

Fond crème `#faf5ec`, jamais blanc pur. Vert sapin `#133a2b`. Un seul accent, le vert
pâle `#e4efe4`. Titres en Fraunces (serif à fort contraste), textes en Inter. Cartes
blanches très arrondies, ombre douce. Icônes au trait fin, jamais pleines. Emojis pour
les ingrédients. Les logos d'enseignes gardent leurs vraies couleurs — c'est le seul
endroit où la palette est brisée, et c'est voulu.

## Ce qui reste à brancher

- **Stripe** : `src/app/api/checkout/route.ts` fixe le contrat, il manque le compte et
  les trois prix. En attendant, `NEXT_PUBLIC_PAYWALL_MOCK=1` déverrouille localement.
- **Web Push** : les deux notifications hebdomadaires (vendredi 18 h, samedi 10 h).
- **Suivi** : le revenu net pour 1000 vues et les quatre chiffres intermédiaires (PRD 8).

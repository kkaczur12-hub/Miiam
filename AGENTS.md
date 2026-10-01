# MIIAM

Générateur de menus de la semaine. Web app française, mobile d'abord, pensée pour du
trafic TikTok. **La promesse, c'est l'argent, pas le menu** : « je mange bien toute la
semaine pour 12 € ». Le PRD complet est dans `prd.MD` — il fait autorité.

## Démarrer

```bash
docker compose up -d          # Postgres 16 sur le port 54329
npm run migrate               # applique db/migrations/*.sql
npm run seed                  # enseignes, ingrédients, recettes, PUIS l'export
npm run dev
```

`npm run seed` enchaîne les trois imports et **l'export** — `npm run export`, qui écrit
`data/bibliotheque.json`. C'est ce fichier que le site lit, pas la base. Si tu lances les
imports un par un, ou si tu génères des images, relance l'export : sans lui, le site
continue de servir l'état précédent. `npm run images` le fait déjà tout seul.

### Les variables d'environnement

Trois fichiers, aucun versionné, et l'écart entre eux est délibéré :

| fichier | usage |
| --- | --- |
| `.env.local` | le développement. `DATABASE_URL` pointe sur le **Docker**, jamais sur la production — c'est Postgres qui recalcule les macros à l'import, et `npm run seed` écrit dedans. |
| `.env.vercel` | la production, au format importable par Vercel (Settings → Environment Variables → Import .env). |
| `.env.supabase` | la base de production, pour l'administration seule. Jamais lue par l'application. Port 5432 (pooler de session) parce que le DDL des migrations l'exige, là où l'application utilise 6543. |

Deux valeurs ne doivent jamais aller en production : `NEXT_PUBLIC_PAYWALL_MOCK`, qui
déverrouillerait tout gratuitement, et `FAL_KEY`, qui ne sert qu'aux scripts d'images.

Les deux `SESSION_SECRET` sont différentes exprès : une session fabriquée en
développement ne doit pas ouvrir le contenu payant en ligne.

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
| `src/app/debloquer` | Écran 12 : e-mail, formule, paiement (sans essai) |
| `src/lib/planifier.ts` | La boucle qui fait tenir le budget |
| `src/app/courses` | La liste de courses, réservée aux abonnés |
| `src/lib/moteur.ts` | L'algorithme de sélection (PRD 3.3) |
| `src/lib/nutrition.ts` | Cible calorique, Mifflin-St Jeor, répartition de la journée |
| `src/lib/courses.ts` | Agrégation, arrondi au format d'achat, tri par rayon |
| `src/lib/requetes.ts` | Bibliothèque en mémoire — aucun appel modèle en production |

## Les invariants à ne pas casser

- **Aucun appel à un modèle IA en production.** Générer un menu, c'est une lecture en
  mémoire. C'est ce qui permet d'encaisser des dizaines de milliers de visiteurs.
- **Le site ne lit pas la base : il lit `data/bibliotheque.json`.** La bibliothèque est une
  donnée statique lue seule, que le code chargeait déjà entièrement en mémoire. La base ne
  servait qu'à la transporter, et elle le faisait mal : sans `DATABASE_URL`, **toutes** les
  pages rendaient un 500 pour une donnée qui ne change jamais — c'est ce qui est arrivé au
  premier déploiement. Postgres reste la source de vérité et le lieu du calcul (macros,
  coût, allergènes, régimes, dans `scripts/seed-recettes.ts`) ; l'export ne fait que figer
  le résultat. La base n'est plus nécessaire qu'à ce qui s'écrit vraiment : les événements
  du tunnel, les utilisateurs et Stripe — et aucun des trois n'empêche le produit de
  fonctionner s'il manque.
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
- **La session signée est l'unique autorité, et elle doit être re-scellée au retour de
  Stripe.** Elle porte l'abonnement tel qu'il était à la signature. `/api/session` la
  re-scelle depuis la base après un paiement : sans ce geste, le planning se déverrouille
  par le drapeau du navigateur mais le serveur retient encore les ingrédients et la liste
  de courses — l'onglet Courses s'ouvre vide juste après avoir payé.
- **La maquette de paiement est inerte en production.** `NEXT_PUBLIC_PAYWALL_MOCK` est
  inlinée à la construction : posée par erreur dans l'environnement de build, elle
  ouvrirait tout gratuitement et aucun réglage à chaud ne le refermerait. La condition
  porte donc aussi sur `NODE_ENV`, et la maquette ne vit plus que sous `npm run dev`.
- **Le cache du menu est signé par les réponses *et* par l'état d'accès.** Sans cela il
  garde la version verrouillée après un paiement, et l'écran des courses peint une liste
  vide avant que la vraie arrive — ce qui se lit comme une lenteur alors que c'est une
  donnée périmée.
- **Il n'y a plus d'essai gratuit.** Décidé le 1er octobre 2026 par le propriétaire :
  l'abonnement est débité à la souscription. Le premier menu, gratuit et sans carte
  (deux jours entiers avec leurs prix), fait déjà juger le produit ; l'essai ajoutait une
  seconde couche de gratuit, retardait les tickets du concours et produisait des « j'ai
  oublié d'annuler » sur l'annuel. Le droit de rétractation de 14 jours s'affiche tel
  quel, comme un droit légal — jamais comme un avantage maison, ce qui serait une
  pratique commerciale trompeuse. Le code qui lit `essai_debut` reste pour les essais
  ouverts avant cette date ; plus rien n'en démarre.
- **Aucun menu de navigation avant le résultat.** La barre à quatre onglets
  (Plan · Préférences · Favoris · Compte) n'apparaît qu'à partir de l'écran du menu.
- **La liste de courses doit s'ouvrir sans réseau.** C'est son lieu d'usage : un
  sous-sol de supermarché, une 4G saturée, un samedi matin. Le dernier menu est gardé en
  clair dans le localStorage (`miam.menu_cache`, signé par l'ensemble des entrées du
  calcul) et l'écran se peint avant que la requête ne parte ; `public/sw.js` garde la
  page et les fichiers de build. **Ne jamais mettre `/api/` en cache** : un prix périmé
  servi en silence est pire qu'une erreur franche, et le bandeau ambre dit quand on
  affiche du cache.
- **Le prix se mesure sur le panier, jamais sur la portion.** L'arrondi au
  conditionnement fait divorcer les deux : un plat à 1,35 € la portion qui ouvre un
  paquet de 300 g pour en utiliser 100 coûte plus, en caisse, qu'un plat à 1,80 € qui
  réutilise ce qu'on a déjà. `coutMarginal()` dans `src/lib/moteur.ts` chiffre ce que
  chaque plat ajoute au panier déjà commencé, **ramené par personne** — sans quoi le
  terme écrase tout le reste du score dès qu'on cuisine à quatre.
- **Une baisse de prix ne se paie jamais en calories.** Sous pression sur le prix, le
  moteur a un marché rationnel et malhonnête : servir moins à manger. Le plancher de
  `src/lib/planifier.ts` refuse tout palier sous 90 % de la cible calorique **de la
  semaine**. Ne pas déplacer ce garde-fou plat par plat : la cible d'un dîner est à
  903 kcal alors que la bibliothèque est écrite entre 430 et 800, donc presque tout y
  serait « en manque » et le moteur courrait après les rares plats caloriques et chers.
- **Les plats ordinaires sont marqués, pas déduits.** La colonne `ordinaire` réserve les
  plats sans légume — pâtes au ketchup, jambon-purée — aux profils « petit budget » et
  « étudiant » (`src/lib/ordinaire.ts`). Déduire la règle du contenu écarterait 160 des
  400 dîners existants : un dos de cabillaud pané contient moins de 80 g de légume.
- **Un raccourci ne présume jamais du matériel.** La puce « je suis étudiant » règle le
  budget et l'objectif, pas l'équipement : présumer « plaque et micro-ondes » supprimait
  les 110 dîners au four et faisait *monter* le panier de 53,96 € à 58,18 €.
- **Toute recette a une famille de protéine.** Le moteur en interdit deux identiques
  d'affilée et deux par semaine : une recette non classée tombe dans un panier commun,
  et le plafond frappe alors des plats qui n'ont rien à voir. C'est ce qui limitait une
  semaine végétarienne à huit dîners possibles quel que soit le catalogue. Quinze
  familles, dont sept sans viande ni poisson. `scripts/seed-recettes.ts` la déduit de
  l'ingrédient qui apporte le plus de protéines quand la recette n'en déclare aucune.
- **Les comptes sont un plus pour le gratuit, une condition pour payer.** Sans base ni
  `SESSION_SECRET`, l'inscription répond 503 avec le code `indisponible` et tout le
  parcours gratuit continue. Mais `/api/checkout` refuse sans compte : on continuait vers
  Stripe, la carte était débitée et rien ne pouvait se déverrouiller au retour.
- **Le navigateur n'envoie que la formule au paiement.** `/api/checkout` ignore tout le
  reste : une durée d'essai venue du corps de la requête (`essai: 730`) donnait deux ans
  gratuits.
- **Le retour de Stripe n'ouvre que le compte du cookie.** `/api/session` exige que
  `client_reference_id` soit le compte connecté, et décide sur le statut de
  l'abonnement, jamais sur `payment_status` (resté « paid » après une résiliation).
  L'inscription refuse de réclamer une ligne déjà payée sans mot de passe.
- **Résilier passe par Stripe.** Le bouton du compte ouvre le portail client
  (`/api/portail`) ; effacer des drapeaux locaux laissait Stripe prélever.
- **Le placard est daté** (`miam.placard.v2`) : les restes d'une semaine rangée ne
  valent qu'à partir de la suivante, sinon la semaine qu'on vient d'acheter se recalcule.
- **Le stockage navigateur passe par `src/lib/stockage.ts`**, qui ne lève jamais :
  en navigation privée stricte, un `setItem` qui lève tuait le tunnel au premier tap.
- **La session est une signature, pas une ligne en base.** Le cookie porte l'identité et
  l'état d'accès, scellés par un HMAC : le vérifier ne coûte aucune requête. Le prix est
  assumé et borné — une résiliation met au plus sept jours à prendre effet, et le cookie
  se renouvelle à chaque lecture réussie. Ne jamais signer avec une valeur par défaut :
  n'importe qui fabriquerait alors une session valide et déverrouillerait le payant.
- **Le début de l'essai vit côté serveur.** Dans le navigateur, il suffisait de vider le
  localStorage pour s'offrir trois jours de plus, indéfiniment.
- **Prix, variété et calories se mesurent ensemble.** Chaque fois qu'on a optimisé l'un
  seul, il s'est payé sur l'un des deux autres, en silence.

## Le concours Instagram

`/concours` est la page de la bio Instagram : lot, chances, règlement complet. On s'y
inscrit avec un compte, par une case explicite (18 ans + règlement) : gratuitement sur
`/concours` même, sur l'écran de
déverrouillage, sur le compte, ou dans la question posée une fois sur le menu à un
abonné qui ne participe pas encore.

- Les tickets ne sont **jamais stockés** : `ticketsPour()` (`src/lib/concours.ts`) les
  calcule au moment où on les lit : **1 ticket offert à tout inscrit**, sans paiement
  (c'est ce qui rend le jeu sans obligation d'achat), plus ceux de l'abonnement **payé** —
  +1 au mois, +5 à l'année, +15 à vie. L'essai n'en ajoute pas. C'est pour ça que `users.abonnement_statut` existe.
- Le lot (un iPhone 18 Pro 256 Go, 1 479 € au prix Apple France) et sa valeur sont dans
  `CONCOURS` ; `npm run verif:legal` bloque tant qu'ils manquent. Le compte Instagram est
  facultatif. Jamais de photo officielle ni de logo Apple (réservés à la presse) :
  `CONCOURS.photoLot` accueille la photo du vrai lot prise par l'organisateur, et à
  défaut `ConcoursVisuels.tsx` le dessine.
- Le schéma du concours s'applique tout seul (`src/lib/schema.ts`, idempotent, copie
  de la migration 0005) : un déploiement en avance sur `npm run migrate` ne casse
  jamais le webhook Stripe.
- **Un essai annulé ou une carte refusée ne rapporte rien.** Les tickets payants ne
  comptent qu'avec un abonnement `active` au moment du tirage, et le script du tirage
  relit **chaque** abonnement chez Stripe (pas la base, qu'un webhook perdu laisserait
  fausse).
- **Condition Instagram** : commenter la publication du concours en mentionnant au
  moins un ami (règlement, art. 3). Elle se vérifie à la main, pour le gagnant
  seulement : pseudo donné à l'inscription ou demandé par e-mail, sinon suppléant.
- Le tirage : `npm run concours:tirage -- --essai` pour simuler, sans option pour
  consigner, **toujours avec `STRIPE_SECRET_KEY` de production**. Graine et participants vont dans `concours_tirages` : `--graine <hex>`
  rejoue un tirage à l'identique.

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

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Miiam

Ton menu de la semaine en 30 secondes, avec le prix en gros, les macros exactes et
la liste de courses triée par rayon.

**La promesse, c'est l'argent, pas le menu.** Le crochet n'est pas « je ne sais pas quoi
manger », c'est « je mange bien toute la semaine pour 12 € ».

## Démarrer

```bash
docker compose up -d      # Postgres 16, port 54329
cp .env.example .env.local && $EDITOR .env.local
npm install
npm run migrate
npm run seed:magasins
npm run seed:ingredients
npm run seed:recettes
npm run dev
```

## Où en est le produit

| | |
| --- | --- |
| Base | Postgres 16 en docker, schéma versionné, compatible Supabase |
| Ingrédients | 200, valeurs nutritionnelles de la table CIQUAL de l'ANSES, prix moyens France |
| Recettes | 520 — 400 dîners (200 plaque, 100 four, 40 micro-ondes, 40 air fryer, 20 mijoteuse), 60 boîtes froides, 60 petits-déjeuners dont 20 sans allergènes |
| Photos | 520 générées avec GPT Image 2 via fal.ai, qualité basse, 768×1024, un seul gabarit de prompt — 2,45 $ au total |
| Parcours | Choix du magasin → 7 questions → génération → menu du lundi au vendredi → fiche recette → déverrouillage (e-mail + paiement) → liste de courses |
| Paiement | Débité à la souscription, sans essai : 39 €/an, 4,99 €/mois ou 79 € à vie. Le contrat Stripe est posé, il manque le compte et les trois prix |
| Notifications | Pas encore branchées |

## Contrôles

```bash
npm run verif             # 13 profils réalistes, couverture de la bibliothèque
npx tsc --noEmit          # types
npm run build             # build de production
```

## Mettre en ligne

Tout est dans [DEPLOIEMENT.md](DEPLOIEMENT.md) : Supabase, Vercel, Stripe, et les
requêtes de suivi du tunnel. Compte une heure et demie.

La documentation de travail, les invariants à ne pas casser et les scripts de
génération sont dans [AGENTS.md](AGENTS.md). Le PRD fait autorité : [prd.MD](prd.MD).

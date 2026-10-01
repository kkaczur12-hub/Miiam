# Déploiement

> **La base de données n'est plus nécessaire pour lancer.** Depuis le 17 août 2026, le site
> lit `data/bibliotheque.json`, un fichier versionné dans le dépôt : les 890 recettes, les
> 207 ingrédients et les 9 enseignes voyagent avec le code. Un déploiement sans
> `DATABASE_URL` fonctionne de bout en bout — vérifié base éteinte : landing, choix du
> magasin, les sept questions, génération du menu, fiches recette, liste de courses.
>
> Postgres reste nécessaire à trois choses, et aucune n'est encore active : les événements
> du tunnel (`/api/evenement`), les utilisateurs et les abonnements Stripe. On peut donc
> provisionner la base **après** le lancement, quand on voudra mesurer le tunnel.
>
> En revanche Postgres reste indispensable **en local** : c'est lui qui calcule les macros,
> le coût, les allergènes et les régimes à l'import, et `npm run export` fige le résultat.
> Ne jamais éditer `data/bibliotheque.json` à la main.
>
> **Depuis les comptes, la base redevient nécessaire pour eux.** Sans `DATABASE_URL` ni
> `SESSION_SECRET`, l'inscription répond 503 et l'écran de déverrouillage continue sans
> compte : le menu, la liste et les fiches restent intacts, mais personne ne peut créer de
> compte ni retrouver ses réglages sur un autre appareil.

## Ce que Supabase doit contenir, et ce qu'il ne doit pas contenir

**Les recettes n'y vont pas.** Elles voyagent dans `data/bibliotheque.json`. Supabase ne
sert qu'à ce qui s'écrit : comptes, profils, événements du tunnel, abonnements.

```bash
DATABASE_URL="…" npm run migrate        # les 5 migrations
DATABASE_URL="…" npm run seed:magasins  # les 9 enseignes, et elles seules
```

Les 9 enseignes sont nécessaires même sans recettes : `profiles.magasin_id` et
`evenements.magasin_id` y font référence par clé étrangère.

**Le port est 6543, le pooler de transaction**, et non 5432. Vercel exécute des fonctions
serverless qui ouvrent beaucoup de connexions très courtes ; c'est le cas d'usage du
pooler de transaction. Vérifié à travers lui : requêtes paramétrées, jointures, et
`insert … on conflict … returning`, qui est le motif qui casse le plus souvent derrière
pgBouncer.

**Le mot de passe doit être encodé dans l'URL.** Un `?` non encodé ouvre la chaîne de
requête et tronque le mot de passe ; l'authentification échoue alors avec un message qui
ne dit pas pourquoi. `?` devient `%3F`, `]` devient `%5D`, `@` devient `%40`.

Compte une heure et demie, dont l'essentiel en attente de validations chez Stripe.
L'ordre compte : chaque étape utilise ce que produit la précédente.

---

## 1. La base — Supabase (15 min)

Le schéma est du Postgres ordinaire, sans extension exotique : il s'applique tel quel.

1. Créer un projet sur [supabase.com](https://supabase.com), région **Paris (eu-west-3)**.
   La latence compte : le moteur fait plusieurs requêtes par menu.
2. Récupérer la chaîne de connexion dans **Settings → Database → Connection string**,
   onglet **Session pooler**. Pas le pooler de transaction : le pool de `node-postgres`
   garde ses connexions ouvertes, ce que le mode transaction ne supporte pas.
3. Appliquer le schéma et charger la bibliothèque :

```bash
export DATABASE_URL="postgres://…"   # la chaîne Supabase
npm run migrate
npm run seed:magasins
npm run seed:ingredients
npm run seed:recettes
npm run verif        # doit afficher 15/15 sur les profils standards
```

> Les 520 photos sont déjà dans le dépôt (`public/plats`), rien à téléverser.
> Le jour où elles devront quitter le dépôt, elles iront dans un bucket Supabase
> Storage et seules les URL en base changeront.

---

## 2. Le domaine et l'hébergement — Vercel (15 min)

1. Pousser le dépôt sur GitHub.
2. Sur [vercel.com](https://vercel.com), importer le dépôt. Next.js est détecté seul,
   aucune configuration de build à toucher.
3. Renseigner les variables d'environnement (voir `.env.example`) :
   - `DATABASE_URL` — la chaîne Supabase
   - `NEXT_PUBLIC_SITE_URL` — `https://miiam.fr`, sans slash final
   - `NEXT_PUBLIC_PAYWALL_MOCK` — `1` pour l'instant, on l'enlèvera à l'étape 3
4. Brancher le domaine dans **Settings → Domains**.

Vérifier ensuite : la page d'accueil, un menu généré de bout en bout, une fiche
recette, et que les photos se chargent.

---

## 3. Le paiement — Stripe (30 min, dont l'attente de validation)

1. Créer le compte, activer le mode réel, renseigner l'IBAN.
2. **Créer les trois prix** (Produits → Ajouter un produit) :

   | Formule | Prix | Type |
   | --- | --- | --- |
   | Miiam annuel | 39,00 € | Récurrent, tous les ans |
   | Miiam mensuel | 4,99 € | Récurrent, tous les mois |
   | Miiam à vie | 79,00 € | Paiement unique |

   Copier les identifiants `price_…` de chacun.

3. **Activer Apple Pay et Google Pay** : Settings → Payment methods → Wallets.
   Ajouter `miiam.fr` dans les domaines vérifiés d'Apple Pay. **Ce n'est pas
   optionnel** — sans eux on demande un numéro de carte à quelqu'un qui scrollait
   TikTok il y a quarante secondes, et on perd la moitié des gens.

4. **Le libellé sur le relevé bancaire** : Settings → Public details → mettre
   `MIIAM`. Un relevé illisible, c'est un litige ; un litige coûte 15 € et abîme
   le compte, là où une résiliation coûte zéro.

5. **Le webhook** : Developers → Webhooks → `https://miiam.fr/api/stripe-webhook`,
   avec ces quatre événements :
   `checkout.session.completed`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.payment_failed`.
   Copier le secret `whsec_…`.

5 bis. **L'espace client** se configure tout seul au premier usage (voir STRIPE.md).

5 ter. **La migration 0005** (statut d'abonnement et concours) s'applique d'elle-même
   au premier appel qui en a besoin (`src/lib/schema.ts`). La lancer à la main reste
   propre et sans effet de bord : `DATABASE_URL="…" npm run migrate`.

6. Compléter les variables sur Vercel, puis **passer `NEXT_PUBLIC_PAYWALL_MOCK` à `0`** :

```
STRIPE_SECRET_KEY=sk_live_…
STRIPE_WEBHOOK_SECRET=whsec_…
STRIPE_PRICE_ANNUEL=price_…
STRIPE_PRICE_MENSUEL=price_…
STRIPE_PRICE_VIE=price_…
NEXT_PUBLIC_PAYWALL_MOCK=0
```

7. Redéployer, puis **faire un vrai paiement à 39 €** avec sa propre carte, vérifier
   l'arrivée dans la table `users`, et se rembourser. C'est le seul test qui compte.

   Ce que ce test valide, et qu'aucun autre ne valide : au retour de Stripe, le
   menu interroge `/api/session` pour vérifier la session auprès de Stripe et
   ouvrir l'accès dans CE navigateur. Le webhook confirme le paiement côté
   serveur quelques secondes plus tard, mais il ne peut pas toucher le navigateur
   de la personne — sans cette vérification au retour, quelqu'un paie et reste
   devant le mur.

---

## 4. L'e-mail — la brique qui manque encore

L'écran de déverrouillage promet « un e-mail avant toute facturation ». Cette
promesse est ce qui évite les litiges, **et elle n'est pas encore tenue** : rien
n'envoie d'e-mail aujourd'hui.

Deux options, une demi-journée de travail :

- **Stripe seul, gratuit et immédiat.** Settings → Subscriptions → activer
  « Send emails about upcoming renewals » et le rappel de fin d'essai. Stripe
  envoie alors le rappel avant facturation. Ça suffit à tenir la promesse légale.
- **Un vrai canal, pour la rétention.** [Resend](https://resend.com) (3 000
  e-mails gratuits par mois) ou [Brevo](https://brevo.com), français. Nécessaire
  le jour où l'on voudra envoyer « ton menu de la semaine est prêt » le vendredi.

Tant que ce n'est pas fait, activer au minimum les rappels Stripe.

---

## 5. Suivre les chiffres

Le PRD ne demande qu'un seul indicateur, le revenu net pour 1000 vues, mais il ne
se lit que si l'on sait où les gens s'arrêtent. Tout est déjà en base :

```sql
select * from tunnel_du_jour;
```

| Ratio à surveiller | Cible |
| --- | --- |
| visiteurs pour 1000 vues | > 5 |
| questionnaires terminés / visiteurs | > 50 % |
| mur atteint / questionnaires | > 60 % |
| payeurs / mur atteint | > 3 % |

Par clippeur, pour savoir qui payer :

```sql
select source,
       count(*) filter (where etape = 'visite')   as visites,
       count(*) filter (where etape = 'essai')    as essais,
       count(*) filter (where etape = 'paiement') as paiements
from evenements
where source is not null
group by source
order by paiements desc;
```

Le lien à donner à chaque créateur : `https://miiam.fr/?s=son-identifiant`.
Un lien par créateur, sans exception — c'est ce qui permet de payer au bon RPM.

---

## 6. Le trou connu : se reconnecter

Aujourd'hui l'accès vit dans le navigateur. Quelqu'un qui vide son navigateur,
change de téléphone ou passe en navigation privée **perd l'accès qu'il a payé**,
et n'a aucun moyen de le retrouver.

Ce n'est pas gênant le premier jour — tout le trafic est neuf — mais ça le devient
dès la deuxième semaine, et c'est une demande de remboursement à chaque fois.

La réparation demande le canal e-mail de l'étape 4 : la personne saisit son
adresse, on lui envoie un lien de connexion, ce lien pose le cookie d'accès.
Une demi-journée une fois Resend ou Brevo branché. **À faire avant de payer des
clippeurs**, pas avant d'ouvrir.

---

## 7. Avant d'ouvrir les vannes

- [ ] Un menu généré, de bout en bout, sur un vrai téléphone
- [ ] Un paiement réel encaissé puis remboursé
- [ ] Une résiliation testée, et **effective en un clic** — la promesse est écrite
      sur trois écrans, elle doit être vraie
- [ ] `select * from tunnel_du_jour` renvoie des nombres non nuls
- [ ] Les rappels d'e-mail Stripe activés (étape 4)
- [ ] Mentions légales et CGV en ligne : obligatoires pour vendre à des
      consommateurs français, et Stripe peut les réclamer

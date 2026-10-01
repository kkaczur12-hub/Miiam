# Ce qu'il faut créer sur Stripe

Le prompt à recopier est ci-dessous, dans le bloc. Il est écrit pour être donné tel quel
à une IA ayant accès au tableau de bord ou à l'API Stripe — ou suivi à la main, il se lit
aussi bien.

Les valeurs ne sont pas au choix : elles sont dictées par
`src/app/api/checkout/route.ts` et `src/app/api/stripe-webhook/route.ts`. Si tu changes
un montant ou un mode, il faut changer le code avec.

---

## Le prompt

```
Tu configures Stripe pour Miiam, un générateur de menus de la semaine en France,
vendu par abonnement à des particuliers. Tout est en euros, le public est français,
et les prix affichés sur le site sont ceux que le client paie, taxes comprises.

Crée exactement ce qui suit, puis renvoie-moi les cinq valeurs demandées à la fin.

═══════════════════════════════════════════════════════════════════════
0. RÉGLAGES DU COMPTE — à faire AVANT les produits
═══════════════════════════════════════════════════════════════════════

a) Informations publiques de l'entreprise
   - Nom public affiché au client : Miiam
   - Libellé sur le relevé bancaire : MIIAM
     C'est important et ce n'est pas cosmétique : un relevé où figure un nom de
     société inconnu produit des contestations bancaires. Une contestation coûte
     15 € et abîme le compte ; une résiliation coûte zéro.

b) Active Stripe Tax et renseigne l'adresse d'origine de l'entreprise.
   L'application crée ses sessions avec automatic_tax activé : sans adresse
   d'origine, Stripe refuse la session et le paiement ne démarre pas.

c) Active Apple Pay et Google Pay dans les moyens de paiement.
   Aucune vérification de domaine n'est nécessaire : l'application utilise la page
   Checkout hébergée par Stripe, qui s'en charge. Ne saute pas cette étape — la
   moitié des gens arrivent de TikTok et n'ont aucune envie de taper un numéro de
   carte à seize chiffres.

d) Active les codes promotionnels. L'application envoie
   allow_promotion_codes: true, donc le champ apparaîtra sur la page de paiement.

═══════════════════════════════════════════════════════════════════════
1. PRODUIT « Miiam » — l'abonnement, avec DEUX tarifs
═══════════════════════════════════════════════════════════════════════

Nom : Miiam

Description (à recopier telle quelle) :
   Ton menu de la semaine et ta liste de courses, avec le prix des courses connu
   avant d'aller au magasin. Cinq jours de repas du lundi au vendredi, adaptés à
   ton budget, à ton matériel de cuisine et à ton régime. Liste de courses triée
   par rayon, et le même panier comparé dans neuf enseignes.

Deux tarifs récurrents sur ce produit :

  TARIF A — annuel
    Montant           39,00 EUR
    Récurrence        tous les 12 mois
    Comportement TVA  INCLUSE dans le prix
    Description       Formule annuelle

  TARIF B — mensuel
    Montant            4,99 EUR
    Récurrence        tous les mois
    Comportement TVA  INCLUSE dans le prix
    Description       Formule mensuelle

═══════════════════════════════════════════════════════════════════════
2. PRODUIT « Miiam à vie » — un seul tarif, paiement unique
═══════════════════════════════════════════════════════════════════════

Nom : Miiam à vie

Description (à recopier telle quelle) :
   Accès à Miiam sans abonnement et sans échéance. Un seul paiement, puis le
   générateur de menus, les fiches recette et les listes de courses restent
   accessibles.

  TARIF C — à vie
    Montant           79,00 EUR
    Type              paiement unique (PAS un abonnement)
    Comportement TVA  INCLUSE dans le prix
    Description       Paiement unique

═══════════════════════════════════════════════════════════════════════
3. TROIS ERREURS À NE PAS COMMETTRE
═══════════════════════════════════════════════════════════════════════

a) LA TVA DOIT ÊTRE « INCLUSE », JAMAIS « EN SUPPLÉMENT ».
   C'est le piège le plus coûteux. L'application active le calcul automatique de
   la taxe. Avec un tarif en « TVA en supplément », Stripe ajoute 20 % par-dessus
   et le client paie 46,80 € alors que chaque écran du site lui a annoncé 39 €.
   La promesse du produit est un prix : l'afficher puis en débiter un autre est
   exactement ce qu'il ne faut pas faire.

b) NE METS AUCUNE PÉRIODE D'ESSAI SUR LES TARIFS.
   L'essai de 3 jours est appliqué par l'application au moment de créer la
   session de paiement, et seulement si la personne n'en a pas déjà consommé un.
   Un essai posé sur le tarif s'appliquerait à tout le monde, y compris à
   quelqu'un qui revient — et il redonnerait trois jours gratuits à chaque
   passage.

c) LE TARIF « À VIE » EST UN PAIEMENT UNIQUE, PAS UN ABONNEMENT.
   L'application l'appelle en mode paiement. Créé comme abonnement, la session
   échoue.

═══════════════════════════════════════════════════════════════════════
4. WEBHOOK
═══════════════════════════════════════════════════════════════════════

Crée un point de terminaison :

  URL      https://LE-DOMAINE/api/stripe-webhook
           (remplace LE-DOMAINE ; en attendant le nom de domaine définitif,
            utilise miiam-gamma.vercel.app)

  Version d'API : la version par défaut du compte.

  Écoute EXACTEMENT ces quatre événements, et aucun autre — l'application
  n'en traite pas d'autres, et les surplus ne feraient que du bruit :

    checkout.session.completed
    customer.subscription.updated
    customer.subscription.deleted
    invoice.payment_failed

═══════════════════════════════════════════════════════════════════════
4 bis. ESPACE CLIENT (Customer portal) — c'est lui qui résilie
═══════════════════════════════════════════════════════════════════════

Settings → Billing → Customer portal. Active-le et autorise :
  - « Cancel subscriptions », à la fin de la période en cours ;
  - « Update payment methods » ;
  - « Invoice history ».
Le bouton « Gérer ou résilier mon abonnement » de l'écran Compte ouvre ce portail
(route /api/portail). Sans cette activation, il répond une erreur et personne ne
peut résilier en ligne — ce que la loi impose depuis 2022.

═══════════════════════════════════════════════════════════════════════
5. CE QUE TU ME RENVOIES
═══════════════════════════════════════════════════════════════════════

Cinq valeurs, chacune sur sa ligne, sans rien d'autre :

  STRIPE_SECRET_KEY        = sk_live_…   (clé secrète, mode réel)
  STRIPE_PRICE_ANNUEL      = price_…     (le TARIF A, 39 €/an)
  STRIPE_PRICE_MENSUEL     = price_…     (le TARIF B, 4,99 €/mois)
  STRIPE_PRICE_VIE         = price_…     (le TARIF C, 79 € une fois)
  STRIPE_WEBHOOK_SECRET    = whsec_…     (le secret de signature du webhook)

Je n'ai pas besoin de la clé publiable : le paiement se fait par redirection vers
la page hébergée par Stripe, et le code ne l'utilise jamais.

Attention : les identifiants commencent par « price_ », pas par « prod_ ». Un
identifiant de produit à la place d'un identifiant de tarif fait échouer la
session de paiement.
```

---

## Une décision qui t'appartient

Les trois tarifs sont à créer en **TVA incluse**, parce que les écrans annoncent 39 €
au client et qu'il doit payer 39 €.

La conséquence est comptable et il faut la connaître : si tu es en franchise en base de
TVA, tu encaisses bien 39 €. Le jour où tu deviens assujetti, ces mêmes 39 € deviennent
32,50 € pour toi et 6,50 € de TVA à reverser — sans que le client voie de changement.
L'alternative serait d'afficher 46,80 €, ce qui casse la promesse du produit. Le choix
est fait dans ce sens, mais c'est ta décision et elle se change.

## Après avoir reçu les cinq valeurs

Elles vont dans Vercel → Settings → Environment Variables, en Production. Les cinq
ensemble : sans les trois identifiants de tarif, le paiement reste désactivé même avec la
clé secrète — `paiementActif()` dans `src/lib/stripe.ts` exige les quatre.

Ensuite, un test de bout en bout à faire une fois en mode réel avec une vraie carte,
puis à rembourser : c'est le seul moyen de vérifier que le webhook signe correctement et
que le retour sur `/menu?paiement=ok` déverrouille. Le mode test ne prouve pas que la
clé de production fonctionne.

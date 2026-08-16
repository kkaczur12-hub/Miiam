# PRD — Générateur de menus de la semaine

**Nom de code : MIAM** Version 1.1 — 16 août 2026 Objectif : en ligne et encaissant dans 7 jours.

---

## Pour le design s'inspiré de : [https://www.tryromi.com/ ](https://www.tryromi.com/)  
  
N'hésite pas à utilisé le skill suivant : [https://ui-ux-pro-max-skill.nextlevelbuilder.io/](https://ui-ux-pro-max-skill.nextlevelbuilder.io/)

hésite pas à générer logo + favicon avec fal ai aussi pour la marque. Pro et qui donne envie. aiNSI QUE des illsutration etc.. gpt image 2 pour le modèle avec [fal.ai](http://fal.ai) en mode medium. Pour les images de recette, faut en low. 

1. La décision produit

Une web app qui donne à n'importe qui son menu de la semaine en 30 secondes, avec le coût affiché en gros, les photos des plats, les macros exactes et la liste de courses triée par rayon. Ultra optimisé sur mobile. 

**La promesse, c'est l'argent, pas le menu.** Le crochet n'est pas "je ne sais pas quoi manger", c'est **"je mange bien toute la semaine pour 12 €"**. C'est ce chiffre qui fait la vidéo, qui fait le commentaire, qui fait le partage. Le menu est le moyen, le budget est le message.

**Cible v1 :** grand public français, 18-35 ans, plutôt serré sur les fins de mois. Un objectif sportif est proposé dans le questionnaire, ce qui capte le public muscu sans réduire le marché.

**Les trois règles qui priment sur tout le reste :**

1. **Simplicité absolue.** Aucun champ à taper à part l'e-mail. Une seule question par écran. Rien à lire, tout à toucher du doigt.
2. **Le budget d'abord.** Le prix apparaît sur le résultat, sur chaque plat, sur la liste. C'est le fil rouge de tout le produit.
3. **Le résultat en moins de 60 secondes** entre le clic depuis TikTok et l'écran final.

**Les trois repas, mais pas de la même façon.** Le produit couvre le petit-déjeuner, le déjeuner et le dîner. C'est indispensable pour deux raisons : la promesse budget ne tient que si elle couvre la semaine entière, et les macros n'ont de sens que sur la journée complète. Mais chaque repas suit une logique différente, détaillée en section 4.2.

**Ce qu'on ne fait pas en v1 :** pas de suivi de poids, pas de scan de code-barres, pas d'appli mobile, pas de prix magasin en direct, pas de goûter ni de collation.

---

## 2. Le parcours utilisateur

### Écran 1 — La page d'accueil EST le choix du magasin

Pas de page de présentation. Pas de menu de navigation. Pas de section "à propos". Le visiteur arrive de TikTok et il touche un logo dans la seconde.

> **Où fais-tu tes courses ?** On adapte les recettes et les prix à ton magasin.

Une grille de logos, trois par ligne : **Lidl, Carrefour, [E.Leclerc](http://E.Leclerc), Auchan, Intermarché, Aldi, Super U, Grand Frais, Franprix.**

C'est le meilleur premier écran possible, pour trois raisons. Il ne demande aucun effort mental. Il donne immédiatement le sentiment que le produit connaît sa vie réelle. Et il engage : une fois qu'on a touché son magasin, on finit le questionnaire.

Sous la grille, une seule ligne discrète : *"Tu pourras changer à tout moment."*

### Écran 2 à 8 — Le questionnaire

Sept questions, une par écran, une barre de progression fine en haut, un gros bouton en bas. Zéro clavier. Objectif : moins de 40 secondes.

1. **Quels repas veux-tu ?** → trois grands interrupteurs : Petit-déjeuner / Déjeuner / Dîner, **les trois activés par défaut**
2. **Vous êtes combien ?** → un compteur avec un moins et un plus, gros chiffre au centre
3. **Quel est ton budget ?** → un curseur de 30 € à 150 € par semaine et par personne, le montant affiché en très gros, avec la mention *"Jusqu'à 25 % d'économies"*
4. **Qu'est-ce que tu as pour cuisiner ?** → Plaque / Four / Micro-ondes / Air fryer / Mijoteuse *(choix multiple, Plaque et Four cochés par défaut)*, avec le bloc rassurant *"On ne te proposera que des recettes faisables chez toi."*
5. **Ton objectif ?** → Manger mieux / Perdre du gras / Prendre du muscle / Petit budget
6. **Régime ou allergies ?** → Aucun / Végétarien / Pescétarien / Sans gluten / Sans lactose *(choix multiple)*
7. **Quelle ambiance ?** → Healthy / Rapide / Riche en protéines / Gourmand / En famille / Saveurs du monde *(jusqu'à 3, et un bouton "peu importe")*

La question de l'équipement n'est pas une préférence, c'est une contrainte physique. Elle doit être posée avant le premier menu, sinon la personne reçoit trois plats au four alors qu'elle n'a qu'une plaque, et le produit a l'air cassé dès la première seconde. Sur une cible étudiante en studio, c'est le cas le plus fréquent, pas le cas limite.

**Aucun champ à remplir, aucun compte à créer avant le résultat.** Pas d'e-mail demandé, pas de mot de passe. La personne va directement du dernier écran à son menu.

Le compte se crée au moment du paiement, et c'est Stripe qui récupère l'adresse e-mail au passage. Tu l'as donc quand même, sans jamais l'avoir demandée. Avant le paiement, le menu est simplement conservé dans le navigateur.

**Ce qu'on repousse volontairement après le résultat :** les ingrédients détestés. C'est une contrainte molle, elle demande une longue liste et un champ de recherche, et elle fait abandonner. Elle devient un réglage accessible depuis le bouton "Changer" sur un plat, une fois que la personne a déjà vu ce qu'elle gagne.

### Écran 9 — La génération

Trois étapes qui se cochent l'une après l'autre, quatre secondes en tout :

- ✅ Analyse de ton budget
- ⏳ Création de ton plan de repas
- ⏸ Génération de ta liste de courses

C'est faux, la requête prend 80 millisecondes. Mais l'attente visible augmente fortement la valeur perçue du résultat. Ne saute pas cette étape.

### Écran 10 — Le résultat, entièrement gratuit

**Le prix en premier, les plats ensuite.** En haut de l'écran, avant tout le reste :

> **43,80 €** pour ta semaine ✅ 21 recettes · 4 vraies sessions de cuisine · Prévu pour Lidl · 34 articles

Puis les sept jours, l'un sous l'autre. Chaque jour est une carte avec ses trois repas empilés : petit-déjeuner, déjeuner, dîner, chacun avec sa photo, son titre, ses étiquettes, le temps et **son prix par personne**. En bas de chaque jour, le total de calories et de protéines de la journée. C'est ce total qui rend ton produit crédible sur la muscu.

**Tu montres tout.** Pas de flou, pas de photo cachée. Sur du trafic froid, montrer le résultat complet avant de demander l'argent double le taux de paiement.

Sur chaque plat, un bouton **"Changer"** qui le remplace par un autre du même profil. C'est gratuit à construire puisque la bibliothèque est déjà là, et ça donne le sentiment de contrôle qui fait rester.

### Écran 11 — La fiche recette

Photo en haut, titre, étiquettes, puis un bloc de six chiffres qui doit se lire d'un coup d'œil :


| Protéines    | Glucides      | Lipides   |
| ------------ | ------------- | --------- |
| **Calories** | **€ / pers.** | **Temps** |


En dessous, les allergènes, les ingrédients avec les quantités, puis la préparation en 5 ou 6 étapes numérotées. **Écris les étapes comme si tu parlais à quelqu'un qui cuisine mal**, avec les petites explications qui rassurent : pourquoi on ne touche pas le poulet pendant 4 minutes, comment savoir que c'est cuit. C'est ce qui fait la différence entre une recette et un vrai coup de main.

### Écran 12 — Le mur de paiement

Il se déclenche sur trois actions, pas avant :

- cliquer sur **"Voir la liste de courses"**
- cliquer sur **"Voir les étapes de la recette"**
- cliquer sur **"Générer la semaine suivante"**

Le message parle d'argent, comme le reste du produit :

> **Ta liste de courses est prête.** 28 produits, triés par rayon, pour 12,40 € chez Lidl. Débloque-la et reçois un nouveau menu chaque vendredi.

**Ton écran de paiement**

> **Tu économises environ 40 € par mois sur tes courses.**
>
> ⭐ **LE PLUS CHOISI**
>
> ### 0,75 € par semaine
>
> Facturé 39 € par an · Résiliable en un clic [ Continuer ]
>
> ### 2,30 € par semaine
>
> Facturé 9,99 € par mois · Résiliable en un clic [ Continuer ]
>
> Payer une fois, 79 € à vie

Le gros chiffre est le prix par semaine, la ligne du dessous donne le vrai montant. Elle doit être lisible, pas grise sur crème en corps 9. Tu gardes tout l'effet psychologique — 0,75 € c'est le prix de rien — et tu ne prends aucun risque.

Un dernier point : mets "résiliable en un clic" et tiens la promesse. C'est ce qui transforme un futur litige bancaire en simple résiliation. Un client qui résilie te coûte zéro ; un client qui conteste te coûte 15 € et abîme ton compte.

Sous les boutons, en petit : "Résiliation en un clic, à tout moment." Cette phrase te fait gagner de l'argent : elle rassure à l'achat et elle réduit les litiges bancaires, qui sont le principal coût caché du paiement sur le web.

**Apple Pay et Google Pay activés dès le premier écran de paiement.** C'est non négociable. Sans ça tu demandes un numéro de carte à quelqu'un qui scrollait TikTok il y a quarante secondes, et tu perds la moitié des gens.

---

## 2 bis. L'identité visuelle et les règles de simplicité

### La direction artistique

Une ligne unique, calme, qui donne confiance et qui se reconnaît en une image sur TikTok.


|                        |                                                                           |
| ---------------------- | ------------------------------------------------------------------------- |
| **Fond**               | Crème chaud, jamais blanc pur                                             |
| **Couleur principale** | Un vert profond, presque sapin                                            |
| **Accent**             | Un seul, un vert clair très pâle pour les blocs d'information             |
| **Titres**             | Une serif à fort contraste, gros, qui pose le ton                         |
| **Textes**             | Une sans-serif neutre, lisible, taille généreuse                          |
| **Cartes**             | Blanches, coins très arrondis, ombre très douce                           |
| **Boutons**            | Pleine largeur, en bas de l'écran, hauteur confortable                    |
| **Icônes**             | Trait fin, jamais pleines                                                 |
| **Ingrédients**        | Des emojis, pas des illustrations. C'est chaleureux, universel et gratuit |
| **Photos**             | Format vertical, coins arrondis, une seule ligne visuelle pour les 500    |


Les logos des enseignes gardent leurs vraies couleurs sur une carte blanche. C'est le seul endroit où la palette est brisée, et c'est voulu : ce sont les repères de la vraie vie.

Prends cette direction comme un cadre, pas comme un modèle à décalquer. Ta propre marque, ton propre nom, ta propre serif. Copier trait pour trait un concurrent, c'est se rendre remplaçable dès le premier jour.

### Les règles de simplicité, non négociables

- **une seule question par écran**, jamais deux
- **aucun clavier** en dehors de l'e-mail
- **le bouton toujours en bas**, atteignable au pouce, jamais en haut
- **une barre de progression** visible en permanence pendant le questionnaire
- **aucun menu de navigation** avant le résultat
- **aucun paragraphe** de plus de deux lignes
- **un bloc rassurant** sous chaque question difficile ("Toujours respecté", "Tu pourras changer", "Jusqu'à 25 % d'économies")
- si un écran a besoin d'être expliqué, **il est raté**

Après le résultat, une barre du bas avec quatre entrées et pas une de plus : **Plan · Préférences · Favoris · Compte**.

---

## 3. Le moteur

### 3.1 Principe : rien n'est généré en direct

Aucun appel à un modèle IA en production. Tout est produit une fois, à l'avance, relu, et stocké. Générer un menu, c'est une requête en base.

Conséquence : coût par utilisateur proche de zéro, réponse instantanée, qualité contrôlée. C'est ce qui te permet d'encaisser des dizaines de milliers de visiteurs venus de TikTok sans que ta facture explose.

### 3.2 Modèle de données

```
ingredients
  id, nom, nom_pluriel, rayon, unite_achat, prix_kg,
  ciqual_code, kcal_100g, proteines_100g, glucides_100g, lipides_100g,
  allergenes[]

recipes
  id, titre, slug, temps_prep_min, temps_cuisson_min,
  portions_base, materiel[], tags[], regime[], allergenes[],
  kcal_portion, proteines_portion, glucides_portion, lipides_portion,
  cout_portion, image_url, etapes (jsonb), astuce

recipe_ingredients
  recipe_id, ingredient_id, quantite_g, mention_libre

profiles
  user_id, objectif, foyer, regime, allergies[],
  temps_max, budget, kcal_cible, proteines_cible

menus
  id, user_id, semaine, recipe_ids[], cout_total, cree_le

shopping_lists
  menu_id, lignes (jsonb : ingredient, quantite_totale, rayon, coche)

```

### 3.3 L'algorithme de sélection

Pas d'IA, une centaine de lignes de code.

**Étape 1 — Filtres durs.** On élimine tout ce qui ne respecte pas le régime, les allergies et **l'équipement disponible**. Une recette n'est retenue que si tout son matériel est présent chez l'utilisateur. Il doit rester au moins 60 dîners après filtrage, sinon la bibliothèque est trop petite pour ce profil.

**Étape 2 — Cible calorique.** Formule de Mifflin-St Jeor pour le métabolisme de base, multiplié par le niveau d'activité, puis ajusté selon l'objectif : moins 20 % pour la perte de gras, plus 10 % pour la prise de muscle.

La journée se répartit ainsi : **25 % au petit-déjeuner, 35 % au déjeuner, 40 % au dîner.** Si l'utilisateur a désactivé un repas, on redistribue sur les autres.

**Étape 3 — Score.** Chaque recette reçoit une note :

```
score = 100
      - |kcal_recette - kcal_cible_diner| / 10
      + (proteines_portion * 0.5 si objectif = muscle)
      - (cout_portion * 3 si budget = serré)

```

**Étape 4 — Variété.** On tire les sept dîners les mieux notés, avec deux règles : jamais la même protéine principale deux soirs de suite, et jamais plus de deux fois la même protéine dans la semaine. Sinon tu sors sept poulets-riz et l'utilisateur part.

**Étape 5 — Les déjeuners.** Par défaut, le déjeuner du jour J est le dîner du jour J-1, cuisiné en double. Le lundi midi et les jours où l'utilisateur a coché "je ne veux pas de restes" prennent une boîte froide de la petite bibliothèque.

**Étape 6 — Les petits-déjeuners.** On tire deux ou trois options qui rentrent dans la cible, et on les alterne sur la semaine. Jamais sept petits-déjeuners différents.

**Étape 7 — Ajustement des quantités.** On multiplie par le nombre de personnes, puis **par deux pour les dîners qui servent aussi de déjeuner le lendemain.** C'est ce doublement qui fait tomber le coût total et le temps de cuisine.

### 3.4 La liste de courses

On additionne les ingrédients des sept recettes, on regroupe les doublons, on arrondit au format d'achat réel (on n'écrit pas "3 œufs et demi"), et on trie par rayon dans l'ordre de circulation d'un supermarché :

`Fruits et légumes → Boucherie → Poissonnerie → Crèmerie → Épicerie salée → Épicerie sucrée → Surgelés → Boissons`

Chaque ligne porte l'emoji de l'ingrédient, la quantité, et **le nom de la recette d'origine en petit**. Ça évite la question "c'est pour quoi, ces 150 g d'épinards ?" et ça permet d'enlever une ligne quand on a déjà l'ingrédient chez soi.

Chaque ligne est cochable, l'état est sauvegardé. C'est la fonction que les gens utilisent réellement au magasin, elle doit marcher au doigt sur mobile, avec de grosses zones de clic.

En bas, fixé à l'écran, le bloc qui compte :

> **Reste à acheter ≈ 9 - 12 €** Tes 7 dîners, hors ce que tu as déjà dans tes placards.

Et un bouton **"Partager la liste"**. C'est ta boucle virale gratuite : la liste part dans une conversation à deux, avec ton nom dessus.

---

## 4. Construire la bibliothèque

### 4.1 Les ingrédients (à faire en premier, soir 1)

Une table de 200 ingrédients de base. Pour chacun :

- les valeurs nutritionnelles reprises de la **table CIQUAL de l'ANSES** (gratuite, officielle, téléchargeable). C'est ce qui rend tes macros justes là où tes concurrents inventent.
- un **prix moyen au kilo**, que tu saisis à la main et que tu mets à jour une fois par mois. 200 lignes, deux heures de travail.
- le rayon correspondant.

Tu ne fais **pas** de prix magasin en direct. Tu affiches "ce menu coûte environ 42 € pour deux personnes". C'est ce que les gens veulent savoir, et ça marche partout en France sans dépendre de personne. Open Food Facts et Open Prices te serviront plus tard si tu veux affiner.

### 4.2 Les recettes (soir 2) — trois repas, trois logiques

L'erreur serait de générer 21 recettes différentes par semaine. Personne ne vit comme ça, et ça ruinerait ta promesse budget : plus tu as de recettes distinctes, plus tu achètes d'ingrédients différents, plus la note monte.

**Le petit-déjeuner — 40 recettes, et on répète.** Dans la vraie vie, les gens mangent trois ou quatre petits-déjeuners en rotation. Tu en proposes deux ou trois sur la semaine, répétés. C'est réaliste, c'est économique, et ça te coûte une toute petite bibliothèque.

**Le déjeuner — les restes du dîner de la veille.** C'est le cœur du système, et c'est ce qui rend le produit vraiment différent. On cuisine le dîner en double, la moitié part en boîte pour le lendemain midi. Ça divise le temps de cuisine par deux, ça réduit fortement la note, et ça règle le gaspillage. Tu ajoutes juste **60 recettes de boîte froide** (salades composées, wraps, bowls) pour les jours où on ne veut pas de restes.

**Le dîner — 400 recettes.** La grosse bibliothèque, celle qui porte la variété.

Total : **500 recettes, 500 photos, environ 2,70 $ d'images.** Voir le détail en 4.3.

**Les quotas par équipement, à respecter pendant la génération.** C'est le piège le plus vicieux du produit : si quelqu'un coche seulement "plaque" et qu'il ne reste que douze recettes possibles, il reçoit le même menu toutes les semaines et il résilie. Sur les 400 dîners, impose donc :


| Équipement requis                 | Part minimum                |
| --------------------------------- | --------------------------- |
| Plaque seule (poêle ou casserole) | **50 %**, soit 200 recettes |
| Four                              | 25 %                        |
| Micro-ondes seul                  | 10 %                        |
| Air fryer                         | 10 %                        |
| Mijoteuse                         | 5 %                         |


La règle des 50 % à la plaque seule n'est pas un détail de confort. C'est l'équipement que tout le monde a, y compris dans une chambre étudiante, et c'est ce qui garantit qu'aucun profil ne se retrouve avec une bibliothèque vide. Génère ces lots en premier.

Le résultat est un argument de vente en soi : *"21 repas, 4 sessions de cuisine, 44 € la semaine."* C'est exactement le genre de phrase qui fait une bonne accroche TikTok.

Génération par lots de 20 pour garder la qualité. Prompt de base pour les dîners, à adapter pour les deux autres :

> Tu es chef et diététicien. Génère 20 recettes de dîner françaises, simples, réalisables en semaine par quelqu'un qui cuisine mal.
>
> Contraintes :
>
> - 4 ingrédients principaux maximum, tous trouvables dans un supermarché français ordinaire
> - moins de 30 minutes au total
> - uniquement une poêle, une casserole ou un four
> - quantités en grammes précis, pour 2 personnes
> - aucune épice ou produit rare
>
> Pour chaque recette, renvoie du JSON strict avec : titre (court, appétissant, sans adjectif marketing), temps_prep_min, temps_cuisson_min, materiel, ingredients (nom, quantite_g), etapes (4 à 6 étapes, une phrase chacune, à l'impératif), astuce (une phrase), regime, allergenes.
>
> Contexte de ce lot : [poulet / poisson / végétarien / pâtes / four / wok / rapide 15 min ...] Ne répète aucune recette déjà produite dans cette liste : [titres déjà générés]

**Ensuite, tu ne fais pas confiance au modèle pour les macros.** Tu calcules les calories et les macros toi-même, en code, en croisant les quantités avec ta table CIQUAL. C'est le cœur de ta crédibilité.

**Relis les 500 titres à la main.** Ça prend une heure, et ça élimine les doublons et les absurdités. C'est la seule étape manuelle non négociable.

### 4.3 Les photos (soir 3)

Une image par recette. Le plus important n'est pas la beauté de chaque photo, c'est que **les 500 se ressemblent**, parce qu'elles vont composer ta grille TikTok et ton site. Une seule ligne visuelle.

**Le coût, mesuré en conditions réelles.**


|                       |                                                 |
| --------------------- | ----------------------------------------------- |
| Modèle                | GPT Image 2, via [fal.ai](http://fal.ai)        |
| Qualité               | **Basse** — testée et validée, le rendu est bon |
| Coût par image        | **0,0054 $**                                    |
| 500 images            | **2,70 $**                                      |
| Avec 20 % de relances | **environ 3,25 $**                              |


La qualité basse suffit largement. Le budget images de tout le projet tient dans le prix d'un café.

Prompt fixe, seul le plat change :

> Photographie culinaire d'un(e) [PLAT], vue de trois quarts en légère plongée, dans une assiette blanche unie en céramique mate, posée sur un plan de travail en bois clair. Lumière naturelle douce venant de la gauche, ombres douces. Faible profondeur de champ, arrière-plan flou et vide. Portion réaliste de repas maison, pas un dressage de restaurant. Aucun autre objet dans le cadre, pas de tasse, pas de verre, pas de couverts, pas de mains, pas de texte, pas de logo.

Règles :

- **un seul décor et une seule assiette** pour les 500 photos
- **le format vertical se règle dans le paramètre de l'appel, pas dans le prompt.** Mets `aspect_ratio` à 3:4 dans le code, sinon fal renvoie du paysage et tu recadres 500 images à la main
- **jamais de coupe, jamais de section, l'objet entier.** Un wrap coupé en deux, un sandwich ouvert, une salade pleine de petits morceaux : c'est là que la qualité basse craque et que la garniture devient une bouillie. Le même wrap photographié entier et doré passe très bien. Tu supprimes la difficulté au lieu de la payer
- si une photo est ratée, tu la relances, ne t'acharne pas à corriger le prompt

Stocke tout sur un CDN, ne sers jamais une image depuis l'API.

### 4.4 Faire tourner la génération avec un agent et [fal.ai](http://fal.ai)

La génération est pilotée par Claude, connecté à [fal.ai](http://fal.ai). Quatre règles, et la première est de loin la plus importante.

**1. L'agent écrit le script, il ne génère pas à la main.** Il ne doit jamais enchaîner 500 appels lui-même, un par un, dans la conversation. Il écrit un script, il le lance, il lit le résumé de sortie. Sinon il perd le fil au bout de quelques dizaines d'images, il oublie où il en était, et tu te retrouves avec des doublons et des trous.

**2. Le script doit pouvoir être relancé sans dégât.** Il ne traite que les recettes dont `image_url` est vide, donc s'il plante à la 340e, tu relances et il reprend à 341 sans repayer les 340 premières. À écrire dès la première ligne, pas après le premier plantage.

**3. [fal.ai](http://fal.ai) renvoie une adresse temporaire, il faut la rapatrier.** Le lien fourni expire. Le script doit **télécharger l'image et la réenvoyer sur ton stockage à toi**, sous le nom `plats/{recipe_id}.jpg`, avant d'écrire l'URL en base. Sinon tes photos disparaîtront toutes seules dans quelques semaines.

**4. Un seul modèle pour les 500.** Si tu changes de modèle au milieu du lot, tes photos ne forment plus une ligne visuelle et ta grille TikTok devient bancale. Fixe le modèle, fixe la graine si elle est disponible, et ne touche plus au gabarit de prompt : seul le nom du plat change.

**Le suivi.** Une colonne `image_statut` avec `attente`, `ok` ou `echec`, et une colonne `image_erreur` pour le message. À la fin, tu filtres sur `echec`, tu relances, puis tu regardes les survivantes à la main. Cinq appels en parallèle, pas plus : au-delà tu te fais limiter et la moitié échoue.

Même logique exactement pour les 500 recettes elles-mêmes : un script, relançable, qui écrit en base au fur et à mesure.

---

## 5. La technique


| Bloc                | Choix                                                  | Pourquoi                                                     |
| ------------------- | ------------------------------------------------------ | ------------------------------------------------------------ |
| Site                | Next.js sur Vercel                                     | Rapide à sortir, gratuit au début                            |
| Base                | Supabase (Postgres)                                    | Auth, base et stockage d'un coup                             |
| Paiement            | Stripe Checkout                                        | Apple Pay et Google Pay en une ligne                         |
| Notifications       | Web Push, via le service worker                        | Remplace l'e-mail, aucun outil externe                       |
| Génération d'images | GPT Image 2 via [fal.ai](http://fal.ai), qualité basse | 0,0054 $ l'image, un seul modèle pour les 500                |
| Stockage images     | Supabase Storage ou Cloudflare R2                      | 500 fichiers, quelques centimes. Ne jamais servir depuis fal |
| Suivi               | Un tableau maison dans Supabase                        | Tu as besoin d'un seul chiffre, voir section 8               |


Le domaine doit être **très court et facile à taper**. La moitié des gens venus de TikTok ne cliquent pas le lien en bio, ils tapent le nom. Vérifie la disponibilité ce soir avant tout le reste.

---

## 6. La rétention

C'est la faiblesse du web par rapport à une app native, et Munchio est retombé à zéro faute d'y avoir pensé. On ne demande pas d'e-mail dans le tunnel, donc le canal de retour passe entièrement par le navigateur.

**L'ajout à l'écran d'accueil, proposé juste après le premier menu.** Jamais avant. Le message est direct : "Ajoute Miam à ton écran d'accueil pour retrouver ta liste au magasin." L'argument est vrai et immédiat, c'est pour ça qu'il fonctionne.

C'est l'étape qui débloque tout le reste : une fois le site posé sur l'écran d'accueil, tu as une icône **et** le droit d'envoyer des notifications. Sur Android ça marche directement ; sur iPhone il faut passer par l'écran d'accueil, d'où l'importance de cette demande.

**Deux notifications par semaine, pas plus.**

- **Vendredi 18 h** : "Ton menu de la semaine est prêt. 21 repas, 43 €."
- **Samedi 10 h** : "Ta liste de courses t'attend, 34 articles chez Lidl."

**Pas d'e-mail, ni au lancement ni après.** Tout vit dans le compte du client et dans les notifications du navigateur. Pas d'outil d'envoi à brancher, pas de gestion de désabonnement, pas de délivrabilité à surveiller. C'est une brique en moins à construire et à maintenir.

**Le chiffre à surveiller pour savoir si ça tient :** la part des payants qui reviennent générer un menu en semaine 2. En dessous de 40 %, la rétention est le problème numéro un et rien d'autre ne compte.

---

## 7. Le programme clippeurs

### Grille de rémunération

Payée **uniquement sur les vues françaises**, calculées d'après les statistiques d'audience du créateur. C'est le point le plus important du contrat : ton produit ne sert à rien hors de France, tu ne dois pas payer des vues qui ne peuvent pas convertir.


| Vues de la vidéo   | Tarif pour 1000 vues FR |
| ------------------ | ----------------------- |
| moins de 50 000    | 0,25 €                  |
| 50 000 à 500 000   | 0,40 €                  |
| au-delà de 500 000 | 0,60 €                  |


Plus **20 % de commission** sur chaque abonnement venu de leur lien, à vie tant que la personne reste abonnée. Ce mélange est volontaire : le RPM les fait poster, la commission les pousse à viser le bon public plutôt que le clic facile.

### Règles

- plafond de **150 € par vidéo** au début, à relever quand tu connais tes chiffres
- plafond mensuel global, fixé à l'avance
- **un lien tracké par créateur**, sans exception
- paiement à 30 jours après vérification des vues
- vues achetées constatées : contrat rompu, rien n'est payé
- le nom du site apparaît en bas de chaque vidéo

### Le kit qu'on leur donne

Un dossier avec les 500 photos de plats, cinq accroches qui marchent, un compte gratuit à vie, et leur lien. Ils ne doivent avoir rien à créer eux-mêmes : c'est ce qui rend le RPM rentable pour eux comme pour toi.

---

## 8. Le seul chiffre à suivre

**Le revenu net pour 1000 vues.**

```
revenu net pour 1000 vues = (encaissé Stripe - remboursements) / (vues totales / 1000)

```

Tu le compares à ce que tu paies au RPM.


| Rapport           | Décision                                                          |
| ----------------- | ----------------------------------------------------------------- |
| plus de 3 fois    | Tu ouvres les vannes, tu recrutes 30 clippeurs                    |
| entre 1 et 3 fois | Le produit va, c'est le tunnel ou le prix qu'il faut retravailler |
| moins de 1 fois   | Tu arrêtes de payer et tu cherches le trou dans le tunnel         |


Les quatre chiffres intermédiaires à mesurer pour savoir où ça coince :

1. visiteurs pour 1000 vues (vise plus de 5)
2. questionnaires terminés sur visiteurs (vise plus de 50 %)
3. mur de paiement atteint sur questionnaires terminés (vise plus de 60 %)
4. payeurs sur mur de paiement atteint (vise plus de 3 %)

---

## 9. Le planning sur 7 jours

**Ce soir.** Réserver le domaine. Monter le projet Next.js, Supabase, Stripe. Écrire le schéma de base. Importer la table CIQUAL et créer les 200 ingrédients avec leurs prix.

**Jour 2.** Générer les 500 recettes par lots de 20 : 400 dîners en respectant les quotas d'équipement, 60 boîtes froides, 40 petits-déjeuners. Calculer les macros en code. Relire les titres à la main.

**Jour 3.** Générer les 500 photos en qualité basse. Les envoyer sur le stockage. Vérifier que l'ensemble est cohérent visuellement.

**Jour 4.** Le questionnaire, l'algorithme de sélection avec la logique des restes, l'écran de résultat en sept jours.

**Jour 5.** La liste de courses, le mur de paiement, Stripe, l'ajout à l'écran d'accueil et les notifications.

**Jour 6.** La page d'accueil. Poster 20 vidéos toi-même depuis ton propre compte, pour trouver les accroches qui marchent avant de payer qui que ce soit.

**Jour 7.** Recruter 5 clippeurs avec les accroches validées la veille. 500 € de budget de test. Deux semaines d'observation.

---

## 10. Les risques

**On te copie en trois jours.** C'est vrai, et c'est inévitable. Ta seule protection est d'avoir verrouillé les clippeurs en premier. Si tu en signes 40 et que tu paies vite et bien, celui qui copie n'a plus de distribution disponible. Mets ton argent là, pas dans le produit.

**Le pic puis le zéro.** C'est exactement ce qui est arrivé à Munchio. Une seule vague organique te donne un mois puis plus rien. Le RPM continu et la notification du vendredi sont ce qui transforme le pic en plateau.

**Les remboursements.** Sur du trafic impulsif venu de TikTok, ils sont élevés. La résiliation en un clic et un libellé bancaire clair sont ta meilleure défense.

**Les vues étrangères.** Vérifie l'audience de chaque créateur avant de signer. Un compte à 80 % étranger te coûtera cher pour rien.

---

## Ce qu'il faut faire dans l'heure

1. Vérifier et réserver le domaine
2. Télécharger la table CIQUAL
3. Créer le projet Supabase et poser le schéma

Le reste découle.
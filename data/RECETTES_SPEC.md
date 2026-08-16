# Spécification — recettes MIAM

Chaque lot produit **un fichier JSON strict** : un tableau d'objets, rien d'autre.
Pas de markdown, pas de commentaire, pas de clé racine, pas de texte avant ou après.

## Règle absolue : les ingrédients

Tout ingrédient référencé doit exister dans `data/ingredients-disponibles.txt`
(slug + nom + rayon, généré depuis la base). **Un slug inventé fait échouer tout le lot.**
Lis ce fichier avant d'écrire quoi que ce soit, et n'utilise que ces slugs.

Si une recette a besoin d'un ingrédient absent de la liste, **change de recette**.
La bibliothèque d'ingrédients ne bouge plus.

## Schéma d'une recette

```json
{
  "slug": "poulet-citron-pommes-de-terre",
  "titre": "Poulet au citron et pommes de terre",
  "type_repas": "diner",
  "temps_prep_min": 10,
  "temps_cuisson_min": 25,
  "portions_base": 2,
  "materiel": ["plaque"],
  "tags": ["rapide", "proteines"],
  "famille_proteine": "poulet",
  "ingredients": [
    { "slug": "blanc-de-poulet", "quantite_g": 300 },
    { "slug": "pomme-de-terre", "quantite_g": 400 },
    { "slug": "citron", "quantite_g": 60 },
    { "slug": "huile-d-olive", "quantite_g": 15 },
    { "slug": "sel", "quantite_g": 3 }
  ],
  "etapes": [
    "Coupe les pommes de terre en cubes de deux centimètres, sans les éplucher.",
    "Fais chauffer l'huile dans une grande poêle à feu moyen-vif.",
    "Pose les morceaux de poulet et ne les touche plus pendant 4 minutes : c'est ce temps sans bouger qui fait la croûte dorée.",
    "Retourne le poulet, ajoute les pommes de terre, baisse le feu et couvre 15 minutes.",
    "Presse le citron par-dessus, sale, poivre, et sers tout de suite."
  ],
  "astuce": "Si les pommes de terre accrochent, ajoute deux cuillères d'eau et remets le couvercle."
}
```

## Règles par champ

- **slug** : minuscules, sans accent, tirets, unique dans tout le projet.
- **titre** : court, appétissant, **sans adjectif marketing** (« délicieux », « savoureux »,
  « incroyable » sont interdits). Le nom que tu donnerais à un ami : « Pâtes au thon et citron ».
- **type_repas** : `diner` | `boite_froide` | `petit_dejeuner` — imposé par ton lot.
- **temps_prep_min** / **temps_cuisson_min** : entiers. **Total ≤ 30 minutes** pour les dîners
  (sauf lot mijoteuse, où la cuisson peut aller à 240). Petits-déjeuners : total ≤ 10 minutes.
- **portions_base** : toujours `2`.
- **materiel** : sous-ensemble de `plaque` `four` `micro_ondes` `air_fryer` `mijoteuse`.
  **C'est une contrainte physique, pas une préférence.** Une recette n'est proposée que si
  l'utilisateur possède TOUT le matériel listé. Donc :
  - ne liste QUE ce qui est indispensable ;
  - une recette « plaque seule » ne doit contenir que `["plaque"]`, jamais `["plaque","four"]` ;
  - une salade ou un bol sans cuisson : `materiel: []`.
- **tags** : sous-ensemble de `healthy` `rapide` `proteines` `gourmand` `famille` `monde`.
  Un à trois, honnêtes. `rapide` seulement si le total est ≤ 20 minutes.
- **famille_proteine** : `poulet` `dinde` `boeuf` `porc` `agneau` `poisson_blanc` `poisson_gras`
  `fruits_de_mer` `oeuf` `legumineuse` `fromage` `tofu`, ou `null` s'il n'y a pas de source
  de protéine dominante. **C'est ce champ qui garantit la variété de la semaine** (jamais le
  même animal deux soirs de suite) : sois précis, ne mets pas `null` par facilité.
- **ingredients** : 4 à 8 lignes, dont **4 ingrédients principaux maximum**. Le sel, le poivre,
  l'huile et les épices ne comptent pas dans ces 4 mais doivent être listés avec leur quantité
  réelle (sel 3 g, poivre 1 g, huile 15 g).
  `quantite_g` = grammes pour **2 personnes**, valeur entière, réaliste.
  Repères : 300 g de viande pour 2, 160 g de pâtes ou de riz crus pour 2, 120 g de lentilles
  sèches pour 2, 2 œufs = 120 g, 400 g de légumes pour 2.
- **etapes** : 4 à 6 étapes, une phrase chacune, **à l'impératif, en tutoyant**.
  Écris comme si tu parlais à quelqu'un qui cuisine mal : dis *pourquoi* on ne touche pas le
  poulet pendant 4 minutes, *comment* savoir que c'est cuit, à quoi ça doit ressembler.
  C'est ce qui fait la différence entre une recette et un vrai coup de main.
  Pas de renvoi à une autre recette, pas de « comme d'habitude ».
- **astuce** : une phrase, utile, concrète. Le rattrapage quand ça tourne mal, ou la variante.

## Ce qu'il ne faut jamais faire

- inventer un slug d'ingrédient
- utiliser une épice ou un produit introuvable en Lidl
- dépasser 30 minutes au total (hors mijoteuse)
- écrire une étape qui suppose un matériel absent de `materiel`
- répéter une recette déjà produite (la liste des titres déjà pris t'est donnée)
- oublier `famille_proteine` sur un plat qui a clairement une protéine dominante

Les calories, protéines, glucides, lipides et le coût **ne sont pas à fournir** :
ils sont recalculés en code à partir des quantités et de la table CIQUAL. C'est le cœur
de la crédibilité du produit, on ne fait pas confiance au modèle là-dessus.

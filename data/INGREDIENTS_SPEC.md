# Spécification — table des ingrédients MIAM

Objectif : 200 ingrédients de base couvrant la cuisine française de tous les jours,
achetables dans n'importe quel supermarché français ordinaire (Lidl, Carrefour, Leclerc…).

Chaque agent produit un fichier JSON : **un tableau d'objets**, rien d'autre (pas de markdown,
pas de commentaire, pas de clé racine). Le fichier doit être du JSON strict, parsable par `JSON.parse`.

## Schéma d'un ingrédient

```json
{
  "slug": "blanc-de-poulet",
  "nom": "Blanc de poulet",
  "nom_pluriel": "Blancs de poulet",
  "emoji": "🍗",
  "rayon": "boucherie",
  "unite_achat": "g",
  "pas_achat_g": 400,
  "poids_piece_g": null,
  "prix_kg": 11.90,
  "ciqual_code": "36005",
  "kcal_100g": 121,
  "proteines_100g": 23.1,
  "glucides_100g": 0,
  "lipides_100g": 3.1,
  "allergenes": [],
  "regimes_exclus": ["vegetarien", "pescetarien"],
  "famille_proteine": "poulet",
  "placard": false
}
```

## Règles par champ

- **slug** : minuscules, sans accent, tirets. Unique.
- **nom** / **nom_pluriel** : français courant, tel qu'écrit sur une liste de courses. Pas de nom marketing.
- **emoji** : un seul emoji, celui que quelqu'un choisirait spontanément. Si aucun emoji ne correspond
  vraiment (ex. crème fraîche), prends le plus proche cohérent (🥛). Il sert sur la liste de courses.
- **rayon** : exactement une valeur parmi
  `fruits_legumes` | `boucherie` | `poissonnerie` | `cremerie` | `epicerie_salee` | `epicerie_sucree` | `surgeles` | `boissons`
- **unite_achat** : `"g"` (vendu au poids / en paquet), `"piece"` (œuf, citron, avocat…), `"ml"` (liquides).
- **pas_achat_g** : le conditionnement réel du magasin, en grammes (ou ml). C'est ce qui permet
  d'arrondir la liste de courses à un vrai produit : un paquet de riz = 1000, une brique de lait = 1000,
  une barquette de blanc de poulet = 400, un pot de yaourt nature = 125.
  Pour `unite_achat: "piece"`, mets ici le poids d'UNE pièce (identique à `poids_piece_g`).
- **poids_piece_g** : renseigné uniquement si `unite_achat` vaut `"piece"` (œuf 60, citron 100,
  avocat 150, oignon 110…). Sinon `null`.
- **prix_kg** : prix moyen France 2026, en euros par kilo (ou par litre pour les `ml`).
  Prix d'entrée/milieu de gamme en grande surface, pas de bio, pas de premium. Sois réaliste :
  ce chiffre porte toute la promesse du produit. Exemples d'ordre de grandeur : pâtes 1,60 €/kg,
  riz 2,20 €/kg, lentilles 3,20 €/kg, blanc de poulet 11,90 €/kg, saumon frais 24 €/kg,
  œufs 4,50 €/kg, carottes 1,40 €/kg, huile d'olive 9 €/L, beurre 11 €/kg, emmental râpé 10 €/kg.
- **ciqual_code** : le code de la table CIQUAL de l'ANSES si tu le connais avec confiance, sinon `null`.
  Mieux vaut `null` qu'un code inventé — un script de vérification croisera ces codes.
- **kcal_100g / proteines_100g / glucides_100g / lipides_100g** : valeurs pour 100 g de produit
  **cru et tel qu'acheté** (riz cru, pâtes crues, viande crue), sauf pour les produits qui ne
  s'achètent que cuits (jambon, thon en boîte égoutté, pois chiches en conserve égouttés).
  Nombres, pas de chaîne. Ce sont ces valeurs qui calculent les macros affichées : elles doivent
  être justes, pas approximatives.
- **allergenes** : sous-ensemble de
  `gluten` `lactose` `oeuf` `poisson` `crustaces` `mollusques` `arachide` `fruits_a_coque` `soja` `sesame` `moutarde` `celeri` `sulfites` `lupin`
- **regimes_exclus** : les régimes que cet ingrédient rend IMPOSSIBLES, parmi
  `vegetarien` `pescetarien` `sans_gluten` `sans_lactose`.
  Rappels : le poisson exclut `vegetarien` mais PAS `pescetarien` ; la viande exclut les deux ;
  le fromage/lait/beurre exclut `sans_lactose` ; blé/pâtes/pain/semoule/couscous excluent `sans_gluten`.
- **famille_proteine** : `poulet` `dinde` `boeuf` `porc` `agneau` `poisson_blanc` `poisson_gras`
  `fruits_de_mer` `oeuf` `legumineuse` `fromage` `tofu` — uniquement pour les vraies sources de
  protéines principales d'un plat. `null` pour tout le reste (légumes, féculents, épices…).
  Cette valeur sert la règle de variété : jamais le même animal deux soirs de suite.
- **placard** : `true` pour ce que tout le monde a déjà chez soi et qu'on ne recompte pas dans
  « reste à acheter » : sel, poivre, huile, vinaigre, épices, herbes séchées, sucre, farine, bouillon cube.
  `false` sinon.

## Règles générales

- Uniquement des ingrédients trouvables dans un supermarché français ordinaire. Rien de rare,
  rien d'introuvable en Lidl, aucun produit de niche.
- Pas de doublon : un seul « blanc de poulet », pas de « filet de poulet » en plus.
- Privilégie ce qui compose vraiment des repas quotidiens et bon marché.
- Nombres au format JSON (point décimal), jamais de chaîne, jamais d'unité dans la valeur.

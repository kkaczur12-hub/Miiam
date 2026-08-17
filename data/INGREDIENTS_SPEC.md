# Spécification — table des ingrédients MIAM

Objectif : environ 200 ingrédients de base couvrant la cuisine française de tous les jours,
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

## Les sept ajouts du 17 août 2026, et leur provenance

Ils ne comblent pas un manque de variété mais des **impasses de régime** : chacun
débloque un registre entier qui était inaccessible.

| slug | code CIQUAL | ce qu'il débloque |
| --- | --- | --- |
| `boisson-soja` | 18901 (nature, enrichie en calcium) | porridge et overnight oats **sans lactose** — `boisson-avoine` était le seul lait végétal de la base et il porte le gluten |
| `boisson-amande` | 18107 (nature, non sucrée) | idem, pour qui ne veut pas de soja |
| `flocons-avoine-sans-gluten` | 9311 | tout le registre porridge **sans gluten**. Mêmes macros que les flocons ordinaires : la différence est la certification d'absence de contamination croisée, pas la composition |
| `tempeh` | 20917 | une source de protéines végétale de plus, distincte du tofu au goût mais de la même famille pour le moteur |
| `seitan` | 25598 (préemballé) | végétarien et sans lactose. **Pas** sans gluten : le seitan *est* du gluten de blé, d'où `allergenes: ["gluten"]` |
| `haricots-blancs-en-conserve` | 20502 (bouilli/cuit à l'eau) | légumineuse bon marché de plus |
| `pois-casses` | 20515 (sec) | idem |

**Deux choix de provenance à connaître.** CIQUAL laisse l'énergie à zéro pour les
légumineuses sèches et appertisées — c'est une lacune de la table, pas une valeur. Pour
les haricots blancs on prend donc la ligne « bouilli/cuit à l'eau » (20502), qui porte
un chiffre, plutôt que « appertisé, égoutté » (20511) qui n'en porte pas : un haricot en
conserve égoutté est un haricot cuit. Pour les pois cassés aucune ligne ne renseigne
l'énergie, et on aligne sur la convention déjà en place pour les lentilles vertes et les
pois chiches secs.

L'importeur signale un écart entre l'énergie déclarée et celle recalculée depuis les
macros (112 contre 85 pour les haricots blancs). L'écart vient de CIQUAL, qui ne compte
pas les fibres dans ses macros, et il existe déjà pour les lentilles vertes (+35) : c'est
un avertissement informatif, pas un défaut.

**Deux ingrédients demandés n'ont pas été ajoutés, faute de données.** L'**edamame** et
le **halloumi** sont absents de CIQUAL. Le plus proche de l'edamame est « Soja, graine
entière » (20901, 432 kcal), qui décrit une graine sèche et non une fève immature ; le
plus proche du halloumi est « Fromage de brebis à pâte pressée » (12827, 384 kcal), qui
surestime nettement le gras. Déclarer l'un pour l'autre reviendrait à afficher un
chiffre inventé sur des macros que le produit présente comme calculées.

## Les quantités s'expriment toujours en poids acheté

C'est la règle qui découle du produit : **la liste de courses est ce qu'on paie en
caisse**, donc une quantité de recette doit être ce qu'on prend au rayon, pas ce qu'on
en tire après épluchage ou décoquillage.

Un seul ingrédient contredisait cette règle, et il produisait une vraie erreur.
`moules` portait un `prix_kg` de 4,90 € et un `pas_achat_g` de 1 000 — donc un sac
d'un kilo, moules en coquilles — mais ses macros venaient de la ligne CIQUAL 10014
« Moule commune, crue », qui décrit la **chair**. Une recette déclarant 1 500 g de
moules pour deux, ce qui est la portion normale en coquilles, annonçait donc environ
378 kcal de trop par portion.

Les macros sont désormais celles du poids acheté : CIQUAL 10014 multiplié par un
rendement comestible de **30 %**, valeur usuelle pour la moule en coquilles. Le code
CIQUAL reste inscrit, pour que la dérivation soit relisible.

Conséquence à connaître : une vraie portion de moules pèse 700 à 1 000 g par personne
en coquilles, soit 3,50 à 5 € — un plat de moules ne peut donc pas être un dîner
consistant et bon marché à la fois. Ce n'est pas un défaut de la table, c'est le prix
des coquilles.

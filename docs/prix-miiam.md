# Référentiel des prix Miiam

Le catalogue versionné conserve les prix d’origine. Au chargement, l’application applique les relevés validés de `data/prix/referentiel-insee.json` aux seuls ingrédients correspondants. Les recettes et le panier sont recalculés sans toucher aux quantités, aux informations nutritionnelles ou aux recettes elles-mêmes. Les tests ne nécessitent ni Postgres ni Stripe.

## Source et limites

- Insee, séries **mensuelles** des prix moyens de vente au détail en France métropolitaine.
- Version initiale : **novembre 2026**, 13 séries en euros par kilogramme, observations consultées le 17 décembre 2026.
- [Famille des séries](https://www.insee.fr/fr/plan-du-site/famille-bdm/103157792), [exemple : carottes](https://www.insee.fr/fr/statistiques/serie/000641422).
- Le montant d’un panier compte les paquets entiers et est arrondi par ligne. Le coefficient de l’enseigne est une approximation existante. Il ne reflète ni les magasins locaux, ni le stock, ni les promotions. Ne pas convertir un prix en rayon isolé en prix national.

## Vérifier et proposer un nouveau mois

1. Relever les identifiants de série dans le fichier JSON. Consulter les séries officielles. L’API [SDMX Insee](https://www.bdm.insee.fr/series/sdmx/data/SERIES_BDM/000641422+000641429?startPeriod=2026-11&endPeriod=2026-11) accepte en principe les identifiants séparés par des plus ; si elle est indisponible, utiliser les pages officielles individuelles.
2. Pour **chaque** série, confirmer le même mois, la même définition, le même territoire, un prix numérique et une unité en euros par kilogramme. Ne pas mélanger prix au kilo, à la pièce ou indice de prix. Ne pas extrapoler une série manquante ou arrêtée ; attendre un lot complet ou publier une ligne explicitement datée une fois le modèle adapté.
3. Noter le mois des observations (pas celui de la consultation), la date de lecture et les écarts. Réviser uniquement le fichier du référentiel ; ne pas relancer un import en production.
4. Exécuter `node --import tsx --test tests/*.test.ts` et `npm run build`. En aperçu, ouvrir le panier d’exemple et générer un vrai menu, vérifier le panier restant à acheter et la cohérence du comparateur avec l’enseigne sélectionnée. Ne pas utiliser de compte réel pour valider un changement de prix.

-- Les plats ordinaires.
--
-- « Steak haché, pâtes et ketchup ». « Spaghetti au beurre et jambon ». Ce sont les
-- plats que la cible cuisine vraiment le mardi soir, et ce sont les moins chers de
-- la bibliothèque : 1,44 € la portion en moyenne contre 2,30 € ailleurs. Les
-- exclure serait mentir sur qui utilise le produit.
--
-- Mais les servir à tout le monde serait un autre mensonge. Quelqu'un qui a répondu
-- « manger mieux » et qui reçoit des pâtes au ketchup n'a pas obtenu ce qu'il a
-- demandé. On les marque donc, et le moteur ne sort ceux qui n'ont aucun légume que
-- pour deux profils : « petit budget » et le raccourci « étudiant ».
--
-- Pourquoi une colonne plutôt qu'une déduction ? Parce que la déduction a été
-- mesurée et qu'elle est fausse : 160 des 400 dîners existants contiennent moins de
-- 80 g de légume par portion — un dos de cabillaud pané, des boulettes au cumin.
-- Un filtre déduit du contenu aurait amputé de 40 % la bibliothèque de tout le
-- monde pour régler un problème qui ne concerne qu'un lot de 40 recettes.

alter table recipes
  add column if not exists ordinaire boolean not null default false;

comment on column recipes.ordinaire is
  'Plat du registre ordinaire et très bon marché. Combiné à l''absence de légume, réserve la recette aux profils « petit budget » et « étudiant ».';

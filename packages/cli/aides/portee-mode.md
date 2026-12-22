---
aide: portee-mode
quand: modes
---

## Sens

Un mode se choisit par l'attribut de son axe, posé sur un ancêtre ; retirer
l'attribut rend le mode hérité. Un contenu rendu hors de l'arbre de son
déclencheur, comme une fenêtre superposée, reçoit les attributs effectifs de son
point d'ouverture, et l'application les met à jour tant qu'il reste ouvert.

## Question

Comment le repository pose-t-il l'attribut d'un mode sur un contenu rendu hors de l'arbre de son déclencheur ?

## Écriture par défaut

Poser l'attribut de chaque axe sur `<html>`, `document.documentElement`. Un
contenu rendu dans `document.body` par un portail en hérite sans attribut de
plus. Un mode choisi pour une partie de la page se pose sur la racine de cette
partie. Un contenu superposé ouvert depuis cette partie recopie alors sur sa
propre racine les attributs effectifs de son point d'ouverture.

## Preuve

Relecture, puis ouverture d'un contenu superposé dans deux modes.

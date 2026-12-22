---
aide: rotation
quand: rotation
---

## Sens

`rotation` fait tourner le calque autour de son centre, sans changer la place que
le flux lui réserve.

En 15.0, la `rotation` du slot de pièce remplace celle de la racine du renvoi.
Une rotation absente du slot ne se reprend pas dans cette racine.

## Écriture par défaut

`transform: rotate(<rotation>)`.

Sous un quart de tour (`90deg` ou `-90deg`), `flexGrow: 1` et `alignSelf: stretch`
désignent un côté du parent. Le calque y étire l'autre de ses côtés : sa hauteur
remplit la largeur du parent. Poser ces propriétés sur un élément qui enveloppe
le calque, puis donner au calque la hauteur de cette enveloppe.

## Preuve

Relecture contre la vue exacte. La comparaison visuelle à la maquette revient au développeur ou au designer, après l'écriture du composant.

---
aide: contour-ring
quand: contour-ring
---

## Sens

Un `ring` se dessine hors du flux et ne déplace aucun voisin. Sa nature vient de `rendering.roles.ring` ; sa couleur et sa largeur viennent de `variants[].strokes[clé]`, et ses cibles de `paintPlacements.strokes[clé]` de la vue exacte ; son trait est plein ; `align` et
`width` disent de quel côté de la boîte et sur quelle épaisseur. Une largeur
`null` ne se rend pas. Sur une cible qui porte un autre contour, les deux se
composent sans que l'un efface l'autre. Pour un état de
focus, il remplace l'indicateur natif et n'apparaît qu'au focus clavier.

En 15.0, lire les `strokes` posés dans le renvoi de pièce et leurs placements
dans sa vue exacte. Le rôle de la clé vient de `rendering.keyRoles` de
l'entrée. La géométrie extérieure de l'occurrence vient de la boîte de son
slot.

## Écriture par défaut

`inLayout` concerne seulement le rôle `border`. Le `ring` se rend en
`box-shadow`, même quand Figma compte son contour dans la mise en page.
Écrire `box-shadow: inset 0 0 0 <width> <color>` pour `inside`,
`box-shadow: 0 0 0 <width> <color>` pour `outside`, et pour `center`
`box-shadow: inset 0 0 0 calc(<width> / 2) <color>, 0 0 0 calc(<width> / 2) <color>`.
Une largeur
qui diffère par côté se rend par une ombre décalée par côté, exacte pour
`inside` seulement ; signaler au développeur un autre alignement. Sur le même
calque qu'un `border` sans `inLayout`, les deux se composent dans une seule
`box-shadow`. En couleurs forcées, écrire `outline: <width> solid transparent`
avec `outline-offset` selon `align`, pour garder le focus perceptible.

## Preuve

Relecture contre la vue exacte. La comparaison visuelle au focus clavier revient au développeur ou au designer, après l'écriture du composant.

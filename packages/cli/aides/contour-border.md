---
aide: contour-border
quand: contour-border
---

## Sens

Un `border` se dessine sans consommer la boîte ni déplacer un voisin. Sa couleur
et sa largeur viennent de `variants[].strokes[clé]`, ses cibles de
`view.paintPlacements.strokes[clé]`. `align` donne sa géométrie : `inside` porte
l'épaisseur entière vers l'intérieur, `outside` vers l'extérieur, `center` la
moitié de chaque côté. Une largeur par côté se rend côté par côté, et une
largeur `null` ne se rend pas. Plusieurs contours sur une même cible se
composent, les tracés intérieurs d'abord, sans que l'un efface l'autre. Le
contour reste perceptible quand la plateforme force ses couleurs.

En 15.0, les `strokes` du renvoi décrivent les contours de l'occurrence.
Leurs placements viennent de sa vue exacte. Lire le rôle de leur clé dans
`rendering.keyRoles` de l'entrée de pièce.

## Écriture par défaut

`box-shadow: inset 0 0 0 <width> <color>` pour `inside`,
`box-shadow: 0 0 0 <width> <color>` pour `outside`, et pour `center`
`box-shadow: inset 0 0 0 calc(<width> / 2) <color>, 0 0 0 calc(<width> / 2) <color>`.
Plusieurs contours sur une même cible se composent dans une seule
`box-shadow`, les tracés intérieurs d'abord.

En couleurs forcées, `box-shadow` vaut `none`. Un contour de secours
`outline: <width> solid transparent` le remplace, avec `outline-offset` selon
`align` : `outline-offset: calc(<width> * -1)` pour `inside`,
`outline-offset: calc(<width> / -2)` pour `center`, `outline-offset: 0` pour
`outside`. Ce secours cède à l'`outline` d'un `ring` dans les seuls
états où le `ring` s'affiche, et n'est jamais remis à `none`, focus compris.

## Preuve

Relecture, puis affichage du composant en couleurs forcées.

---
aide: icone
quand: icone
---

## Sens

`view.icons` dit quelles icônes existent dans la vue et où ; sa clé se joint au
catalogue `icons`. `size` donne la boîte de l'icône. Une icône `strict` rend
toujours `figmaName`, une icône `modifiable` rend la valeur de `runtimeProp`
avec `figmaName` en repli. `visibilityProp` décide seulement si l'icône
s'affiche. `slot` nomme le slot de `structure.children` que l'icône remplit :
il place une icône absente du variant de référence, et plusieurs icônes qui
s'excluent entre variants partagent ce slot. Le contrat ne donne ni le dessin ni le jeu d'icônes, et une icône
absente de `view.icons` ne se réintroduit pas. Les combinaisons de
`icons.*.variants` se recopient littéralement quand une table est nécessaire,
jamais en règle déduite.

En 15.0, le catalogue `icons` appartient à l'entrée de pièce. Les icônes
posées et leurs `slotPath` se lisent dans la vue exacte du renvoi. Leur couleur
vient de ses `tokens`, que l'hôte pose en `--ucm-icon-color` sur le slot de
l'icône ; l'icône lit `var(--ucm-icon-color, <son propre token>)`. Une icône absente de ce renvoi ne se reprend pas dans
la variante citée.

## Écriture par défaut

Rendre l'icône par le point d'intégration que les conventions nomment, avec son
nom et sa taille résolue.

## Preuve

`ucm icons` liste les icônes à couvrir, puis relecture de chaque vue.

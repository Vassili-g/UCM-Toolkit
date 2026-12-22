---
aide: disposition
quand: disposition
---

## Sens

`flex-row` et `flex-column` disposent les enfants en ligne ou en colonne.
`justifyContent`, `alignItems`, `alignSelf`, `flexGrow`, `wrap`, `gap`,
`rowGap` et `columnGap` se recopient tels que publiés. Sous `wrap`, un `rowGap` absent reprend
`gap`. Ailleurs, une absence signifie hors flux ou non applicable, et
n'autorise aucun défaut inventé.

## Écriture par défaut

Sur le conteneur : `display: flex`, `flex-direction: row` ou `column`,
`justify-content`, `align-items`, `flex-wrap: wrap`, `gap` et `row-gap`. Sur
l'enfant qui le publie : `align-self`.

Un enfant qui publie `flexGrow: 1` reçoit `flex: 1 1 0`, avec `min-width: 0`
dans une ligne ou `min-height: 0` dans une colonne. Figma donne la même taille
à tous les enfants en Fill, quel que soit leur contenu. Une borne minimale
publiée dans `bounds` remplace ce zéro.

Quand le conteneur épouse son contenu sur son axe principal, l'enfant reçoit
`flex-grow: 1` seul. C'est le cas d'un `sizing` à `fit-content` sur cet axe, et
d'un slot conteneur qui n'y porte aucune dimension. `flex: 1 1 0` y couperait
ou replierait le contenu.

## Preuve

Relecture de chaque conteneur contre la vue exacte.

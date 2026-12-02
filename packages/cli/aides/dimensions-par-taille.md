---
aide: dimensions-par-taille
quand: dimensions-par-taille
---

## Sens

Dans la projection 14.0, `structure.sizes` remplace `gap`, `rowGap`, `columnGap`, `padding` et `radius`
du conteneur de layout, pour chaque valeur de la prop enum dont les valeurs sont
ses clés. L'entrée de la taille courante s'applique exactement. Dans la vue
exacte, ce conteneur est la racine, ou l'unique conteneur dont les enfants
correspondent aux `children` de la structure de référence que `structure.view`
désigne. Une prop introuvable ou ambiguë, ou un conteneur que cette règle ne
désigne pas seul, se rapporte au développeur au lieu d'un placement au hasard.

En 15.0, `sizes` n'existe ni dans l'hôte ni dans une entrée de pièce. Chaque
taille se lit dans les `variants` et leurs vues exactes. La boîte du slot de
pièce fixe les dimensions extérieures de son occurrence.

## Écriture par défaut

Une table littérale qui associe chaque taille à ses dimensions, appliquée au
conteneur que la vue exacte désigne.

## Preuve

Relecture de chaque taille contre la vue exacte de ses variants (14.0 : contre `structure.sizes`).

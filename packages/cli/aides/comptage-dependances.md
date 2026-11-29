---
aide: comptage-dependances
quand: composition
---

## Sens

Le contrôle de parité compte les occurrences d'une dépendance dans le source,
sans exécuter le branchement. Chaque occurrence de la cardinalité maximale reste
écrite, même quand une vue ne l'affiche pas. La forme qu'une occurrence prend
pour être comptée appartient à l'adaptateur de stack.

En 15.0, le comptage déplie aussi les pièces et compte chaque occurrence de
dépendance qu'elles posent. Deux occurrences d'une même pièce comptent deux
fois leurs dépendances. Garder le maximum entre les variantes, sans additionner
des variantes qui s'excluent.

## Question

Sous quelle forme une occurrence de dépendance s'écrit-elle pour que le contrôle de parité la compte ?

## Preuve

`ucm check`, parité de composition.

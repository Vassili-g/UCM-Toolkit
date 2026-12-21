---
aide: peinture
quand: peinture
---

## Sens

Chaque clé de `variants[].tokens` peint les cibles de
`view.paintPlacements.fills[clé]`, chemins résolus dans l'arbre de la vue, `[]`
désignant la racine. La nature et les propriétés viennent de
`rendering.roles[rendering.keyRoles.fills[clé] ?? clé]`, jamais du nom du token
ni de celui de la clé. Un composant qui peint plusieurs surfaces expose ses
propres clés.

En 15.0, les `tokens` du renvoi portent les couleurs posées sur l'occurrence.
Lire `rendering.keyRoles` dans l'entrée de pièce, avec les `roles` de l'hôte.
Une peinture sur une dépendance décrit la couleur que son propriétaire donne
à son dessin. Elle peut viser du texte, un tracé ou une surface.
Le rôle publié décide de son usage. Employer
`resoudreOccurrence` pour conserver les couleurs que l'hôte impose lors d'un
changement d'état, sur les calques qui existent dans la variante atteinte.

## Écriture par défaut

Chaque propriété de `cssProperties` du rôle reçoit la référence :
`background-color` pour `background`, `color` et `fill` pour `foreground`.

Une peinture sur une dépendance s'écrit en propriété personnalisée CSS posée sur
le slot de la dépendance : `--ucm-<rôle>` (`--ucm-icon-color` pour une icône),
valant le token que le renvoi de l'hôte donne. Le code n'ajoute ni prop de
couleur, ni `!important`, ni `color: inherit` forcé. La dépendance lit cette
propriété ; voir `icone-composant`.

`rendering.roles` est un catalogue fixe, identique dans tous les contrats. Un
rôle déclaré là n'implique pas qu'une clé de `variants[].tokens` y mène.

## Preuve

Relecture de chaque clé contre `paintPlacements` et `rendering.roles`.

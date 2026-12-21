---
aide: composition
quand: composition
---

## Sens

Un slot qui porte `composes` est l'instance d'un autre composant : il se rend à
cet emplacement par ce composant, sans recopier ses calques, tokens ni styles.
`view.composes` est la séquence exacte de la vue courante ; le `composes` global
en est l'union ordonnée à cardinalité maximale, qui donne les imports et le
nombre d'occurrences. `visibilityProp` masque l'instance ou son cadre. L'API, la
taille propre et l'échantillon de la dépendance se lisent dans son propre
contrat. Le cadre et la dépendance ne fusionnent jamais : leurs flux et leurs
dimensions appartiennent à deux contrats.

En 15.0, un slot `piece` désigne une entrée de `pieces` du même contrat.
Chaque `variants[].pieces` porte ses occurrences. Leur `slotPath` est relatif
au propriétaire courant. Leur `variant` cite une variante de la pièce, et leur
`view` donne le rendu complet posé. Les renvois `pieces` imbriqués gardent la
même règle. Lire l'hôte avant les entrées avec `contratDeLaPiece`, puis résoudre
chaque occurrence avec `resoudreOccurrence`. Une pièce n'est pas une dépendance
autonome. Une `source.component` désigne le contrat autonome de la dépendance
visée, dont les calques privés restent dans ce contrat.

## Écriture par défaut

Une occurrence écrite par position de la cardinalité maximale, conditionnée par
la vue courante. Une occurrence absente d'une vue se neutralise sur place.
La peinture que l'hôte donne à une dépendance se pose sur son slot, comme
`peinture` le dit.

## Preuve

`ucm check`, sections composition et parité.

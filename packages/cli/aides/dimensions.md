---
aide: dimensions
quand: dimensions
---

## Sens

`sizing.width` et `sizing.height` valent `fit-content`, `stretch` ou une
référence de token. Une référence fixe la dimension et ne devient jamais un
remplissage. `size` fixe un slot sur les axes qu'il porte : une chaîne fixe les
deux axes, un objet ses seules clés présentes. Sans `size`, le slot épouse son
contenu. `bounds` borne la boîte sans remplacer `sizing` ni `size`. Un slot
`stretch` borné garde son remplissage et sa borne, puis centre sa boîte.
`padding.x`, `padding.y` et `radius` s'appliquent sous leur forme courte ou côté
par côté, sans compléter un côté absent. `structuralSize` porte des pixels qui
s'appliquent tels quels ; une `size` tokenisée l'emporte sur eux.

Un slot qui compose une dépendance garde ses propres dimensions : la taille
propre de la dépendance ne remplace jamais celle de son cadre.

En 15.0, le slot `piece` fixe la boîte extérieure par `size`, `flexGrow`,
`alignSelf` et `structuralSize`. Sans dimension sur le slot, la boîte épouse
son contenu. Le `sizing` de la racine de pièce ne s'applique pas à l'occurrence.
Le slot fixe aussi `bounds`, `position`, `constraints`, `inset`, `columnStart`,
`columnSpan`, `rowStart`, `rowSpan`, `gridColumn` et `gridRow`.
Un champ absent du slot ne se reprend pas dans la racine du renvoi.
Les dimensions intérieures restent celles de la vue du renvoi.

## Écriture par défaut

`fit-content` donne `width: fit-content`. `stretch` donne un remplissage adapté
au conteneur : `align-self: stretch` sur l'axe transversal d'un flex,
sur son axe principal l'écriture de `flexGrow` que donne l'aide `disposition`,
`width: 100%` ailleurs. Une référence
donne `width: var(--…)`. Les bornes donnent `min-width`, `max-width`,
`min-height` et `max-height` ; le padding `padding-inline` et `padding-block` ;
le rayon `border-radius`. Un slot `stretch` borné qui remplit sa ligne et se
centre donne `width: 100%`, `max-width: <borne>` et `margin-inline: auto` dans
un parent en colonne.

## Preuve

Relecture de chaque dimension contre la vue exacte.

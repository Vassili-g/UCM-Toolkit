---
aide: echantillon
quand: echantillon
---

## Sens

`samples` et `variants[].sample` portent ce que la maquette montre : textes,
valeurs de `args`, dépendances et leurs remplacements. Ce ne sont jamais un
token, une dimension ni un layout ; en cas de conflit, la donnée normative
l'emporte. `figmaLayer` reste une identité, jamais un contenu.

Un texte est soit final, soit d'illustration. La section « Textes du composant »
de `ucm guide` les range.

- Un texte final n'a pas de prop dans le contrat cible : une entrée de `text`, ou la valeur
  d'une prop `string` d'une dépendance ou d'une pièce que l'hôte n'expose pas.
  Il n'est pas modifiable. Le composant l'écrit tel quel, et aucune prop ne se
  crée pour lui. Un texte qui change selon le variant entre dans la table des
  variants. Si un écran doit changer ce texte, la propriété de texte manque dans
  Figma : le demander au développeur avant d'écrire la prop.
- Un texte d'illustration est la valeur d'une prop `string` de l'hôte. L'écran
  donne le vrai texte. L'illustration sert à une story ou à un exemple, jamais au
  composant.

Les autres valeurs sont des défauts remplaçables.

Un variant sans `sample` publié n'en reçoit aucun. L'échantillon d'un variant se
résout dans cet ordre :

1. `args` ne s'applique qu'aux clés réellement exposées ; l'axe d'état choisit
   le variant et ne se transmet pas comme prop.
2. Chaque `text[].slotPath` se joint dans la vue, et `value` s'écrit telle quelle
   dans le slot.
3. Une dépendance racine se joint par son `slotPath`.
4. Le variant de la dépendance se choisit par ses `args`, complétés par les
   défauts de la dépendance, dont le propre échantillon s'applique d'abord.
5. `args`, `overrides`, `swaps` et `composes` du parent se superposent ensuite,
   et la résolution recommence dans chaque dépendance, sans limite de
   profondeur.

Une instance imbriquée reste relative à son propriétaire immédiat : sa séquence
de dépendances directes se parcourt dans l'ordre, puis `component` et
`figmaLayer` se rapprochent. Deux occurrences homonymes sont deux positions.
Une valeur `false` est explicite ; une clé absente laisse le défaut de la
dépendance. `overrides` ne change que le texte ou la visibilité du `figmaPath`
visé. Pour un `swap`, le dernier segment de `masterPath` se joint à exactement un
`icons.*.figmaName` de la dépendance, dont le `runtimeProp` reçoit `component`.
Zéro ou plusieurs correspondances : l'atome s'omet et l'ambiguïté se rapporte au
développeur.

En 15.0, `samples[].pieces` décrit seulement les écarts d'une
occurrence. Son `slotPath` vise un renvoi du même variant. Ses `args`, `text`,
`composes` et `pieces` imbriquées restent relatifs à cette occurrence. Appliquer
d'abord l'échantillon de la variante de pièce, puis ces écarts. Une donnée
absente ne crée aucun écart. Une couleur, une dimension ou une visibilité
normative se lit dans le renvoi, jamais dans l'échantillon.

## Écriture par défaut

Un texte final s'écrit en toutes lettres dans son slot, ou dans la prop de la
dépendance qui le reçoit. Un texte d'illustration ne s'écrit pas. Les autres
valeurs d'échantillon deviennent les contenus par défaut, que l'appelant
remplace.

## Preuve

Relecture de chaque échantillon contre la vue exacte. Chaque texte final se
trouve dans le code du composant, et aucun texte d'illustration ne s'y trouve.

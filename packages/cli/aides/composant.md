---
aide: composant
quand: toujours
---

## Sens

Le contrat est la seule source du rendu, et le composant le transcrit sans le
charger ni l'interpréter à l'exécution. Une vue est un jeu de renvois :
`variantViews[variant.view]` nomme des entrées de catalogue, et la vue exacte
les résout sans fusion, héritage ni défaut. Elle ne se fusionne ni avec une
autre vue ni avec la projection `structure`. Son arbre se construit depuis
`children`, récursivement et dans l'ordre. Une clé absente signifie qu'il n'y a
rien à publier ; sous un dictionnaire, la clé est une donnée, si bien que
`stateModel.states.default: {}` existe.

Chaque entrée de `props` s'expose sous son nom et son type. Un `default` publié s'applique tel quel, sauf celui d'une prop `string` et celui d'une prop `instance-swap`. Le `default` d'une prop `string` est un texte d'illustration : la maquette le montre à la place du texte que l'écran donnera. Il ne se recopie jamais dans le composant, ni comme défaut de la prop, ni comme contenu de repli. La prop est obligatoire quand aucune prop ne masque son slot, facultative sinon, même si un type généré la rend facultative : la section « Textes du composant » du guide le dit. Le `default` d'une prop `instance-swap` nomme le composant choisi par défaut. Un `default` d'`instance-swap` en forme d'identifiant Figma, deux nombres séparés par `:` comme `12:345`, ne se recopie jamais : le composant par défaut se demande au développeur. `defaultArgs`, sur une prop `instance-swap`, donne le réglage de l'instance par défaut, une valeur par prop que le contrat du composant `default` publie, sous la clé de ce contrat : rendre le défaut avec ces valeurs, et non avec celles de la dépendance. L'absence d'un `default` laisse le choix au développeur. Un axe de variantes sans `default` publié donne une prop obligatoire, sans `?`. L'écran qui pose le composant choisit la valeur. Un axe ne devient facultatif que si le contrat publie son `default`. Un booléen du
contrat se lit effectivement. Une prop `icon` ou `instance-swap`
accepte aussi l'absence de valeur quand son défaut le permet. Une prop `slot` reçoit une API explicite, sans sémantique que le contrat ne publie pas. Son `default` rapporte la maquette et ne se recopie pas. Les `settings` d'un slot (`minChildren`, `maxChildren`, `allowPreferredValuesOnly`, `stretchChildOnInsert`, `displayEmptyByDefault`) et les `preferredValues` d'un `slot` ou d'un `instance-swap` rapportent les réglages de la maquette : ils ne lient pas le code, et aucune borne ni liste ne s'impose à l'exécution. Le `type` et la `key` d'une valeur préférée identifient un composant Figma, que son `name` nomme ; `preferredValuesOmitted` compte les valeurs préférées que le contrat ne nomme pas et ne publie donc pas. L'axe de
`stateModel` pilote l'état et ne devient pas une prop, sauf s'il figure aussi
dans `props`.

Un chemin est une suite de valeurs `slot`, et `[]` désigne la racine de la vue.
Un calque se situe par ce chemin, jamais par une recherche de `figmaLayer` dans
tout l'arbre. `optional` ne masque rien à lui seul. `visibilityProp` masque le
slot entier ; `visibilityTargets` masque seulement les descendants que leurs
`figmaPath` désignent.

`variants` énumère les combinaisons qui existent. Elles se transcrivent en une
table littérale, dans l'ordre de `structure.variantAxes`, sans produit
cartésien, chemin interpolé ni valeur reprise d'une entrée voisine. Chaque
référence reste écrite en toutes lettres, sous la forme que l'aide
`resolution-token` donne.

Comportement, accessibilité et événements ne sont pas dans le contrat : ils
relèvent des conventions et de la relecture. Ce que l'export n'a pas su décrire
arrive par `meta.diagnostics`, dont chaque message se lit sans filtrer sur
`severity` et se rapporte au développeur. Le nom Figma d'un variant, utile au
rapport, vient de `figmaVariantLabels` quand `variants[].figmaName` est absent.

En 15.0, lire l'hôte, puis chaque entrée de `pieces`, avec
`contratDeLaPiece` de `@ucm-kit/core/lecteurs`. L'entrée porte son `name`, ses
`props`, ses `variants` et sa `structure`. Les catalogues viennent de la
racine. Une `source` expose la propriété `prop` au `slotPath` relatif à son
propriétaire. Résoudre chaque source depuis le propriétaire suivant, jamais
depuis l'hôte une seconde fois. Une source absente désigne une prop propre.
Une source vers une dépendance demande son contrat public. Une dépendance
indisponible laisse la source non vérifiée.

Le renvoi porte ses `values` posées. Sans réglage applicatif d'un BOOLEAN ou
d'un INSTANCE_SWAP exposé, employer cette valeur, jamais le `default` de
l'hôte. Un axe non réglé garde la coordonnée de `renvoi.variant`. Un
texte sans prop est final et s'écrit tel quel, comme le dit l'aide `echantillon`. Le renvoi est complet,
même quand une feuille manque. Ne pas compléter son rendu avec la variante
citée. Employer `resoudreOccurrence` pour changer d'axes ou d'état. Une valeur
imposée par l'hôte vaut dans chaque variante atteignable, sur le même calque
quand il existe, sauf l'axe de `size` du slot égal à celui de la variante citée :
`resoudreOccurrence` le remplace par celui de la variante résolue. Une sélection non unique et un appariement ambigu restent
non résolus et se rapportent au développeur.

## Écriture par défaut

Un fichier par composant, au chemin que le motif `implementation` de
`ucm.config.json` résout. Le fichier transcrit le contrat en constantes. Les unions des props enum viennent des types générés
quand un adaptateur de stack les produit, et le type des combinaisons exactes
type la table des variants quand il existe.

## Preuve

`ucm check` : validité, version, composition, typographie, tokens, et parité du
code quand un adaptateur est installé. Relecture de la table des variants contre
`variants`.

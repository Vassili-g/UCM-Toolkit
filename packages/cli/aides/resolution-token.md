---
aide: resolution-token
quand: reference-token
---

## Sens

Une référence `{chemin.du.token}` devient une valeur par le moyen que le
repository fournit, et par aucun autre. Aucune couleur, dimension, famille ou
graisse tokenisée ne s'écrit en dur. Seules les valeurs que le contrat publie
en clair s'écrivent brutes. Les références d'un
contrat se relèvent partout sauf dans `samples` et `meta`, dont une chaîne en
forme de référence est un texte.

Quand ce moyen est une propriété personnalisée CSS, son nom est celui que
`tokenCssVariable` donne, et la feuille d'`ucm tokens css` le déclare. Une
projection recopiée tient la même règle : l'accent tombe et la lettre reste.
`café.fond` donne `--cafe-fond` ; une copie qui remplace tout caractère non
ASCII vise `--caf-fond`, une variable absente, sans erreur.

## Écriture par défaut

Dans le code, écrire chaque référence comme le contrat, `"{chemin}"`.
Dans une feuille `.css`, `.scss` ou `.less`, écrire `{chemin}` dans la valeur
de la déclaration, par exemple `color: {chemin};`.
Lancer `ucm tokens references <fichiers>`.
La commande écrit `"var(--nom)"` dans le code.
Elle écrit `var(--nom)` sans guillemets dans une feuille.
Une référence entière entre guillemets dans une feuille perd ses guillemets.
Le code ne contient aucune fonction qui traduit un chemin en nom.
`ucm check` juge ce que le code écrit en littéral. Il ne juge pas une valeur que le
code calcule, et il le dit en « valeurs calculées par le code, non jugées » :

- Une propriété de style dont la valeur est une expression : écrire un littéral,
  `color: "{chemin}"`. Pour un choix par condition, écrire chaque branche en
  littéral.
- Une décomposition `...` dans un objet de style : écrire chaque propriété dans
  l'objet.
- Un nom de variable CSS construit par le code, `var(--${nom})` : écrire le nom
  en entier, `var(--nom)`.

## Preuve

`ucm check`, section tokens. Relecture : aucune valeur littérale à la place
d'une référence, et aucune projection de nom qui s'écarte de
`tokenCssVariable`. Quand le repository suit l'écriture par défaut,
`ucm tokens references --verifier <fichiers>` sort sans erreur.

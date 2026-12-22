---
aide: etats
quand: etats
---

## Sens

`stateModel.states` associe chaque état à son déclencheur, et
`stateModel.precedence` les classe du plus fort au plus faible. L'état effectif
sélectionne l'entrée de `variants` dont `values[stateModel.axis]` le porte. Les
états actifs se résolvent par `precedence`, sans priorité codée ailleurs. L'état
désactivé vient du booléen applicatif correspondant. Un état sans sélecteur,
autre que le défaut, n'a pas de déclencheur portable et se signale.

En 15.0, chaque pièce peut porter son propre `stateModel`. Le code applicatif
choisit son état, même quand il n'est pas exposé par l'hôte. Les autres axes
gardent la coordonnée de la variante citée, sauf réglage d'une prop exposée.
Employer `resoudreOccurrence` pour obtenir la variante unique et lui appliquer
les valeurs que l'hôte impose sur les mêmes calques. Un calque absent de
l'état atteint ne reçoit rien. Le contrat ne commande aucun événement.

## Écriture par défaut

Le `selector` publié s'emploie tel quel : `:hover`, `:active`,
`:focus-visible`, `[disabled]`. L'état `selected` fait exception, comme le dit
le paragraphe suivant. Les règles s'écrivent du plus faible au plus
fort, pour que l'ordre du fichier fasse gagner l'état que `precedence` place en
tête.

L'état `selected` publie `[aria-selected="true"]`, mais l'élément rendu décide
de l'attribut. Le code pose cet attribut, et la règle le vise :

- onglet, option de liste, ligne ou cellule de grille : `aria-selected="true"` ;
- bouton bascule : `aria-pressed="true"` ;
- case à cocher et bouton radio natifs : `:checked` ;
- élément au rôle `checkbox`, `radio` ou `switch` : `aria-checked="true"` ;
- lien vers la page affichée : `aria-current="page"`.

## Preuve

Relecture de chaque état, puis manipulation au pointeur et au clavier.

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

## Écriture par défaut

Avec l'adaptateur TypeScript, écrire chaque occurrence en balise JSX directe du
composant importé, dans le composant ou dans une
fonction locale du même fichier. Le contrôle déplie la fonction locale.
`cond ? <A /> : <B />` garde le maximum des deux branches.
Une liste parcourue par `.map(() => <A />)` compte une seule occurrence : écrire
chaque occurrence attendue en balise.
Une variable qui contient le composant n'est pas reconnue : écrire la balise du
composant importé.

## Preuve

`ucm check`, parité de composition : le message de cardinalité cite la forme
comptée.

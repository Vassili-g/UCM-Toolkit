---
aide: icone-composant
quand: icone
---

## Sens

Un point d'intégration du repository reçoit un nom d'icône et une taille, et
rend l'icône. Le contrat ne le nomme pas, et ne dit pas comment un nom se traduit
vers un dessin.

Une icône peut être une dépendance posée dans une pièce 15.0. Lire son nom
Figma dans `pieces.*.icons` et son contrat autonome pour son API. La couleur
posée sur cette icône vient des peintures de son propriétaire. Le point
d'intégration lit sa couleur par `var(--ucm-icon-color, <son propre token>)` :
posée seule, l'icône garde son token ; posée dans un hôte, elle prend la
peinture que l'hôte pose sur son slot. Le point d'intégration n'a pas de prop de
couleur.

## Question

Quel composant du repository reçoit un nom d'icône et une taille, et où vit-il ?

## Preuve

`ucm icons`, puis relecture.

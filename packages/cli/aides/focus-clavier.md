---
aide: focus-clavier
quand: focus
---

## Sens

Un état de focus répond au focus clavier, jamais au simple clic, et l'indicateur
du contrat remplace l'indicateur natif. Le moyen de distinguer les deux
appartient à la plateforme et aux conventions du repository.

En 15.0, une pièce peut porter son propre état de focus. Brancher son
`stateModel` sur le focus clavier de l'occurrence concernée. La valeur que
l'hôte impose à cette occurrence reste appliquée dans cet état.

## Question

Comment le repository distingue-t-il le focus clavier du clic ?

## Preuve

Navigation au clavier, puis clic sur le même composant.

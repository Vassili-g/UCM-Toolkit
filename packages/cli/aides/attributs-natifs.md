---
aide: attributs-natifs
quand: toujours
---

## Sens

Une prop du contrat garde son nom et son type quand un attribut natif de la
plateforme porte le même nom. La collision se retire mécaniquement de la surface
native, jamais par une liste tenue à la main. Une prop du contrat qui porte le nom d'un
attribut natif (`disabled`, `color`) se déclare dans l'interface du composant,
et l'attribut natif homonyme sort de la surface native.

## Question

Comment le repository retire-t-il de la surface native un attribut qui porte le nom d'une prop du contrat ?

## Écriture par défaut

Avec l'adaptateur TypeScript, déclarer les props du contrat dans un type
`<identifiant>PropsDuContrat`. L'interface `<identifiant>Props` étend ce type
et la surface native privée de ses clés :

`interface ButtonProps extends ButtonPropsDuContrat, Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof ButtonPropsDuContrat> {}`

`Omit` ne reçoit aucun nom écrit à la main : une prop ajoutée au contrat sort
de la surface native sans autre geste.

## Preuve

Le contrôle de types du repository.

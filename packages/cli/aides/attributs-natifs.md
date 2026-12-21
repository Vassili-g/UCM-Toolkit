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

## Preuve

Le contrôle de types du repository.

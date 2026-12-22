---
aide: chargement-feuilles
quand: modes
---

## Sens

La feuille des tokens se charge une fois, avant les styles des composants, et une
seule commande la génère. Aucune autre feuille ne redéclare un token.

## Question

Où la feuille des tokens se charge-t-elle, et quelle commande la génère ?

## Écriture par défaut

`ucm tokens css --out <fichier>` génère la feuille, en tête des scripts qui
lancent et construisent l'application. La feuille d'entrée de l'application
l'importe en première ligne, et le point d'entrée importe la feuille d'entrée
avant tout composant. Aucune feuille de composant ne déclare de variable de
token.

## Preuve

Build du repository après `ucm tokens css`.

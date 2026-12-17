# Plan de P53 : relier les styles aux variables du fichier

UCM Architect voit qu'un style local lie une variable distante ou absente des collections locales, et le relie à la seule variable locale de même nom lu. La recherche [RECHERCHE-STYLES-LIES-A-DES-VARIABLES-PERIMEES.md](./RECHERCHE-STYLES-LIES-A-DES-VARIABLES-PERIMEES.md) donne le cas de Button et les questions Q1 à Q3.

## Règle du plan

Chaque case cochée porte le hash de son commit. Le rapprochement des noms a un seul propriétaire, `nomSansCasseNiFamille` de `packages/kit/src/controles/ancienneLibrary.ts` : C96 l'importe et ne le recopie pas. Une correction n'existe que pour un seul candidat. C96 juge tous les styles locaux dans le mode Tokens d'Architect, catégories Textes et Ombres, comme C95. Chaque lot est confié à une session Codex neuve. La session P46 modifie `packages/kit/src/controles/` : 1.1 commence après son lot 5.2, et P46 attend 1.2 avant son lot 5.3.

## Étape 1. Le constat

- [x] 1.1 (8f23746a) Lecture. `lectureDesStyles.ts` rend, pour chaque champ lié d'un style local de texte ou d'ombre, la variable liée : identifiant, clé, nom, collection, type, `distante`. Une variable que Figma ne rend pas donne une liaison illisible, sans arrêter la lecture. Test sur un faux Figma.
  - Dépend de : P46 5.2. Agent : Codex.
- [x] 1.2 (fd642358) Constat C96 dans `packages/kit/src/controles/styles.ts`, inscrit dans `codes.ts`. Candidats : les variables locales de même collection lue, de même nom lu, du type du champ. Un candidat donne une correction, cochée à valeur égale et décochée sinon : c'est la seconde exception, après C20, à la règle des cases décochées du mode Tokens. Zéro ou deux candidats, ou une liaison illisible, donnent un constat sans correction. Une liaison distante se juge seulement quand une collection locale porte son nom de collection lu. Un fichier consommateur lié à sa library ne reçoit donc aucun C96. Tests : `fontsize` vers `font-size`, deux candidats, aucun candidat, valeurs différentes, liaison illisible.
  - Dépend de : 1.1. Agent : Codex ; C86 et C96 lisent la même règle de nom.

## Étape 2. L'écriture

- [x] 2.1 (c079d79e) Le mode Tokens range C96 dans Textes et Ombres, et Appliquer écrit la correction : `setBoundVariable` sur le style de texte, `setBoundVariableForEffect` sur l'effet du style d'ombre. Un test rejoue l'analyse, puis Appliquer, puis une nouvelle analyse sans C96.
  - Dépend de : 1.2. Agent : Codex.

## Étape 3. Le message de l'Exporter

- [x] 3.1 (362a322d) Quand une variable absente vient d'un style, le message de blocage nomme le style et renvoie à Architect. Textes par la skill `rediger-diagnostics-ucm`.
  - Dépend de : 1.2. Agent : Codex.

## Étape 4. Fin

- [x] 4.1 (6670ca06) Vérification complète, `npm run vues`, publication du kit par la skill `publier-paquets` : core 0.21.29, CLI 0.4.137, adapter 0.3.138 servis sur npm.
  - Dépend de : 2.1, 3.1. Agent : conversation principale, `verificateur`.
- [x] 4.2 (e90b8ed8) Recette : les styles de texte ont rejoint le fichier des tokens avec leurs liaisons d'origine, Architect les a reliés aux variables actuelles par C96, puis l'Exporter a publié Button sans blocage.
  - Dépend de : 4.1. Agent : mainteneur.

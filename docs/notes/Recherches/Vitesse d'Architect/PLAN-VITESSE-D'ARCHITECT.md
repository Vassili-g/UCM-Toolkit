# Plan de P61 : vitesse d'Architect

La [recherche](./RECHERCHE-VITESSE-D'ARCHITECT.md) porte les mesures, la cause et la solution retenue. Une case cochée porte le hash de son commit.

## 1. Contre-expertise

Un second Opus a tenu cette étape. Les réponses sont dans la recherche.

- [x] 1.1 Rejouer les mesures et vérifier la cause : la boucle, son origine et sa part du temps.
- [x] 1.2 Chercher les failles du patch.
- [x] 1.3 Chercher les autres boucles du moteur et des contrôles dont le coût est un produit de deux tailles du fichier. Aucune fonction ne dépasse 0,16 s après la correction.
- [x] 1.4 Départager `--jitless` et QuickJS. Les durées d'un rapport du 19 décembre ont suffi, sans geste du mainteneur.
- [x] 1.5 Juger les quatre gains sans prototype et en chercher de meilleurs.
- [x] 1.6 Écrire la solution retenue et les lots de l'étape 2.

## 2. Implémentation

- [x] 2.1 Indexer les pièces internes par clé. Fichier : `pertesDesPieces.ts`. Test : `pertesDesPieces.test.ts` compte les parcours. Gain attendu : 81 s. 43f9f5734
- [x] 2.2 Déduire les propriétés d'une instance de son composant, sans lire la liste des valeurs préférées. Fichiers : `proprietesDeLInstance.ts`, `renvoisDesPieces.ts`, `extractSamples.ts`, `inventaires.ts`. Test : `proprietesDeLInstance.test.ts`. Gain attendu : jusqu'à 37 s. 43f9f5734
- [x] 2.3 Passer les lectures répétées par la mémoire de l'analyse, et alléger la portée, l'élision et le découpage des noms. Fichiers : `exportableNodes.ts`, `porteeDAnalyse.ts`, `elideNeutrals.ts`, `flexLayout.ts`, `extractLayout.ts`, `componentTree.ts`, `composedComponents.ts`, `unsupportedProperties.ts`, `resultat.ts`, puis `ecriture-des-mots.ts` et `nommage.ts` dans le kit. Tests : `exportableNodes.test.ts`, `projectionDesLecteurs.test.ts`. Gain attendu : 6 s de lectures. 43f9f5734
- [x] 2.4 Joindre au rapport téléchargé la durée de chaque étape. Fichiers : `mesure.ts`, `sandbox/analyse.ts`, `sandbox/rapport.ts`. Test : `rapport.test.ts`. 43f9f5734
- [x] 2.5 Montrer au clic les constats de l'analyse lancée à la sélection, corrections grisées jusqu'à la fin de la vérification. L'analyse part 200 ms après la sélection et à l'ouverture du plugin. Fichiers : `sandbox/analyse.ts`, `sandbox/prelecture.ts`, `code.ts`. Tests : `paritesDeSession.test.ts`, `prelectureALaSelection.test.ts`, `verrouDuProvisoire.test.ts`. 9cc6402f3

## 3. Recette

- [ ] 3.1 Le mainteneur analyse le Button dans Figma et donne le rapport téléchargé. La durée est de 14 s au plus. Si les contrôles y prennent plus de 3 s, rouvrir leur passage au Worker. Dépend de : 2.1, 2.2, 2.3, 2.4.
- [ ] 3.2 Le mainteneur sélectionne le Button, attend la fin de l'analyse en arrière-plan, puis clique Analyser. Les constats s'affichent aussitôt, et les gestes dans Figma ne ralentissent pas avant le clic. Dépend de : 2.5.

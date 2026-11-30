# Plan de P31 : UCM Architect relie un composant

Ce plan suit la piste P31 de `docs/notes/Recherches/Evolutions globales/pistes.json`, la [recherche](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md) et la [solution révisée](./SOLUTION-REVISEE.md). Chaque case cochée porte le hash de son commit.

## Règle du plan

- Les essais emploient des composants inventés ou les captures de `_local/recettes/` ; aucune donnée du client n'entre dans un fichier suivi par Git.
- Toute liaison dont la cible n'est pas exacte et unique devient une question.
- Aucun lot de code ne commence avant la case 3.1.
- L'interface se conçoit après la validation du cadrage fonctionnel (1.3), en plusieurs allers-retours de maquettes HTML avec le mainteneur. Une seule maquette ne suffit jamais à valider l'étape 2.
- La construction des variantes par Architect est reportée (décision Q22 de la recherche). Elle ne revient que par la case 4.1.

## Étape 1. Mesure et conception

- [x] 1.1 Mesurer la Préparation sur la capture du Button de `_local/recettes/` : variables proposées, cible de chaque valeur d'axe, questions, valeurs restées en dur, liaisons que le designer poserait encore à la main. (section 6, 382caf7b)
- [x] 1.1b Refaire la mesure sur un composant dessiné en dur : le Button capturé est déjà relié (section 6 de la recherche). (382caf7b)
- [x] 1.1c Analyser les pistes de construction, les critiquer, puis réviser la solution d'après l'usage réel des composants. (2d95525a, 7c92a031, 5102f509)
- [ ] 1.2 Note de conception des gains de précision de « Relier le composant » : P-a à P-e (section 8 de la recherche), la question par case Variant × State dans la liste de la Préparation, la règle `ring`, la recherche du thème sans casse, et le réglage de l'étape 1 en agnostique (section 9). Le brouillon `_local/p31/brouillon-conception-relier.md`, sections 4 à 10, sert de départ.
- [ ] 1.3 (mainteneur). Répondre aux questions de la recherche et valider la note.

## Étape 2. Interface

- [ ] 2.1 Maquettes HTML de la question par case dans la liste de la Préparation, de la carte des composants sans tokens (P-d) et du réglage de l'étape 1 en agnostique, sur la galerie réelle, en sombre, en plusieurs tours : chaque tour reçoit les retours du mainteneur et donne le tour suivant.
- [ ] 2.2 (mainteneur). Valider la maquette du dernier tour. Sans validation, la Préparation et les corrections actuelles restent, et seuls les gains de précision sans écran se livrent (décision Q7).

## Étape 3. Implémentation

- [ ] 3.1 Écrire les lots d'implémentation et leurs cas de test, d'après 1.3 et 2.2. L'écriture d'une liaison dans une surcharge d'instance reste aux cases 8.3 et 8.4 de P22.
- [ ] 3.2 À la livraison, mettre à jour les textes qui réservent Architect au full UCM : `CONCEPT.md`, `README.md`, `packages/plugin-architect/SPEC.md`, la conception P28 et le risque de P28 dans `pistes.json`.
- [ ] 3.3 (mainteneur). Essayer la liaison dans Figma sur le Button du pilote de P30, et dans un fichier non UCM.

## Étape 4. Construction, si la mesure la justifie

- [ ] 4.1 (attend P30). Décider la construction des variantes par Architect d'après l'essai P2 de la solution révisée (case 6.0b de P30) : elle revient seulement si la duplication et le nommage dépassent 4,5 h par composant lourd. Sinon, la case se ferme et le plan l'écrit.

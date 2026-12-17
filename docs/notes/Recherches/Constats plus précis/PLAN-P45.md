# Plan de P45 : constats plus précis

Ce plan suit la piste P45 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la [recherche](./RECHERCHE-CONSTATS-PLUS-PRECIS.md). Chaque case cochée porte le hash de son commit. Les points 1 à 5 renvoient au tableau de la recherche.

## Règle du plan

- Un texte destiné au designer suit la skill `rediger-diagnostics-ucm`. Codex rédige ; la conversation principale relit chaque phrase contre la maquette validée.
- Une donnée que le constat cite arrive par ses arguments, jamais par une lecture du DOM ni par un texte recomposé. Un objet cité (palette, collection, variable, mode) passe par la mention du socle, comme dans les autres constats de P43.
- Les cases d'Architect attendent que la session qui modifie `packages/plugin-architect/src/ui/structure/` ait commité. Avant chaque lot : `git status --short` sur ses chemins.
- Chaque lot commite par chemins explicites (`git commit -- <chemins>`) et coche sa case avec son hash.

## Étape 0. Maquette

- [x] 0.1 (6c6a5fb4) Maquette des quatre constats, avant et après (points 1 à 4). Agent : conversation principale. Chaque constat est figé depuis la galerie réelle de son plugin, puis modifié dans son DOM. Le tableau final pose les questions au mainteneur. Maquette : [MAQUETTE-CONSTATS-PRECIS.html](./Maquettes/MAQUETTE-CONSTATS-PRECIS.html).
- [x] 0.2 (mainteneur) Choix sur la maquette. Dépend de : 0.1. Le mainteneur a délégué les choix : chaque question suit la recommandation de la maquette.
  - Q1 : les modes de la carte des couches vont dans un encart sous la phrase.
  - Q2 : avec un seul mode, l'encart nomme ce mode.
  - Q3 : le geste ne cite pas le mode d'une variable à un seul mode (`mentionDeMode`).
  - Q4 : la carte cite jusqu'à trois palettes d'origine, puis la première suivie du compte des autres.
  - Q5 : primitives passe en mention, comme toute collection citée.
  - Q6 : le geste ne répète pas le mode que la ligne Où cite déjà.

## Étape 1. Palettes

- [x] 1.1 (20555462) La palette source du constat « Palette non copiée » (point 3). Agent : Codex. Dépend de : 0.2.
  - Objectif : l'écriture qui rend l'issue `sans-couleur` rend aussi la palette dont les variables portent les couleurs d'origine. `copieSansCouleur(source)` la cite en mention, en français et en anglais. `ongletGestion.ts` lui passe cette palette.
  - Tests : une palette liée à une seule palette source nomme cette source ; une palette liée à deux sources les nomme toutes deux, ou suit le choix de 0.2.
- [x] 1.2 (20555462) La collection du constat « Tokens non écrits » (point 4). Agent : Codex. Dépend de : 0.2.
  - Objectif : `coucheInterdite(palette, nom)` cite la collection dans une mention propre, et la phrase ne la répète plus.
  - Test : le constat d'une destination dans Theme porte deux mentions, la palette et la collection.

## Étape 2. Carte du socle

- [x] 2.1 (a03b6783) La carte de constat expose son état et ses actions (point 5). Agent : `implementeur-exigeant` (plusieurs lecteurs d'une même carte). Dépend de : commit de la session Architect.
  - Objectif : `creerCarteDeConstat` rend, avec l'élément, de quoi figer les réponses et lister les boutons d'action. `aFaire.ts` d'Architect et `ongletVerification.ts` de Palettes passent par là.
  - Tests : un test du socle refuse, hors de `packages/plugin-socle/src/ui/`, toute lecture de `.carte-constat-reponse` ou de `.carte-constat-actions` ; les tests existants des deux onglets passent sans changer leurs attentes.

## Étape 3. Architect

- [x] 3.1 (30dddffb) Les modes nommés dans la carte des variables liées à une couche (point 1). Agent : Codex. Dépend de : 0.2, commit de la session Architect.
  - Objectif : `carteDeCouche` (`src/ui/structure/lecture.ts`) pose les modes du groupe dans un encart de la carte. `variablesQuiVisentUneCouche` ne compte plus les modes.
  - Test : un groupe sur les modes Light et Dark rend un encart qui les nomme, et une phrase sans nombre de modes.
- [x] 3.2 (30dddffb) La variable et le mode dans les gestes « choisir la cible » et « changer sa cible » (point 2). Agent : Codex. Dépend de : 0.2, 3.1.
  - Objectif : les fonctions de `src/ui/structure/lecture.ts` qui choisissent `choisirLaCible` ou `changerSaCible` passent la variable et le mode du constat. Le geste les cite en mention.
  - Tests : un lien à corriger nomme sa variable et son mode ; une question sans candidat nomme la variable.

## Étape 4. Clôture

- [x] 4.1 (6e18e469) Vérification complète. Agent : `verificateur`. `npm test`, `npm run typecheck`, `npm run build`, `npm run galerie:plugin -- architect` et `-- palettes`. Dépend de : 1.1, 1.2, 2.1, 3.1, 3.2.
- [x] 4.2 (mainteneur, 90793c2f) Recette dans Figma d'Architect et de Palettes. Dépend de : 4.1.
- [ ] 4.3 Archivage du sujet avec la skill `archiver-un-sujet`. Dépend de : 4.2.

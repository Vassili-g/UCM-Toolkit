# Plan de P37 : UCM Architect signale les calques mal nommés

Ce plan suit la piste P37 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la [recherche](./RECHERCHE-NOMMAGE-DES-CALQUES.md), sections 5 à 7. Chaque case cochée porte le hash de son commit.

## Règle du plan

- Les tests emploient des composants inventés. Les captures de `_local/p22/` et les nouvelles captures du mainteneur n'en sortent que des chiffres.
- Une proposition de nom vient d'une règle écrite qui donne un seul candidat pour chaque cible. Sinon, une question à champ libre. Rien n'arrive coché.
- Chaque lot de code commence par ses tests rouges, et en donne le nombre avant le code.
- Un lot qui change le contenu publiable du kit monte le chiffre du bas de sa version, avec `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur et les tests de la racine. La publication attend la case 4.4.
- Un lot d'Architect qui écrit dans Figma se teste jusqu'à `src/ecriture`.

## Étape 1. Conception

- [x] 1.1 Recherche, mesure sur deux captures et décisions du mainteneur sur Q1 et Q2. (544b4c1f, 86332e59)
- [x] 1.2 Critique de Codex (`_local/p37/codex/CRITIQUE-P37.md`), corrections de la recherche et plan en sous-lots. (88324372)

## Étape 2. Kit

- [x] 2.1 Lot 1a, définitions du référentiel. Agent : `implementeur`. Dépend de : 1.2. (748dddac)
  - Objectif : `nomParDefautDeFigma(nom, type)` et `estUnTraceDeDessin` dans `packages/kit/src/referentiel/layers.ts`, selon la table et la définition du dessin de la section 5 de la recherche. La Préparation lit `nomParDefautDeFigma`, et la regex `NOM_PAR_DEFAUT` de `packages/kit/src/controles/preparation.ts` disparaît.
  - Tests : (1) chaque mot de la table, avec et sans numéro, en minuscules et entouré d'espaces, est par défaut pour son type ; (2) un nom vide est par défaut pour tout type ; (3) une frame `Text` ou `Image`, un texte `Frame 2` et une instance `Frame 3` ne le sont pas ; (4) un `VECTOR` dans un groupe de tracés est dans un dessin, un `VECTOR` frère d'un texte ne l'est pas, un `RECTANGLE` n'est jamais un tracé ; (5) la Préparation pose toujours la question `nom:Frame 12` pour une frame et ne la pose plus pour un texte nommé `Frame 12`.
  - Fin : `npm run test --workspace @ucm-kit/core`, tests de la racine, `npm run typecheck`.
- [x] 2.2 Lot 1b, relevé des textes et des propriétés. Agent : `implementeur-exigeant` (kit et Architect, plusieurs lecteurs du relevé). Dépend de : 2.1. (366cb9f5)
  - Objectif : `LayerLu` porte `autoRename` pour un texte et les références de propriété du calque (`characters`, `visible`, échange d'instance), complètes avec leur suffixe `#…`. Le relevé d'Architect (`packages/plugin-architect/src/releveDuComposant.ts`) les remplit pour les calques propres de l'hôte et des maîtres locaux de pièces. `packages/plugin-architect/src/sandbox/capture.ts` capture `autoRename`. Une donnée absente reste absente.
  - Tests : (1) un texte à `autoRename` vrai, faux et absent donne les trois relevés ; (2) un texte piloté par `Label#234:0` porte cette référence entière ; (3) un calque d'une dépendance ne porte pas ces champs au titre de l'hôte ; (4) une capture ancienne sans `autoRename` se charge et rend un relevé sans ce champ, au lieu de lever (`packages/plugin-architect/tests/outils/capture.ts`).
  - Fin : tests du kit et `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 2.2b Reconstruire Architect par `npm run build:plugin -- architect`, puis (mainteneur) prendre une nouvelle capture du Button et de StressTest, qui relève `autoRename`. Dépend de : 2.2. (10e00ec6)
- [x] 2.2c Mesurer sur ces captures les textes à `autoRename` vrai et les références `characters`, pièces comprises. Si aucun texte réel ne porte de référence `characters` lisible, revoir C90 et C91 dans la recherche avant le lot 2.3b. Dépend de : 2.2b. (10e00ec6)
- [x] 2.3 Lots 2a à 2c, contrôles. Dépend de : 2.2. (fa244394, a4544871, 787cfa3c)
  - [x] 2.3a Lot 2a, portée commune et C89. Agent : `implementeur`. (fa244394)
    - Objectif : une fonction du kit rend les calques propres de chaque propriétaire selon la portée commune de la section 5 de la recherche, à part de `dansInstances`. `estUnTraceDeDessin` reçoit toujours la racine du variant dans sa liste, lit `LayerLu.autoLayout` et traite un propriétaire fait seulement de tracés comme un dessin. C89 entre au catalogue `packages/kit/src/controles/codes.ts` et rend un constat `corriger` par propriétaire, qui liste les calques et leurs variants.
    - Tests : (1) une frame `Frame 12` et un rectangle `Rectangle 3` imbriqué deux niveaux plus bas donnent un seul C89 qui les liste ; (2) un calque masqué compte ; (3) les `Vector` d'un dessin, le `Vector` seul d'un composant d'icône, une frame `Text`, une instance et les calques d'une dépendance restent silencieux ; (4) le maître local d'une pièce posé deux fois donne un seul constat à son nom ; (5) le contenu qu'un hôte met dans le `SLOT` d'une pièce sort, le contenu par défaut d'un `SLOT` de l'hôte compte.
  - [x] 2.3b Lot 2b, C90 et C91. Agent : `implementeur`. Attend la mesure de 2.2c. (a4544871)
    - Objectif : C90 (`verifier`) et C91 (`verifier`) selon la section 5 de la recherche. C91 apparie par une référence de propriété commune qui pilote exactement un calque dans chaque variant, jamais par la position.
    - Tests : (1) un texte à `autoRename` vrai piloté par une propriété `TEXT` donne C90 ; (2) le même texte sans propriété, ou sans `autoRename` relevé, reste silencieux ; (3) deux textes de deux variants pilotés par la même propriété et nommés `Title` et `Titre` donnent C91 ; (4) deux textes intervertis entre deux variants, chacun gardant son nom et sa propriété, restent silencieux ; (5) une icône dont l'instance change de composant selon le variant reste silencieuse ; (6) deux variants d'une pièce ne se comparent jamais à ceux de l'hôte ; (7) une propriété qui pilote un titre et un sous-titre dans chaque variant, nommés autrement d'un variant à l'autre, reste silencieuse.
  - [x] 2.3c Lot 2c, propositions. Agent : `implementeur-exigeant` (Préparation, C25, C66 et contrôles lisent le segment d'élément). (787cfa3c)
    - Objectif : sorte de correction `nom-de-calque` dans `packages/kit/src/controles/constat.ts`, avec l'identifiant de chaque cible et la validation d'une saisie. Les propositions suivent la section 6 de la recherche : segment d'élément commun des tokens liés, nom de propriété sans suffixe, aucune pour C91. Une proposition se calcule par cible et ne s'étend qu'aux calques pilotés par la même propriété dont les données donnent le même nom.
    - Tests : (1) un calque `Frame 12` lié à deux tokens d'élément `badge` reçoit `badge` ; lié à `badge` et `container`, il reçoit une question ; (2) `Label#234:0` donne `Label` ; une propriété qui pilote deux textes, ou un frère déjà nommé `Label`, donne une question qui montre les cibles ; (3) un calque dont une règle `@icons` cite le nom ne reçoit aucune proposition, et le constat le dit ; (4) aucune proposition n'est cochée ; (5) une saisie vide, ou qui contient `/`, est refusée.

## Étape 3. Architect

- [x] 3.1 Lot 3a, constats et questions dans le panneau. Agent : `implementeur`, textes par Claude avec la skill `rediger-diagnostics-ucm`. Dépend de : 2.3. (8c4440f9)
  - Objectif : `packages/plugin-architect/src/sandbox/analyse.ts` rend C89, C90 et C91. Le panneau les montre avec leurs calques et sélectionne le calque visé. `packages/plugin-architect/src/sandbox/questions.ts` accepte une réponse saisie, rangée par cible. La galerie des états montre un composant aux trois constats, en sombre.
  - Tests : (1) une analyse d'un composant inventé aux noms par défaut rend un C89 et ses lignes ; (2) une réponse saisie à une question de nom arrive jusqu'à la correction ; (3) une question sans candidat accepte la saisie au lieu de la rejeter.
- [x] 3.2 Lot 3b, écriture des renommages. Agent : `implementeur-exigeant` (écriture dans le document, plusieurs cibles par lot). Dépend de : 3.1. (e580f220)
  - Objectif : `packages/plugin-architect/src/ecriture/` écrit `node.name` sur le calque local de chaque cible cochée, jamais dans une instance ni dans un maître distant. Il relit les données de chaque cible avant d'écrire, et pose un seul point d'annulation par lot, comme les écritures sur le composant. `packages/plugin-architect/SPEC.md` ajoute la ligne « Nom d'un calque du composant analysé » à sa table des écritures, défaite par Ctrl+Z.
  - Tests : (1) Appliquer rejoué jusqu'à `src/ecriture` renomme les trois calques cochés et laisse les autres ; (2) un maître distant est refusé et le constat le dit ; (3) une cible dont la propriété a changé depuis l'analyse n'est pas renommée ; (4) le moteur du socle exporte le composant avant et après, et seule la clé du calque renommé change, et l'icône d'une règle `@icons` reste trouvée.
- [x] 3.3 Lot 3c, renommage par la Préparation. Agent : `implementeur-exigeant`. Dépend de : 3.2. (b8b18b2d)
  - Objectif : la réponse à une question `nom:…` de la Préparation renomme le calque dans le fichier des composants avant de ranger la préparation. Le nom choisi reste relié aux identifiants visés.
  - Tests : (1) le parcours Préparer, Ranger, Créer, Lier, puis une nouvelle analyse, où le calque porte le nom choisi, et `tokenVautPourLeLayer` garde le candidat de C25 ; (2) la preuve de `_local/p37/codex/preuves.ts` devient un test du kit qui passe.

## Étape 4. Mesure, recette et publication

- [x] 4.2b Passe de vérification croisée : des chasseurs Opus et Codex explorent chaque zone critique de la piste, en tours alternés, jusqu'à un tour sans faille prouvée. Chaque faille est corrigée avec un test de régression. Dépend de : 3.3. Tours 1 à 7 faits ; le tour 7 ne trouve aucune faille bloquante (fd5ba328).
  - [x] 4.2b1 Tour 1 (Opus) : 9 failles prouvées sur le nommage des calques et la Préparation, plus 2 sur leur écriture depuis le panneau (Appliquer n'envoyait pas le renommage ; « Ne plus proposer » le laissait applicable). Corrigées. (b2130fd1)
  - [x] 4.2b2 Tour 2, moteurs inversés : Opus là où Codex a chassé, Codex là où Opus a chassé. Puis tours 3 à 7 ciblés par famille de défaut (ccd62464, 70ac519e, e0df2238, 3e8e6b50, 014a8a60, fd5ba328).
- [x] 4.1 Reconstruire Architect par `npm run build:plugin -- architect`, puis (mainteneur) reprendre la capture du Button et de StressTest. Dépend de : 3.3. Recette considérée faite par le mainteneur (6 décembre).
- [x] 4.2 Mesurer C89, C90 et C91 sur les deux nouvelles captures. Chaque constat rendu se justifie, ou devient un test rouge et sa correction. Dépend de : 4.1. Recette considérée faite par le mainteneur (6 décembre).
- [x] 4.3 (mainteneur). Recette dans Figma : analyser un composant construit avec des noms par défaut, appliquer des renommages, vérifier que Ctrl+Z rétablit les noms et `autoRename`, puis renommer un calque surchargé dans une instance d'un autre fichier après publication de la library et noter ce que l'instance garde. Dépend de : 4.2. Recette considérée faite par le mainteneur (6 décembre).
- [x] 4.4 Publier `@ucm-kit/core`, `@ucm-kit/cli` et `@ucm-kit/adapter-typescript` selon la skill `publier-paquets`. Dépend de : 4.3, 4.2b. Publication commune de P37 à P42 : core 0.19.42, cli 0.4.72, adapter 0.3.74 (run 47683531662, à 6617d064).

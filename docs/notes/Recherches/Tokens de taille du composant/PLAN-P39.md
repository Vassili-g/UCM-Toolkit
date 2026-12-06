# Plan de P39 : tokens de taille du composant

Ce plan suit la piste P39 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la [recherche](./RECHERCHE-TOKENS-DE-TAILLE-DU-COMPOSANT.md), sections 2 et 3. Chaque case cochée porte le hash de son commit.

## Règle du plan

- Les tests emploient des composants inventés (`Pastille`, `Jauge`, `Balise`).
- Chaque lot de code commence par ses tests rouges, et en donne le nombre avant le code.
- Le premier lot qui change le contenu publiable du kit monte le chiffre du bas de sa version, avec `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur et les tests de la racine (`versionSuitLeContenu`). La publication attend la case 4.3.
- P37 et P38 modifient en même temps la version du kit, et P38 modifie `packages/plugin-architect/src/ui/textes/ignores.ts` et `packages/plugin-architect/src/ui/ignores/modele.ts`. Un lot qui touche ces fichiers commence par `git status` et attend que l'autre piste ait commité les siens. Les commits se font par chemins explicites.

## Étape 1. Conception

- [x] 1.1 Recherche, critique de Codex et décisions du mainteneur. (d9df2376)

## Étape 2. Kit

- [x] 2.1 Lot 1, forme et écritures des tailles. Agent : `implementeur-exigeant`. Dépend de : 1.1. (6487a324)
  - Objectif : `FORMES_DES_CHEMINS.components` (`packages/kit/src/referentiel/architecture.ts`) reçoit la forme `components:size-du-composant`, à trois positions exactes (composant, famille de tokens `size`, taille). La position de taille refuse les termes de `REGISTRE_PROPRIETES_COMPOSANT`, pour que `Button/Size/radius` garde la lecture de `components:size`. Le registre des tailles (`packages/kit/src/referentiel/vocabulaire.ts`) reconnaît les écritures entières des crans (`extra-large` et `extra-small` pour `xl` et `xs`, à côté de `small`, `medium`, `large`). `base` vaut le cran Medium pour la comparaison avec un variant, sans C10 ni renommage par Nomenclature, dans aucune collection. Une seule source pour ces écritures : les lecteurs (`memeValeurDAxe` de `packages/kit/src/controles/nommage.ts`, C15 de `packages/kit/src/controles/mapping.ts`, le lexique et la normalisation) l'appellent.
  - Tests : (1) `Jauge/Size/sm`, `xl`, `2xl`, `1-5` (axe à valeur `1.5`) et `Compact` (axe `Density`) se lisent par la nouvelle forme ; (2) `Jauge/Size/base` se lit avec l'axe Small, Medium, Large, Extra Large ; (3) `Balise/Size/radius` et `Balise/Size/Large/radius` gardent leur lecture, y compris avec une valeur de variant `radius` ou `width` ; (4) `Balise/Size/lg/hover`, `Balise/Size/label/sm`, `Balise/Size/radius/lg` et `Balise/Size` restent refusés ; (5) un relevé de quatre variants Small, Medium, Large, Extra Large qui lient largeur et hauteur à `sm`, `base`, `lg`, `xl` ne rend aucun C32 ni C10 ; (6) `Jauge/Size/Small` rend C10 vers `sm`, `Jauge/Size/Extra-Large` rend C10 vers `xl` ; (7) Nomenclature renomme `Extra-Large` en `xl` et ne renomme pas `base`, ni dans `components` ni en typographie ; (8) chaque variant lié au cran du suivant rend huit C15 sur huit liaisons fausses, dont les deux vers `xl`, puis huit C22 corrigés ; (9) `md` et `base` présents dans le même composant valent tous deux Medium, sans renommage proposé.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- socle`, `node scripts/run-tests.cjs`, `npm run typecheck`.
- [x] 2.2 Lot 2, lecteurs du cran final. Agent : `implementeur-exigeant`. Dépend de : 2.1. (b8f0f1bd)
  - Objectif : `roleDeLaPosition` (`packages/kit/src/controles/nommage.ts`) compte aussi le dernier segment quand la lecture y place une taille ; son commentaire suit. `proprieteDuToken` et ses appels (`packages/kit/src/controles/remplacantDAlias.ts`, avec et sans lecture, chargement des valeurs de layout et mode Tokens) passent par une reconnaissance partagée : une propriété explicite garde la priorité ; un token de la nouvelle forme est une longueur, de famille de layout `sizing`, qui garde sa valeur propre hors échelle comme `width` et `height` (`TAILLES_LIBRES` de `packages/kit/src/controles/corrections.ts`) ; un suffixe inconnu sans contexte d'axes ne reçoit aucune proposition. C29 ne propose jamais ce token pour un `gap` ou un `radius`.
  - Tests : (1) un axe `Type` à valeurs Compact et Comfortable, écrites en dernier segment, prend le rôle taille ; (2) `Jauge/Size/sm` aliasé vers une primitive de 16, avec `Sizing/4` à 16, reçoit l'alias `Sizing/4`, dans l'analyse et dans le mode Tokens ; (3) à 17, il ne reçoit aucun alias ; (4) `Balise/Size/radius` garde l'alias de la famille `radius` ; (5) `Balise/Size/dense` sans axe ne reçoit rien ; (6) trois variants sans liaison de dimension rendent six C24 depuis Small ; (7) des tokens qui valent 16 en Light et 24 en Dark rendent quatre C63 ; (8) un cran sans token rend C7 et C33 ; (9) des tokens sans liaison rendent C32 `inutilise` avec leurs identifiants ; (10) quatre instances d'icône dans un hôte gardent leurs quatre C66 ; (11) aucun candidat C29 de largeur ou de hauteur n'apparaît.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- architect`, `node scripts/run-tests.cjs`, `npm run typecheck`.
- [x] 2.3 Lot 2b, C66 dans le composant d’icône. Agent : `implementeur`. Dépend de : 1.1. Recherche, section 4. (6487a324)
  - Objectif : `controlerLesIcones` (`packages/kit/src/controles/typographie.ts`) ne rend pas les motifs `autre-composant` et `pas-une-instance` quand le composant analysé est un composant d'icône, reconnu par `motDIconeCertainDansLeNom(releve.jeu.nom)` de `packages/kit/src/referentiel/layers.ts`. Les motifs de taille et de couleur restent jugés. La règle s'écrit dans l'invariant de C66.
  - Tests : (1) un composant `Icon` dont le calque `glyph` est une instance de `carre-pointille`, pilotée par une propriété d'échange `Glyph`, ne rend aucun C66 `autre-composant` ; (2) un hôte `Balise` qui pose la même instance rend toujours C66 `autre-composant` ; (3) un hôte `IconButton` aussi.
  - Fin : `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`, `npm run typecheck`.

## Étape 3. Architect

- [x] 3.1 Lot 3, regroupement des C32 dans l'affichage. Agent : `implementeur`. Dépend de : 2.2. (fb257591)
  - Objectif : les C32 de même famille de tokens (taille ou couleur) et de même motif s'affichent dans une seule carte (`packages/plugin-architect/src/ui/ignores/modele.ts`). La carte nomme chaque token du groupe. Un C32 qui porte une correction ou une question reste hors du groupe. Le filtre des ignorés s'applique avant le regroupement ; Ignorer et Ne plus ignorer parcourent les membres du groupe ; aucun identifiant de groupe n'est enregistré dans les données partagées.
  - Tests : (1) quatre C32 `nom-illisible` de taille donnent une carte qui nomme les quatre tokens ; (2) un C32 de couleur forme sa propre carte ; (3) avec un token ignoré, la carte nomme les trois autres ; (4) Ignorer sur la carte enregistre quatre identifiants individuels ; (5) un C32 avec correction reste seul.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 3.3 Lot 3b, C67 `icones-permises-non-lues` masqué pour le designer. Agent : `implementeur`. Dépend de : 1.1. Recherche, section 4. (354569d3)
  - Objectif : le panneau d'Architect (`packages/plugin-architect/src/ui/panneau/informations.ts`) n'affiche plus l'information C67 de cause `icones-permises-non-lues`. Le constat reste dans le rapport de débogage. La phrase `iconesPermisesNonLues` de `packages/plugin-architect/src/ui/textes/ignores.ts` part si plus rien ne la lit. Les autres causes de C67 restent affichées.
  - Tests : (1) un C67 `icones-permises-non-lues` ne donne aucune ligne d'information ; (2) un C67 `icone-non-pilotee` en donne toujours une ; (3) le rapport exporté garde le constat.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 3.2 Lot 4, texte de C32. Conversation principale, skill `rediger-diagnostics-ucm`. Dépend de : 3.1. (fb257591)
  - Objectif : la phrase et le statut de C32 `nom-illisible` dans `packages/plugin-architect/src/ui/textes/ignores.ts`. La phrase nomme le ou les tokens. Le statut donne la forme attendue avec un exemple tiré du composant : pour une taille, `<Composant>/Size/<cran>`, `<Composant>/Size/<mesure>` ou `<Composant>/Size/<Taille>/<mesure>` ; pour une couleur, un nom qui finit par un rôle (`background`, `foreground`, `text`, `icon`, `border`).
  - Tests : (1) le texte d'un C32 de taille cite la forme et l'exemple ; (2) celui d'un C32 de couleur cite les rôles ; (3) `packages/plugin-architect/tests/textesDeLaMatriceEtDesIcones.test.ts` suit.
  - Fin : `npm run test:paquet -- architect`, `node scripts/controle-style.mjs` sur les textes.

## Étape 4. Clôture

- [x] 4.1 Documents. Conversation principale. Dépend de : 3.2. (fb257591)
  - `packages/kit/invariants/referentiel.md` : la forme du cran final, `base`, les écritures entières, la réserve des mots de mesure, et la règle de C32 `nom-illisible`. `packages/kit/CARTE.md` et `packages/plugin-architect/SPEC.md` suivent. Puis `npm run agents:diff`.
- [x] 4.2 Vérification complète par un `verificateur` : `npm test`, `npm run typecheck`, `npm run build`, `npm run vues`. Puis `npm run build:plugin -- architect`. Dépend de : 4.1. (74e25004)
- [x] 4.2b Passe de vérification croisée : des chasseurs Opus et Codex explorent chaque zone critique de la piste, en tours alternés, jusqu'à un tour sans faille prouvée. Chaque faille est corrigée avec un test de régression. Dépend de : 4.2. Tours 1 à 7 faits ; le tour 7 ne trouve aucune faille bloquante (fd5ba328).
  - [x] 4.2b1 Tour 1 (Codex) : 4 failles prouvées (cran personnalisé non chargé, alias selon le mode, échelle illisible écrite en dur, C66 sur des fills illisibles). Corrigées. (b2130fd1)
  - [x] 4.2b2 Tour 2, moteurs inversés : Opus là où Codex a chassé, Codex là où Opus a chassé. Puis tours 3 à 7 ciblés par famille de défaut (ccd62464, 70ac519e, e0df2238, 3e8e6b50, 014a8a60, fd5ba328).
- [x] 4.3 Publication de `@ucm-kit/core`, de la CLI et de l'adaptateur, selon la skill `publier-paquets`. Dépend de : 4.2b. Publication commune de P37 à P42 : core 0.19.42, cli 0.4.72, adapter 0.3.74 (run 47683531662, à 6617d064).
- [x] 4.4 (mainteneur) Relancer l'analyse d'Icon. Aucun C32 sur `Icon/Size/sm`, `base`, `lg` et `xl`. Dépend de : 4.2. Recette considérée faite par le mainteneur (6 décembre).

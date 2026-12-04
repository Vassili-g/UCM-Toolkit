# Plan de P40 : constats du rapport de Button

Ce plan suit la piste P40 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la [recherche](./RECHERCHE-CONSTATS-DU-RAPPORT-DE-BUTTON.md), sections 1 et 2. Chaque case cochée porte le hash de son commit.

## Règle du plan

- Les tests emploient des composants inventés (`Pastille`, `Jauge`, `Balise`). Ils reproduisent les cas de Button sans recopier ses noms de variants.
- Chaque lot de code commence par ses tests rouges, et en donne le nombre avant le code.
- Le premier lot qui change le contenu publiable du kit monte le chiffre du bas de sa version, avec `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur et les tests de la racine (`versionSuitLeContenu`). Un lot suivant remonte ce chiffre seulement si une autre piste a publié le kit entre-temps. La publication attend la case 4.3.
- P37, P38 et P39 modifient en même temps la version du kit, `packages/kit/src/controles/releve.ts`, `codes.ts`, `index.ts`, `packages/plugin-architect/src/ui/textes/ignores.ts` et `packages/plugin-architect/src/ui/ignores/modele.ts`. Un lot qui touche ces fichiers commence par `git status` et attend que l'autre piste ait commité les siens. Les commits se font par chemins explicites, jamais par `git add -A`.
- Une correction se prouve par un test qui rejoue Appliquer jusqu'à `packages/plugin-architect/src/ecriture/`.

## Étape 1. Conception

- [x] 1.1 Diagnostic du rapport, audit des lecteurs du kit et décisions du mainteneur. (6aeb070d)

## Étape 2. Kit et socle

- [x] 2.1 Lot 1, seuil d'une paire du thème. Agent : `implementeur-exigeant`. Dépend de : 1.1. (2ac761f8)
  - Objectif : `packages/kit/src/emplois/garanties.ts` exporte une fonction qui rend le seuil (`texte` ou `nonTexte`) de la garantie qui contient une paire, formée d'une variable du thème au premier plan et d'un fond (variable du thème, page ou carte). Elle rend `null` pour une paire qu'aucune garantie ne contient. Trois lecteurs l'appellent à la place de leur seuil par type de calque, au niveau AA seulement : `estGaranti` et la mesure de C49 dans `packages/kit/src/controles/accessibilite.ts`, qui retrouvent la variable du thème du fond peint par `variableDuThemeAtteinte` ; `seuilDuCalque` dans `packages/kit/src/controles/gardeDuDessin.ts` ; `packages/kit/src/lecteurs/diagnostic-contrastes.mjs` pour `ucm check`. Une paire hors garantie garde le seuil WCAG actuel. Une icône suit la garantie de sa paire, comme un texte. Le lot relit aussi `VARIABLES_GARANTIES` de `packages/couleur/src/garantie.ts` et `PLAGE_DU_TEXTE_DES_BOUTONS` de `packages/plugin-palettes/src/ui/configuration.ts` contre les décisions qui les fondent, et rend une ligne par point : voulu, ou divergence à ajouter au lot.
  - Tests : (1) `surface/foreground` sur `surface/pressed` à 3,82 ne rend aucun C49, en texte comme en icône ; (2) la même paire à 2,9 rend C49 avec le seuil 3 ; (3) `surface/foreground` sur `surface/hover` à 4,2 rend C49 avec le seuil 4,5 ; (4) une paire hors garantie (`page/foreground` sur `surface/pressed`) garde 4,5 ; (5) une proposition C59 vers `surface/foreground` sur `surface/pressed` à 3,82 reste une correction, pas une question ; (6) `ucm check` ne rend aucun constat de contraste sur un contrat qui lie cette paire à 3,82 ; (7) au niveau AAA, la paire garde le seuil WCAG.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- cli`, `node scripts/run-tests.cjs`, `npm run typecheck`.
- [x] 2.2 Lot 2, interaction vers un calque absent. Agent : `implementeur`. Dépend de : 1.1. (166abbbc)
  - Objectif : `changeSeulementDeVariante` (`packages/plugin-socle/src/composant/contract/unsupportedProperties.ts`) exempte aussi une action `CHANGE_TO` dont la destination n'existe plus dans le fichier. Le socle le vérifie par la lecture de Figma, jamais par la seule absence du jeu : une destination qui existe hors du jeu reste une perte. Une lecture refusée garde la perte.
  - Tests : (1) une interaction vers une destination absente ne rend aucun point d'export ; (2) une interaction vers un cadre d'une autre page rend le point actuel ; (3) une interaction vers un variant du jeu reste exemptée ; (4) une lecture refusée rend le point actuel.
  - Fin : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`, `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 2.3 Lot 3, liaisons sans effet. Agent : `implementeur-exigeant`. Dépend de : 2.1, et des commits de P37 sur `releve.ts`, `codes.ts` et `index.ts`. (7fb0e423)
  - Objectif : le relevé (`packages/plugin-architect/src/releveDuComposant.ts`) lit les effets visibles et la découpe (`clipsContent`) de chaque layer dans `LayerLu` (`packages/kit/src/controles/releve.ts`) ; absents, ils comptent comme un effet. Un module du kit dit si un champ lié est sans effet : une épaisseur de contour (`strokeWeight` et les quatre côtés) sur un layer sans contour visible ; un rayon (`cornerRadius` et les quatre coins) sur un layer sans remplissage visible, sans contour visible, sans effet et sans découpe. Une peinture non lue n'est jamais sans effet. Un nouveau code, le premier libre de `codes.ts` au moment du lot, porte une correction de sorte `delier` (`packages/kit/src/controles/constat.ts`) : la liaison se retire, et un rayon revient à 0. L'écriture (`packages/plugin-architect/src/ecriture/`) vérifie que la variable liée est encore celle de `avant`, puis retire la liaison. La correction est cochée. C80 (`couche.ts`), C86 (`ancienneLibrary.ts`) et C29 (`corrections.ts`) ne jugent plus un champ sans effet ; la garde de l'épaisseur du relevé rejoint la règle du kit.
  - Tests : (1) une racine sans dessin, rayon lié à une variable de layout et épaisseur liée à une variable désactivée, rend le nouveau code et aucun C80, C86 ni C29 ; (2) la même racine avec un remplissage visible garde C80 sur le rayon ; (3) avec une ombre, ou avec la découpe, le rayon garde C80 ; (4) une épaisseur liée sous un contour visible garde C86 ; (5) des peintures non lues ne rendent jamais le nouveau code ; (6) Appliquer retire la liaison et remet le rayon à 0 jusqu'à l'écriture ; (7) une variable liée qui a changé depuis l'analyse n'est pas retirée.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- architect`, `node scripts/run-tests.cjs`, `npm run typecheck`.
- [x] 2.4 Lot 4, C86 côté par côté et suffixe de la référence. Agent : `implementeur`. Dépend de : 2.3. Fait avant 2.3, sans fichier commun avec P37. (b0deeeda)
  - Objectif : `longueurDuLayer` (`packages/kit/src/controles/ancienneLibrary.ts`) lit `strokeTopWeight`, `strokeRightWeight`, `strokeBottomWeight` et `strokeLeftWeight` par l'épaisseur du layer, que le relevé ne rend que si les quatre côtés sont égaux. Sans candidat de même nom, C86 propose une correction quand une seule variable active, du type du champ, porte le nom ancien suivi de `-weight`, que ce nom est un chemin de la référence UCM (`LAYOUT` de `packages/kit/src/referentiel/reference.ts`), et que sa valeur égale celle du layer dans le mode du variant. `clesDesCandidatsDeRepliDeLAncienneLibrary` charge ces candidats. La règle écrite de `aRelire` nomme ce cas.
  - Tests : (1) `Stroke/Outline` à 1 px, lié côté par côté, reçoit la correction vers `Stroke/outline-weight` à 1 px ; (2) `Stroke/Ring` à 4 px ne reçoit rien vers `Stroke/ring-weight` à 2 px ; (3) une liaison de `strokeWeight` seule suit la même règle ; (4) deux candidats à suffixe ne donnent aucune correction ; (5) un nom hors de la référence (`Stroke/Hairline-weight`) ne donne aucune correction ; (6) côté par côté, la question de repli du groupe apparaît quand la règle du suffixe ne s'applique pas.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- architect`, `npm run typecheck`.

## Étape 3. Architect

- [x] 3.1 Lot 5, cartes. Agent : `implementeur`. Dépend de : 2.3, 2.4, et des commits de P38 et P39 sur `ignores.ts` et `modele.ts`. (3be281e8)
  - Objectif : dans `packages/plugin-architect/src/ui/ignores/modele.ts`, les constats du nouveau code forment une seule carte par composant ; C80 se groupe par token, famille de champ (les quatre coins comptent comme un rayon, les quatre côtés comme une épaisseur) et chemin de calque ; C86 et C80 comptent le calque racine de chaque variant comme un seul chemin. Les corrections `delier` ont leur clé et leur section dans `packages/plugin-architect/src/ui/corrections/modele.ts`. C53 reçoit le nombre de variants exclus. Les textes restent provisoires.
  - Tests : (1) 48 racines sans dessin donnent une carte ; (2) 192 C80 de quatre coins sur 48 variants donnent une carte ; (3) 48 C86 de racine donnent une carte ; (4) un C80 sur deux calques différents donne deux cartes ; (5) Ignorer sur une carte groupée enregistre chaque identifiant.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 3.2 Textes. Conversation principale, skill `rediger-diagnostics-ucm`. Dépend de : 3.1. (3be281e8)
  - Objectif : la phrase et le statut de la carte des liaisons sans effet, des cartes groupées de C80 et C86, et de C53 au pluriel, dans `packages/plugin-architect/src/ui/textes/`.
  - Fin : `npm run test:paquet -- architect`, `node scripts/controle-style.mjs` sur les textes.

## Étape 4. Clôture

- [x] 4.1 Documents. Conversation principale. Dépend de : 3.2. (3be281e8, faa53edc)
  - Les invariants des contrôles du kit (C49, C80, C86, C29, le nouveau code), `packages/kit/CARTE.md`, `packages/plugin-architect/SPEC.md` et le socle suivent. Puis `npm run agents:diff`.
- [ ] 4.2 Vérification complète par un `verificateur` : `npm test`, `npm run typecheck`, `npm run build`, `npm run vues`. Puis `npm run build:plugin -- architect` et `npm run build:plugin -- exporter`. Dépend de : 4.1.
- [ ] 4.3 Publication de `@ucm-kit/core`, de la CLI et de l'adaptateur, selon la skill `publier-paquets`. Dépend de : 4.2.
- [ ] 4.4 (mainteneur) Relancer l'analyse de Button et appliquer les corrections. Une carte retire les liaisons sans effet des 48 variants ; `Stroke/Outline` se relie à `Stroke/outline-weight` ; aucun C49 sur Text/Pressed ; aucun C42. Dépend de : 4.2.

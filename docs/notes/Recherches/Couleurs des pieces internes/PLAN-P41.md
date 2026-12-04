# Plan de P41 : couleurs des pièces internes

Ce plan suit la piste P41 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la [recherche](./RECHERCHE-COULEURS-DES-PIECES-INTERNES.md), section 3. Chaque case cochée porte le hash de son commit.

## Règle du plan

- Les tests emploient des composants inventés : un hôte `Pastille` et sa pièce neutre `.enveloppePastille`, un hôte `Groupe` et sa pièce à couleur propre `.Segment`. Ils reproduisent les cas de Button et du cas d'étude sans recopier leurs noms.
- Chaque lot de code commence par ses tests rouges, et en donne le nombre avant le code.
- Le verdict d'une couleur de pièce n'a qu'une source, `verdictDeLaCouleur` (`packages/kit/src/controles/couleursDesPieces.ts`). Aucun lot ne recopie sa règle dans Architect ou dans le socle.
- Le premier lot qui change le contenu publiable du kit monte le chiffre du bas de sa version, avec `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur et les tests de la racine (`versionSuitLeContenu`). Il relit d'abord `git log -1 -- packages/kit/package.json`, car P37 à P40 montent aussi cette version.
- P40 tient `ancienneLibrary.ts`, `couche.ts`, `corrections.ts`, `releve.ts` et `constat.ts` du kit, et `releveDuComposant.ts` et `ecriture/liaisons.ts` d'Architect. P37 modifie `packages/plugin-architect/src/sandbox/analyse.ts`. Un lot qui touche ces fichiers commence par `git status` et attend que l'autre piste ait commité les siens. Les commits se font par chemins explicites.
- Chaque lot d'Architect rejoue, hors de Figma, les captures de `_local/p22/` (`doubleDepuisCapture`, `packages/plugin-architect/tests/outils/capture.ts`) et inscrit les chiffres au journal local. Aucun nom de ces captures n'entre dans un fichier suivi.

## Étape 1. Conception

- [x] 1.1 Recherche, constats de `.sizeWrapperButton`, décisions du mainteneur et première revue de Codex. (45ad5d69)
- [ ] 1.2 Revue critique de Codex, effort high, écrite dans [REVUE-CODEX.md](./REVUE-CODEX.md). Prompt : `_local/p41/codex/PROMPT-revue.md`. Dépend de : 1.1.
- [ ] 1.3 Intégrer la revue. Conversation principale. Dépend de : 1.2.
  - Objectif : la recherche et ce plan suivent chaque constat retenu de la revue. Les questions de produit vont au mainteneur avec une recommandation. Les lots 2.4, 3.2 et 3.3 reçoivent leur forme définitive (réponses aux questions 2 et 3 de la revue).

## Étape 2. Kit et socle

- [ ] 2.1 Lot 1, C66 ne compare plus la taille d'une icône à celle de l'hôte. Agent : `implementeur`. Dépend de : 1.1.
  - Objectif : le motif `taille-differente` sort de `controlerLesIcones` (`packages/kit/src/controles/typographie.ts`), avec `tailleEcriteParLInstance` s'il n'a plus de lecteur. Ses textes `iconeTailleDifferente` et `iconeTailleDifferenteStatut` (`packages/plugin-architect/src/ui/textes/`) et son cas de `packages/plugin-architect/src/ui/ignores/modele.ts` partent. L'invariant de C66 et le sens de C66 dans `packages/kit/src/controles/codes.ts` suivent.
  - Tests : (1) une instance d'Icon à `Size=Medium` dans un variant `Size=Large` de `Pastille` ne rend aucun C66 ; (2) une icône liée hors des tokens de premier plan rend toujours C66 `couleur-hors-premier-plan` ; (3) une icône qui n'est pas une instance d'Icon rend toujours C66 `pas-une-instance`.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- architect`, `npm run typecheck`.
- [ ] 2.2 Lot 2, gardes des contrôles de couleur sans hôte. Agent : `implementeur-exigeant`. Dépend de : 1.3.
  - Objectif : quand le sujet est une pièce interne (`estUnePieceInterne`) et qu'aucun contexte d'hôte n'est donné, la branche couleur de C66, la mesure de C49 et de C50, C88, C92 et C87 sur une sous-pièce ne rendent rien. Chaque garde vit en tête de son contrôle, dans le kit, comme dans `ancienneLibrary.ts`. C67, C50 « anneau absent », C52, C30 et C34 restent actifs. Le commentaire de C85 (`packages/kit/src/controles/oublis.ts`) et celui d'`estUnePieceInterne` (`packages/kit/src/controles/nommage.ts`) disent la règle exacte.
  - Tests, un par code, sur `.enveloppePastille` analysée seule : aucun C49 sur un texte lié à une variable illisible, aucun C66 couleur sur une icône liée à `Icon/Color/icon`, aucun C92, aucun C88, aucun C87 sur une sous-pièce ; C67 `icone-non-pilotee` reste ; un anneau de focus absent rend toujours C50.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- architect`, `npm run typecheck`.
- [ ] 2.3 Lot 3, une couleur en dur que l'hôte ne remplace pas reçoit C87. Agent : `implementeur-exigeant`. Dépend de : 1.3.
  - Objectif : d'abord un test qui prouve le trou. Puis le jugement de `packages/plugin-socle/src/composant/contract/jugementDesCouleurs.ts` juge aussi une peinture en dur du maître d'une pièce : aperçu si chaque occurrence qui peut montrer la variante la repeint, anomalie sinon. `constatsDesCouleursDesPieces` rend C87 d'origine `en-dur`, sans liaison. Sans dossier désigné (F17), rien ne change. L'effet sur le contrat 15.0 suit la revue (question 4) : `docs/format/FORMAT.md`, `docs/format/CHANGELOG-FORMAT.md` et le banc des pièces (`npm run banc:pieces`) suivent si la forme publiée change.
  - Tests : (1) dans un fichier UCM, le fond en dur de `.enveloppePastille`, qu'une occurrence de `Pastille` laisse visible, rend un C87 `en-dur` ; (2) le même fond repeint par chaque occurrence ne rend rien ; (3) sans dossier désigné, aucun C87 ; (4) un fond de `.Segment` lié à un token de `Groupe` ne rend rien ; (5) l'Exporter publie le contrat de `Pastille` comme avant pour les couleurs d'aperçu.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`, `npm run test:paquet -- architect`, `npm run banc:pieces`, `npm run typecheck`.
- [ ] 2.4 Lot 4, le contexte d'hôte d'une pièce dans le kit. Agent : `implementeur-exigeant`. Dépend de : 1.3, 2.2.
  - Objectif : les contrôles de couleur reçoivent un contexte d'hôte facultatif (nom de l'hôte, dossier, occurrences affichantes et leurs repeints). Avec ce contexte, ils jugent la pièce par `verdictDeLaCouleur` : une couleur réelle se contrôle comme celle d'un composant, une couleur d'aperçu ne se contrôle pas, une anomalie rend C87. La forme exacte suit la réponse à la question 2 de la revue.
  - Tests : (1) avec le contexte de `Groupe`, un texte de `.Segment` lié à un token de `Groupe` se mesure, sans C87 ; (2) avec le contexte de `Pastille`, les gris repeints de `.enveloppePastille` ne rendent rien ; (3) un gris qu'une occurrence ne repeint pas rend C87 ; (4) une icône liée à `Icon/Color/icon` et repeinte par l'hôte ne rend aucun C66.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run typecheck`.

## Étape 3. UCM Architect

- [ ] 3.1 Lot 5, retrouver l'hôte d'une pièce. Agent : `implementeur`. Dépend de : 1.3.
  - Objectif : un port de la sandbox d'Architect lit les instances de chaque variante de la pièce et remonte jusqu'au jeu de composants qui les contient. Il rend la liste des hôtes, une pièce imbriquée remontant à son hôte publié. Le coût suit la réponse à la question 1 de la revue.
  - Tests : (1) une pièce posée par un seul hôte rend cet hôte ; (2) posée par deux hôtes, elle rend les deux ; (3) jamais posée, elle rend une liste vide ; (4) une instance hors de tout composant ne compte pas ; (5) une pièce posée dans une autre pièce rend l'hôte de cette dernière.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [ ] 3.2 Lot 6, analyser la pièce dans le contexte de son hôte. Agent : `implementeur-exigeant`. Dépend de : 2.2, 2.4, 3.1.
  - Objectif : analysée seule, une pièce passe le contexte de son hôte aux contrôles du kit. Un seul hôte : l'analyse le nomme en tête. Plusieurs hôtes : le designer choisit l'hôte de référence, et le choix reste pour la pièce. Aucun hôte : l'analyse le dit, et les gardes du lot 2 s'appliquent. La carte « n'a pas de tokens » (`sansTokens`, `packages/plugin-architect/src/sandbox/analyse.ts`) ne s'affiche jamais pour une pièce.
  - Tests : (1) pour `.enveloppePastille` posée par `Pastille`, l'analyse nomme `Pastille` et ne rend ni C49 ni C66 sur les gris repeints ; (2) avec deux hôtes, le choix est demandé, puis retenu ; (3) sans hôte, aucun constat de couleur et une ligne qui le dit ; (4) aucune carte « n'a pas de tokens » pour une pièce ; (5) les rapports rejoués de `_local/p22/` donnent les chiffres attendus du journal.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [ ] 3.3 Lot 7, contraste de toutes les variantes de la pièce. Agent : `implementeur-exigeant`. Dépend de : 3.2.
  - Objectif : avec un contexte d'hôte, C49 et C50 mesurent chaque variante de la pièce dont le texte et le fond sont des couleurs réelles, même quand l'hôte ne la pose pas. Le fond, les modes et ce qui reste indéterminable suivent la réponse à la question 3 de la revue.
  - Tests : (1) une variante `State=Hover` de `.Segment`, jamais posée par `Groupe`, à 3,2 rend C49 ; (2) la même à 4,8 ne rend rien ; (3) une variante dont le fond est un aperçu ne se mesure pas et le dit.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- architect`, `npm run typecheck`.
- [ ] 3.4 Textes. Codex, une session `codex exec` neuve, prompt écrit par la conversation principale avec la skill `rediger-prompt-codex` et la skill `rediger-diagnostics-ucm`. Dépend de : 2.3, 3.2, 3.3.
  - Objectif : la phrase et le statut de C87 `en-dur`, la ligne qui nomme l'hôte, le choix de l'hôte, la ligne « aucun composant n'utilise cette pièce », dans `packages/plugin-architect/src/ui/textes/`.
  - Fin : `npm run test:paquet -- architect`, `node scripts/controle-style.mjs` sur les textes.

## Étape 4. Clôture

- [ ] 4.1 Documents. Conversation principale. Dépend de : 3.4.
  - D22 se réécrit là où elle vit (`rg -n "D22"`), avec la décision 1 de la recherche. Les invariants des contrôles du kit (C49, C50, C66, C67, C85, C87, C88, C92), `packages/kit/CARTE.md`, `packages/plugin-architect/SPEC.md`, `packages/plugin-architect/CARTE.md` et le socle suivent. Puis `npm run agents:diff`.
- [ ] 4.2 Vérification complète par un `verificateur` : `npm test`, `npm run typecheck`, `npm run build`, `npm run vues`. Puis `npm run build:plugin -- architect` et `npm run build:plugin -- exporter`. Dépend de : 4.1.
- [ ] 4.3 Publication de `@ucm-kit/core`, de la CLI et de l'adaptateur, selon la skill `publier-paquets`. La dernière piste finie parmi P37 à P41 publie une seule fois, depuis un arbre propre. Dépend de : 4.2.
- [ ] 4.4 (mainteneur) Relancer l'analyse de `.sizeWrapperButton` seule et de Button. La pièce nomme Button, ne rend ni C49, ni C66, ni carte « n'a pas de tokens », et garde C67. Dépend de : 4.2.

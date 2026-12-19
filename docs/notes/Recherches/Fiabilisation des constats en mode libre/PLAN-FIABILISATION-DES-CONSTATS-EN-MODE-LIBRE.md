# Plan de P58 : fiabiliser les constats du mode Tokens en structure libre

La recherche [RECHERCHE-FIABILISATION-DES-CONSTATS-EN-MODE-LIBRE.md](./RECHERCHE-FIABILISATION-DES-CONSTATS-EN-MODE-LIBRE.md) décrit chaque constat R1 à R13 : ce que le rejeu rend, la cause dans le code, la correction attendue et son test. Chaque case du plan renvoie à son entrée et ajoute les fichiers, la dépendance et l'agent.

## Règle du plan

Chaque case cochée porte le hash de son commit. Une case sur Codex a son prompt dans `_local/p58/codex/PROMPT-<case>.md`, écrit par la conversation principale avec la skill `rediger-prompt-codex`. Codex ne commite pas : la conversation principale relit le diff, fait lancer les vérifications par un `verificateur`, monte la version du kit après accord des sessions voisines, puis commite. Aucun nom ni aucune donnée du fichier client n'entre dans un fichier suivi : la correspondance reste dans `_local/p58/CORRESPONDANCE-CLIENT.md`, et les tests utilisent des noms inventés. Chaque correction proposée suit la règle D7 de P46 : exacte et à un seul candidat, sinon question. Une correction qui change le rendu arrive décochée. Le kit se publie à la fin du plan.

Agents : Codex `gpt-6.1-sol` effort `medium` pour un lot isolé aux tests clairs, effort `high` pour un lot qui touche une écriture dans Figma ou plusieurs lecteurs d'une règle. `implementeur-exigeant` (Claude) pour un lot dont la règle a plusieurs lecteurs et une déclaration du designer. La conversation principale pour une maquette et la vérification d'ensemble.

## Étape 1. Cartes regroupées et cartes fausses

- [x] 1.1 (618a5a81) R8a. Un C63 `dossier-d-un-seul-cote` par dossier présent d'un seul côté d'une paire, qui absorbe les `nom-d-un-seul-cote` de ses variables, avec ses dossiers candidats et Garder. Rejeu attendu : `nom-d-un-seul-cote` de 80 à 8 au plus.
  - Fichiers : `packages/kit/src/controles/pairesDeGroupes.ts`, `packages/kit/tests/dossiersDUnSeulCote.test.ts`, `packages/plugin-architect/src/ui/structure/lecture.ts`, `packages/plugin-architect/src/ui/textes/structure.ts`, `packages/plugin-architect/src/sandbox/structure.ts`. Dépend de : `35e3b7a2` (L1 de P46). Agent : Codex, effort `medium`.
- [ ] 1.2 R8b. Le geste de la carte de dossier. Avec un seul candidat, une correction décochée « Renommer le dossier F en G » renomme les variables du dossier par l'écriture des noms de Nomenclature (`packages/plugin-architect/src/ecriture/noms.ts`, `planifier`). Avec plusieurs candidats, une question à choix dont la réponse fait le même renommage. Historique annule le renommage. Un test rejoue Appliquer sur un double de Figma.
  - Dépend de : 1.1. Agent : Codex, effort `high`.
- [x] 1.3 (07c35901) R8c. Un même dossier répété sous plusieurs parents, avec les mêmes candidats, donne une seule carte qui liste ses parents.
  - Dépend de : 1.1. Agent : Codex, effort `medium`.
- [x] 1.4 (07c35901) R3. `pairesDeGroupesAProposer` écarte deux dossiers sœurs quand une paire de premier niveau couvre déjà leurs noms.
  - Fichiers : `packages/kit/src/controles/pairesDeGroupes.ts`. Dépend de : 1.1, même fichier. Agent : Codex, effort `medium`.
- [ ] 1.5 R4. Une question « mots collés » seulement si le fichier sépare ailleurs les mêmes mots ; les fautes passent avant les mots collés sous le plafond de 10.
  - Fichiers : `packages/kit/src/referentiel/questions.ts`, lu par Nomenclature et par Harmonisation. Dépend de : rien. Agent : Codex, effort `high`.
- [x] 1.6 R1. Le rapport téléchargé du mode Tokens écrit ses constats et ses gardés, par le dernier message de structure (5a54451e).
  - Fichiers : `packages/plugin-architect/src/ui/telechargement.ts`, `packages/plugin-architect/src/ui/structure/rapport.ts`. Dépend de : rien. Agent : Codex, effort `medium`.
- [ ] 1.8 R1, suite. Le rapport écrit aussi les déclarations et l'architecture du fichier ; le message de structure les porte d'abord.
  - Fichiers : `packages/plugin-architect/src/messages/structure.ts`, `packages/plugin-architect/src/sandbox/structure.ts`, `packages/plugin-architect/src/ui/structure/rapport.ts`. Dépend de : 1.6. Agent : Codex, effort `medium`.
- [ ] 1.7 R2. Les candidats d'un C95 se classent par le scope Figma qui admet le champ, sans lire aucun nom et sans en retirer aucun.
  - Fichiers : `packages/kit/src/controles/styles.ts` (`candidatsDuChamp`). Dépend de : rien. Agent : Codex, effort `medium`.

## Étape 2. Corrections exactes sans maquette

- [ ] 2.1 R7. Correction décochée « Citer `sombre/…` » d'un `alias-entre-groupes` quand le même chemin existe dans l'autre groupe, par l'écriture `alias-de-mode` existante.
  - Fichiers : `packages/kit/src/controles/pairesDeGroupes.ts`, `packages/plugin-architect/src/ecriture/structure.ts`. Dépend de : 1.4, même fichier. Agent : Codex, effort `high`.
- [ ] 2.2 R10. Correction décochée vers la valeur ou la variable des autres jeux quand `autresDAccord` vaut `oui`.
  - Fichiers : `packages/kit/src/controles/jeuxDeStyles.ts`, l'écriture des liaisons de style de `ecriture/structure.ts`. Dépend de : rien. Agent : Codex, effort `high`.
- [ ] 2.3 R9. Une carte par variable pour une valeur à espace, et la correction « Retirer l'espace ».
  - Fichiers : `packages/kit/src/controles/jeuxDeStyles.ts` (`controlerLesEspaces`). Dépend de : 2.2 (même fichier). Agent : Codex, effort `medium`.
- [ ] 2.4 R12. Nom compatible CSS proposé pour un nom publié hors de `[a-z0-9_-]`, correction décochée.
  - Fichiers : `packages/kit/src/nommage/calcul.ts`, Nomenclature d'Architect. Dépend de : `35e3b7a2` (L12 de P46). Agent : Codex, effort `medium`.
- [ ] 2.5 R5. Un C95 sans candidat devient « à vérifier » avec « Garder tel quel », sur le modèle du C30 hors UCM.
  - Fichiers : `packages/kit/src/controles/styles.ts`, textes du C95. Dépend de : 1.7 (même fichier). Agent : Codex, effort `medium`.

## Étape 3. Jeux de styles par mode

- [ ] 3.1 Maquette de la déclaration E : case « Les jeux suivent les modes de {collection} » pré-cochée quand les noms sont égaux, association d'un jeu à un mode à la main sinon, et carte de correction d'un jeu (Q1 de la recherche).
  - Dépend de : rien. Agent : la conversation principale.
- [ ] 3.2 R6. Correction cochée qui lie les champs des styles d'un jeu à la variable désignée par la règle des jeux et des modes et par le scope ; une question pour deux candidats. Aucun mot du nom n'est lu.
  - Fichiers : `packages/kit/src/controles/styles.ts`, `packages/kit/src/controles/jeuxDeStyles.ts`, la Configuration de l'onglet Library. Dépend de : 3.1, 1.7. Agent : `implementeur-exigeant`.
- [ ] 3.3 R13. Constat « à vérifier » quand des jeux de styles portent les mêmes liaisons.
  - Dépend de : 3.2. Agent : Codex, effort `medium`.

## Étape 4. Après les lots L7 et L8 de P46

- [ ] 4.1 R11. Le candidat du dossier de palette qui porte le nom du mode devient une correction décochée.
  - Fichiers : `packages/kit/src/controles/aliasEntreCollections.ts`. Dépend de : lots L7 et L8 de P46. Agent : Codex, effort `medium`.

## Étape 5. Vérification et publication

- [ ] 5.1 Rejeu des deux exports de la library de référence : comptes par genre avant et après, aucune correction fausse, une library inventée sans défaut sans constat.
  - Dépend de : étapes 1 à 4. Agent : `verificateur` pour les commandes, la conversation principale pour le jugement.
- [ ] 5.2 Publication du kit, de la CLI et de l'adaptateur (skill `publier-paquets`), puis `npm run build:plugin -- architect`.
  - Dépend de : 5.1. Agent : la conversation principale.
- [ ] 5.3 (mainteneur) Recette dans Figma sur la library de référence.
  - Dépend de : 5.2. Agent : le mainteneur.
  - Reprend les recettes 3.5 et 6.2 de P46, archivée le 19 décembre : sur un fichier déclaré en structure libre et relié à la library du client, analyser Button, appliquer, puis vérifier quelques variantes ; relire le mode Tokens d'une library en structure libre (règle d'alias à plusieurs cibles, cartes alias-attendu groupées par modes, couleur transparente dans Valeurs).

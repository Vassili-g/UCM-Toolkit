# Plan de P52 : des fichiers prêts à l'emploi tirés de tokens.json

Le mode Tokens de l'Exporter dépose dans la demande de fusion des fichiers que le code du consommateur emploie directement : valeurs finales sans alias, un fichier par type, au format TypeScript d'abord. La CLI produit les mêmes fichiers depuis `tokens.json`. La recherche [RECHERCHE-SORTIES-DE-L'EXPORTER.md](./RECHERCHE-SORTIES-DE-L'EXPORTER.md) donne la demande, les fichiers de référence et les questions Q1 à Q7.

## Règle du plan

Chaque case cochée porte le hash de son commit. Une seule fonction du kit produit les sorties, et le plugin comme la CLI l'appellent. Elle lit `tokens.json`, jamais Figma, et ne dépend d'aucun module Node : le Worker de l'écran l'exécute. `tokens.json` reste la forme publiée et ne change pas. Aucun nom ni aucune valeur du client n'entre dans un fichier suivi : les fichiers de référence restent dans `_local/client/`, et les tests utilisent des noms inventés. Les paquets se publient à la fin du plan.

Au plus deux agents travaillent en même temps, plus la conversation principale. Chaque lot délégué suit [CONTRIBUTING.md, Travailler avec des agents](../../../../CONTRIBUTING.md#travailler-avec-des-agents). La conversation principale relit chaque diff, fait relancer les vérifications par un `verificateur` et commite par chemins explicites.

## Les vagues

| Vague | En parallèle | Attend |
|---|---|---|
| A | 0.1 et 0.2 (deux `implementeur`), 0.3 et 0.4 (mainteneur), 1.1 (conversation principale) | rien |
| B | 2.1 (`chercheur`) et 4.1 (Codex), puis 2.2 (conversation principale) | rien ; 2.2 attend 1.1 et 2.1 |
| C | 3.1 (`implementeur-exigeant`) et 3.2 (`implementeur`) | 1.1 |
| D | 3.3, puis 3.4 (`implementeur`) | 3.1, 3.2 |
| E | 3.5 (`implementeur`) et 3.6 (`implementeur`) | 2.3 |
| F | 4.2 (`implementeur-exigeant`) et 5.1 (`implementeur`) | 3.5, 4.1 |
| G' | 4.3, puis 4.4 à 4.7 (`implementeur-exigeant`, puis `implementeur` et Codex) | 3.6, 4.2 |
| G | 6.1 à 6.3 (conversation principale, `verificateur`), puis 7.1 (mainteneur) | tout |

## Étape 0. Mesures et décisions

- [x] 0.1 (local, `_local/p52/mesures/RAPPORT-0.1.md`) Mesure de l'export du client. Aucune chaîne ne traverse deux axes, aucune référence `null`, aucun cycle ; décocher le dossier de typographie des mises en page ne bloque aucun style. Un script de `_local/p52/` lit `_local/client/tokens-exportés-par-UCM-Exporter.json` sans la collection `size-tokens` et rend, par `$type`, le nombre de tokens et de valeurs par mode. Il compte les chaînes d'alias qui traversent deux axes, les `null`, les cycles, et les typographies qui citent un token du dossier de typographie de la collection des mises en page. Pour chacune de ces typographies, il dit si la valeur finale change d'un mode à l'autre : c'est le cas qui bloque le style quand ce dossier est décoché (règle de P47).
  - Dépend de : rien. Agent : `implementeur`.
- [x] 0.2 (local, `_local/p52/oracle/RAPPORT-0.2.md`) Oracle des thèmes du client. Un script de `_local/p52/` relève chaque valeur des thèmes de `_local/client/themes-mui/` qui vient d'un token (`palette`, `typography`, `spacings`, `shadows`, `gradients`). Il cherche pour chacune le token et le mode de l'export qui donnent la même valeur finale. Il rend la couverture : valeurs retrouvées, valeurs sans token, écarts de forme (casse, unité, alpha). Ce script sert d'oracle à 3.4 et à 7.1.
  - Dépend de : rien. Agent : `implementeur`.
- [x] 0.3 (f68c9bd4) Décisions : Q2 (une clé par mode de la seule collection du token), Q5 (réglage dans `ucm.config.json`), Q6 (`#rrggbb` opaque, `#rrggbbaa` translucide, minuscules). Q4 (`tokens.json` à côté des sorties) se discute avec le consommateur, et 4.2 garde son chemin réglable.
  - Dépend de : rien. Agent : le mainteneur.
- [x] 0.4 (local, `_local/p52/mesures-0.4/` et `_local/p52/oracle-0.4/`) Export du fichier du client sans `size-tokens` ni le dossier de typographie de la collection des mises en page, en téléchargement local, déposé dans `_local/client/`. 0.1 et 0.2 se relancent sur ce fichier.
  - Dépend de : rien. Agent : le mainteneur.

## Étape 1. La forme des sorties

- [x] 1.1 (11d5e2a2) Forme écrite des sorties, dans une section « Sorties » de la recherche, avant tout code. Elle fixe les noms des fichiers par `$type`, les clés (chemins de `tokens.json`), les clés de mode, l'écriture de chaque `$type` en TypeScript (Q7 : la forme de `tokens.json`, couleur en hexadécimal selon Q6), l'en-tête « fichier généré », l'ordre des clés, et les refus (référence `null`, cycle, chaîne qui traverse deux axes, collection étendue). Elle fixe aussi la clé `sorties` de `ucm.config.json` (format, découpage, résolution, dossier de destination) et les types TypeScript de l'interface entre 3.1, 3.2 et 3.3, pour que ces trois lots avancent en même temps. Exemples sur des noms inventés.
  - Dépend de : 0.3 pour Q2, Q5 et Q6. Agent : la conversation principale.

## Étape 2. Les maquettes des options d'export

- [x] 2.1 (recherche, section 7) Relevé de l'interface du marché. Comment Tokens Studio, Tokens Brücke, le plugin Design Tokens et Supernova montrent le choix d'un format de sortie, le découpage en fichiers et la destination, et ce qu'ils montrent avant d'envoyer.
  - Dépend de : rien. Agent : `chercheur`.
- [x] 2.2 (Maquettes/MAQUETTE-SORTIES.html) Maquettes HTML des options d'export dans le mode Tokens, sur la galerie réelle de l'Exporter, en thème sombre. Trois écrans au moins : les fichiers produits et leur destination sous le choix des collections, le réglage des sorties (format, découpage, valeurs finales ou références) selon Q5, et la bande des changements qui nomme les fichiers de sortie modifiés. Un état de refus montre une chaîne qui traverse deux axes, avec le token et le geste. Textes en phrases simples pour le designer, par la skill `rediger-diagnostics-ucm`. Un tableau de questions termine la maquette.
  - Dépend de : 1.1, 2.1. Agent : la conversation principale.
- [x] 2.3 (mainteneur, maquette seconde version) Validation des maquettes et réponses à leurs questions. Les onze recommandations sont retenues. Le réglage vit dans le plugin, par dépôt, et la clé `sorties` de `ucm.config.json` l'emporte (Q5 révisée, section 6.1 de la recherche). Le premier livrable propose TypeScript et JSON, un fichier par type ou un seul.
  - Dépend de : 2.2. Agent : le mainteneur.

## Étape 3. Le kit

- [x] 3.1 (15b25c0f) Valeurs finales par mode. Une fonction pure suit chaque référence de `tokens.json` jusqu'à sa valeur, dans chaque mode de l'axe du token, alias avec opacité compris (`com.ucm.aliasOpacity`). Elle réemploie les lecteurs des modes (`contextesDesAxes`, `axesDeTokens`, `resoudreReferencesDtcg`) sans les recopier. Elle refuse, en nommant le token, une référence `null`, un cycle et une chaîne qui traverse deux axes. Tests sur des fixtures inventées : alias simple, chaîne, alias entre deux collections du même axe, alias vers une collection sans mode, alias avec opacité, chaque refus.
  - Fichiers : `packages/kit/src/format/` ou `packages/kit/src/lecteurs/` selon `npm run agents:domicile`, un test du kit. Dépend de : 1.1. Agent : `implementeur-exigeant`.
- [x] 3.2 (15b25c0f) Écriture des valeurs. Une fonction pure rend la valeur de sortie de chaque `$type` selon 1.1. La couleur passe par `hexaDeFigma` (`packages/kit/src/emplois/couleur.ts`) avec l'alpha, puis en minuscules selon Q6, et une couleur `display-p3` refuse ou se convertit selon 1.1. Un test par `$type`, et un test qui compare la couleur à `ucm tokens css` sur la même entrée.
  - Fichiers : `packages/kit/src/format/`, un test. Dépend de : 1.1. Agent : `implementeur`, avec 3.1.
- [x] 3.3 (15b25c0f) Découpage et fichier TypeScript. Une fonction pure prend les valeurs de 3.1 et 3.2, range les tokens par `$type`, et rend la liste `{ chemin, contenu }` des fichiers. Le module TypeScript compile avec `tsc --strict` dans le test. Deux exécutions sur la même entrée rendent les mêmes octets.
  - Fichiers : `packages/kit/src/lecteurs/fichiers-de-sortie.mjs`, à côté de 3.1 et 3.2 qu'il importe, exporté par les portes `lecteurs` et `lecteurs/navigateur`, un test. Dépend de : 3.1, 3.2. Agent : `implementeur`.
- [x] 3.4 (64c53383) Configuration et oracle. Le kit lit et valide la clé `sorties` de `ucm.config.json` (`packages/kit/src/format/configuration.ts`, `champsInvalidesDeLaConfiguration`), avec son schéma. Le script 0.2 se relance sur la sortie de 3.3 tirée de l'export du client : chaque valeur des thèmes retrouvée à 0.2 sort à l'identique, ou l'écart est listé avec sa raison.
  - Fichiers : `packages/kit/src/format/configuration.ts`, un test du kit, `_local/p52/`. Dépend de : 0.2, 3.3. Agent : `implementeur`, avec 3.3.

- [x] 3.5 (2adb45da) JSON et fichier unique. `fichiersDeSortie` et la validation de la clé `sorties` admettent `format: "json"` et `decoupage: "fichier-unique"`, avec les formes de la section 6.2 de la recherche. La configuration refuse une sortie dont un fichier aurait le chemin de `tokens.json`. Tests : chaque combinaison, octets identiques à deux appels, JSON relu par `JSON.parse` égal à l'objet TypeScript.
  - Fichiers : `packages/kit/src/lecteurs/fichiers-de-sortie.mjs`, `packages/kit/src/format/configuration.ts`, leurs tests. Dépend de : 2.3. Agent : `implementeur`.
- [x] 3.6 (2adb45da) Signes. Le référentiel des signes (`packages/kit/src/referentiel/signes.ts`) reçoit `fichiers-produits` et `typescript`, tracés de la maquette. `synchroniser` prend le tracé plein de Font Awesome Free Solid 6.7.2, arrows-rotate, sur sa grille de 512, comme `reglages` ; les barres d'Exporter et d'Architect et le bouton de connexion de Palettes le reçoivent. La planche des signes se régénère par `npm run vues`.
  - Fichiers : `packages/kit/src/referentiel/signes.ts`, ses tests, les galeries touchées. Dépend de : 2.3. Agent : `implementeur`.

## Étape 4. Le plugin

- [x] 4.1 (75418a11) Plusieurs fichiers par demande de fusion. `EcritureDemandee` (`src/forges/forge.ts`) porte une liste de fichiers. GitLab les écrit en un commit par la liste `actions` de `POST /repository/commits` (`src/forges/gitlab.ts`). GitHub passe par l'API Git Data : blobs, arbre, commit, puis mise à jour de la branche (`src/forges/github.ts`). Un fichier qui n'a pas changé ne s'écrit pas. Les publications d'un seul fichier, contrat ou `tokens.json`, gardent leur comportement. Tests des deux forges sur des réponses simulées, dont l'échec au milieu d'une écriture.
  - Fichiers : `packages/plugin-exporter/src/forges/`, `tests/github.test.ts`, `tests/gitlab.test.ts`. Dépend de : rien. Agent : Codex (lot isolé aux tests clairs), sinon `implementeur-exigeant`.
- [x] 4.2 (d0902d86) Sorties dans le calcul du mode Tokens. Le Worker (`src/ui/calculDesTokens*.ts`) appelle la fonction de 3.3 sur le contenu construit. Le réglage vient de la clé `sorties` de `ucm.config.json` quand le dépôt la déclare, sinon du réglage du plugin rangé pour ce dépôt, comme les autres réglages par dépôt. Le repli du sandbox exécute le même code, et le test d'équivalence entre le Worker et le sandbox couvre une sortie. Un refus de 3.1 bloque la publication comme un point bloquant de l'export. Publier dépose `tokens.json` et les fichiers de sortie dans la même demande, au chemin réglé (Q4).
  - Fichiers : `src/ui/calculDesTokens*.ts`, `src/tokens/contenuConstruit.ts`, `src/depot.ts`, `src/messages.ts`, le rangement des réglages par dépôt. Dépend de : 3.5, 4.1. Agent : `implementeur-exigeant`.
- [x] 4.3 (886c9845) Interface des sorties, fidèle à la maquette validée (`Maquettes/MAQUETTE-SORTIES.html`, écrans 1 à 6) : la section Fichiers envoyés et ses comptes, le refus rangé dans la carte de sa collection, l'interrupteur « Fichiers pour le code » des Réglages avec ses deux choix et son dossier, grisés quand `ucm.config.json` impose le réglage. Le sélecteur de dépôt du pied montre aussi l'état de la connexion quand elle réussit, en plus du refus montré depuis P23 3.4 (demande du mainteneur). Ce signe passe d'abord par un écran de la maquette. Chaque valeur visuelle de la maquette citée dans le prompt, et un test qui compare la galerie à la maquette. États de galerie pour chaque écran.
  - Fichiers : `src/ui/`, `galerie/`. Dépend de : 3.6, 4.2. Agent : `implementeur-exigeant`.
- [x] 4.4 (85594fb1) Textes de l'interface et de la demande de fusion (liste des fichiers de sortie modifiés), par la skill `rediger-diagnostics-ucm`. Le corps de la demande dit d'où vient le réglage, plugin ou `ucm.config.json`, pour qu'un développeur sache que la CLI ne connaît pas un réglage fait dans le plugin seul.
  - Le lot tranche aussi trois textes provisoires de 4.3 : « nouveau » sur la rangée d'un fichier ajouté, le libellé de la connexion refusée et le message d'un dossier refusé. Les trois restent tels quels.
  - Fichiers : `src/ui/textes/`, `src/depot.ts`. Dépend de : 4.3. Agent : `implementeur`.
- [x] 4.5 (e0f8b57c) Le réglage des fichiers s'affiche dans les Réglages même quand le designer n'est pas passé par le mode Tokens : `src/code.ts` envoie `sorties-du-plugin` à l'ouverture des Réglages, pas seulement pendant une lecture des tokens. Test du routeur.
  - Fichiers : `src/code.ts`, `tests/`. Dépend de : 4.3. Agent : `implementeur`.
- [x] 4.6 (d3d84f91) Une seule source pour le type et le compte d'un fichier de sortie. `fichiersDeSortie` du kit rend `type` (le `$type` du fichier, absent pour un fichier unique) et `nombre` (ses tokens). `sortiesAffichees` les lit, et `typeDuFichier` de `src/tokens/sorties.ts`, qui retrouve le type par le nom du fichier, disparaît. Kit 0.21.26.
  - Fichiers : `packages/kit/src/lecteurs/fichiers-de-sortie.mjs`, `src/tokens/sorties.ts`. Dépend de : 4.3. Agent : Codex, avec 4.7.
- [x] 4.7 (d3d84f91) Textes des refus du kit. Chaque `detail` d'un refus de sortie (`packages/kit/src/lecteurs/sorties-tokens.mjs`, `valeurs-de-sortie.mjs`) dit le fait en mots du designer, sans répéter la conséquence ni le geste que le point bloquant de l'Exporter porte déjà. Les réécritures partent des propositions du lot 4.4 et de l'écran 3 de la maquette.
  - Fichiers : les deux fichiers du kit, leurs tests. Dépend de : 4.4. Agent : Codex, avec 4.6, pour une seule montée de version du kit.

## Étape 5. La CLI

- [x] 5.1 (e316f387) Commande `ucm tokens sorties` : elle lit `ucm.config.json` et `tokens.json`, appelle la fonction de 3.3 et écrit les fichiers. Codes : 0 fichiers écrits, 1 tokens refusés avec le token nommé, 2 invocation ou configuration fautive. Un refus laisse les fichiers précédents en place, comme `ucm tokens css`. Aide par l'entrée de la commande dans `COMMANDES` (`packages/cli/src/ucm.mjs`), que `ucm --help` imprime. Test sur un repository temporaire sans `package.json`. Le test compare les octets à ceux que rend la fonction du kit pour le plugin.
  - Fichiers : `packages/cli/src/tokens-sorties.mjs` (créé), `packages/cli/src/ucm.mjs`, un test. Dépend de : 3.4. Agent : `implementeur`.

## Étape 6. Documentation, vérification, publication

- [x] 6.1 (533467ac, d3d84f91) Documentation. `packages/plugin-exporter/SPEC.md` (dépôt de plusieurs fichiers, sorties), la clé `sorties` à son domicile, une section « Sorties » de la page `FORMAT-TOKENS-UCM.html` par son générateur (`docs/inventaire/tokens/`), `CHANGELOG.md` du kit et de la CLI, `VALIDATIONS-MVP.md`.
  - Fait : la section 8 de `FORMAT-TOKENS-UCM.html`, `VALIDATIONS-MVP.md`, la clé `sorties` dans la section `ucm.config.json` du README de la CLI ; `SPEC.md` a suivi chaque lot de 4.2 à 4.7. Aucune entrée de `CHANGELOG.md` : la porte `@ucm-kit/core/modules` ne change pas, et la CLI n'a pas de journal.
  - Dépend de : 4.4 à 4.7, 5.1. Agent : la conversation principale.
- [x] 6.2 (local, `_local/p52/verif-4.6/` et `_local/p52/verif-6.2/`) Vérification complète : `npm test`, `npm run typecheck`, `npm run build`, `npm run build:plugin -- exporter`, `npm run vues`, `npm run agents:diff`.
  - Résultat : kit, CLI, adaptateur, Exporter, Architect et Palettes passent, sans aucun échec de P52. Les rouges du 17 décembre viennent du travail non commité d'une autre piste dans `plugin-socle` (3 tests, une erreur de typecheck qui arrête `build`) et d'un dépassement du budget de 180 s dans `packages/couleur/tests/reconstruction.test.ts`, paquet inchangé, sous la charge de la machine.
  - Dépend de : 6.1. Agent : `verificateur`.
- [x] 6.3 (6670ca06, core 0.21.29, CLI 0.4.137, adaptateur 0.3.138, publiés par P53) Versions et publication de `@ucm-kit/core`, `@ucm-kit/cli` et `@ucm-kit/adapter-typescript` par la skill `publier-paquets`, puis reconstruction du plugin.
  - Dépend de : 6.2. Agent : la conversation principale.

## Étape 7. Recette

- [x] 7.1 (mainteneur, demande de fusion 193 d'UCM-Playground) Recette sur UCM-Playground. Publier depuis Figma `tokens.json` et les fichiers pour le code, puis relire la demande de fusion et les fichiers produits. La publication vers le repository GitLab du consommateur est reportée. Chaque écart devient une case de ce plan ou une question.
  - Dépend de : 6.3, 7.2. Agent : le mainteneur.
- [x] 7.2 (06c6d30b, 3f8cc8d2) Écart de la première recette sur UCM-Playground. Un token que le kit refuse d'écrire dans les fichiers pour le code devient un constat à vérifier, rangé par collection. Il ne bloque plus la publication : `tokens.json` se publie seul et les fichiers du dépôt restent tels quels. L'action distingue une référence à corriger dans Figma d'une limite des fichiers. La forme des tokens à deux axes passe à P54.
  - Dépend de : 6.3. Agent : implémenteur exigeant.
- [x] 7.3 (5cd6ebc2) Écart du second passage sur UCM-Playground. Publier échouait dans Figma dès qu'un fichier pour le code était produit : la copie des valeurs appelait `structuredClone`, absent du sandbox. La copie passe par JSON, et un test du kit calcule la sortie sans `structuredClone`.
  - Dépend de : 7.2. Agent : Claude.

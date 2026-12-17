# Plan de P22 : pièces internes décrites en entier dans le contrat de l'hôte

Ce plan suit la piste P22 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la [forme du contrat 15.0](./FORME-CONTRAT-15.md), arrêtée au commit 43151f7a. La forme remplace les choix de format de la [recherche](./RECHERCHE-PIECES-INTERNES.md), de l'[étude du format](./ETUDE-FORMAT-DES-PIECES.md) et de l'[audit](./AUDIT-CONCEPTION-P22.md). Elle a passé le [stress test](./STRESS-TEST-CONTRAT-15.md), la [contre-expertise](./CONTRE-EXPERTISE-OPUS-15.md), la [confrontation](./CONFRONTATION-15.md), l'[étude de la règle des états](./ETUDE-REGLE-DES-ETATS.md) et la [mesure de la 14.0](./MESURE-14-CONTRE-15.md). Les numéros `F` et `D` renvoient à l'audit, les numéros `§` à la forme. Chaque case cochée porte le hash de son commit.

Les cases gardent le numéro de la première version du plan, que d'autres documents citent. Une case nouvelle prend le numéro libre suivant dans son étape.

## Règle du plan

- Aucune donnée d'un client n'entre dans un fichier suivi par Git. Les tests et les mocks emploient des noms inventés ; les captures et les scripts de rejeu restent dans `_local/p22/`.
- Aucun lot de code ne commence avant les cases qu'il cite dans « Dépend de ». Une case qui attend P31 ou P33 ne retient que les lots qui la citent.
- Aucune case ne change le moteur avant le passage du banc sur la 14.0 (case 1.9c).
- La forme fait référence. Un agent qui trouve une contradiction entre la forme et le code s'arrête et la rend à la conversation principale, qui tranche.
- Le moteur ne se teste sur aucun contrat commité. Les tests fabriquent leurs contrats depuis les cas inventés du banc.
- Aucun plugin ne contrôle la convention des états (§2.12). Architect signale seul une couleur de pièce du cas 3 (§2.7, case 8.2).
- Aucun agent ne fait de geste dans Figma. Les gestes du mainteneur sont les cases 1.2 et 1.3, le réexport des composants et la recette sur le Playground.
- Chaque défaut reçoit un test qui échoue sans sa correction, écrit dans le lot qui le corrige.
- Un élément a une seule source. Un lot qui a besoin d'une fonction d'un autre fichier l'importe ou l'exporte de son propriétaire, jamais ne la recopie. Le prompt de chaque lot le dit, la relecture du diff le vérifie, et le détecteur de copies (case 1.14) tourne à chaque `npm test` dès qu'il existe.
- Un texte destiné au designer s'écrit dans la conversation principale, avec la skill `rediger-diagnostics-ucm`. L'implémenteur pose `TODO(texte)` dans le catalogue et le signale.
- Personne ne lance `test:ui`, ni `npm test` à la racine. Un `verificateur` lance la vérification complète avant chaque commit.
- Un lot ne commence pas tant que le précédent dont il dépend n'est pas commité. La conversation principale relit le diff, lance `npm run agents:diff` et commite par chemins explicites.
- La 14.0 reste lisible jusqu'à la recette : la fenêtre du kit lit la 14.0 et la 15.0 (case 5.9).
- Le moteur publie la 14.0 jusqu'à la case 5.9. Jusque-là, le kit garde tout ce que le moteur 14.0 publie (`structure.sizes`, `CONTRACT_VERSION` 14.0, schéma servi 14.0), et chaque commit garde verts les lois, le schéma et le lecteur 14.0. Les contrats 15.0 des fabriques se valident par un schéma 15.0 séparé. La case 5.9 bascule ensemble la version, le schéma servi, le retrait de `sizes` et la publication du moteur. Elle passe avant 5.11d, 4.3, 5.6, 6.1 et 5.8, sur décision du mainteneur : personne n'emploie les contrats 14.0 pendant la construction. Les lots qui suivent la bascule s'écrivent directement en 15.0, sans projection ni preuve par empreinte de la 14.0.
- Un lot qui change le contenu publiable du kit, de la CLI ou de l'adaptateur monte le numéro de version du paquet et les pins qui en dépendent, avec l'entrée du journal du kit, comme `CONTRIBUTING.md` et `tests/versionSuitLeContenu.test.mjs` l'exigent. La 15.0 monte le chiffre du milieu du kit en 5.9 (`packages/kit/invariants/versionnage.md`).
- Les paquets se publient une seule fois, à la fin du plan (case 11.2).

## Économie de tokens

- Un lot par appel d'agent. Deux agents au plus en même temps, et jamais deux agents qui écrivent dans le même paquet.
- `implementeur` (Sonnet) par défaut. `implementeur-exigeant` quand le lot touche plusieurs lecteurs d'une même règle ; le plan le dit lot par lot. `executant` (Haiku) pour un remplacement listé. `verificateur` (Haiku) pour toute commande dont la sortie est longue.
- Le prompt d'un lot cite les sections de la forme à lire (par exemple §2.4 et §2.12), jamais le document entier, et la liste que rend `npm run agents:lire -- <chemins>`. L'agent ne lit ni les études, ni la confrontation, ni les journaux des laboratoires.
- La conversation principale écrit dans le prompt les cas de test et leurs attendus, tirés de la forme et du banc. L'agent ne les dérive pas lui-même.
- La conversation principale relit le diff et le rapport, jamais la transcription. Un `verificateur` relance les tests et rend un tableau.
- Deux lots aux fichiers disjoints et à des paquets différents peuvent tourner ensemble. Par exemple 1.11 (kit) avec 1.7 ou avec 1.12 (socle), jamais 1.7 avec 1.12.
- Vérifier les quotas avant chaque étape. À l'arrêt, noter l'avancement dans `_local/p22/POINT-AVANCEMENT.txt`. Quand les quotas de Claude manquent, Codex peut reprendre un lot avec la skill `rediger-prompt-codex`, et sa case se coche avec son hash.

## Étape 0. Décisions du mainteneur

[DECISIONS-P22.md](./DECISIONS-P22.md) explique chaque décision en termes simples, avec la réponse recommandée et ce qu'elle change dans Figma.

- [x] 0.1 (mainteneur). Choix 1 de la recherche : bloc `pieces` à la racine, distinct de `composes`. L'audit confirme la recommandation A. (1bde2a76)
- [x] 0.2 (mainteneur). Choix 3 : pièces à plat. L'audit confirme A, avec les renvois imbriqués de F7. (1bde2a76)
- [x] 0.3 (mainteneur). Choix 6 précisé par D2 : une définition du token du composant (F13), jugement par emplacement (F14), cas sans instance (F15), Exporter sans dossier désigné (F17). Le choix 4 option A ne vaut plus pour les couleurs. (1bde2a76)
- [x] 0.4 (mainteneur). Choix 5 : garder `.` et `_`. L'audit confirme la recommandation. (1bde2a76)
- [x] 0.5 (mainteneur). Parité : `<Pièce>Props` facultative, « pièce non comparée » sinon, avec F27 à F29. (1bde2a76)
- [x] 0.6 (mainteneur). D1 et Q1 : critère du wrapper et de la pièce (F1, F4). Option E de l'étude de D1. (a62d0bea)
- [x] 0.7 (mainteneur). D5 et Q2 : définition d'une propriété pour l'obligation de règles (F33), entrée d'une pièce sans propriété. (a62d0bea)
- [x] 0.8 (mainteneur). D4, Q3 et Q4 : renvoi complet, parties entières, variante citée par `nodeId` (F6). (1bde2a76)
- [x] 0.9 (mainteneur). Q5 : dépendances rangées dans leur entrée, avec le comptage de F27. (cd4edea5)
- [x] 0.10 (mainteneur). D6 et Q6 : contenu par défaut d'un `SLOT` de l'hôte, `SLOT` d'une pièce rempli par l'hôte (F12). (1bde2a76)
- [x] 0.11 (mainteneur). D3 : couleur et glyphe qu'un hôte ou une pièce pose dans une dépendance (F19 à F21). (1bde2a76)
- [x] 0.12 (mainteneur). D7 : pièce partagée (F5). (1bde2a76)
- [x] 0.13 (mainteneur). D9 : noms tirés de la capture de Groupe (F41). Tranchée : noms inventés, historique purgé. (7e85538b)
- [x] 0.14 (mainteneur). D10 : garder ou retirer l'essai R1 (F42). (1bde2a76)
- [x] 0.15 (mainteneur, c44a3fa8). D8 : écriture de « Relier le composant » dans le maître ou dans l'instance (F32). Le mainteneur répond par la règle de la décision Q-M de P31 : une pièce neutre, comme Icon, reçoit sa couleur en surcharge dans le composant qui l'intègre ; une pièce à couleur propre, comme le label d'un Input, garde ses tokens dans son maître, et le composé ne la surcharge pas. La case se coche du hash du commit qui reporte cette réponse.

## Étape 1. Banc de test, essais et données

Le banc reprend sous une forme permanente les outils des laboratoires du stress test, de la contre-expertise et de la confrontation (`_local/p22/codex/`, `_local/p22/opus/`, `_local/p22/confrontation/`), selon la [note de conception](./CONCEPTION-BANC-DE-TEST.md). Il se construit avant le moteur 15.0, pour que chaque lot du moteur ait ses tests écrits d'avance. Il passe d'abord sur le moteur 14.0 (case 1.9), et aucune case ne change le moteur avant ce passage.

Les lanceurs de tests des paquets ne découvrent que les fichiers `*.test.ts` et `*.test.mjs` posés directement sous `tests/`. Chaque module du banc rangé dans un sous-dossier (`tests/generateur/`, `tests/banc/`) est importé par un test découvert.

- [x] 1.0 Note de conception du banc de test, [CONCEPTION-BANC-DE-TEST.md](./CONCEPTION-BANC-DE-TEST.md), validée par le mainteneur avec ses trois réponses. (760439f1)
- [x] 1.1 Le build de capture d'Architect oublie l'index des règles avant de capturer (F43). (d7b3f701)
  - Fichiers : `packages/plugin-architect/src/sandbox/capture.ts`, son test.
  - Test d'abord : une capture prise après une analyse contient les textes des pages des propriétaires rencontrés.
  - Fin : le rejeu de `_local/p22/scripts/exporter.ts` sur une nouvelle capture passe sans `REGLES`.
  - Commandes : `npm run test:paquet -- architect`.
  - Dépend de : rien. Agent : `implementeur`.
- [x] 1.1b La capture enregistre les champs de rendu que le §2.14 exige. (887b8a3f)
  - Objectif : `PROPRIETES_DE_NOEUD` et `JEUX_DE_SEGMENTS` couvrent chaque propriété que la table de 1.12 classe en champ portable ou en perte : `scaleFactor`, `transform3d`, `scene3d`, `animations`, `manualKeyframeTracks`, `timelines`, `reactions`, `numberOfFixedChildren`, `transformModifiers`, `vectorPaths`, `textPathStartData` et les autres. Sans ce lot, le rejeu ne distingue pas une propriété absente dans Figma d'une propriété que la capture a omise.
  - Fichiers : `packages/plugin-architect/src/sandbox/capture.ts` (`capturerUnNoeud`), `packages/plugin-architect/tests/outils/capture.ts`, `packages/plugin-architect/tests/capture.test.ts`.
  - Test d'abord : chaque champ ajouté fait l'aller-retour capture puis double sur un document inventé.
  - Commandes : `npm run test:paquet -- architect`.
  - Dépend de : 1.1, 1.12. Agent : `implementeur`.
- [x] 1.2 (mainteneur). Essai du choix 6 : poser des instances d'`Icon` avec règles dans `.sizeWrapperButton`, exporter Button, lire ce que le contrat publie pour la couleur des icônes. Il établit F19 à F21 sur Button (§2.8). Capturer le Button modifié avec le build de 1.1b, dans `_local/p22/`. Fait le 16 décembre : Button est exporté sur UCM-Playground (pull request 185), et la capture `_local/recettes/stresstest-2026-12-16.json` contient ses masters. La couleur des icônes est publiée par `viewPaintPlacements` : `foreground` peint `label`, `icon-left` et `icon-right`. Les défauts trouvés passent à l'étape 12.
- [x] 1.3 (mainteneur). Fait en partie le 16 décembre ; le mainteneur clôt la case avec les constructions faites. La capture `_local/recettes/stresstest-2026-12-16.json` porte les constructions 1 à 3, 5, 8 à 12, 14 à 17, 18 (`Badge`), 20 à 22, 24 et 25. Manquent : 4 (la propriété `Size` de l'hôte est une variant property, pas une propriété Text), 6 et 7 (`.Puce` n'est exposée dans aucune variante de `.Cellule`), 13, 16 sur la `.Pastille` de Warning, 18 (`Echange` non échangée), 19 (`StressTestRefus` non construit) et 23 (ni Noise, ni flou Progressive). La construction 2 est prouvée dans Figma : la variante doublée fait refuser l'analyse par l'Exporter et par Architect (« Figma ne peut pas lire les propriétés de « .Cellule » »), avant toute capture ; la capture est prise après suppression du double. Construire dans le composant `StressTest` d'UCM-Playground les 25 constructions de la confrontation (section « Constructions à ajouter à `StressTest` »), avec les pièces `.Cellule`, `.Pastille` et `.Puce`, sauf la construction 19. Construire la construction 19 (deux composants `.Item`) dans un composant séparé, `StressTestRefus`, car l'export la refuse et ne produirait aucun contrat pour les autres. Capturer les deux composants avec le build de 1.1b. La capture de `StressTest` entre dans le dépôt comme entrée d'un test (réponse 1 du mainteneur sur le banc) ; celle de Button reste dans `_local/p22/`.
- 1.4 Retirée : la case 0.14 ne garde pas l'essai R1.
- [x] 1.5 Protocole de mesure de la taille et du temps (F26). (c3c5bef1, §5.1 6d9ab973)
  - Fichiers : script jetable dans `_local/p22/scripts/` ; mock aux noms inventés de même forme que `.Segment` (90 variantes, 4 axes, 3 booléens) dans `packages/plugin-exporter/tests/aides/`.
  - Mesure : taille sérialisée en octets UTF-8, temps d'analyse, temps de compaction, appels aux maîtres, pages chargées, sur la 14.0 et sur un contrat 15.0 simulé, pour Button, Groupe et le mock.
  - Fin : un tableau des chiffres et du protocole remis à la conversation principale, qui l'écrit au §5.1 de la forme.
  - Dépend de : 1.1. Agent : `implementeur`.
- [ ] 1.6 (mainteneur, construction 13). La capture du 16 décembre n'a pas la construction 13 ; le mainteneur la refera plus tard, dans une prochaine capture de `StressTest`. Trancher la valeur imposée égale à celle de la variante citée (A22d, §7 de la forme) d'après la construction 13. Si Figma liste le champ dans `overrides`, la forme reçoit le champ que l'Exporter publie, et la case 5.12 s'ouvre avec ses types, son schéma, sa résolution et sa sortie du moteur. Sinon, la case 5.12 se retire, et le plan l'écrit. Les cases 3.1 et 3.2 n'attendent pas 1.6 : un champ ajouté passe par 5.12. Conversation principale ; le mainteneur valide.
- [x] 1.7 Le générateur d'Architect passe dans le socle, sans changer ce qu'il génère. (43631516)
  - Objectif : le modèle, la génération, les opérateurs, les dialectes, le tirage, la réduction et le double de calques vont dans `packages/plugin-socle/tests/generateur/`, avec l'atelier de calques qu'il emploie. Le raccord à l'analyse d'Architect (`analyserDocument`, `traiterAvec`, `LECTEURS_DE_FIGMA`) reste dans Architect. Le tirage et la réduction reçoivent la fonction de jugement en paramètre. Le socle n'importe rien d'Architect, et Architect importe le générateur par un chemin relatif ; le `package.json` du socle n'exporte pas `tests`.
  - Fichiers : `packages/plugin-architect/tests/generateur/`, `packages/plugin-architect/tests/figmaDeTest.ts`, les tests `generateur*.test.ts` d'Architect, `packages/plugin-architect/scripts/stress/generateur/executer.ts`, le nouveau dossier du socle.
  - Fin : les tests du générateur d'Architect passent à l'identique, et `stress:composant` rend les mêmes résultats sur la même graine.
  - Commandes : `npm run test:paquet -- architect`, `npm run test:paquet -- socle`.
  - Dépend de : rien. Agent : `implementeur`.
- [x] 1.8 Le double fait tourner l'export sur un document généré. (02abe94d)
  - Objectif : `handleExportComponent` lit un document généré par le double du socle. Le double reçoit ce qui lui manque pour les pièces : `exposedInstances` converti en calques, `componentProperties` avec leurs valeurs effectives, `overrides` (effacement, visibilité, opacité, texte, échange, surcharge héritée du maître intermédiaire), le type `SLOT` parmi les calques à enfants, `explicitVariableModes` et `resolvedVariableModes`, des maîtres multiples d'un même set et des maîtres introuvables, l'ordre et le nombre des chargements de pages, et la règle de `skipInvisibleInstanceChildren` sur les recherches.
  - Fichiers : le double du socle, un test d'export dans `packages/plugin-exporter/tests/`.
  - Test d'abord : un composant généré sans pièce s'exporte, et la sortie passe `verifierLesLois`, `verifierLeSchema` et `verifierLeLecteur` ; une instance exposée à deux niveaux se lit comme un calque ; une recherche sous une instance écarte un calque masqué quand le drapeau le demande. L'essai de la revue (`_local/p22/revue-plan/essais/double-export.ts`) montre le point de départ.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 1.7. Agent : `implementeur-exigeant`.
- [x] 1.9 Modèle de vérité, rendu normalisé et comparateur, puis passage sur la 14.0, en trois sous-lots. (67f38a5f)
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 1.8. Agent : `implementeur-exigeant`, un sous-lot par appel.
  - [x] 1.9a Interfaces et premier cas rouge : le modèle de vérité de la convention (`verite.ts`, conservation par identité de calque), le rendu normalisé et la signature du comparateur, avec un seul cas qui échoue. Le rendu normalisé porte, par identité de calque, les couleurs et contours par token, la visibilité, le texte, le composant placé, la boîte effective (taille, bornes, rotation, opacité), le flux intérieur, les styles typographiques et les effets représentés. Ce sous-lot fixe le nombre de fichiers des deux suivants. (ab9fd2cd)
  - [x] 1.9b Occurrences, pertes, comparateur et réduction. Le modèle de vérité reçoit sa branche des occurrences, que les défauts injectés de ce sous-lot exigent (posée avec `instancier`, `echanger` et `surcharger` de `capacites.ts`). Fichiers : `verite.ts`, `pertes.ts` (les pertes du §2.11 et du §2.14 avec leur chemin et leur objet), `comparateur.ts`, `reductionDuBanc.ts`, un test du socle sans moteur. Les quatre règles de projection que 1.9a a écrites dans `verite.ts` (une instance publiée en slot facultatif, le wrapper de taille lu comme un cadre, le gap d'un conteneur à un seul enfant, le nom du composant posé) sortent du modèle de vérité vers une liste nommée d'équivalences de projection, chacune avec la section de FORMAT.md qui la fonde : le modèle de vérité ne décrit que le dessin et la convention. La règle du wrapper tombe avec la 15.0 (0.6, option E). Un écart passe seulement s'il est couvert par une perte prévue au §2.11 ou au §2.14 dont le chemin et l'objet le couvrent. Les seules pertes de résolution d'état admises sont la sélection non unique et l'appariement ambigu. Test d'abord : chaque défaut injecté fait échouer le comparateur, dont une opacité appliquée deux fois, une borne héritée malgré son absence sur le slot et une taille de racine appliquée malgré le slot. (27610c1f)
  - [x] 1.9c Passage sur le moteur 14.0. Fichiers : `generateur/banc.ts` (tirage, export, comparaison et réduction, pour le test comme pour la commande), le script de `npm run banc:pieces` et son entrée dans le `package.json` racine, les 200 tirages dans `bancDesPieces.test.ts`, un test du script. Contenu : les familles de composants sans pièce passent sans écart ; 200 tirages à graine fixe dans un test découvert ; la commande `npm run banc:pieces` joue 5 200 tirages, rend les cas réduits et sort en erreur au moindre écart non couvert. Un écart trouvé reçoit sa case dans ce plan avant la suite. (67f38a5f)
- [x] 1.10 Familles de composants à pièces et cas nommés, marqués « attendu en 15.0 », en sous-lots fixés par 1.9a. (7220ce62)
  - Objectif : les familles du générateur (exposition, états, échanges, `SLOT`, modes forcés, frères de même nom, sélection double ou absente, imbrication jusqu'à la borne) ; un cas nommé par construction de `StressTest` (25, dont le refus de la 19 isolé), par cas des épreuves (45), par assemblage (30) et par attente manuscrite (22). Les attentes suivent la forme arrêtée et la section « Convention des états » de la confrontation, jamais une perte de transfert retirée : la construction 7 attend la seule perte L6, la 9 aucun transfert sur un calque absent, la 15 les écarts par identité avec un texte indicatif. Le cas 13 se prépare avant 1.6, et son attente s'achève après. Les mutations que seuls les constats du dessin tranchent (mode forcé, `SLOT` rempli, clé exposée, perte d'échange, perte de maître, identifiant hors instance) se jouent ici, contre les constats du modèle.
  - Reprises de 1.9b : un test fixe la rotation de l'occurrence sur celle du slot (§2.3) ; `instancier` (`capacites.ts`) recopie les champs de la racine du maître sur l'instance, au lieu que chaque test le fasse ; la lecture des renvois dans `lecture.ts` ; les pièces imbriquées dans la branche des occurrences.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 1.9. Agent : `implementeur-exigeant`, un sous-lot par appel.
  - [x] 1.10a Reprendre le double et les occurrences de 1.9b. `capacites.ts` copie la racine du maître ; `verite.ts` garde la rotation du slot et résout les pièces imbriquées ; `lecture.ts` lit les renvois complets depuis les vues du kit. Tests d'abord dans `comparateurDuBanc.test.ts` et `doubleDuBanc.test.ts`, avec les fabriques du kit pour le lecteur (§2.3, §2.4, §2.12). Dépend de : 1.9. (18c5c6f0)
  - [x] 1.10b Ajouter les familles à pièces du générateur (exposition, états, échanges, `SLOT`, modes forcés, homonymes, sélections non uniques et profondeur). Les tirages restent marqués « attendu en 15.0 ». Dépend de : 1.10a. (086f0ecc)
  - [x] 1.10c Décrire les 25 constructions de `StressTest` dans le modèle. Isoler le refus de la 19 et laisser l'attente de la 13 ouverte jusqu'à 1.6. Les constructions 7, 9 et 15 suivent la convention des états. Dépend de : 1.10b. (c4966d3d)
  - [x] 1.10d Reprendre les 45 cas, 30 assemblages et 22 attentes manuscrites dans des cas nommés aux noms inventés. Dépend de : 1.10c. (4384e09b)
  - [x] 1.10e Éprouver les mutations dont les constats du dessin sont l'autorité (mode forcé, `SLOT` rempli, clé exposée, perte d'échange, perte de maître, identifiant hors instance). Dépend de : 1.10d. (7220ce62)
- [x] 1.11 Fabriques de contrats 15.0 et table des mutations, dans le kit. (54a27392)
  - Objectif : des fabriques qui écrivent un contrat 15.0 en quelques lignes, le contrat attendu de chaque cas nommé, et une table des 73 mutations (58 du stress test et de la contre-expertise, 15 de la confrontation) qui donne pour chacune le refus attendu et son autorité : le kit seul, ou les constats du dessin (lot 1.10).
  - Fichiers : `packages/kit/tests/banc/`, un test découvert du kit qui l'importe.
  - Commandes : `npm run test --workspace @ucm-kit/core`.
  - Dépend de : rien. Agent : `implementeur`.
- [x] 1.12 Table de couverture de l'API de Figma et son test sur les typages. (203cdff6)
  - Objectif : chaque propriété de `@figma/plugin-typings` classée en champ portable, perte, éditeur ou traçabilité ; le test échoue sur une propriété non classée, donc à chaque montée des typages.
  - Fichiers : `packages/plugin-socle/tests/couvertureFigma.test.ts` et sa table.
  - Commandes : `npm run test:paquet -- socle`.
  - Dépend de : 1.7 (même paquet, jamais en même temps). Agent : `implementeur`.
- [x] 1.13 Fidélité du double du générateur, après la capture de `StressTest`. (b09f7c7b, 32190665, 78c14bb3, a6278f7a) Le double est comparé champ par champ à la capture réelle du 2 décembre ; les écarts de rendu par défaut sont corrigés (`listSpacing` et `paragraphSpacing` selon le style, `SCALE` des tracés, tirets d'un set) et tenus par `fideliteDuDouble.test.ts`. Décision de Claude : la capture reste dans `_local/`, car elle nomme le fichier du client ; les attentes du test en reprennent les valeurs. Les écarts restants viennent du dessin (rayons, paddings), pas de Figma.
  - Objectif : chaque construction de `StressTest` est aussi décrite dans la langue du générateur (les cas nommés de 1.10). Pour chaque champ que l'Exporter lit, la réponse du double du générateur égale celle du double des captures (`doubleDepuisCapture`) sur la capture de 1.3. Un écart corrige le double du générateur, jamais l'attente. Le double du générateur est ainsi calé sur des réponses réelles de Figma avant les 5 200 tirages.
  - Fichiers : un test découvert dans `packages/plugin-exporter/tests/`, la capture de `StressTest` entrée dans le dépôt (réponse 1 du mainteneur sur le banc).
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 1.3, 1.8, 1.10. Agent : `implementeur-exigeant`.
- [x] 1.14 Détecteur de copies, lancé par `npm test`. (ac3b4d26)
  - Objectif : un test racine cherche les blocs de code recopiés (au moins 6 lignes significatives identiques après normalisation des espaces, hors commentaires, imports et lignes d'accolades) entre deux fichiers ou dans un même fichier, sous `packages/*/src/`, `packages/*/tests/` et `scripts/`. Les copies déjà présentes forment une liste de référence qui ne peut que rétrécir : une copie nouvelle fait échouer le test avec ses deux emplacements, et une copie disparue doit sortir de la liste. `tests/reglesUniques.test.ts` garde les règles nommées ; ce test attrape les copies que personne n'a encore nommées.
  - Fichiers : un test dans `tests/`, sa liste de référence, `CONTRIBUTING.md` (règle de travail).
  - Commandes : `node scripts/run-tests.cjs`.
  - Dépend de : rien. Agent : `implementeur`.

## Étape 2. Préalables sur le moteur 14.0

- [x] 2.1 Figer le corpus 14.0 avant tout changement du moteur (F37). (ca17c9cf)
  - Objectif : un corpus N-1 pour la fenêtre 14.0 et 15.0.
  - Fichiers : `packages/kit/fixtures/contrats/14.0/` (contrats produits par le moteur courant sur les captures du Playground de `_local/recettes/`, Button et Alert, et sur toute autre capture du Playground que le mainteneur fournit), son `README.md` avec les empreintes SHA-256.
  - Invariants respectés : `packages/kit/invariants/corpus-de-test.md` (jamais rafraîchi, jamais comparé au moteur, non publié).
  - Fin : le dossier existe, ses empreintes correspondent ; `tests/refus-enregistres.test.mjs` le mesure avec les autres jeux figés, et `tests/fenetre-de-lecture.test.mjs` ne le lit qu'au lot 5.9.
  - Dépend de : rien. Agent : `implementeur`.
- [x] 2.2 Un cadre n'emprunte la visibilité d'une dépendance que si elle est son unique contenu (F22). (1fdb1910)
  - Fichiers : `packages/plugin-socle/src/composant/contract/extractLayout.ts`, `slotRelations.ts`, leurs tests dans `packages/plugin-exporter/tests/`.
  - Tests d'abord : un cadre « icône dépendance et label » ne porte aucune `visibilityProp` de l'icône ; un `SLOT` lié à une prop de l'hôte qui contient une pièce dont l'icône a sa propre prop ne produit pas le diagnostic « deux propriétés différentes » ; le cas « Action » de l'Alert garde sa visibilité.
  - Invariants : `packages/plugin-exporter/invariants/composition.md` (cadre de dépendance), à préciser.
  - Documents : FORMAT.md, « Cadre de dépendance ».
  - Commandes : `npm run test:paquet -- exporter`, `npm run test:paquet -- socle`.
  - Dépend de : 1.9c, 2.1. Agent : `implementeur`.
- [x] 2.3 (9352fe5a) Un diagnostic sur un calque de pièce ou de wrapper sélectionne le nœud du maître et nomme la pièce à ouvrir ; une épaisseur de contour par côté a son propre texte ; deux occurrences d'un même calque de pièce se nomment par leur variante (F31, F44). Ce lot ne change pas le contrat : il se fait avant les décisions de l'étape 0, en trois sous-lots. Le mainteneur le fait attendre P33, qui décide quels diagnostics l'Exporter garde.
  - Dépend de : 1.9c. Agent : `implementeur`, un sous-lot par appel. Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`, `npm run test:paquet -- architect`.
  - [x] 2.3a (9352fe5a) Épaisseur par côté sans variable. Quand aucun côté de `strokeWeight` n'est relié et que les épaisseurs diffèrent selon les côtés, `signalerSansVariable` (`packages/plugin-socle/src/composant/contract/nodeBindings.ts`) reçoit ce texte au lieu de « aucune variable Figma n'est reliée » : « Layer « Cadre », stroke weight : les côtés ont des épaisseurs différentes, et aucun n'est relié à une variable. » ; « Le développeur n'aura pas ces épaisseurs. » ; « Reliez chaque côté dont l'épaisseur n'est pas nulle à une variable, puis réexportez. » Test d'abord : un calque aux épaisseurs `[1, 0, 1, 1]` sans liaison rend ce texte ; une épaisseur unique sans liaison garde l'ancien.
  - [x] 2.3b (9352fe5a) Le maître nommé et sélectionné. `sujet` (`packages/plugin-socle/src/composant/contract/localisation.ts`) reconnaît un calque posé dans une instance (identifiant `I…;…`) et remonte à l'instance la plus proche. Si le champ signalé n'est pas surchargé dans cette instance (`InstanceNode.overrides`), le point vise le calque du maître (dernier segment de l'identifiant), et son titre nomme le composant : « Layer « Cadre » du composant « .Segment », stroke weight : … ». Les cibles identiques se fusionnent : neuf calques d'instances donnent les trois calques du maître. Si le champ est surchargé, le point garde l'instance, comme aujourd'hui. `montrerLesCalques` (`packages/plugin-exporter/src/code.ts`) change déjà de page. Tests d'abord : un calque d'instance non surchargé vise le maître et nomme le composant ; un calque surchargé vise l'instance ; un maître d'une library garde l'instance.
  - [x] 2.3c (9352fe5a) Deux occurrences nommées par leur variante. Le conflit de contour d'`extractSlotTokens.ts` nomme les deux calques par le composant et la variante qui les posent, et non deux fois le même nom : « Layer « Cadre » du composant « .Segment » (Position=Last), stroke : le token {…} a une autre épaisseur ou un autre alignement que sur « Cadre » (Position=First). » L'impact et l'action restent ceux d'aujourd'hui. Test d'abord : deux instances d'un même maître à deux variantes produisent un titre qui cite les deux variantes.
  - Textes : rédigés ici par la conversation principale selon la skill `rediger-diagnostics-ucm`, validés par le mainteneur avant le lot.


## Étape 3. Format 15.0 dans le kit

- [x] 3.1 Types et schéma de la 15.0 (§6.2). (e281fe18)
  - Objectif : `Contract.pieces`, `PieceEntry`, `ChildStructure.piece`, `PieceReference` (`slotPath`, `nodeId`, `variant`, `values`, `view`, `tokens`, `strokes`, `pieces`), `ContractVariant.pieces`, `PieceSource` et `PropMeta.source`, `PieceSample` et `ContractSample.pieces`, `ContractDiagnostic.slotPath`. Le retrait de `sizes` attend 5.9 (règle du plan sur la 14.0) ; 3.1 écrit le schéma 15.0 séparé qui l'interdit. Le JSDoc de chaque champ porte la phrase « Absence » des tables du §2. Les commentaires qui citent le wrapper élu changent.
  - Fichiers : `packages/kit/src/format/types.ts`, `packages/kit/scripts/build-schema.ts`, `packages/kit/schema/` par `npm run schema`.
  - Tests d'abord : `packages/kit/tests/schema.test.ts` refuse un schéma périmé ; un contrat 15.0 des fabriques est accepté par le schéma 15.0, sans fixture dans `fixtures/contrats/` (F37) ; une sortie 14.0 du moteur reste acceptée par le schéma servi.
  - Fin : le schéma régénéré est commité ; `npm run typecheck` passe.
  - Commandes : `npm run schema`, `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`.
  - Dépend de : 1.11. Agent : `implementeur-exigeant` (le moteur 14.0 et les fabriques 15.0 lisent les mêmes types).
- [x] 3.2 Une seule résolution d'occurrence dans le kit (§2.12, F9, F10, F25, F28). (be301e49)
  - Objectif : `variant-views.mjs` porte les neuf étapes du §2.12. `contratDeLaPiece` prête les catalogues, `rendering` et la version de lecture. Les sources se résolvent de propriétaire en propriétaire (§2.5). La sélection est unique ou non résolue, jamais choisie. Les écarts se lisent par identité de calque et s'appliquent à la variante atteinte selon la convention d'UCM. La pile refuse un cycle, et la borne de 12 niveaux vaut sur le chemin déplié. Les identifiants imbriqués se joignent avec un seul `I` (§2.4). La table de la boîte du slot (§2.3) y vit.
  - Fichiers : `packages/kit/src/lecteurs/variant-views.mjs`, son `index.d.mts`, tests du kit.
  - Tests d'abord : les cas et les assemblages du banc ; les tirages à graine du banc rendent 0 faux contre le modèle de vérité de la convention ; un renvoi sans `tokens` ne prend pas la couleur de la variante ; un axe exposé non réglé garde la variante citée ; deux frères de même nom laissent le renvoi non résolu.
  - Documents : FORMAT.md, section « Pièces internes » (§2.2 à §2.4 et §2.12), avec la phrase de la convention du §6.2.
  - Commandes : `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`.
  - Dépend de : 1.10, 1.11, 3.1. Agent : `implementeur-exigeant` (le moteur, la validation, les contrastes et la parité lisent la même résolution).
- [x] 3.3 Validation et lecteurs du kit (§2.13, §6.1), en cinq sous-lots, un par appel. (34ac89bd)
  - Tests d'abord : chaque mutation de la table de 1.11 dont l'autorité est le kit est refusée ou admise comme la forme le dit ; les entrées orphelines se comptent sur tout le contrat. Les mutations dont l'autorité est le dessin restent aux lots 1.10 et 5.8.
  - Commandes : `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`.
  - Dépend de : 3.2. Agent : `implementeur-exigeant`.
  - [x] 3.3a Forme et analyse du texte : les refus 1 à 8, 10, 11 et 14 à 16 du §2.13 dans `validation-contrat.mjs`, et la clé répétée lue avant `JSON.parse` (point 13). Une sélection non unique sans sa perte est refusée aussi, bien que le §2.13 ne la numérote pas (la table de 1.11 la rattache au point 14). (5fca9166)
  - [x] 3.3b Échantillons : `samples[].pieces` adressé par le `slotPath` d'un renvoi, dans `validation-echantillons.mjs`, avec les invariants du §2.10, que le §2.13 ne numérote pas (la table de 1.11 les rattache au point 3). (8dfab745)
  - [x] 3.3c Graphe et sources : union des `composes` de l'hôte et de ses entrées, cycle de `pieces` et profondeur (point 9), identifiants imbriqués (point 12), source vers une dépendance validée contre son contrat public, avec un résultat incomplet si ce contrat manque, dans `validation-graphe-contrats.mjs`. (f8d7f565)
  - [x] 3.3d Modes : les axes de modes transitifs des dépendances de pièces, dans `modes-tokens.mjs`. (b6c20dd6)
  - [x] 3.3e Contrastes, caractéristiques et listes : le fond au chemin déplié et `keyRoles` de l'entrée (`diagnostic-contrastes.mjs`), la table des champs vers les aides (`caracteristiques.mjs`), les champs nouveaux dans la table L3 (`controle-du-code-listes.mjs`), et `schema-contrat.mjs`. (34ac89bd)
- [x] 3.4 Lecteurs de la CLI et aides (§6.1). (7eba06d4)
  - Objectif : `ligneDeDiagnostic` lit une perte regroupée avec son `slotPath` et la liste de ses variantes (§2.11) ; `avertissements-export.mjs` remonte aussi les pertes de code `UCM_PIECE_SELECTION_NON_UNIQUE` et `UCM_PIECE_APPARIEMENT_AMBIGU`, qu'il omet aujourd'hui ; `ucm check` dit qu'une source vers une dépendance reste non vérifiée quand `refusDuGrapheDesContrats` la rend dans `incomplets` (lot 3.3c) ; `ucm icons` lit `figmaName` dans `pieces.*.icons` ; le guide et `procedure.md` donnent l'ordre de lecture d'un hôte, puis de ses pièces, et la règle de l'occurrence ; les aides de la ligne « Aides de la CLI » du §6.1 suivent la forme.
  - Fichiers : `packages/cli/src/guide.mjs`, `packages/cli/src/icons.mjs`, `packages/cli/procedure.md`, `packages/cli/aides/`, `packages/kit/src/lecteurs/avertissements-export.mjs`.
  - Tests d'abord : une perte regroupée sur un contrat du banc s'affiche avec son adresse et « Dans N variantes. » ; `ucm icons` liste le glyphe d'une icône posée dans une pièce.
  - Commandes : `npm run test:paquet -- cli`, `npm run test --workspace @ucm-kit/core`.
  - Dépend de : 3.3. Agent : `implementeur`.

## Étape 4. Classification des imbriqués

- [x] 4.1 Un seul prédicat de classification, lu par le socle et par Architect (0.6 option E, F1 à F4, F33). (5fb2b61f)
  - Objectif : une instance non préfixée dont le composant a son contrat est une dépendance ; toute instance préfixée qui n'est pas une dépendance est une pièce ; une instance sans préfixe ni règles est du détail décrit à plat, avec la perte E6 quand son composant laisse un choix (§2.11). Le tri du wrapper disparaît (`scoreWrapper`, sorte `wrapper-de-dimensions`). L'exposition remplit seulement l'API de l'hôte. Une propriété compte selon 0.7.
  - Fichiers : `packages/kit/src/referentiel/composition.ts`, `packages/plugin-socle/src/composant/contract/componentTree.ts` (`releverLesFaitsDUnImbrique`, `scoreWrapper`), `composedComponents.ts` (`estContracte`, `indexContractedNames`), `imbriques.ts`, `packages/plugin-architect/src/imbriquesDuReleve.ts`, `packages/kit/src/controles/nommage.ts` (`estUnePieceInterne`).
  - Invariants changés : `packages/kit/invariants/referentiel.md` si la règle y est citée ; en-tête de `composition.ts` selon 0.12.
  - Tests d'abord, sur des mocks aux noms inventés de la forme des captures : une pièce à axe de tailles exposée, une pièce posée trois fois par variant et une pièce non exposée deviennent toutes trois des pièces ; une pièce préfixée avec règles reste pièce ; une pièce dont tous les axes ont une seule valeur publie ces propriétés et n'exige pas de règles d'usage (D5, `.Ring` garde `property1`) ; une instance sans préfixe ni règles est décrite à plat avec sa perte ; le socle et Architect rendent la même sorte sur chaque mock.
  - Fin : `packages/kit/tests/composition.test.ts`, `packages/plugin-socle/tests/imbriquesParLeKit.test.ts`, `packages/plugin-architect/tests/releveDuComposant.test.ts` passent ; le rejeu de `sortes.ts` sur les captures rend une pièce pour `.sizeWrapperButton`, `.Ring` et `.Segment`.
  - Documents : FORMAT.md §3 et « Composition et dépendances », `packages/plugin-exporter/SPEC.md` (table « Quelles propriétés publiées reçoivent une règle »), `packages/plugin-architect/SPEC.md`.
  - Commandes : `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`, `npm run test:paquet -- socle`, `npm run test:paquet -- architect`.
  - Dépend de : 0.6, 0.7, 0.12, 2.2. Agent : `implementeur-exigeant`.
- [x] 4.2 Clés des props exposées (§2.5, F23). (a46dd3e7)
  - Objectif : les props propres gardent leur clé ; les instances exposées se lisent dans l'ordre de l'arbre publié ; une clé déjà prise reçoit le préfixe du slot, puis le plus petit suffixe libre ; `source.prop` garde la clé publique. Le traitement de l'axe propagé du wrapper se retire, et les collisions réelles restent signalées.
  - Fichiers : `packages/plugin-socle/src/composant/contract/propertySurface.ts` et son diagnostic.
  - Tests d'abord : un hôte à axe `size` donne `size` et `sizewrapperbuttonSize` (A11) ; deux instances exposées du même set donnent `selected` et `segment2Selected` ; une instance exposée dans une partie des variants publie ses props et une perte L6 ; aucun « renommez l'une des deux » pour un axe exposé.
  - Fichiers de test : `packages/plugin-socle/tests/` et `packages/plugin-exporter/tests/exportComponent.test.ts`.
  - Documents : FORMAT.md §1 (props exposées, `source`, clés préfixées et valeurs posées).
  - Textes : conversation principale.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 4.1. Agent : `implementeur`.

- [x] 4.3 Exposition sur plusieurs niveaux (§2.5, « Une propriété de pièce peut elle-même porter `source` »). (d82d9a05)
  - Objectif : l'hôte présente aussi les props qu'une pièce exposée tient de ses propres instances exposées, comme Figma les montre. Chaque prop de la chaîne porte sa `source` relative à son propriétaire, et la résolution remonte de propriétaire en propriétaire. 4.2 ne lit que le modèle propre de la pièce posée, constat du lot 5.2c sur les dessins `trois-niveaux` et `source-deux-niveaux`.
  - Fichiers : `packages/plugin-socle/src/composant/contract/propertySurface.ts`, `proprietesDesPieces.ts`.
  - Tests d'abord : un hôte qui expose une pièce, qui expose elle-même une pièce, publie la prop terminale avec une `source` vers la pièce, dont la prop porte une `source` vers la pièce intérieure ; une boucle de sources est refusée.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`, `npm run banc:pieces`.
  - Dépend de : 4.2, 5.2c. Agent : `implementeur-exigeant`.

## Étape 5. Moteur du socle

- [x] 5.1 Analyse de chaque pièce avec les ressources de l'hôte (F24, F42). (785a49ca)
  - Objectif : `calculerLAnalyse` analyse l'hôte puis chaque pièce dans l'ordre de première rencontre, variantes non posées comprises ; l'index des règles, l'index des variables et la carte des maîtres se partagent ; la page de chaque pièce se charge par le chemin existant ; le budget d'Architect compte les variants des pièces, et une pièce coupée rend l'analyse `partielle`.
  - Fichiers : `packages/plugin-socle/src/composant/analyse/resultat.ts`, `contract/budget.ts`, `contract/exportComponent.ts`.
  - Tests d'abord : `packages/plugin-exporter/tests/budgetEtAnnulation.test.ts` reçoit une pièce dont les variants dépassent le budget ; une pièce rangée sur une autre page se lit après `loadAsync`.
  - Invariants : `packages/plugin-exporter/invariants/composition.md` (pages des maîtres seulement, `loadAllPagesAsync` refusé).
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 3.1, 4.1. Agent : `implementeur-exigeant`.
- [x] 5.2 Arrêt aux pièces, slot `piece` et renvoi (§2.3, §2.4, §2.9, §2.10, F6 à F9, F11, F12), en cinq sous-lots, un par appel.
  - Tests d'abord : les cas nommés et les attentes manuscrites du banc que chaque sous-lot active ; la liste de la critique, §5 (pièce `COMPONENT` seule, variante jamais posée, deux occurrences du même maître, suppression du dernier fill, pièce imbriquée remplacée, booléen local et propriété de l'hôte sur un calque intérieur, propriété exposée à deux niveaux, visibilité surchargée sans propriété, opacité ramenée à 100 %, taille remplacée) ; une pièce masquée par une prop de l'hôte.
  - Invariants changés : `packages/plugin-exporter/invariants/portee-du-contrat.md` ; `arbre-des-slots.md` pour le slot `piece`.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 0.8, 0.10, 3.2, 4.2, 5.1. Agent : `implementeur-exigeant`.
  - [x] 5.2a Arrêt du parcours et slot de placement : le parcours de l'hôte s'arrête à une instance de pièce et publie le slot `piece` avec les seuls champs de placement du §2.3 (`exportableNodes.ts`, `structureTree.ts`, `extractLayout.ts`). Documents : FORMAT.md §6 (slot `piece`, table de la boîte). (b024a288)
  - [x] 5.2b Renvois et imbrication : chaque slot `piece` publié reçoit un renvoi complet, masqué par une prop compris ; les renvois imbriqués se relèvent contre la variante que le maître intermédiaire pose (`extractVariantTokens.ts`). Les deux pertes d'état passent en 5.10, sur le contrat assemblé. (f996ab4d)
  - [x] 5.2c Liaisons des props : `values` porte les booléens et les échanges de l'API de la pièce, jamais les axes ; les liaisons d'une prop exposée passent à la variante de la pièce, avec l'identifiant joint (`propertyBindings.ts`). (65508f5e)
  - [x] 5.2d Contenu d'un `SLOT` : le contenu par défaut d'un `SLOT` de l'hôte reçoit ses renvois ; un `SLOT` de pièce rempli par l'hôte reçoit sa perte. (dda1cce1)
  - [x] 5.2e Échantillons : l'échantillon d'une occurrence ne garde que ses écarts (`extractSamples.ts`). Documents : FORMAT.md §9. (b596c988)
- [x] 5.3 Compaction partagée, clés de couleur par entrée et assemblage de `pieces` (§2.4, F28). (4f5d4316)
  - Fichiers : `contract/compactVariants.ts` (tables reçues en paramètre, `nodeSuffix` calculé sur toutes les occurrences), `contract/elideNeutrals.ts` (`CATALOGUES_DE_VUES`), `contract/publication.ts`, `contract/colorKeys.ts` (clés décidées sur les variantes et les renvois de chaque pièce).
  - Tests d'abord : une définition de liaison citée par l'hôte et par une pièce garde un `nodeSuffix` juste pour les deux ; une clé de la pièce ne s'allonge pas à cause d'une couleur de l'hôte.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 5.2. Agent : `implementeur-exigeant`.
- [x] 5.4 Couleurs d'une pièce selon D2 (§2.7, F13 à F15, F17, F18). (05c4ae8d)
  - Objectif : une fonction du kit dit si un token est du composant hôte ; le moteur juge chaque emplacement (chemin, champ, indice) sur toutes les variantes du set, avec les variantes que chaque occurrence atteint ; une couleur réelle se publie, une couleur d'aperçu ne se publie nulle part, une anomalie se publie sans diagnostic ; dans un fichier libre sans dossier désigné, seul le remplacement compte.
  - Fichiers : `packages/kit/src/controles/nommage.ts` (fonction partagée), `packages/plugin-socle/src/composant/contract/extractVariantTokens.ts` et un module de jugement.
  - Tests d'abord : trois variantes à aperçus remplacés par toutes les occurrences ne publient rien ; une variante atteinte sans repeint publie sa couleur (A21) ; une couleur liée au dossier de l'hôte se publie ; une anomalie se publie sans entrée dans `meta.diagnostics`.
  - Documents : FORMAT.md §2, `packages/plugin-exporter/invariants/couleurs.md`, `packages/plugin-exporter/SPEC.md`.
  - Commandes : `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`, `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 0.3, 5.2. Agent : `implementeur-exigeant`.
- 5.4b Déplacée le 16 décembre dans le plan de P31, case 5.6, sur décision du mainteneur. L'Exporter lit la collection et le dossier des composants que le designer désigne dans Architect (`ESPACE_ARCHITECT`), quand P31 range cette désignation. La désignation part avec le mode structure libre dans l'étape 5 du plan de P31 (P31b), comme la case 8.5.
- [x] 5.5 Couleur et glyphe posés dans une dépendance (§2.8, F16, F19 à F21). (5d22678b)
  - Objectif : selon 0.11, le composant qui pose une icône dépendance publie la couleur qu'il lui donne, jugée contre le maître du composant placé après échange ; la règle `@icons` peut viser le slot d'une dépendance et garde `runtimeProp` et son glyphe ; une autre surcharge de peinture dans une dépendance reçoit une perte. Une règle `@icons` de l'hôte qui nomme une icône d'une pièce exposée donne la définition d'icône et la prop synthétique à l'entrée de la pièce, et la même prop avec `source` à l'hôte, avec les clés de visibilité de leur propriétaire ; une pièce non exposée prend la règle de son propre bloc (§2.2, §2.5). Les props synthétiques se créent aujourd'hui après la surface de propriétés (`analyse/resultat.ts`), et ce routage s'y ajoute.
  - Fichiers : `contract/extractSlotTokens.ts`, `extractIconLayers.ts`, `mergeIconRules.ts`, `extractSamples.ts`, `composedComponents.ts`.
  - Tests d'abord : une icône échangée sans repeint ne publie aucune couleur ; une icône repeinte par un token de l'hôte publie ce token ; une surcharge héritée du maître de la pièce se lit malgré `overrides` vide ; une règle `@icons` sur une instance d'`Icon` garde `iconLeftName` ; Button garde `iconLeftName` et `iconRightName`, avec `source` vers `.sizeWrapperButton` ; une pièce non exposée lit la règle de son bloc.
  - Invariants changés : `packages/plugin-exporter/invariants/composition.md` (« Ses couleurs appartiennent à son contrat »), `echantillon.md`.
  - Documents : FORMAT.md, « La frontière avec la composition » et « Ce que le contrat ne dit pas d'une icône ».
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 0.11, 5.2. Agent : `implementeur-exigeant`.
- [x] 5.6 Règles d'usage des pièces dans le moteur (§2.2, F34, F35). (6d9eb692)
  - Objectif : `extractRules` lit le bloc de la pièce sur sa page et le range dans l'entrée sous la forme d'`intent` ; une pièce à propriétés sans règles produit le point bloquant, avec un texte propre à la pièce ; l'analyse de l'hôte nomme les règles d'hôte qui documentent une prop de pièce.
  - Fichiers : `contract/extractRules.ts`, `contract/imbriques.ts`, `analyse/resultat.ts`, catalogue de textes.
  - Tests d'abord : `packages/plugin-socle/tests/reglesManquantes.test.ts` reçoit une pièce à propriétés sans bloc, un bloc de pièce sur une autre page, une règle d'hôte devenue orpheline, une pièce dont tous les axes ont une seule valeur, qui garde `property1` dans son entrée sans exiger de bloc.
  - Textes : conversation principale.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- architect`.
  - Dépend de : 4.1, 5.1. Agent : `implementeur`.
- [x] 5.7 Identifiants, noms de slot et pièce sélectionnée seule (§2.3, F29, F36). (a0b92b8b)
  - Fichiers : `contract/slotNames.ts`, `contract/exportComponent.ts`, catalogue de textes.
  - Tests d'abord : deux pièces de même identifiant de code, ou une pièce et l'hôte, bloquent l'export en nommant les deux ; le slot d'une pièce prend le nom du calque sans préfixe ; la sélection d'une pièce préfixée rend le refus prévu dans l'Exporter.
  - Fichiers de test : `packages/plugin-exporter/tests/exportComponent.test.ts`.
  - Textes : conversation principale.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 4.1. Agent : `implementeur`.
- [x] 5.8 Lois et test d'ensemble du moteur (F40). (dcf61d5c) `verifierLesLoisDesPieces` s'applique à chaque export et à chaque tirage du banc ; aucun défaut du moteur. La loi de la boîte garde sa liste des champs en oracle ; 10.4bc ajoute le test d'égalité avec celle du kit.
  - Fichiers : `packages/plugin-exporter/tests/lois.ts`, `packages/plugin-exporter/tests/piecesInternes.test.ts` (nouveau, attentes explicites).
  - Objectif : les lois vérifient sur chaque sortie les occurrences masquées, les effacements, la boîte prioritaire, la cardinalité des renvois, les chaînes d'identifiants, les pertes des variantes non posées et l'accord entre les constats du dessin et les pertes publiées (§2.13, dernier paragraphe).
  - Fin : chaque contrat du banc passe les lois ; une pièce à trois variantes dont l'hôte n'en pose qu'une publie les trois variantes et toutes ses propriétés (critère de fin 1) ; chaque occurrence renvoie à sa variante sans recopier sa description (critère de fin 2).
  - Commandes : `npm run test:paquet -- exporter`.
  - Dépend de : 1.6, 1.10, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9, 5.10, 5.11, 5.13, et 5.12 si 1.6 l'ouvre. 5.4b n'en fait pas partie. Agent : `implementeur`.
- [x] 5.9 Version 15.0, fenêtre et changelog (§6.3, F37 à F39). (2377de9f) Le banc juge désormais tous les tirages et en garde 751 sur 5 200 en écart : case 5.14.
  - Objectif : la bascule de la règle du plan sur la 14.0. La version, le schéma servi, le retrait de `structure.sizes` (`extractSizes` et `contract/publication.ts`) et la publication du moteur changent dans le même commit, avec le test de `exportComponent.test.ts` qui exigeait `sizes`. Le kit monte le chiffre du milieu.
  - Fichiers : `packages/kit/src/format/version.ts`, `packages/kit/src/lecteurs/version-contrat.mjs` (borne basse 14.0), retrait de `packages/kit/fixtures/contrats/13.0/` et du code qui ne lit que la 13.0, `tests/fenetre-de-lecture.test.mjs` sur le corpus de 2.1, `docs/format/CHANGELOG-FORMAT.md` (classes 2, 3 et 4 du §6.3), `docs/format/COMPATIBILITE.md` (ordre de sortie d'une majeure).
  - Invariants : `packages/kit/invariants/corpus-de-test.md`, `versionnage.md`.
  - Fin : un contrat 14.0 du corpus est lu, un contrat 13.0 rend `ancien`, un 16.0 rend `recent`.
  - Commandes : `npm run schema`, `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`.
  - Dépend de : 2.1, 3.3, 5.10, 5.11c. Agent : `implementeur-exigeant` (l'Exporter publie le contrat d'`assemblerEn15`, et les attentes des tests qui lisent le contrat publié passent en 15.0).
- [x] 5.10 Pertes de l'hôte, des pièces et des occurrences (§2.11). (f6f06b75)
  - Objectif : le moteur rassemble les pertes de chaque propriétaire, variantes non posées comprises ; une occurrence reçoit une perte seulement si sa valeur effective diffère de la variante citée ; les pertes de maître se regroupent par classe, avec `slotPath` et « Dans N variantes. » ; les deux pertes d'état seules restent (sélection non unique, appariement ambigu) ; les constats du contrat 14.0 autonome que la 15.0 rend faux ne se publient pas.
  - Fichiers : `contract/unsupportedProperties.ts`, `contract/nodeBindings.ts`, `contract/localisation.ts` et `analyse/resultat.ts`, qui joint les canaux, dans `packages/plugin-socle/src/composant/` ; catalogue de textes. Le prompt du lot nomme le fichier autorité du regroupement.
  - Tests d'abord : un mock aux noms inventés de 90 variantes sans largeur de contour publie une perte regroupée ; une occurrence qui garde la largeur de sa variante n'en reçoit aucune ; une perte qui dépend de la valeur reste par variante ; un mode forcé efficace et un `SLOT` de pièce rempli ont chacun leur perte ; une instance exposée a sa prop complète et sa `source` dans l'API, sans perte, sauf L6 pour une exposition partielle ; une valeur préférée d'échange exposé qui désigne une pièce reçoit sa perte, et une pièce posée par échange reçoit un renvoi sans perte.
  - Documents : FORMAT.md, « Métadonnées » (pertes regroupées, liste des variantes).
  - Textes : conversation principale.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - Dépend de : 5.2, 5.4. Agent : `implementeur-exigeant`.
- [x] 5.11 Données de rendu et couverture de l'API de Figma (§2.14), en six sous-lots, un par appel.
  - Tests d'abord : la table de couverture du banc ; chaque propriété classée « perte » dans la table produit sa perte sur un double qui la porte.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`.
  - À vérifier contre le moteur, d'après le lot 1.12 : `visible`, `opacity` et `blendMode` d'une peinture unie, et `visible` d'un effet, d'une peinture ou d'une grille, sont classés en perte ; `transform3d` et `scene3d` manquent aux typages 1.138.0.
  - Dépend de : 1.12, 5.10. Agent : `implementeur`.
  - [x] 5.11a Contours et ombres (56294417) : chaque côté lié publié, perte nommant `strokeWeight` ou le côté pour une valeur non liée, sans largeur inventée ; couleur d'ombre absente, une perte par style.
  - [x] 5.11b Modes forcés (4c67d37d) : perte de `explicitVariableModes` quand une variable liée sous le calque, dans une variante atteinte, appartient à la collection forcée ; aucune perte sans variable liée.
  - [x] 5.11c Transformations et types de nœuds (f4109206) : `relativeTransform` en miroir ou cisaillé, `scaleFactor` différent de 1, proportions d'une contrainte `scale`, `TEXT_PATH`, `TRANSFORM_GROUP`.
  - [x] 5.11d Effets : bruit, texture, flou progressif (`NoiseEffect`, `TextureEffect`, `blurType`), verre et shader. (28fffc3c)
  - [x] 5.11e Grilles : `layoutGrids` et contrainte d'enfant relative aux colonnes. (d424d5ef)
  - [x] 5.11f Données 3D et temporelles : `transform3d`, `scene3d`, `animations`, `manualKeyframeTracks`, `timelines`, `reactions`, `numberOfFixedChildren`. (a6450949)
- [ ] 5.12 (attend 1.6). L'Exporter lit les champs que Figma dit surchargés pour une valeur imposée égale à celle de la variante citée. La case se détaille ou se retire après 1.6.
- [x] 5.13 Retrait de la double voie, après la bascule. (91d755a1) La lecture d'une occurrence dit dans la liste de l'hôte les constats des calques de la pièce, sauf ceux de sa racine. Ce filtre n'est documenté que dans `renvoisDesPieces.ts` et la carte du socle : 10.4f le relit.
  - Objectif : le moteur garde un seul parcours et une seule forme. Se retirent le parcours 14.0 de `extractStructure.ts` (`structuresEn15` devient la structure), la projection en 14.0 de `publication.ts`, le marqueur `seulementEn15` et sa coupe dans `joindreLesCanaux`, et les tests de non-régression 14.0 par empreinte. Le kit garde la lecture des contrats 14.0.
  - Tests d'abord : les tests de pièces de l'Exporter lisent le contrat publié au lieu de `pourLaPublication` ; `npm run banc:pieces` juge les tirages à pièces.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`, `npm run test:paquet -- architect`, `npm run banc:pieces`.
  - Dépend de : 5.9. Agent : `implementeur-exigeant`.
- [x] 5.14 Écarts du banc révélés par la bascule. (c428ef37) Banc à 0 écart sur 5 200. Le moteur lit l'exposition par `isExposedInstance` (un `ComponentNode` n'a pas `exposedInstances`). Le générateur, le lecteur du banc et le modèle de vérité portaient les trois autres familles. La première question est close par 5.13 : les constats des calques d'une pièce restent dans `resultat.warnings`. Les deux autres passent en 10.4e.
  - Objectif : `npm run banc:pieces` revient à 0 écart non couvert sur 5 200 tirages, et les tests `packages/plugin-exporter/tests/bancDesPieces.test.ts` et `tests/bancPieces.test.ts` repassent. Chaque famille d'écart se tranche entre moteur, générateur et modèle de vérité, avec un test qui la reproduit ; aucune équivalence ne masque un défaut du moteur.
  - Familles relevées au commit de 5.9 (journal `_local/p22/claude-suite-4/JOURNAL-AGENT-59.txt`) : prop `size` d'un wrapper exposé absente du contrat (715 tirages ; le générateur pose `isExposedInstance` sans `exposedInstances` sur le variant, et l'axe du wrapper est à valeur unique) ; texte d'occurrence porté par `args` et non résolu par le lecteur du banc (401) ; couleurs de la racine et du texte d'une occurrence (230, construction `fond-frere` avec `wrapper-expose`) ; prop `celluleSize` (5) ; deux calques (3).
  - Questions laissées par 5.9, à trancher ici ou au mainteneur : pertes des composants internes absentes de `resultat.warnings` alors que `meta.diagnostics` les publie ; suffixe « Dans N variantes. » absent de la liste de l'interface ; dossier de composants que l'Exporter désigne pour le jugement D2.
  - Commandes : `npm run banc:pieces`, `npm run test:paquet -- socle`, `npm run test:paquet -- exporter`, `npm run test:paquet -- architect`.
  - Dépend de : 5.9. Agent : `implementeur-exigeant`, une famille par appel.

## Étape 6. Création des règles d'usage

- [x] 6.1 « Créer les règles d'usage » pose le bloc de chaque pièce à propriétés à côté de son maître (F34). (262c9364)
  - Objectif : un bloc par pièce, sur sa page, avec `[À compléter]` par propriété, et le texte d'une règle `@prop` de l'hôte de même clé exacte repris.
  - Fichiers : `packages/plugin-socle/src/composant/template/` (`modele.ts`, `sources.ts`, `ecriture.ts`), Architect `regles.ts`, catalogues de textes.
  - Invariants changés : `packages/plugin-exporter/invariants/ecriture-dans-le-document.md` (« Ce que la création écrit se défait d'un geste » devient vrai pour plusieurs conteneurs, ou la création s'arrête à l'hôte et propose les pièces une à une).
  - Tests d'abord : sur `figmaFaux`, une pièce à propriétés reçoit son bloc sur sa page ; une pièce sans propriété n'en reçoit pas ; une pièce dont tous les axes ont une seule valeur n'en reçoit pas ; un texte d'hôte de même clé est repris.
  - Textes : conversation principale.
  - Commandes : `npm run test:paquet -- socle`, `npm run test:paquet -- architect`, `npm run test:paquet -- exporter`.
  - Dépend de : 4.1, 5.6. Agent : `implementeur-exigeant` (l'Exporter et Architect créent tous deux les règles).
- [x] 6.2 (415381e6) La carte C43 d'Architect (`packages/plugin-architect/src/ui/corrections/modele.ts`) compte aussi les blocs de règles des composants internes que la création posera, recommandé par le rapport de 6.1 (`_local/p22/claude-suite-4/RAPPORT-6.1.txt`). Dépend de : 6.1. Agent : `implementeur`.
- [x] 6.3 Quand l'hôte a déjà son bloc de règles, l'Exporter et Architect offrent « Créer les règles des composants internes » pour les blocs qui manquent. (485e6eae, a10f4064, Codex) L'Exporter affiche la carte de la sélection sans attendre, puis ajoute l'offre après une analyse. Architect dit ce cas par C43 (`faits.seulementInternes` vaut 1, le kit n'admet que des nombres et des chaînes), correction `creer-internes`. Textes à faire valider par le mainteneur : `_local/p22/codex/RAPPORT-6.3-10.4d.txt`.

## Étape 7. Adaptateur

- [x] 7.1 Parité des pièces (§2.8, F27, F29). (328fbd4d)
  - Objectif : les dépendances se comptent par occurrence dans chaque vue effective, pièces dépliées, au maximum entre variantes ; `<Pièce>Props` se compare quand elle existe, exportée ou non, sinon « pièce non comparée » ; un seul programme TypeScript pour toutes les pièces.
  - Fichiers : `packages/adapter-typescript/src/parite.mjs`, `packages/kit/src/lecteurs/diagnostic-parite.mjs`, tests.
  - Tests d'abord : une pièce répétée qui contient une dépendance compte deux occurrences ; une pièce sans interface rend « pièce non comparée ».
  - Commandes : `npm run test:paquet -- adapter`, `npm run test --workspace @ucm-kit/core`.
  - Dépend de : 0.5, 0.9, 3.2. Agent : `implementeur`.
- [x] 7.2 Génération des types des pièces (§6.1, ligne « Génération des types »). (5eb56ba0)
  - Objectif : les unions des enums de chaque entrée se nomment par l'identifiant de la pièce ; une clé préfixée d'instance exposée donne son propre membre de `<Hôte>Props`.
  - Fichiers : `packages/adapter-typescript/src/generation.mjs`, `types-variants.mjs`, tests.
  - Tests d'abord : un contrat du banc à deux instances exposées génère `selected` et `segment2Selected` ; une entrée à axe `Position` génère son union nommée par la pièce.
  - Commandes : `npm run test:paquet -- adapter`.
  - Dépend de : 3.1, 4.2. Agent : `implementeur`.
- [x] 7.3 Pièce non comparée dans le rapport de `ucm check`, même quand le code est conforme. (ebfb8037)
  - Objectif : une pièce dont le code ne déclare pas d'interface de props se dit dans les limites de lecture du rapport, comme une information qui ne bloque pas ; aujourd'hui elle ne se dit que dans la section des écarts. Le mainteneur a délégué ce choix à Claude.
  - Fichiers : `packages/kit/src/lecteurs/controle-repository.mjs` (`limitesDeLecture`), `diagnostic-parite.mjs`, tests.
  - Textes : le nom donné à la notion de pièce suit la case 9.5.
  - Commandes : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- cli`, `npm run test:paquet -- adapter`.
  - Dépend de : 7.1. Agent : `implementeur`.

## Étape 8. Architect

- [x] 8.1 Relevé des pièces (F30, F24). (430907c5)
  - Objectif : Architect lit le set de chaque pièce posée, avec l'hôte comme propriétaire des tokens, et compte ses variants dans le budget.
  - Fichiers : `packages/plugin-architect/src/imbriquesDuReleve.ts`, le relevé, `packages/kit/src/controles/releve.ts`.
  - Tests d'abord : l'analyse d'un hôte relève les calques du maître de sa pièce ; les C30 d'un calque de pièce restent après 4.1.
  - Commandes : `npm run test:paquet -- architect`, `npm run test --workspace @ucm-kit/core`.
  - Dépend de : 4.1, 5.1. Agent : `implementeur-exigeant`.
- [x] 8.2 Couleurs d'aperçu non remplacées et couleurs du cas 3 (§2.7, F13 à F15, F30). (6a3cc830)
  - Objectif : un constat du kit par emplacement, avec la définition partagée de 5.4, dans un fichier UCM. Architect est le seul à signaler une anomalie.
  - Fichiers : `packages/kit/src/controles/` (nouveau code ou extension de C25, `codes.ts`), Architect, catalogues de textes.
  - Tests d'abord : `packages/kit/tests/controles-composant.test.ts` reçoit les mocks de 5.4 ; une pièce entièrement d'aperçu n'a aucun constat, une anomalie en a un par emplacement.
  - Textes : conversation principale.
  - Commandes : `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`, `npm run test:paquet -- architect`.
  - Dépend de : 0.3, 5.4, 8.1. Agent : `implementeur-exigeant`.
- [x] 8.3 Couleurs peintes dans une instance (F20, P-a de P31). (344ab7ad)
  - Objectif : une couleur laissée en dur ou liée hors du composant dans une instance de pièce ou de dépendance reçoit un constat, après comparaison au maître du composant placé. Le constat est commun avec P-a de P31 : le premier des deux plans qui l'implémente coche l'autre case avec le même hash.
  - Fichiers : `packages/kit/src/controles/corrections.ts`, `couche.ts`, tests.
  - Tests d'abord : une icône dont la liaison a sauté dans une pièce reçoit le constat ; une icône échangée sans repeint n'en reçoit aucun.
  - Commandes : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- architect`.
  - Dépend de : 0.11, 8.1. Agent : `implementeur-exigeant`.
- [x] 8.4 Les emplacements de pièce entrent dans « Relier le composant », et la liaison s'écrit selon 0.15. Le lot A1 de P31 (case 3.21 de son plan) livre cette case. (45bb0015)
- 8.5 Déplacée le 16 décembre dans le plan de P31, case 5.7, sur décision du mainteneur. Les constats de 8.2 et 8.3 valent dans un fichier libre, avec le dossier que le designer désigne. La case part avec le mode structure libre dans l'étape 5 du plan de P31 (P31b), après la première vague de P30, et se coche du hash de son lot.

## Étape 9. Documents

- [x] 9.1 Relecture d'ensemble des documents que les lots ont changés : FORMAT.md, CHANGELOG-FORMAT.md, COMPATIBILITE.md, les deux SPEC, les invariants cités, les cartes des paquets touchés, et `CONCEPT.md` §2, dont la phrase « chaque composant qui l'embarque publie ce qu'elle dessine » gagne toutes les variantes et propriétés de la pièce. Conversation principale, avec la skill `relire-le-style` et `npm run agents:diff`. Dépend de : 5.9, 8.3. (daedada6, 02dd16c3, 491829a2, 313c5421, 9d6a54b3) FORMAT.md et les SPEC décrivent le contrat courant ; l'histoire de la 14.0 reste dans CHANGELOG-FORMAT.md, dont l'entrée 15.0 liste toutes les pertes nouvelles. Les documents renvoient à FORMAT.md au lieu des paragraphes de la forme de recherche.
- [x] 9.2 Corriger `pistes.json` : le point « créer un contrat de fixture » vise un contrat fabriqué par un test du kit (F37). Conversation principale. (e120eaf5)
- [x] 9.3 `docs/guides/POUR-LES-DESIGNERS.md`, chapitre « Préparer un composant », reçoit le texte de la convention des états (§6.2). Dépend de : 5.9. Conversation principale, avec la skill `rediger-diagnostics-ucm`. (65f83358) Le texte du §6.2 passe au vocabulaire de `CONTRIBUTING.md` : composant interne, composant contenant, instance, fill. Le vocabulaire du guide reçoit « Composant interne ». Texte à faire valider par le mainteneur avec ceux de 9.5b.
- [x] 9.4 FORMAT.md remplace l'exemple de Button par celui du §3.1 de la forme, vérifié contre la sortie du moteur 15.0. Dépend de : 5.8. Conversation principale. (589aa551) L'exemple est la sortie du moteur sur la capture de Button du 26 novembre, réduite par un script ; la réduction passe le schéma 15.0, `champsInvalidesDuContrat` et `refusDesPieces`. Il garde les tracés de la capture : le §3.1 de la forme, lui, montre des instances d'`Icon`, l'état que 1.2 produira.
- [x] 9.5 Vocabulaire du designer et textes des pièces. Le mainteneur juge « pièce » trop vague pour un designer. (88887190, 2bb8a44a) Fermée par 9.5a et 9.5b.
  - Objectif : répertorier chaque terme que les textes destinés au designer emploient pour les notions de P22 (pièce, occurrence, renvoi, variante citée, exposition, perte, `SLOT`…), proposer pour chacun un mot simple et constant, le faire valider par le mainteneur, puis réécrire avec ce vocabulaire chaque texte provisoire des lots 5.2d, 5.5, 5.6, 5.7, 5.10, 5.11, 7.3 et 8.2. Un nom de champ Figma (`strokeWeight`) ne sert jamais de mot au designer.
  - Rédaction : Codex, avec la skill `rediger-diagnostics-ucm` ; Claude relit.
  - Dépend de : les textes des lots cités. Le mainteneur valide la liste des termes avant la réécriture.
  - [x] 9.5a Relevé des termes et liste proposée, par Codex : 54 notions ; le mainteneur valide tous les mots et ses cinq réponses. Les intitulés de Figma restent en anglais dans tous les plugins, et le vocabulaire validé entre dans `CONTRIBUTING.md`, section « Messages destinés au designer ». (88887190)
  - [x] 9.5b Réécriture et harmonisation, par Codex, après 5.9 et 5.13 : chaque texte provisoire des lots cités, ceux de 6.1 (compte rendu de l'Exporter, carte d'Architect, erreurs au pluriel, annonces) et de 5.11f (`_local/p22/codex/RAPPORT-5.11f.txt`, lignes 61 à 92), et chaque texte destiné au designer du socle et de l'Exporter qui s'écarte de la table de `CONTRIBUTING.md` (« remplissage », « contour », « calque », noms de champs de l'API). La loi de vocabulaire d'Architect (`tests/loiDuVocabulaire.test.ts`) s'étend aux catalogues du socle et de l'Exporter, pour que l'écart ne revienne pas. (2bb8a44a) Les trois paquets suivent la loi de vocabulaire commune ; C87 et C88 disent « composant interne ». 246 expressions attendent la validation du mainteneur (`_local/p22/codex/RAPPORT-9.5b.txt`).

## Étape 10. Preuves sur les captures

- [x] 10.1 (1219af70, captures de 1.2 et de `StressTestRefus` laissées par le mainteneur) Rejouer l'export 15.0 sur les captures de Button, de Groupe, de 1.2, de `StressTest` et de `StressTestRefus` (1.3), et comparer aux exemples du §3 de la forme et aux attentes corrigées de chaque construction (case 1.10). `StressTest` s'exporte ; `StressTestRefus` rend le refus F29. Rendre les écarts à la conversation principale. Dépend de : 1.3, 1.10, 5.9. Agent : `verificateur`. Partiel le 3 décembre, à 7f7bbfdc : les captures de Button (25 et 26 novembre), d'Alert et de `StressTest` (29 novembre et 2 décembre) s'exportent en contrats 15.0 sans champ invalide ni refus (`_local/p22/10.1/`). Les 6 avertissements de `StressTest` sont les pertes « stroke layout » et « grid positioning » que 10.4q retire. Restent les captures de 1.2 et de `StressTestRefus`. Le 16 décembre, la capture de 1.3 s'exporte en contrat 15.0 complet (journal `_local/p22/codex/JOURNAL-10.1.txt`, lot de Codex repris par Claude). Sept défauts sont corrigés, chacun avec son test : la perte d'un échange dont une valeur préférée est une pièce, sur une propriété propre de l'hôte [18] ; les pertes de `relativeTransform` et de `TEXT_PATH` sous un cadre de la pièce [21, 24] ; le texte et la typographie d'un `TEXT_PATH` ; la perte regroupée du contour par côté [25] ; le faux conseil de renommer une propriété que la pièce publie ; une instance absente d'un variant, distinguée d'une instance non exposée [7, Q101-2] ; un mode forcé atteint par une chaîne d'alias [16, Q101-1, §2.14]. Les constructions 1, 3, 5, 9, 11, 14, 15, 17, 20 et 22 sont conformes ; 8, 10 et 12 ne se jugent pas sur une capture sans historique des gestes. Doutes notés sans correctif : le moteur ne suit pas une variable liée par un style sous un calque qui force un mode, alors que Figma la résout dans ce mode ; le contrôle du banc « mode inerte sans perte publiée » ne regarde que le chemin de l'unité.
- [x] 10.2 Refaire la mesure de 1.5 sur le moteur 15.0, et la comparaison de la 14.0 et de la 15.0 sur les mêmes captures, puis les remettre à la conversation principale pour le §5.1 de la forme et pour MESURE-14-CONTRE-15.md. Dépend de : 1.5, 5.9. Agent : `implementeur`. (fait par la conversation principale, commit de cette case) Button 54 880 octets et 311 ms d'analyse, Groupe 90 446 octets et 254 ms, `.Pastille` 66 233 octets et 114 ms ; chiffres au §5.1 de la forme et dans MESURE-14-CONTRE-15.md.
- [x] 10.3 (67911c63, [RECHERCHE-COMPACITE-DU-CONTRAT.md](./RECHERCHE-COMPACITE-DU-CONTRAT.md)) Recherche approfondie sur la compacité du contrat 15.0 sans perte d'information. Le mainteneur ne fixe aucun seuil de taille ni de temps, parce qu'une hausse due à un fait nouveau est légitime. Le contrat doit être le plus compact possible sans perdre un fait de Figma, et une redondance nouvelle doit se détecter. Avant leur regroupement en classes (§2.11 de la forme), les 475 pertes de Groupe pesaient 109 966 octets, contre 7 099 après.
  - Questions. (1) Quelles redondances porte le contrat 15.0, mesurées sur Button, Groupe, `.Pastille` et les captures de 1.3 (blocs identiques, valeurs répétées, champs écrits à leur valeur par défaut, identifiants), avec les octets de chaque poste ? (2) Quelles factorisations les formats du marché emploient (références, valeurs par défaut, classes, tables partagées), et que coûte chacune au kit, à la CLI, à l'adaptateur et à l'agent du consommateur qui charge le contrat par la skill `ucm-implementer` ? (3) Comment détecter une redondance nouvelle sans bloquer une hausse légitime (sous-arbres identiques, taux de compression, liste de référence sur le modèle de `copiesDeCode`), avec les faux positifs mesurés sur les captures ? (4) Comment prouver qu'une factorisation ne perd aucun fait (aller-retour contre les captures, épreuves de `MESURE-14-CONTRE-15.md`, pertes de `meta.diagnostics`) ?
  - Livrable : un document de recherche dans ce dossier, qui chiffre chaque piste sur les captures et rend une proposition argumentée, avec les questions au mainteneur.
  - Agent : conversation principale, un `chercheur` par question documentaire, et les mesures confiées à Codex ou à un `implementeur`. Dépend de : 10.2.
- [x] 10.4 Chasse aux défauts intensive sur toute la surface que P22 touche, demandée par le mainteneur. Chaque défaut trouvé reçoit un test qui échoue sans sa correction, et un commit par défaut. Les sous-cases passent en parallèle quand leurs paquets diffèrent, entre agents de Claude et Codex. Dépend de : 5.9, 6.1, 7.1, 7.2, 8.3, 10.1.
  - [x] 10.4a Moteur du socle : le banc à 50 000 tirages sur toutes les familles de cas à pièces du générateur, et le générateur poussé aux bornes (profondeur, homonymes, sélections non uniques, échanges, modes forcés, `SLOT` remplis, 90 variants). Mesurer aussi le temps du parcours de référence `extracted.structure` (`extractStructure.ts`), que la publication ne lit pas (Q6 de 10.4f). (89c9f9b2, e782899d) Les bancs 4242 et 9001 à 50 000 tirages ont trouvé un défaut du double (`boundVariables.fills` absent), corrigé, puis 0 écart ; le banc 4242 à pièces seules et grands jeux rend 0 écart sur 8 000 tirages. Le kit refuse à tort la prop `disabled` d'un axe d'états de pièce (point 6) : passé à 10.4bc. Q6 : le parcours de référence coûte 1,5 % (Button capturé) à 5,5 % (90 variantes) du temps d'analyse ; décision de Claude, il reste, le gain ne vaut pas les 14 tests à réécrire.
  - [x] 10.4b Première passe faite (105a1dc8, sept défauts) ; une seconde après 6.1. Lecteurs du kit : validation (§2.13, chaque point refusé par un contrat muté), résolution d'une occurrence, graphe des contrats, fenêtre 14.0 et 15.0, schéma servi et schéma 15.0. Seconde passe faite (6035e050) : le lecteur 15.0 refuse les types étrangers au schéma et toute sévérité autre que `warning`, `slotAuChemin` ne lève plus sur des enfants mal formés, la prop `disabled` dérivée d'un axe d'états n'est plus une valeur posée exigée, `ContractStructure.sizes` est retiré. Le lecteur garde sa tolérance aux clés inconnues (Q104bc-1, écrite dans FORMAT.md).
  - [x] 10.4c Adaptateur et CLI : parité, génération des types et `ucm check` sur des repositories temporaires à pièces, pièces dans d'autres fichiers, ré-exports, interfaces absentes. (6035e050) Les types générés n'ont plus de noms en double, l'aide peinture décrit les surfaces repeintes d'une dépendance, `CHAMPS_DE_BOITE` est exporté par le kit et comparé à la loi indépendante. `ucm check` passe sur une pièce dans un autre fichier et sur un ré-export ; une interface absente annonce la pièce non comparée.
  - [x] 10.4d Architect : relevé des pièces, budget commun, constats C30 et couleurs des cas 2 et 3 sur les mondes de l'atelier, reprise du moteur et parité de session. Passe faite : un défaut corrigé (48c7e0ed, une écriture de règles qui lève périme l'analyse), tests des bornes et de la reprise (e21dffce) ; relevé, constats et reprise sans défaut. Reste, après 9.5b qui écrit `template/ecriture.ts` : le geste du socle rend ce qu'il laisse (nettoyage réussi ou conteneur restant) ; Architect et l'Exporter disent au designer de supprimer le conteneur seulement quand le nettoyage a échoué, et Architect ne périme l'analyse que dans ce cas. Décision de Claude, texte à écrire en conversation principale. Fait (a10f4064, Codex) : `CreationInterrompue` du socle compte les instances restées et les instances collées touchées ; une création entièrement nettoyée saute en `erreur` sans périmer l'analyse, une instance restée saute en `conteneur-reste`. Une instance collée touchée périme l'analyse sans demander de suppression (Q63-1).
  - [x] 10.4e Exporter : refus, compte rendu, création des règles d'usage des composants internes, annulation, sur `figmaFaux`. Trois défauts corrigés : une interaction qui change seulement de variante dans le même jeu reste neutre (69de310e, décision de Claude : `stateModel` publie ces états) ; une variante d'un jeu de composant interne sélectionnée seule est refusée au lieu de lever (f32cf55b) ; l'erreur de création dit chaque conteneur collé touché (360d3ef4, texte pour 9.5b) ; test d'annulation (26ccb4ad). Décisions de Claude sur les questions : le suffixe « Dans N variantes. » reste propre au contrat, la liste de l'interface sélectionne déjà les calques de toutes les variantes ; les pertes des variantes non posées d'un composant interne restent hors de la liste de l'interface et du compte d'avertissements, à reprendre hors de P22 ; l'Exporter juge les couleurs en fichier libre (D2), conforme à « l'Exporter accepte une structure libre ». Doute laissé : un `CHANGE_TO` d'une instance imbriquée vers le jeu de sa propre pièce garde sa perte.
  - [x] 10.4f Relecture croisée : chaque lot de l'étape 5 relu par un agent qui ne l'a pas écrit, contre la forme et contre « une seule source ». Le diff de 5.9 est relu (`_local/p22/claude-suite-4/RELECTURE-5.9.txt`) ; corrections 052dad82, 105a1dc8, 210967d2 (D4), 9fbb64cf (D8 du socle), dffd9c86 (Q7), 4a729b65 (Q1, Q5). Q2 : la famille « hôte sans pièce » sort à 95 % des tirages du banc. Q4 a révélé un lecteur du kit qui lève sur `children` non tableau, et D8 garde `ContractStructure.sizes` dans `types.ts` : les deux passent à 10.4bc (Codex). Q6 : retirer le parcours `extracted.structure` rougit 14 tests de l'Exporter qui contrôlent `extractLayout` par lui ; décision de Claude, le parcours reste et 10.4a mesure son coût, qui décide du retrait. Les lots 5.1 à 5.5 sont relus (`_local/p22/claude-suite-4/RELECTURE-5.1-5.5.txt`) : trois défauts confirmés du socle (R1, une règle `@icons` sur un composant interne non décrit publie une prop sans définition ; R2, une seule prop d'icône pour une pièce exposée deux fois ; R3, l'exposition dépend de l'ordre des variants), deux doutes, quatre doublons, deux tests faibles et un en-tête faux. R4, décision de Claude : une règle `@icons` de l'hôte suit la chaîne d'exposition de la `source` des props. Corrections : lot 10.4f-R (`_local/p22/claude-suite-4/PROMPT-104f-R.md`). Les lots 5.6 à 5.14 sont relus (`_local/p22/claude-suite-4/RELECTURE-5.6-5.14.txt`) : trois défauts confirmés (S1, le slot d'une instance de pièce renommée perd sa première lettre ; S2, `opacity` et `blendMode` d'une peinture unie liée ne produisent aucune perte ; S3, des localisations orphelines restent dans les registres de l'hôte), deux documents faux, deux tests faibles, trois doublons, trois doutes. S12, décision de Claude : `visible` d'une peinture unie passe en portable, comme celui d'un effet en 5.11d. S1 est corrigé par Claude. Les autres constats passent au lot 10.4f-S, après 9.5b, parce que S2 et S6 touchent des textes. Lot 10.4f-S2 fait (91a95d99, Codex puis Claude) : S2, S3, S5, S6, S7, S8, S10, S11 et R8 ; une opacité nulle écarte la peinture sans perte. R9, décision de Claude : laissé, il coûte sans défaut de comportement. Restent Q3 (corpus 13.0 retiré, code de lecture 13.0 gardé), qui attend le mainteneur.
  - [x] 10.4g Lecteurs et modules des pièces, demandés par le mainteneur le 2 décembre pour la qualité du contrat. (0374c225, a760571f, 54d6b2fa) Le lecteur valide les échantillons des variantes de pièce, et l'échantillon d'une occurrence lit le texte exposé sur son instance terminale.
  - [x] 10.4h Fidélité du double à Figma. (3419cb22, b09f7c7b, 59208d1c) Les types générés gardent les props de contenu et d'échange. La racine d'une pièce posée reçoit ses pertes dans son seul renvoi.
  - [x] 10.4i Lectures dégradées, stabilité, aller-retour des règles, versions mêlées et noms hostiles. (f7cfc401)
  - [x] 10.4j Anciennes données persistées des plugins. (5cdc0bc6) Arrêté là : le reste ne touchait pas la qualité du contrat.
  - [x] 10.4k Le banc juge les props, la factorisation, la couverture en acte, l'ordre des enfants et les états. (5f4896fc) Les enfants d'un `TRANSFORM_GROUP` se publient, et une visibilité liée à un descendant reste sur lui. Cinq doutes, Q4 à Q8, passent à 10.4n.
  - [x] 10.4l Reconstruction côté consommateur de Button, d'un composant du fichier client et des constructions du stress test, sans commit. Aucun constat faux ni manquant. Quatre questions de lisibilité, L1 à L4, passent à 10.4m.
  - [x] 10.4m Décisions du mainteneur du 2 et du 3 décembre. (4b2dd126, 24f46ea5, b8cf89ab, 32190665) Refus des propriétés illisibles et du composant supprimé, pertes d'état attendues par le kit, racine sans auto layout sans `layout`, nom des valeurs préférées, enum à une valeur hors de la parité. Kit 0.19.12, non publié.
  - [x] 10.4n Q4 à Q8 de 10.4k, tranchés par Claude (R4 à R8 de `_local/p22/codex/REPONSES-10.4k.txt`) : champs d'usage d'un texte sans style, `textAutoResize` du double, `gridStyleId`, set préféré posé par son `defaultVariant`, sous-champs des peintures. Un enfant tourné ne déborde que par ses coins réels (point de P36). Le double rend la bordure en tirets `[10,5]` d'un COMPONENT_SET. (78c14bb3) Une peinture image, vidéo ou motif se dit par son type ; seuls ses réglages actifs deviennent des pertes.
  - [x] 10.4p Aucune perte sur un réglage sans effet, mesurée sur la capture réelle du stress test. (9b7169df) Le bruit sur 42 composants du fichier client est mesuré (`_local/p22/bruit/`). Une occurrence ne republie plus les pertes héritées d'une instance imbriquée. (c4c11ef4) Le Button réel passe de 364 à 4 diagnostics.
  - [x] 10.4q Deux demandes du mainteneur du 3 décembre, transmises par P36. Un contour intérieur de rôle `border` que Figma compte dans la mise en page publie `inLayout: true` et se rend en bordure CSS ; un ring ne décale jamais le flux et garde une perte quand Figma le compte. En placement automatique, une grille dont aucun enfant ne s'étend omet `columnStart` et `rowStart`. (73062058) Kit 0.19.15, non publié. Le `StressTest` réel passe de 6 avertissements à 0.
- [x] 10.5 (mainteneur). Choisir les factorisations et la détection d'après 10.3. Le mainteneur retient le détecteur par liste d'empreintes admises, en rapport. Il reporte toute factorisation. Pour un agent, l'économie vaut 1 à 8 % d'une session d'implémentation, et rien quand l'agent lit par `ucm guide`. Une factorisation coûte une majeure du format et la réécriture des lecteurs. Une factorisation se rouvre quand un composant réel montre que le contrat gêne l'agent du consommateur, qui le tronque, le relit ou s'y trompe. L'essai de lecture par des agents se lance à ce moment, sur ce composant. Dépend de : 10.3.
- [x] 10.6 Détecteur d'une redondance nouvelle, en rapport. Tests d'abord. Dépend de : 10.5. Fait par Codex (af78e448).
  - Corpus : les contrats fabriqués du dépôt (`.Pastille` de `segmentInvente.ts`, fabriques de l'étape 1). Aucune capture n'entre dans le dépôt.
  - Liste de référence commitée sur le modèle de `tests/copiesDeCode.test.ts`, `packages/plugin-exporter/redondance.reference.json` : une famille de chemins et une raison qui cite la section de `FORMAT.md` ou de `FORME-CONTRAT-15.md` qui impose la répétition. La liste ne porte aucune empreinte de bloc, et un bloc unique n'y entre jamais. Une liste par empreintes (5 742 entrées, 1,8 Mo) a été refusée, car personne ne pouvait la relire. Le chargement refuse une famille de chemins trop large, la racine par exemple. Les règles de familles de chemins et de pertes sont celles de la section « Question 3 » de [RECHERCHE-COMPACITE-DU-CONTRAT.md](./RECHERCHE-COMPACITE-DU-CONTRAT.md).
  - Tests : une perte publiée par variante au lieu d'une classe et un bloc de couleurs recopié sont signalés. Une variante ajoutée et une pièce ajoutée ne le sont pas.
  - Rapport : `npm run redondance` rend chaque candidat avec son empreinte, ses chemins, ses occurrences et le gain d'une table. `npm run agents:diff` désigne cette commande quand un fichier du moteur d'export ou de `packages/kit/src/format/` change. Aucun test n'échoue sur un candidat.
  - Agent : `implementeur-exigeant`, ou Codex.
- [ ] 10.7 (mainteneur). Rendre le détecteur bloquant, après une épreuve sur des contrats que la liste n'a pas servi à régler. Dépend de : 10.6.

## Étape 11. Sortie

- [x] 11.1 Vérification complète sur un arbre stable : `npm run typecheck`, `npm run build`, `npm run schema` sans écart, tests du kit, tests racine, `npm run test:paquet` sur `socle`, `exporter`, `architect`, `cli` et `adapter`, et `npm run banc:pieces`, sans écart non couvert sur 5 200 tirages (critère de fin 3). Dépend de : 5.9, 6.1, 7.1, 7.2, 8.3, 9.1, 10.1, 10.4. Agent : `verificateur`. Faite le 3 décembre sur le contenu de 73062058 (`_local/p22/verif-11.1/`) : typecheck, build et schéma sans écart ; kit 2 811, socle 611, Exporter 2 231, Architect 2 795, CLI 359, adaptateur 104 tests verts ; banc à 0 écart non couvert sur 5 200 tirages. Deux rouges racine viennent d'autres pistes (copies de tests de P36 et P23, questions de P23). 10.1 reste partiel, faute des captures de 1.2 et de `StressTestRefus` ; décision du mainteneur : publier quand même.
- [x] 11.2 Publier ensemble `@ucm-kit/core`, `@ucm-kit/cli` et `@ucm-kit/adapter-typescript`, kit d'abord, avec la skill `publier-paquets`. Dépend de : 11.1. Conversation principale. Faite le 3 décembre : `@ucm-kit/core` 0.19.15, `@ucm-kit/cli` 0.4.45 et `@ucm-kit/adapter-typescript` 0.3.47 sont servis par npm. Décision du mainteneur : publier avant sa recette, qui a besoin de la CLI publiée.
- [x] 11.3 Construire les plugins Exporter et Architect par `npm run build:plugin -- exporter` et `npm run build:plugin -- architect`. Dépend de : 11.1. Agent : `verificateur`. Faite le 3 décembre sur aa2ebf5e, depuis le kit 0.19.15 : `build:plugin` d'Exporter et d'Architect sortent sans erreur.
- [x] 11.4 (mainteneur). Réexporter les composants du Playground qui contiennent des composants internes, dont Button avec `.Ring` et ses icônes `Icon`, avec l'Exporter reconstruit le 16 décembre après 10.1. `StressTest` ne se réexporte pas : ses défauts sont voulus par le guide de 1.3, et la case 10.1 prouve son export. Fait le 16 décembre : Icon, Button, Alert et TileLink sont en 15.0 sur UCM-Playground (pull requests 184 à 187). Le moteur rejoué sur la capture du 16 décembre rend Icon et TileLink à l'identique, Button et Alert aux noms de variables de typographie près, renommées dans Figma après la capture.

## Étape 12. Retour du réexport du 16 décembre

La vérification du 17 décembre lit les contrats réexportés, `ucm check`, `ucm guide` et `ucm icons` sur UCM-Playground. Le banc de chaque case est le moteur rejoué sur la capture du 16 décembre (`_local/p22/scripts/exporter.ts`, variable `NOEUD`), comparé aux contrats du Playground. Décision du mainteneur : corriger et tester en boucle, puis réexporter, puis reconstruire à froid.

- [x] 12.1 (c0480bce) `ucm guide` lit les dépendances des pièces. `dependancesDuContrat` et `cheminsDuGraphe` de `packages/cli/src/guide.mjs` lisent seulement le `composes` de l'hôte, alors que FORMAT.md prend l'union des `composes` de l'hôte et des pièces (`composesDesPieces` du kit). Le guide de Button ne donne donc pas l'API d'`Icon`. Test d'abord, sur un contrat 15.0 dont la dépendance vit seulement dans une pièce. Agent : `implementeur`.
- [x] 12.2 (c0480bce) Le guide ne recopie pas les `preferredValues` d'une dépendance, qui ne lient pas le code (FORMAT.md). Le guide d'Alert pèse 690 Ko, dont 663 Ko de clés de composants. Test d'abord. Même lot que 12.1. Sur le Playground, le guide de Button passe à 35 Ko avec l'API d'Icon, celui d'Alert de 690 Ko à 31 Ko.
- [x] 12.3 (d16af76a, kit 0.21.31) Une valeur préférée sans `name` n'est plus publiée, et la prop dit combien de valeurs le contrat omet. Décision du mainteneur du 17 décembre. Les 3 144 clés sans nom de chaque échange d'icône pèsent 880 Ko des 943 Ko de Button. Le compte est un champ nouveau, `preferredValuesOmitted`, donc le contrat passe en 15.1 (FORMAT.md, « Toute modification de forme incrémente `meta.contractVersion` »), et la fenêtre de lecture devient 14.0 à 15.1. La perte d'un échange dont une valeur préférée est une pièce (A04b) se juge sur la liste entière, avant le tri. Lecteurs à suivre : moteur du socle, `types.ts`, schéma, validation et fenêtre du kit, CLI, types de l'adaptateur, FORMAT.md, CHANGELOG-FORMAT.md. Dépend de : 12.4, qui écrit le même moteur. Mesurer Button, Icon, Alert et TileLink avant et après sur la capture. Agent : `implementeur-exigeant`.
- [x] 12.4 (5e08a69a) Le nom d'icône d'un glyphe échangé. Icon publie `figmaName` « glyph », le nom du calque, au lieu du glyphe par défaut `square-dashed`. Alert publie « Icon », le nom de l'instance de la dépendance, en politique `strict` sans `variants`, alors que ses échantillons posent `circle-info`, `circle-check` et les autres. `ucm icons` réclame donc « glyph » et « Icon ». Cause : le moteur garde le glyphe d'une dépendance seulement s'il est le même dans tous les variants, et F21 ne couvre que les dépendances. Décisions de Claude du 17 décembre. (A) Un glyphe qui change selon le variant donne une définition par glyphe, de clé le glyphe normalisé, avec `variants` qui dit où il s'affiche, dans le modèle des icônes qui s'excluent. (B) F21 s'étend au calque qui est une instance reliée à une `INSTANCE_SWAP` : `figmaName` devient le glyphe affiché. La jointure des `swaps` du kit se fait sur le nom du calque du slot, que FORMAT.md garde pour situer l'icône. Sans champ nouveau, la forme reste 15.0. Test d'abord. Agent : `implementeur-exigeant`. Sur la capture, Icon publie `square-dashed`, Alert trois définitions (`circleInfo`, `circleCheck`, `triangleExclamation`), Button et TileLink ne changent pas ; `ucm icons` ne réclame plus « glyph » ni « Icon ». Kit 0.21.28.
- [x] 12.5 (mainteneur). Dans Figma, poser une instance de Button et choisir `Size=Large` : dire si `.sizeWrapperButton` garde 48 px ou prend 56 px. Figma déclare `height` surchargée sur l'instance 3:152, avec la variable du variant Medium, et chaque vue hôte publie la hauteur `medium` au slot. La réponse tranche A22d (1.6, 5.12) sur un composant réel. Réponse du mainteneur du 17 décembre : Button en `Size=Large` mesure 56 px. La hauteur `medium` publiée au slot de chaque vue est donc fausse, et la case 12.13 la corrige.
- [x] 12.6 (c0480bce) Le relais `ucm-implementer` épingle la version de la CLI d'`ucm init` et vieillit. Le Playground lançait la CLI 0.4.5 alors que `package.json` épinglait 0.4.121 (corrigé le 17 décembre sur le Playground). Le relais lance la CLI installée, comme le workflow, et la version épinglée seulement sans elle. Agent : `implementeur`. Le relais lance `node node_modules/@ucm-kit/cli/src/ucm.mjs guide`, comme le workflow, puisque la règle I1 réserve `npx` à la version épinglée.
- [ ] 12.7 (mainteneur, puis conversation principale). L'Exporter et Architect refusent l'export de `StressTest`, dont le contrat 13.0 fait sortir `ucm check` en 1 sur le Playground. Relever le message du refus, puis décider entre défaire la construction qui le provoque et retirer `StressTest` du Playground. Relevé du 17 décembre : le refus est l'absence du sceau d'Architect, que l'Exporter exige (`packages/plugin-exporter/SPEC.md`). Le rapport d'Architect (`ucm-architect-rapport-StressTest-2026-12-17-08-33-01.json`, hors du dépôt) porte 151 constats, dont aucun `bloquant`. Avant les constructions du guide de 1.3, `StressTest` n'en avait aucun. Une partie sont des faux positifs (12.14). Après 12.14, trier les constats restants entre défauts voulus par les constructions et défauts du moteur, puis décider. Dépend de : 12.14.
- [ ] 12.8 Boucle de vérification après 12.1 à 12.6, 12.13 et 12.14 : rejeu des quatre composants sur la capture, tests du kit, du socle, de l'Exporter, d'Architect, de la CLI et de l'adaptateur, `npm run banc:pieces`, typecheck et schéma. Chaque défaut trouvé reçoit son test et sa correction, puis la boucle repart. Dépend de : 12.3, 12.13 à 12.17. Agent : `verificateur`.
- [ ] 12.9 Publier le kit, la CLI et l'adaptateur avec la skill `publier-paquets`, reconstruire l'Exporter par `npm run build:plugin -- exporter`, puis monter les pins du Playground : `package.json`, `.github/workflows/ucm.yml` et les deux relais. Dépend de : 12.8. Conversation principale.
- [ ] 12.10 (mainteneur). Réexporter Icon, Button, Alert et TileLink avec l'Exporter de 12.9. Dépend de : 12.9.
- [ ] 12.11 Reconstruire à froid Icon, puis Button, Alert et TileLink, sur une branche de recette du Playground. Chaque reconstruction est un agent Sonnet sans autre contexte que le contrat, le dépôt consommateur et les skills `ucm-implementer` et `consommer-contrat`, lancé hors de ce dépôt. Son journal d'outils prouve qu'il n'a ouvert ni ancienne implémentation ni historique. Dépend de : 12.10. Conversation principale.
- [ ] 12.12 (mainteneur). Valider visuellement chaque reconstruction contre Figma, avec la grille de l'étape 6 de `docs/guides/RECETTE.md`. Dépend de : 12.11.
- [ ] 12.13 La hauteur imposée au slot d'une pièce suit ce que Figma rend. Button en `Size=Large` mesure 56 px (12.5), alors que chaque vue hôte publie la hauteur `medium` au slot de `.sizeWrapperButton`. Figma liste `height` dans les surcharges de l'instance 3:152, liée à la variable du variant Medium. Établir sur la capture du 16 décembre pourquoi Figma liste ce champ sans l'appliquer, puis ne publier une valeur imposée que quand elle diffère de celle de la variante citée (A22d, §7 de la forme). Test d'abord, sur la capture et sur le double du générateur. Trancher aussi la case 5.12 : elle se retire si aucune valeur imposée ne reste à publier. Agent : `implementeur-exigeant`.
- [x] 12.14 (f1d7c9f3, kit 0.21.32) Un hôte au nom en camelCase reconnaît ses tokens. `estUnTokenDuComposantHote` (`packages/kit/src/controles/nommage.ts`) compare le premier segment du chemin publié au nom de l'hôte par `formeReconnue`, qui coupe `StressTest` en `stress-test`, alors que le chemin publié porte `stresstest` (`normalizeName`). Les tokens `components.stresstest.*` passent donc pour ceux d'un autre composant : C87 et C92 les signalent dans `StressTest`, et la même erreur vise `TileLink`. Comparer par la normalisation de `joinTokenPath`, sans copie de la règle, et relire chaque appelant d'`estDuComposant` et d'`estUnTokenDuComposantHote` (Exporter, Architect, kit). Test d'abord, avec un hôte `StressTest` et un hôte `TileLink`. Agent : `implementeur-exigeant`. Fait le 17 décembre : `estLeNomDuComposant` compare un segment au nom du composant par `formeReconnue` ou par `normalizeName`, et `estDuComposant` comme `estUnTokenDuComposantHote` la lisent ; le dossier en profite (`systemComponents`). Rejoué sur la capture du rapport d'Architect, `StressTest` perd 18 C87 et 5 C92 sur ses tokens `components.stresstest.*` (`_local/p22/12.14/`). Restent 14 C87 de peintures en dur, 20 C88 sur des tokens de `TileLink` et 2 C92 sur des tokens d'`Icon`, à trier en 12.7.
- [ ] 12.15 Un glyphe échangé dans une dépendance garde le token de la dépendance sans C88. Sur `StressTest`, 20 C88 visent les instances de `TileLink` (`TileLinksWrap`, 358:1544) dont l'icône est échangée : le tracé garde `TileLink/Color/Info/Default/foreground`, le token que le maître 362:2380 de `TileLink` porte déjà, et l'instance au glyphe par défaut (392:1060) n'a aucun constat. `extractSlotTokens.ts` (socle, l. 694) compare le glyphe échangé au maître du nouveau glyphe, peint sans variable, et `peintureDInstanceChangee` (`couleursDansLesInstances.ts`) juge alors la peinture changée. C19, C20 et C59 exemptent ce cas par `tenueParLaDependance`, pas C88. Test d'abord, puis rejeu d'Architect sur la capture du rapport (`_local/p22/12.14/rejeu.ts`). Agent : `implementeur-exigeant`.
- [ ] 12.16 Un texte uniforme dont la couleur est liée au calque et à sa plage entière reçoit un seul C24, comme C25 (`corrections.ts`). `StressTest` en rend deux sur `.Pastille › sous-titre` (`couche.ts`). Test d'abord. Agent : `implementeur`.
- [ ] 12.17 Une icône posée qui garde le token de son composant reçoit C92 ou C66, jamais les deux. `couleursDansLesInstances.ts` ne retire le C66 que si le C92 porte une correction ; `StressTest` en rend deux paires (`Echange`, `Badge`). Test d'abord. Agent : `implementeur`.

## Étape 13. Sortie

Les trois cases viennent de l'étape 11 : elles attendent la validation visuelle de 12.12.

- [ ] 13.1 (mainteneur, ancienne 11.5). Recette sur UCM-Playground selon `docs/guides/RECETTE.md` : monter la CLI épinglée, adapter le code aux props retirées, et vérifier que `ucm check` passe sur le Button réexporté (critère de fin 4). Dépend de : 12.12.
- [ ] 13.2 (ancienne 11.7) Mettre à jour la page d'inventaire (`INVENTAIRE-UCM.html`) : la piste P22 et ses décisions dans `pistes.json` et `decisions.json`, la chaîne UCM (`docs/inventaire/chaine/`) pour les pièces internes et le contrat 15.0, et la roadmap. Puis `npm run vues`. Dépend de : 13.1. Conversation principale.
- [ ] 13.3 (ancienne 11.6) Archiver le sujet avec la skill `archiver-un-sujet`. Dépend de : 13.2. Conversation principale.

## Couverture

| Critère de fin de P22 | Cases |
|---|---|
| Un hôte qui embarque une pièce à 3 variantes publie les 3 variantes et toutes ses propriétés, même s'il n'en pose qu'une | 4.1, 5.1, 5.2, 5.8 |
| Chaque instance posée renvoie à sa variante sans recopier sa description | 3.1, 5.2, 5.8 |
| `npm run schema` régénère le schéma, et les tests passent avec la nouvelle version | 3.1, 5.9, 11.1 |
| Un réexport réel d'un composant avec une pièce interne passe `ucm check` | 0.6, 0.7, 4.1, 11.4, 13.1 |

| Section de la forme | Cases |
|---|---|
| §2.1 racine, §2.2 entrée | 3.1, 3.3, 5.3, 5.6 |
| §2.3 slot `piece` | 3.2, 5.2, 5.7 |
| §2.4 renvoi | 3.1, 3.2, 5.2, 5.3 |
| §2.5 props exposées | 3.2, 4.2, 7.2 |
| §2.6 dimensions | 3.1, 3.3 |
| §2.7 couleurs d'une pièce | 5.4, 8.2 |
| §2.8 icônes et dépendances | 1.2, 5.5, 7.1 |
| §2.9 contenu d'un `SLOT` | 5.2, 5.10 |
| §2.10 échantillon | 3.3, 5.2 |
| §2.11 pertes | 3.3, 3.4, 5.10 |
| §2.12 résolution | 1.6, 1.9, 1.10, 3.2, 5.12 |
| §2.13 refus | 3.3, 5.8 |
| §2.14 données de rendu | 1.1b, 1.12, 5.11 |
| §6.2 documents | 3.2, 4.2, 5.2, 5.9, 5.10, 9.3, 9.4 |

| Faille bloquante | Cases |
|---|---|
| F1 | 0.6, 4.1 |
| F2 | 4.1 |
| F6 | 0.8, 3.1, 5.2 |
| F7 | 3.1, 3.2, 5.2 |
| F8 | 5.2 |
| F13 | 0.3, 5.4, 5.4b |
| F14 | 0.3, 5.4, 8.2 |
| F19 | 0.11, 5.5 |
| F20 | 5.5, 8.3 |
| F21 | 0.11, 5.5 |
| F22 | 2.2 |
| F30 | 8.1, 8.2 |
| F37 | 2.1, 5.9, 9.2 |

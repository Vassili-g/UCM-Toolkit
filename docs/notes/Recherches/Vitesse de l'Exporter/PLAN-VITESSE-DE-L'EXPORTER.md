# Plan de P48, la vitesse de l'Exporter

Ce plan retire de l'Exporter les calculs que rien n'a demandés. La recherche [RECHERCHE-VITESSE-DE-L'EXPORTER.md](./RECHERCHE-VITESSE-DE-L'EXPORTER.md) donne les déclencheurs, les mesures et les décisions D1 à D5.

## Règle du plan

Chaque case cochée porte le hash de son commit. Un lot ne change ni le contrat publié ni `tokens.json` : les tests d'équivalence et de garde existants restent verts sans retouche. Chaque lot ajoute un test qui compte des appels, jamais une durée. Le plan ne touche pas le kit, donc aucun paquet ne se publie ; l'Exporter se reconstruit par `npm run build:plugin -- exporter`.

## Cibles

Mesurées dans Figma sur le fichier du client, validées par le mainteneur : une case cochée répond en moins de 100 ms, le contenu est à jour en moins de 300 ms, et au repos le plugin n'appelle pas Figma. Publier peut durer plus longtemps : il relit Figma au clic (Q3 de la recherche). Le plugin reste réactif à l'utilisation. Une case cochée qui fige l'interface plus de 500 ms est refusée, quel que soit le compromis. Le calcul lourd quitte donc le sandbox pour un Worker de l'interface, sans attendre la fin de la recherche. Si le Worker dépasse encore 500 ms, la garde des modes perdus passe à Publier seulement, avec l'accord du mainteneur. Les compromis radicaux sont admis, à une condition : `tokens.json` et le contrat restent identiques à l'octet, et la garde d'exécution de P23 1.17 reste.

## Étape 0. Mesurer dans Figma, puis chercher

L'étape remplace l'ancienne case 1.0. Codex mesure, cherche et prototype. Les étapes 1 et 2 partent sans attendre 0.6, sur les mesures de la recherche et sur le Worker qu'Architect a déjà mesuré dans Figma.

- [x] 0.1 (08760ba1) Sonde et banc. La console écrit `[ucm:mesure-tokens]` à chaque construction et à chaque vérification. Une commande de menu « Banc de vitesse » rejoue chaque déclencheur du mode Tokens sur le fichier ouvert, mesure la relecture du composant sélectionné, sur les objets de Figma et sur un instantané en objets simples, et rend un JSON de chiffres sans aucun nom. Un banc local fait les mêmes passages sous Node et sous QuickJS sur `fichierDeTaille`. Test : le contenu construit sur l'instantané égale celui construit sur la lecture.
  - Dépend de : rien. Agent : Codex (`_local/p48/codex/PROMPT-0.1.md`).
- [x] 0.2 (efce26bd, mainteneur). Premier passage du banc dans Figma, en deux fichiers ; les JSON restent dans `_local/p48/`. Le Button du fichier de test d'UCM (90 variantes, `banc-p48.json`) : la signature du dessin prend 4,07 s, dont 3,0 s pour l'export JSON du component set (40,8 Mo). Le fichier des variables du client (`banc-p48-tokens.json`, 3 211 variables, 10 449 alias) : un premier essai a épuisé la mémoire du sandbox, corrigé par efce26bd. Résultats, en secondes, sur les objets de Figma puis sur l'instantané :

  | Étape | Objets de Figma | Instantané | Node (relevé réel) |
  |---|---|---|---|
  | Lecture des variables | 1,0 | 1,0 + 1,4 pour la copie | |
  | Relevé des collections | 18,0 | 3,4 | 0,17 |
  | Vue d'un choix | 16,7 à 17,8 | 3,5 à 3,9 | 0,16 à 0,19 |
  | Construction du contenu | 71 à 78 | 21 à 22 | 1,4 à 1,5 |
  | Vérification de l'export | 213 | 72 | 4,7 |

  Les huit sorties sont égales d'une source à l'autre. L'instantané pèse 1,8 Mo et passe à l'écran en 0,3 s, sérialisation comprise. Trois constats en découlent. Chaque propriété lue sur un objet de Figma coûte : un parcours des champs prend 1,1 s sur l'hôte et 23 ms sur l'instantané, donc calculer sur l'instantané divise le temps par 3,5 à 5 (case 1.0). Le sandbox reste 14 à 15 fois plus lent que Node sur l'instantané, donc le Worker de l'interface est le levier principal (étape 2). Même dans le Worker, la vérification dépasse la seconde visée pour Publier, ce que la case 0.3 doit traiter.
  - Dépend de : 0.1. Agent : le mainteneur, après `npm run build:plugin -- exporter` par la conversation principale.
- [x] 0.3 (d05fc44b) Recherche des options, d'après les chiffres de 0.2 : moteur du sandbox, coût des lectures de l'hôte, calcul dans un Worker de l'interface (déjà fait par Architect), calcul incrémental, travail refait à Publier, choix passés à remettre en cause. Pour le mode Composant, la recherche cherche comment P34 garde en direct la validité du composant affiché sans exporter le jeu toutes les 1,5 s : coût mesuré en 0.2, événements de Figma, signature moins chère, rythme adaptatif. Livrable : une section « Options » de la recherche, avec un tableau d'options avec gain, certitude, coût, garantie touchée et test d'équivalence.
  - Dépend de : 0.2. Agent : Codex, effort `high`, recherche web permise.
- [x] 0.4 (78772045, 8b558592) Prototypes des deux ou trois meilleures options, derrière un réglage du banc, avec un test qui compare leur sortie à l'implémentation actuelle. Le banc mesure le Worker de l'écran (empreintes comparées à celles du sandbox), la lecture des variables décomposée par API, la signature complète avec les tâches de l'écran, et l'export de chaque variante seule. L'écoute des événements est retirée (Q4).
  - Dépend de : 0.3. Agent : Codex.
- [x] 0.5 (mainteneur). Second passage du banc dans Figma, prototypes compris ; les JSON v3 restent dans `_local/p48/`. Fichier des variables du client, en secondes :

  | Étape | Sandbox, objets de Figma | Sandbox, instantané | Worker de l'écran |
  |---|---|---|---|
  | Relevé des collections | 17,8 | 2,5 | 0,35 |
  | Vue d'un choix | 11,6 à 16,5 | 1,6 à 2,1 | 0,24 à 0,44 |
  | Premier contenu | 57 | 22,7 | 2,1 |
  | Contenu d'un autre choix | 21 à 27 | 5,9 | 1,0 à 1,1 |
  | Retour à un choix déjà construit | | | 0,005 |
  | Vérification de l'export | 78 | | 2,8 |

  Le Worker démarre en 1,2 s ; l'instantané lui parvient en 0,2 s et se réhydrate en 15 ms. Ses huit sorties égalent celles du sandbox. Sur le Button du fichier de test d'UCM (90 variantes), la signature complète prend 8,9 s, et l'export du component set (40,8 Mo) fige l'écran du plugin 30 s. L'export d'une variante seule prend 78 ms en médiane (71 à 97 ms, 455 Ko), celui du plus lourd des maîtres 353 ms.
  - Dépend de : 0.4. Agent : le mainteneur.
- [x] 0.6 Options retenues d'après 0.5, et ajustement des étapes 1 à 3. Le Worker tient la réactivité : une case ne fige plus l'interface, donc la garde des modes perdus reste à chaque contenu (2.6). Le banc mesure 1,3 s pour le contenu d'un choix nouveau, au-dessus des 300 ms visés. Le mainteneur a coché des cases dans l'Exporter sur le fichier du client : la mise à jour est plus rapide que ce chiffre, et il accepte ce délai. L'export du component set disparaît partout, analyse comprise : la signature devient une suite d'exports par variante, chacun sous 100 ms, avec une main rendue à l'écran entre deux (3.1).
  - Dépend de : 0.5. Agent : la conversation principale.

## Étape 1. Calcul du mode Tokens

Les variantes mesurées par la recherche 0.3a (`_local/p48/recherche/preparer.cjs`) rendent toutes un contenu identique à l'octet sur le relevé réel et sur `fichierDeTaille`. Ensemble, elles divisent par trois le temps d'une case et par deux et demi celui de Publier. Elles servent le Worker comme la voie de repli du sandbox. Chaque lot garde les tests d'équivalence, de garde et de modes perdus sans retouche, et ajoute un test qui compte des constructions ou des lectures, jamais une durée.

- [x] 1.0 (6e7c5870) Calcul sur l'instantané. Le sandbox copie la lecture des variables par `instantaneDeLaLecture` (`src/tokens/instantane.ts`) dès qu'il l'a lue, aux deux appels de `lireLesVariables` de `src/code.ts`, et ne calcule plus que sur cette copie. Le banc 0.2 mesure un gain de 3,5 à 5 dans Figma, à sorties égales. Test : après la lecture, une case cochée, une vérification et Publier ne lisent aucune propriété d'un objet de Figma.
  - Dépend de : rien. Agent : `implementeur`.
- [x] 1.1 (4f89769d) Mémoire par lecture (D4). Dans `packages/plugin-exporter/src/tokens/exportTokens.ts`, une `WeakMap` indexée par l'objet `LectureDesVariables` garde l'export complet de `modesPerdus` (`construireSansLesPertes(lecture, undefined, false, true)`), son index `indexerTokensDtcg`, ses contextes, son lecteur `lecteur(complet, indexComplet)` et `variablesCompletes`. Dans le lecteur de `modesPerdus`, la clé d'un contexte ne passe plus par `JSON.stringify`, et les chemins visités se suivent sans copier l'ensemble à chaque appel. Test : deux cases cochées sur la même lecture construisent l'export complet une seule fois.
  - Dépend de : 1.0. Agent : `implementeur`.
- [x] 1.2 (4f89769d) Garde paresseuse. Dans `packages/plugin-exporter/src/tokens/garde.ts`, `tableDeReference` calcule les valeurs d'une feuille seulement quand la garde la compare. Les métadonnées de toutes les feuilles restent présentes, pour voir une feuille absente. Test : la garde d'un export filtré calcule les valeurs des seules feuilles gardées.
  - Dépend de : rien. Agent : `implementeur`.
- [x] 1.3 (1c85e762) Contextes utiles par feuille. La boucle de `modesPerdus` ne parcourt que les contextes qui diffèrent sur les axes que la feuille atteint (`contexteDeLaFeuille` de `garde.ts`), et cette liste se garde par lecture et par jeu d'axes. Les premiers contextes complets restent en tête, donc le contexte cité par un constat ne change pas. Test : une feuille qui n'atteint qu'un axe est comparée dans les modes de cet axe seulement.
  - Dépend de : 1.1. Agent : `implementeur`.
- [x] 1.4 (1c85e762) Référence de la garde gardée par lecture. Dans `verifierLExport` (`contenuConstruit.ts`), l'export de référence (`choixComplet`) se construit sans les constats des modes perdus, qu'il n'emploie pas, et se garde par lecture. Test : deux vérifications sur la même lecture construisent la référence une fois ; un export altéré glissé par `construire` est encore refusé.
  - Dépend de : 1.1. Agent : `implementeur`.
- [x] 1.5 (c3ccb4f3) Sortie et verdict gardés. `construireLesTokens` garde sa sortie par lecture et par choix, et `verifierLExport` son verdict par lecture, choix et empreinte. Le paramètre de test `construire` contourne la mémoire. Test : revenir à un choix déjà construit ne reconstruit rien.
  - Dépend de : 1.4. Agent : `implementeur`.

## Étape 2. Calcul dans un Worker de l'interface

Le sandbox lit Figma, envoie un instantané, et ne calcule plus le mode Tokens. Le Worker de l'interface construit, juge et vérifie avec le même code. L'écran répond à une case sans attendre ni le Worker ni le sandbox. Le Worker d'Architect (`packages/plugin-architect/src/ui/nomenclature/calculDesNoms.ts`) a ramené un calcul de 13,5 s à 0,4 s dans Figma, transfert compris.

- [x] 2.1 (83fd2031) Un client de Worker dans le socle. Le client générique d'Architect (démarrage depuis un `Blob`, délai de démarrage, requêtes numérotées, réponse périmée ignorée, repli quand le Worker manque ou plante) et son build (`packages/plugin-architect/scripts/build-ui-js.cjs`) montent dans `packages/plugin-socle/`, sans copie. Architect les emploie, et ses tests passent sans retouche.
  - Dépend de : rien. Agent : `implementeur-exigeant` (deux plugins lisent le même client).
- [x] 2.2 (01a48899) Le Worker des tokens. Une entrée `packages/plugin-exporter/src/ui/calculDesTokens*.ts` reçoit l'instantané de 0.1 (`serialiserLInstantane`, réhydraté), le dépôt lu, le dernier envoi et les contrats, puis rend sur demande `vueDuChoix`, `construireLeContenu`, l'aplati et les changements, et `verifierLExport`. `messages.ts` déclare les messages, avec la génération de la lecture. Test : sur `fichierDeTaille` et les fixtures d'équivalence, chaque réponse du Worker égale le calcul du sandbox.
  - Dépend de : 2.1, 1.5. Agent : `implementeur-exigeant`.
- [x] 2.3 (f789e5dc) Le circuit d'une case. À la lecture, le sandbox envoie l'instantané une fois. Une case cochée met l'écran à jour par les fonctions pures de `tokens/choix.ts`, sans attendre, puis demande le contenu au Worker ; une demande plus récente remplace celle qui attend, et le délai de 400 ms disparaît. Le choix se range dans le poste comme aujourd'hui. Publier reste grisé tant que le contenu du choix affiché n'est pas revenu, avec un texte provisoire de `ui/textes.ts` (« Vérification en cours »). Test : une case cochée ne lance aucun calcul de tokens dans le sandbox ; Publier reste grisé jusqu'à la réponse.
  - Dépend de : 2.2. Agent : `implementeur-exigeant`.
- [x] 2.4 (829de013) Publier par le Worker. Publier et Télécharger lisent les variables, envoient l'instantané neuf au Worker, qui rend le verdict de `verifierLExport`, et le sandbox écrit le contenu rendu. Un instantané identique au précédent, octet pour octet, reprend le verdict déjà rendu ; une seule différence, même dans une collection exclue, relance la garde entière. Test : Publier sur un fichier inchangé ne relance pas la garde ; une description changée dans une collection exclue la relance.
  - Dépend de : 2.3. Agent : `implementeur-exigeant`.
- [x] 2.5 (829de013) Repli dans le sandbox. Quand le Worker ne démarre pas, ne répond pas ou plante, le sandbox calcule sur l'instantané, comme depuis 1.0, et la console le dit (`[ucm:mesure-tokens]`, voie `sandbox`). Test : avec un Worker absent, une case cochée et Publier rendent le même contenu et le même verdict.
  - Dépend de : 2.3. Agent : `implementeur`.
- [x] 2.6 (mainteneur) Second passage du banc dans Figma (case 0.5) sur le fichier du client. Si une case fige encore l'interface plus de 500 ms, la garde des modes perdus passe à Publier seulement. Le mainteneur a coché des cases puis publié dans l'Exporter, sur le fichier du client : aucune case ne fige l'interface, et Publier répond en 3 s environ. La garde des modes perdus reste donc à chaque contenu.
  - Dépend de : 2.4, 2.5. Agent : le mainteneur, puis la conversation principale.

## Étape 3. Mode Composant

- [x] 3.1 (6a9a4122) Signature par variante, ciblée sur la sélection (Q4). Figma n'envoie aucun événement quand le designer change à la main un paramètre d'un composant (essais du mainteneur), et l'export du component set fige l'écran 30 s sur Button (0.5). Dans `signatureDuDessin` (`src/sceau.ts`), l'export du set laisse la place aux exports de ses variantes, une à une, avec `ceder` entre deux, plus les champs propres du set que l'analyse lit (à relever dans la projection), les maîtres locaux et les clés du sceau et d'Ignorer ; la signature reste en mémoire et ne juge rien, donc sa forme peut changer. Retirer la relecture complète toutes les 1,5 s (`RELECTURE_DU_DESSIN_MS`, `programmerLaRelecture` de `packages/plugin-exporter/src/code.ts`). Tant que la sélection touche le composant affiché ou un de ses maîtres, le sandbox relit toutes les 1,5 s la signature d'une seule variante sélectionnée à la fois, à tour de rôle (78 ms en médiane, 97 ms au plus) ; une signature changée relance l'analyse. Le sandbox retient les variantes sélectionnées depuis l'analyse, et relit leur signature au retour sur le plugin (`regard` de l'interface, au `mouseenter` et au `focus`, au plus une fois par seconde), une variante par tâche. Publier et Télécharger relisent la signature entière, variante par variante : changée, ils refusent avec un texte de `ui/textes.ts` (« Le composant a changé depuis l'analyse. L'analyse reprend. Publiez quand elle est finie. ») et relancent l'analyse. Tests : sélection hors du composant, aucun `exportAsync` pendant 10 s de minuteurs simulés ; aucun `exportAsync` sur un component set ; une variante sélectionnée puis retouchée relance l'analyse ; une retouche suivie de Publier refuse ; un champ du set lu par l'analyse, changé, change la signature.
  - Dépend de : 0.6, 2.4. Agent : Codex, effort `high`.
- [x] 3.2 (bf04c3c8) Une lecture des règles par analyse (D2). `analyserComposant` crée les `inventaires` de l'analyse (`creerInventairesDeLaDemande`), les passe au moteur, et `afficherLeSujet` lit les règles par `inventaires.reglesDeLaPage`. Test : une analyse appelle `findAllWithCriteria` sur la page une fois pour les textes, au lieu de trois.
  - Dépend de : 3.1. Agent : `implementeur`.
- [x] 3.3 (bf04c3c8) Verdict du sceau repris à Publier (D3). Quand la signature lue par 3.1 égale celle de l'analyse, `refusDuSceau` reprend le jugement gardé dans `AnalyseGardee.sceau` au lieu de projeter le composant. Test : Publier sur un dessin inchangé ne lance aucune projection ; sur un sceau retiré entre-temps, la signature change et Publier refuse.
  - Dépend de : 3.1. Agent : `implementeur`.

## Étape 4. Fin

- [x] 4.1 (1a634596) Retirer le banc de 0.1 (menu, `src/banc/`, `src/entree.ts`, script local) ; la trace `[ucm:mesure-tokens]` reste.
  - Dépend de : 2.6, 3.3. Agent : `implementeur`.
- [x] 4.2 (89126cfa, cb75f278) Vérification complète (`npm test`, `npm run typecheck`, `npm run build`), puis `npm run build:plugin -- exporter`.
  - Dépend de : 4.1. Agent : `verificateur`, puis la conversation principale.
- [ ] 4.3 (mainteneur). Recette dans Figma : mode Composant sur Button, 30 s au repos sans gel, puis une retouche vue par le plugin ; mode Tokens sur le fichier du client, dix cases cochées sans gel, puis Publier.
  - Dépend de : 4.2. Agent : le mainteneur.
- [ ] 4.4 (mainteneur). Trancher Q1 et Q2 de la recherche d'après la recette.
  - Dépend de : 4.3. Agent : le mainteneur.

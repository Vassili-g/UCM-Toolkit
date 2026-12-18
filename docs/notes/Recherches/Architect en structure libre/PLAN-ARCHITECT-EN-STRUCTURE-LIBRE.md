# Plan de P46 : relier un composant en structure libre, puis ouvrir les constats hors UCM

Dans un fichier sans déclaration UCM ou déclaré en structure libre, Analyser propose de relier chaque couleur et chaque taille en dur de toutes les variantes d'un composant aux tokens qui existent déjà. Appliquer écrit ces liaisons. La recherche [RECHERCHE-ARCHITECT-EN-STRUCTURE-LIBRE.md](./RECHERCHE-ARCHITECT-EN-STRUCTURE-LIBRE.md) donne le constat de départ et les décisions D1 à D6.

## Règle du plan

Chaque case cochée porte le hash de son commit. Le moteur reste celui d'aujourd'hui : C25 et C29 relèvent les valeurs en dur, C24 recopie une variante modèle, Appliquer écrit. Le plan lève des verrous et remplace la recherche du token, sans nouvel écran ni nouveau constat. Aucune règle ne lit un mot du nom d'un token : la structure libre vaut pour tout design system. Aucun nom ni aucune donnée du fichier client n'entre dans un fichier suivi : les relevés restent dans `_local/p46/`, et les tests utilisent des noms inventés. Le kit se publie à la fin du plan.

## Les trois règles de la structure libre

Le kit les porte, chez un seul propriétaire, et chaque lot du plan les lit sans les recopier.

1. Tokens du composant. Une variable est un token du composant quand un segment de son nom (séparateur `/`), ou le nom de sa collection, vaut le nom du jeu de variants. La comparaison passe par `formeReconnue` du kit : casse, espaces, tirets et soulignés ne comptent pas.
2. Valeurs de variant dans le nom. Un segment qui vaut, par `formeReconnue`, une valeur d'une propriété de variant du jeu désigne cette valeur. Un token convient à une variante quand chacun de ces segments vaut la valeur de la variante pour la même propriété. Un segment qui vaut des valeurs de deux propriétés convient si l'une des deux correspond. Les autres segments ne sont pas lus.
3. Choix par la valeur. Pour une valeur en dur, les candidats sont les tokens du composant de même type qui conviennent à la variante et dont la valeur égale celle du calque. Une couleur se compare à 8 bits par canal, opacité comprise, dans le mode que le calque affiche : le mode explicite du calque ou de son plus proche ancêtre (`modesExplicites` du relevé), sinon le mode par défaut de la collection du token. Une taille se compare au pixel près. Un seul candidat donne une correction cochable, plusieurs une question qui les liste, aucun ni correction ni question.

## Étape 0. Mesure

- [x] 0.1 (local, `_local/p46/banc-libre.ts`) Banc de la structure libre : un script de `_local/p46/` rejoue une capture d'Architect avec la déclaration forcée à `libre` et compte les C25, les C29, les corrections, les questions, les constats sans candidat et les peintures sous instance qu'aucun constat ne juge. Il se lance sur la capture du jeu du fichier client de `_local/recettes/`, avant l'étape 1 puis après chaque lot.
  - Dépend de : rien. Agent : `implementeur`.
- [x] 0.2 (local, capture du Button déposée dans `_local/p46/`). Capturer un Button du fichier client tel qu'il est, déjà lié, avec le build de capture (`capturer: true`), dans un fichier déclaré en structure libre, et déposer le JSON dans `_local/p46/`. Le jeu déjà capturé n'a qu'une propriété de variant. Aucun composant non lié n'existe, ni chez le client ni dans les fichiers de la communauté : 3.1 délie une copie de la capture par script.
  - Dépend de : rien. Agent : le mainteneur.

## Étape 1. Le kit

- [x] 1.1 (87c6df5f) Le catalogue dit sa structure. `CatalogueDeReference` reçoit `architecture?: 'libre'`, absent en structure UCM. `catalogueDuFichier(…, 'libre')` le pose. Le kit exporte `CONSTATS_DE_LA_STRUCTURE_LIBRE` (C24, C25, C29, C81), la liste des constats qu'une analyse garde en structure libre. Un test vérifie les deux.
  - Fichiers : `packages/kit/src/controles/catalogue.ts`, `packages/plugin-architect/src/catalogue.ts`, un test du kit. Dépend de : rien. Agent : la conversation principale.
- [x] 1.2 (dc3561aa) Tokens du composant en structure libre. `tokensDuComposant` et `tokensDuComposantParEtapes` appliquent les règles 1 et 2 quand le catalogue porte `architecture: 'libre'`. La lecture d'un token liste ses segments de valeur de variant, avec la propriété que chacun désigne. La grammaire UCM n'est pas appelée. La structure UCM ne change pas : ses tests passent sans modification.
  - Fichiers : `packages/kit/src/controles/nommage.ts`. Dépend de : 1.1. Agent : Codex.
- [x] 1.3 (dc3561aa) C25 en structure libre. `corrigerLiaisonManquante` et `clesDesTokensDeCouleurAttendus` prennent les candidats par la règle 3, sans `rolesAdmisDuLayer` ni le filtre de la famille des couleurs (`estLaFamilleCouleur`). L'égalité de valeur remplace `gardeLeDessin` : la couleur affichée ne change pas. `clesDesTokensDeCouleurAttendus` rend tous les tokens COLOR du composant qui conviennent à une variante, pour que l'analyse charge leurs valeurs.
  - Fichiers : `packages/kit/src/controles/corrections.ts`. Dépend de : 1.2. Agent : Codex.
- [x] 1.4 (dc3561aa) C29 en structure libre. `tokensDeTailleDuLayer` prend les tokens FLOAT du composant qui conviennent à la variante, sans filtre de propriété. Seuls les candidats exacts comptent : un token proche n'est pas proposé. `clesDesTokensDeTailleAttendus` rend tous les tokens FLOAT du composant.
  - Fichiers : `packages/kit/src/controles/corrections.ts`. Dépend de : 1.2. Agent : Codex, avec 1.3.
- [x] 1.5 (dc3561aa) C24 et C81 en structure libre. La propagation lit le nom du token par la règle 2. Elle remplace chaque segment de valeur par la valeur de la variante visée, écrite comme les autres tokens du composant l'écrivent.
  - Fichiers : `packages/kit/src/controles/propagation.ts`. Dépend de : 1.2. Agent : Codex, avec 1.3.

Les tests de 1.2 à 1.5 tournent sur trois formes de noms inventées, rangées dans un seul fichier d'aide des tests du kit :

- dossier puis composant : collection `Couleurs`, `composants/carte/accent/survol/fond` ; collection `Mesures`, `composant/carte/arrondipetit` ;
- composant en tête : collection `Tokens`, `carte/plein/accent/survol/bg` et `carte/taille/petite/radius` ;
- composant en collection : collection `Carte`, `Accent/Survol/Fill`.

Chaque forme vérifie une correction exacte, une question à deux candidats de même valeur, l'absence de candidat pour une valeur différente d'un chiffre, et une variante d'un autre composant jamais proposée.

## Étape 2. Le plugin

- [x] 2.1 (1491bc86) Catalogue de la library en structure libre. `lireLeCatalogueDeLibrary` garde toutes les collections de la library et pose `architecture: 'libre'`. Quand les liaisons ne désignent aucune library, la library retenue est celle dont des variables sont des tokens du composant (règle 1). Si plusieurs libraries en portent, l'écran « library à choisir » s'ouvre aussi en structure libre. La lecture anticipée des libraries se lance aussi en structure libre.
  - Fichiers : `src/catalogue.ts`, `src/sandbox/analyse.ts` (`libraryAChoisir`, `catalogueSansFonds`), `src/sandbox/composant.ts`. Dépend de : 1.1. Agent : `implementeur`.
- [x] 2.2 (209c76a5) Analyse en structure libre. Analyser s'exécute et garde seulement les constats de `CONSTATS_DE_LA_STRUCTURE_LIBRE`. Ni sceau, ni marque, ni Ignorer. Le message de l'analyse porte les noms des collections où les tokens du composant ont été trouvés.
  - Fichiers : `src/sandbox/analyse.ts`, `src/sandbox/sceau.ts`, `src/messages/analyse.ts`. Dépend de : 1.1. Agent : `implementeur`, avec 2.1.
- [x] 2.3 (209c76a5) Écriture des liaisons en structure libre. `ecrireLeLot` écrit les corrections de sorte `liaison` dans un fichier hors UCM. Les autres sortes gardent le refus `non-ucm`. Un test rejoue Appliquer jusqu'à `src/ecriture/` sur un fichier en structure libre.
  - Fichiers : `src/ecriture/liaisons.ts`, un test. Dépend de : rien. Agent : `implementeur`, avec 2.1.
- [x] 2.4 (76f0f69e) Interface. En structure libre, le mode Composant montre Analyser et le panneau des constats. Le mode Tokens garde l'alerte du fichier non déclaré. Une ligne sous le résumé dit où les tokens ont été lus : « Tokens de Button lus dans Couleurs, Mesures. » Sans aucun token du composant, le panneau le dit à la place des constats. La ligne du sceau, Ignorer et Ne plus proposer sont masqués. La galerie reçoit les états `t-libre` (corrections et questions) et `t-libre-sans-token`.
  - Fichiers : `src/ui/barre.ts`, `src/ui/index.ts`, `src/ui/analyse/`, `src/ui/vues/horsUcm.ts`, `src/ui/textes/`, `galerie/etats/`. Dépend de : 2.2. Agent : `implementeur`. Textes par la skill `rediger-diagnostics-ucm`.

## Étape 3. Fin de la phase 1

- [x] 3.1 (local, `_local/p46/banc-3.1-RESULTATS.md`) Banc après les étapes 1 et 2, sur les captures de 0.1 et 0.2 : nombre de corrections, de questions et de valeurs sans candidat. Le banc rejoue aussi une copie de la capture 0.2 déliée par script (liaisons retirées, valeurs gardées) : chaque correction proposée se compare à la variable que le designer avait posée, qui sert d'oracle.
  - Résultat. Le Button capturé porte toutes ses valeurs en surcharges d'une instance imbriquée. C25 et C29 sautent une instance imbriquée : délié, il ne donne aucun constat. Jugées comme des cadres, ses valeurs donnent 1081 constats. Avec les candidats d'aujourd'hui, C25 fait 1 correction juste et 2 fausses, et C29 ne fait que des questions, dont 457 sans la bonne variable. Avec un filtre par scope Figma, C25 fait 119 corrections justes, 0 fausse et 33 questions. C29 fait 340 corrections justes et 457 fausses : la bonne variable appartient à un autre composant, et huit tokens de la library ont la même valeur et le même scope.
  - Ce que le résultat demande : juger les champs surchargés d'une instance imbriquée, filtrer les candidats par scope, et ne corriger une taille que si aucun autre token de la library n'a la même valeur et le même scope. La décision revient au mainteneur.
- [x] 3.2 (457f884a) Surcharges des instances imbriquées (D10). En structure libre, C25 et C29 jugent chaque champ qu'une instance imbriquée surcharge, sur l'instance et sur ses calques internes (`overrides` de l'instance). La correction d'un calque interne vise son emplacement sous l'instance par le chemin d'écriture de la préparation (`instance`, `proprietaire`, `occurrence`). La structure UCM ne change pas. Sur la capture 0.2, les surcharges portent 310 remplissages et 285 tailles de l'instance, 413 remplissages d'icônes et 170 couleurs de libellé.
  - Fichiers : `packages/kit/src/controles/corrections.ts`, la lecture des surcharges dans le relevé, `src/ecriture/liaisons.ts`, des tests. Dépend de : 3.6, 3.7. Agent : Codex, après 3.6 et 3.7.
- [x] 3.6 (35e1ae64) Filtre par scope (D11). En structure libre, les candidats de C25 et de C29 gardent seulement les tokens dont les scopes admettent le champ : remplissage d'un cadre, d'une forme ou d'un texte, contour, marge et espacement, arrondi, largeur et hauteur, épaisseur de contour. `ALL_SCOPES` admet tout, un scope vide n'admet rien. La table des champs et des scopes a un seul propriétaire dans le kit.
  - Fichiers : `packages/kit/src/controles/corrections.ts`, `nommage.ts` ou un module voisin, des tests. Dépend de : 3.1. Agent : Codex, avant 3.2.
- [x] 3.7 (35e1ae64) Taille unique dans la library (D12). En structure libre, C29 compte aussi les tokens de la library hors du composant qui ont la même valeur et un scope admis. Un seul candidat au total donne une correction. Sinon, la question liste d'abord les tokens du composant. L'analyse complète les FLOAT par identifiant connu, sans import, en 200 lectures au plus. Un FLOAT resté non lu change la correction en question.
  - Fichiers : `packages/kit/src/controles/corrections.ts`, `src/catalogue.ts`, des tests. Dépend de : 3.6. Agent : Codex, avec 3.6.
- [x] 3.8 (803418ca) Capture des autres pages. La capture garde aussi, pour chaque page qu'elle rencontre, les composants que la lecture des règles d'usage y cherche (`INSTANCE,COMPONENT,COMPONENT_SET`). Le rejeu d'une capture de Button ne s'arrête plus sur C42.
  - Fichiers : `src/sandbox/capture.ts`, son test. Dépend de : rien. Agent : la conversation principale.
- [x] 3.9 Banc rejoué sur la capture 0.2 déliée, avec l'oracle, après 3.2, 3.6 et 3.7 : aucune correction fausse, et le compte des corrections, des questions et des valeurs sans candidat. Résultat : C25 donne 119 corrections justes, 0 fausse, 33 questions qui contiennent toutes la bonne variable et 45 couleurs sans candidat. C29 donne un seul constat, sans candidat : les surcharges de l'instance changeaient la liaison de ses tailles sans changer leur valeur, donc ces tailles restent au composant principal (D10).
  - Dépend de : 3.2, 3.6, 3.7. Agent : la conversation principale.
- [x] 3.10 (4d0b1c15) Tailles surchargées des calques internes (D10). Le relevé lit les tailles que les surcharges d'une instance imbriquée citent sur ses calques internes, et seulement elles. C29 les juge avec ses règles de structure libre, et la correction s'écrit sous l'instance par `occurrence` et `proprietaire`, comme les peintures internes de 3.2.
  - Fichiers : la lecture des surcharges dans `src/releveDuComposant.ts`, `packages/kit/src/controles/corrections.ts`, des tests. Dépend de : 3.2. Agent : Codex.
- [x] 3.3 (dcd9aa9f) Collections choisies par le designer. La Configuration liste les collections du fichier et de la library retenue, avec une case par collection. Les collections cochées remplacent la détection de la règle 1 et se rangent dans les données partagées du document, comme la library choisie. Une collection cochée garde les variables qui passent la règle 1, et toutes ses variables quand aucune ne la passe ; un choix dont aucun nom ne désigne une collection lue est ignoré. La liste montre les collections que l'analyse lit : celles de la library retenue, sinon celles du fichier. La ligne de 2.4 reçoit le lien « Changer », qui ouvre la Configuration.
  - Dépend de : 2.4. Agent : `implementeur`.
- [x] 3.4 (20ab739f) Vérification complète (`npm test`, `npm run typecheck`, `npm run build`, `npm run build:plugin -- architect`), `npm run agents:diff`, section « Structure libre » de `packages/plugin-architect/SPEC.md`, version du kit et publication.
  - Dépend de : 3.3, 3.8, 3.9, 3.10. Agent : la conversation principale, `verificateur` pour les commandes.
- [ ] 3.5 (mainteneur). Recette dans Figma : sur un fichier déclaré en structure libre et relié à la library du client, analyser Button, appliquer, puis vérifier quelques variantes.
  - Dépend de : 3.4. Agent : le mainteneur.

Le MVP est prêt pour un premier essai dans Figma après 1.4, 2.4 et un build du plugin, avant 1.5, 3.2 et 3.3.

## Phase 2. Les constats ouverts hors UCM

Deux familles de constats s'ouvrent en structure libre. Les constats du composant existent déjà en structure UCM et s'ouvrent un par un, chacun avec son test : alias cassé, calque mal nommé (C89), remplissage sans variable sans token du composant. La Configuration demande alors le rôle de chaque collection (primitives, thème, composants, tailles), qu'un constat comme « calque lié directement à une primitive » exige. Les constats de la library sont nouveaux : le mode Tokens relève les défauts que la section « Phase 2 » de la [recherche](./RECHERCHE-ARCHITECT-EN-STRUCTURE-LIBRE.md) liste. Aucune règle ne lit le sens d'un mot, et aucun nom du client n'entre dans le dépôt.

## Étape 4. Recherche et décisions de la phase 2

Le but de la phase 2 : Architect fonctionne en structure libre au maximum de ses capacités, côté composant et côté tokens, sur toute architecture de collections, avec le plus de corrections automatiques. Une correction automatique reste exacte (décision D7 de la recherche) ; une information que la structure UCM donne par convention vient soit du fichier, soit d'une déclaration du designer (D8).

- [x] 4.1 (1d394d28) Inventaire et stratégie de tous les constats en structure libre, dans `INVENTAIRE-DES-CONSTATS.md` de ce dossier. Pour chaque code du catalogue (C7 à C95), chaque constat que l'Exporter remonte dans Architect, chaque contrôle de Nomenclature, C82, C95 et chacun des 13 défauts de la library : ce qu'il juge, les faits UCM qu'il consomme, sa validité hors UCM (tel quel, avec une déclaration, jamais), sa correction en UCM et en libre (exacte, question, aucune), le risque de faux positif, la priorité. Puis la liste minimale des déclarations du designer, les maquettes qu'elles demandent, une stratégie en vagues et les questions. Les chiffres viennent des captures et du relevé de `_local/`, mesurés là où un chiffre change une décision. La préparation et le sceau sont hors périmètre.
  - Dépend de : rien. Agent : Codex.
- [x] 4.2 (local, `_local/p46/MARCHE-4.2.md`) Relevé des outils du marché qui contrôlent une library de variables ou de tokens, ou les liaisons d'un composant : ce qu'ils relèvent, ce qu'ils corrigent seuls, ce qu'ils demandent de déclarer, avec quel bruit.
  - Dépend de : rien. Agent : `chercheur`.
- [x] 4.3 (1d394d28) Relecture de 4.1 croisée avec 4.2 : chaque correction dite exacte a sa règle écrite et son candidat unique, chaque déclaration a son geste dans la Configuration, et les questions au mainteneur sont consolidées.
  - Dépend de : 4.1, 4.2. Agent : la conversation principale.
- [x] 4.4 (mainteneur, D13) Décisions : questions Q1 à Q5 de la recherche et questions de 4.3, déclarations retenues.
  - Dépend de : 4.3. Agent : le mainteneur.
- [x] 4.5 (9b8c0c0c) Maquette du mode Composant en structure libre sans token du composant : la ligne qui le dit, puis les constats de la vague V1 (Q1). Les maquettes des déclarations A à G viennent avec la vague V2. Maquette : [MAQUETTE-SANS-TOKEN.html](./Maquettes/MAQUETTE-SANS-TOKEN.html), Q1 et Q2 retenues par le mainteneur.
  - Dépend de : 4.4. Agent : la conversation principale.

## Étape 5. Lots de la phase 2

La vague V1 ouvre les constats que le fichier prouve seul. Chaque lot pose `structureLibre: true` sur ses codes dans `packages/kit/src/controles/codes.ts`, seul propriétaire de la liste, et adapte son producteur quand il lit une convention UCM. Les lignes d'[INVENTAIRE-DES-CONSTATS.md](./INVENTAIRE-DES-CONSTATS.md) donnent, pour chaque code, la correction admise et le risque de faux positif. Les lots se suivent, car ils touchent la même liste.

- [x] 5.1 (457f884a) Constats sans token du composant (Q1). En structure libre, l’alerte sans token du composant prend un titre et un texte (`sansTokenLibreTitre` de `src/ui/textes/analyse.ts`), et le bouton Changer devient « Choisir les collections ». Le panneau montre aussi les constats qui ne dépendent pas des tokens du composant. Ses textes suivent la maquette 4.5.
  - Fichiers : `packages/plugin-architect/src/ui/analyse/`, `src/sandbox/analyse.ts`, la galerie (`t-libre-sans-token`). Dépend de : 4.5. Agent : Codex.
- [x] 5.2 (f541a3ec) Liaisons natives : C18 (scope incompatible, information), C21 (liaison différente des calques homologues, question), C86 (variable d'une library inactive, correction vers le même chemin et le même type dans la library choisie, candidat unique), C93 (rayon ou épaisseur liés sans effet, écriture `delier` ouverte en structure libre). L'état de galerie `t-libre-sans-token-constats` prend alors des constats de cette vague.
  - Fichiers : `packages/kit/src/controles/` (producteurs et `codes.ts`), `packages/plugin-architect/src/ecriture/`. Dépend de : 3.9, 5.1. Agent : Codex.
- [x] 5.2b (84f529eb) C41, variable liée introuvable. La lecture distingue une variable supprimée d'une lecture impossible, du relevé jusqu'au constat : aujourd'hui les deux sont `illisible`. C41 s'ouvre en structure libre seulement sur une suppression prouvée, et sa carte demande un remplacement.
  - Fichiers : `packages/plugin-architect/src/releveDuComposant.ts`, `src/catalogue.ts`, `packages/kit/src/controles/`. Dépend de : 5.2. Agent : Codex.
- [x] 5.3 (127256c5) Structure et clés des calques : C30 (fait de l'Exporter, sans obligation UCM de tout lier), C31, C35, C83, C89 (question), C90 (correction exacte de la clé), C91 (question). L'écriture `nom-de-calque` s'ouvre en structure libre.
  - Fichiers : `packages/plugin-architect/src/constatsDuMoteur.ts`, `packages/kit/src/controles/`, `packages/plugin-architect/src/ecriture/`. Dépend de : 5.2. Agent : Codex.
- [x] 5.4 (60f755bb) Mode Tokens : les genres physiques de C63 (alias vers une variable absente, library inactive ou cible inaccessible, valeur absente dans un mode) s'ajoutent à C95 dans l'onglet Constats, sans règle de couche UCM.
  - Fichiers : `packages/plugin-architect/src/sandbox/structure.ts`, `packages/kit/src/controles/structure.ts`. Dépend de : 5.3. Agent : Codex.
- [x] 5.5 (4af20ddb) Contraste du texte (C49, partie texte) : un texte dont le type, les peintures et le fond sont prouvés par le fichier se mesure en structure libre. Une icône ou un fond inconnu reste une limite.
  - Fichiers : `packages/kit/src/controles/accessibilite.ts`. Dépend de : 5.4. Agent : Codex.
- [x] 5.6 (banc sur 4af20ddb) Banc rejoué avec l'oracle sur la capture 0.2 et les captures de `_local/recettes/` : aucune correction fausse, compte des constats ouverts par code. La capture 0.2 donne 231 constats, dont 119 corrections C25 justes et aucune fausse. Les 33 constats ouverts par 5.2 à 5.5 (C21 9, C30 12, C31 10, C49 2) ne portent aucune correction. Sur les huit captures des recettes, les seules corrections sont 240 C93 par Button, qui délient l'épaisseur de contour de 60 calques sans contour visible.
  - Dépend de : 5.5. Agent : la conversation principale.
- [x] 5.7 (lots livrés : A 910dafb4, B 5.9, C et D 5.17, E 5.14, F 5.15, G 5.16) Vagues V2 à V4 : maquettes des déclarations A à G, puis un lot par groupe de constats de la section 6 de l'inventaire.
  - Dépend de : 5.6. Agent : la conversation principale.
  - Fait : [MAQUETTE-DECLARATIONS-A-B.html](./Maquettes/MAQUETTE-DECLARATIONS-A-B.html) (539640e9) et [MAQUETTE-DECLARATIONS-C-D.html](./Maquettes/MAQUETTE-DECLARATIONS-C-D.html) (a523c53d). Le mainteneur a répondu A à toutes les questions de A-B et de C-D. Il a demandé un onglet de Configuration pour les tokens des composants (Composants) et un autre pour C et D (Library). Il a aussi demandé de remplacer l’alerte hors UCM du mode Tokens par une mention discrète de la structure, avec un bouton vers la Configuration. Codex a réécrit les textes de C et D (db034923). Livrés : 5.7-M (mention de la structure) et 5.7-A (onglet Composants, déclaration A), kit 0.21.36 non publié (910dafb4). 5.7-S a mesuré la proposition de D sur 15 sources : 80 % des noms de l’union, au moins 20 variables par groupe, au plus 4 groupes frères à ce seuil (rapport dans `_local/p46/mesures-5.7-S/`). Livré : 5.7-B (mots des variantes, correction C22 exacte et décochée), kit 0.21.38 non publié (8cc19ec1). Livré : 5.7-C (onglet Library, règles d’alias entre collections, C63 `alias-attendu` avec correction décochée), kit 0.21.39 non publié (332975d5). Reste de C : la question qui liste plusieurs variables candidates, l’annulation hors UCM depuis l’Historique, et trois textes à valider (`_local/p46/codex/QUESTIONS-5.7-C.txt`). Livré : 5.7-D (comparer deux groupes de la Library, C63 `alias-entre-groupes` et `nom-d-un-seul-cote`, bouton Garder qui range l’écart dans la paire), kit 0.21.42 non publié (08b72c07). Reste de D : aligner son bouton Garder sur le geste `gardable` de P22 une fois celui-ci commité, et valider ses textes (`_local/p46/codex/QUESTIONS-5.7-D.txt`). Maquettes validées par le mainteneur le 17 décembre, toutes les questions en A : [E, jeux de styles](./Maquettes/MAQUETTE-DECLARATION-E.html) (614c928d, 8 questions), [F, fonction du composant](./Maquettes/MAQUETTE-DECLARATION-F.html) (5099bb9c, 7 questions) et [G, convention des noms](./Maquettes/MAQUETTE-DECLARATION-G.html) (5d32c554, 8 questions). Les lots de E à G sont les cases 5.14 à 5.16, les restes de C et D la case 5.17. Restent ensuite les vagues V3 et V4.
Les cases 5.8 à 5.13 corrigent le rapport réel d'un bouton en structure libre (17 décembre, 170 variantes, 249 constats, dont environ 230 faux ou en double ; détail dans `_local/p46/rapport-button-libre/ANALYSE.md`). Elles passent avant les lots de E à G, car elles retirent le bruit que le designer voit aujourd'hui. Chaque case reçoit un test de régression sur un composant inventé qui reproduit le cas. Les fichiers de 5.8, 5.9 et 5.12 appartiennent aussi aux lots en cours de P55, et ceux de 5.10 et 5.11 aux lots en cours de P22 : chaque case attend le commit de ces lots.

- [x] 5.8 (2eaa7869, kit 0.21.45 ; rejeu du rapport réel : C21 149 → 9, les 9 restants sont le ripple de 5.15) C21 sans faux écart. Un écart dont les variantes forment exactement une ou plusieurs valeurs d'une propriété est le dessin voulu, comme un radius propre à Variant=Floating (140 constats faux). La phrase hors UCM compte les deux côtés sans dire lequel est juste. Un seul constat réunit les quatre coins d'un radius.
  - Fichiers : `packages/kit/src/controles/mapping.ts` (`ecartsDeFratrie`), `phrasesDesConstats.ts`. Dépend de : 5.6, puis du commit de P55 sur `mapping.ts`. Agent : implementeur-exigeant ou Codex.
- [x] 5.9 (5f750a4f, kit 0.21.46 ; rejeu : C22 80 → 4, une question regroupée, un token absent nommé, deux corrections ; textes validés) C22 regroupé. Une valeur de propriété qui reprend partout les tokens d'une autre valeur reçoit une seule question, avec le mot de cette valeur comme candidat (déclaration B, 77 questions aujourd'hui). Un token attendu absent de la library est dit tel quel, avec son nom.
  - Fichiers : `packages/kit/src/controles/mapping.ts`, `oublis.ts`, `phrasesDesConstats.ts`, `packages/plugin-architect/src/ui/questions/`. Dépend de : 5.8. Agent : implementeur-exigeant.
- [x] 5.10 (5f750a4f ; rejeu : C49 2 → 7 cartes, une par paire de couleurs mesurée ; texte du fond transparent validé) C49 juste par variante. Une carte ne donne pas un seul rapport à des variantes mesurées différemment. Les variantes se rangent par valeur d'état, et la déclaration F retirera les désactivées (5.15). La carte de limite dit qu'un fond transparent vient du parent.
  - Fichiers : `packages/kit/src/controles/accessibilite.ts`, `textesDesConstats.ts`. Dépend de : 5.6, puis du commit de P22 sur `accessibilite.ts`. Agent : Codex.
- [x] 5.11 (79ccfc06, kit 0.21.47 ; rejeu : C30 8 → 7, tous à vérifier, le style d'effets laissé à C95) C30 hors UCM. Le constat de l'Exporter devient « À vérifier », sans l'obligation UCM de tout lier. Le champ d'un style d'effets reste à C95, sans second constat dans le mode Composant.
  - Fichiers : `packages/plugin-architect/src/constatsDuMoteur.ts`. Dépend de : 5.6, puis du commit de P22 sur ce fichier. Agent : Codex.
- [x] 5.12 (2eaa7869 ; rejeu : C31 10 → 1, la structure UCM garde une carte par combinaison) C31 regroupé : une carte par fait (« AI et AI inverse n'ont pas de variante Floating ») au lieu d'une par combinaison absente.
  - Fichiers : `packages/kit/src/controles/oublis.ts`. Dépend de : 5.6, puis du commit de P55 sur `oublis.ts`. Agent : Codex.
- [x] 5.13 (mesure du 17 décembre) Durée de l'analyse : la capture du bouton (44 s dans Figma pour 170 variantes) rejouée hors de Figma. L'analyse y prend 2,9 s et rend les mêmes 249 constats : le temps de Figma vient des lectures. Elle lit 908 775 propriétés, dont 668 973 fois `id`, et appelle 3 480 `findAll`, 1 536 `getVariableByIdAsync` et 1 368 `getMainComponentAsync`. `composedSlotDependenciesParEtapes` (`packages/plugin-socle/src/composant/contract/slotRelations.ts`) lance 2 367 de ces `findAll`, un par appel pour les mêmes slots. La mémoire des champs (`creerMemoireDeChamps` de `analyse/inventaires.ts`) relit `id` à chaque lecture, environ 190 000 fois. Outil : `_local/p46/rapport-button-libre/compter.ts`.
  - Dépend de : 5.6. Agent : la conversation principale.
- [x] 5.13b Vitesse de l'analyse : mémoriser les dépendances d'un slot pour toute l'analyse, et donner à la mémoire des champs une clé qui ne relit pas `id`. Mesurer dans Figma avant et après sur le même bouton. Le socle sert aussi l'Exporter : ses tests et ceux de l'Exporter passent avant le commit.
  - Fichiers : `packages/plugin-socle/src/composant/contract/slotRelations.ts`, `analyse/inventaires.ts`. Dépend de : 5.13. Agent : implementeur-exigeant.
  - Fait (commit de cette case) : sur la capture du bouton, mêmes 249 constats, `findAll` de 3 480 à 2 034, lectures de propriétés de 908 775 à 653 174, dont `id` de 668 973 à 414 052. Test : `packages/plugin-socle/tests/memoiresDeLAnalyse.test.ts`. Socle (913) et Exporter (3 381) verts, typecheck vert. Reste au mainteneur : la mesure dans Figma avant et après.

Les lots des déclarations validées viennent ensuite, dans l'ordre des vagues de l'inventaire.

- [x] 5.14 (e335d3aa, kit 0.21.48 ; mesure : 36 jeux de 3 sur 108 styles de texte ; textes hors maquette à valider dans `_local/p46/codex/QUESTIONS-5.14.txt`) Lot E, jeux de styles : section de l'onglet Library, champs identiques par jeu, règle des espaces en bord, cartes à vérifier dans Textes avec « Garder cette différence » et « Garder cette espace » ([maquette](./Maquettes/MAQUETTE-DECLARATION-E.html), Q1 à Q8 en A). Mesurer d'abord la formation des jeux sur les 112 styles relevés.
  - Mesure du 18 décembre (`_local/p46/mesures-5.14/RAPPORT.md`) : un seul rang de dossier forme des jeux, 36 jeux de 3 styles qui couvrent les 108 styles de texte. Les champs liés se comparent par leur variable. Seuls les deux défauts de styles du relevé de référence ressortent : une graisse dans 1 jeu, un espacement des lettres dans 6 jeux. Si plusieurs rangs forment des jeux, le rang qui couvre le plus de styles l'emporte.
  - Dépend de : 5.8, 5.9, 5.10, 5.11, 5.12. Agent : implementeur-exigeant.
- [x] 5.15 (F1 d71806bf, kit 0.21.50 : section « Fonction de {composant} » sans les icônes, C50, C52, C53 hors UCM ; F2 9502c0bd, kit 0.21.52 : icônes et composants placés, C88 et C92 hors UCM sur « Couleur de {composant} », C87 fermé hors UCM ; F2b 6f0f0ac8 : le relevé lit la peinture d'une icône simple répondue « Couleur de {composant} » ; F3 88f18640, kit 0.21.53 : la case « Demander les règles d’usage d’UCM » ouvre C43, C44, C45 et C67, Q7) Lot F, fonction du composant : section de l'onglet Composants (interactif, états, anneau, icônes et pièces), puis C50, C52, C53, C87, C88 et C92 sur ces choix ([maquette](./Maquettes/MAQUETTE-DECLARATION-F.html), Q1 à Q7 en A). Le ripple du rapport réel se juge alors par couleur, sans majorité.
  - Dépend de : 5.14. Agent : implementeur-exigeant.
- [x] 5.16 (88f18640, kit 0.21.53 ; une faute hors UCM se limite à deux lettres voisines inversées ou une lettre répétée entre deux mots observés, Q2 de `_local/p46/codex/REPONSES-5.16-G.txt`) Lot G, convention des noms : l'onglet Règles revient hors UCM sans le vocabulaire UCM, et la catégorie Noms garde les fautes de frappe et les règles du designer ([maquette](./Maquettes/MAQUETTE-DECLARATION-G.html), Q1 à Q8 en A).
  - Dépend de : 5.15. Agent : implementeur-exigeant.
- [x] 5.17 (241ad19d, kit 0.21.49 ; question à plusieurs candidates, section « Gardés tels quels » et « Ne plus garder » en mode Tokens, Garder principal ; textes à valider dans `_local/p46/codex/QUESTIONS-5.7-C.txt`, `QUESTIONS-5.7-D.txt` et `RAPPORT-5.17.txt`) Restes de C et D : la question qui liste plusieurs variables candidates, l'annulation hors UCM depuis l'Historique (faite, cce8cdf9), le bouton Garder de D aligné sur le geste « Garder » de P22, et les textes à valider de `QUESTIONS-5.7-C.txt` et `QUESTIONS-5.7-D.txt`.
  - Dépend de : 5.6, puis du commit du geste « Garder » de P22. Agent : implementeur-exigeant.

## Étape 6. Recette de la phase 2

- [ ] 6.1 Le relevé de référence rejoué par le kit : chaque défaut retenu a son constat.
  - Dépend de : 5.7, car 12 des 13 défauts du relevé appartiennent aux vagues V2 à V4. Agent : la conversation principale.
- [ ] 6.2 (mainteneur) Recette dans Figma sur une library en structure libre.
  - Dépend de : 6.1. Agent : le mainteneur.

## Risques

- Une couleur posée à la main qui diffère du token d'un chiffre n'a pas de candidat. Le panneau compte ces valeurs, et C24 relie les autres variantes dès qu'une est reliée.
- Un composant dont le nom est un segment des tokens d'un autre composant (`Icon` dans `button/icon/…`) reçoit des candidats de trop. La règle 3 en écarte la plupart par la valeur, et deux candidats restants donnent une question.
- Des noms à plat (`button-primary-hover-bg`) n'ont qu'un segment : la règle 1 les manque. La phase 1 ne les lit pas ; 3.3 permet au designer de désigner leur collection, mais la règle 2 n'y trouve pas de segment de valeur.
- Une library de plusieurs centaines de tokens de composant charge leurs valeurs par clé à chaque analyse. 3.1 mesure la durée.

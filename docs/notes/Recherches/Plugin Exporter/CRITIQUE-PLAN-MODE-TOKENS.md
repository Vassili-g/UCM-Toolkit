# Critique du plan PLAN-MODE-TOKENS

Relecture du [plan de P23](./PLAN-MODE-TOKENS.md) contre la [recherche](./RECHERCHE-SELECTION-ET-STYLE-DICTIONARY.md), la [maquette](./Maquettes/MAQUETTE-MODE-TOKENS.html), les guides et le code actuel. Les chemins sont relatifs à la racine du dépôt.

## 1. Couverture des décisions, des questions et des repères

D1, D3 (livrée), D4, D5 et D7 n'appellent aucune case de plus. Q1 à Q11 ont chacune leur case. Les manques sont les suivants.

C1. Case 5.1, 6.3. Le repère 12 de la section 2 (« 6 variables de components emploient chart ») demande, par dossier, le nombre de variables extérieures qui le citent. Le relevé de 5.1 ne porte que les noms, modes, dossiers, nombres et alias sans cible ; la recherche (lot 4 révisé, ligne 741) y mettait « les collections qu'elle cite ». Gravité : important. Correction : ajouter à 5.1 le graphe des alias par dossier, et le test qui le vérifie.

C2. Aucune case. La section 5 de la maquette dit « La publication relit le fichier avant d'écrire ». `publier()` publie le contenu gardé par l'analyse sans relire Figma (`packages/plugin-exporter/src/code.ts:940-1054`). Gravité : important. Correction : ajouter à 7.4 une reconstruction depuis Figma au moment de publier, qui refuse si le contenu diffère de celui affiché, ou corriger la maquette.

C3. Cases 6.1, 6.3, 7.2. Les collections étendues ne figurent que dans les tests de 5.1. La recherche (section 2.3, ligne 213) dit qu'une collection étendue suit sa racine. Le plan ne dit ni si elle a sa carte, ni comment l'exclure, ni ce que deviennent `com.ucm.axes[axe].extensions` et `com.ucm.extensions` (`exportTokens.ts:521-541`). Gravité : important. Correction : écrire la règle dans 6.1 et ses tests dans 7.2.

C4. Aucune case (lecteur réel du consommateur). D6 dit que le repository intermédiaire est sur un GitLab interne que le plugin n'atteint pas, et Q4 que ce repository supprime `tokens.json` après traitement. Le consommateur qui motive P23 publiera donc en export local : le secours de 6.2, la comparaison de 8.1, la recherche de 8.3 et le message de 7.4 ne s'appliquent pas à lui. Gravité : important. Correction : poser la question au mainteneur (référence de comparaison en export local, par exemple le dernier fichier téléchargé rangé sur le poste) et écrire la réponse dans 8.1.

C5. Case 8.2. Le survol de la bande dit « publié il y a 5 jours » (maquette, ligne 611, repère 1). `Forge.lireFichier` ne rend ni date ni commit (`src/forges/forge.ts:36,60`). Gravité : mineur. Correction : ajouter la lecture de la date du dernier commit du fichier, ou retirer la date du survol.

C6. Cases 8.1, 8.2. Les repères 4 et 6 de la section 3 montrent la pastille de couleur d'un alias, ancien et nouveau. 8.1 aplatit `$value` sans résoudre une référence dans l'ancien fichier. Gravité : mineur. Correction : ajouter à 8.1 la résolution des références dans chacun des deux fichiers pour l'affichage.

C7. Cases 3.2, 4.2. Les écrans « Aucune sélection » et « Analyse en cours » ont une barre sans Actualiser (`actualiser: false`, maquette lignes 682 et 691). Le plan ne le dit pas. Gravité : mineur. Correction : l'écrire dans 4.2.

C8. Case 6.3. Les lignes grises des cartes (« non publiée », « 121 variables sur 151 », la nature « library », « 62 variables citées ») et le style `.ecartee` d'une carte décochée (maquette, lignes 292 et 521-528) n'ont pas de case. Gravité : mineur. Correction : les citer dans 6.3.

C9. Case 3.2. La section 5 de la maquette dit que la bascule reste active pendant une publication. `occuper()` rend aujourd'hui l'autre carte inerte (`src/ui/index.ts:125-130`). Gravité : mineur. Correction : l'écrire dans 3.2.

C10. Cases 3.2, 5.2. Le plan ne dit pas ce que deviennent les messages `tokens`, `format-tokens`, `recherche-regles` et la ligne de repli de `depot` (`src/ui/index.ts:211-239`), absents de la maquette. Gravité : mineur. Correction : décider pour chacun dans la case qui remplace sa vue.

C11. Case 3.5, Q8. La maquette décide que « la règle de `CONTRIBUTING.md` reçoit une phrase pour cette bascule ». `CONTRIBUTING.md` n'écrit aucune règle des onglets et du choix segmenté ; 3.5 conclut qu'il n'y a rien à changer. La règle ne vit alors que dans la mémoire des agents, qu'un agent sans contexte ne lit pas. Gravité : mineur. Correction : écrire la règle et l'exception de la bascule dans « Interface du plugin ».

## 2. Exactitude des affirmations sur le code

C12. Case 7.2. « Comme `couleurFinale` le fait déjà » ne vaut que pour le choix du mode (`valeurDansLeMode`, `src/tokens/exportTokens.ts:262-268`). `couleurFinale` et `fractionDOpacite` s'arrêtent sur toute variable absente de `pathById` (`variableDeLaChaine`, lignes 250-255) : une couleur composée dont la chaîne traverse une collection écartée sortirait `null`. `resolveRoot` ne suit que `variableById`, donc les variables locales (lignes 343-357). Gravité : important. Correction : nommer ces trois fonctions dans 7.2, et les faire suivre toute variable connue, locale ou lue dans une library, jusqu'au cycle ou à la cible manquante.

C13. Cases 3.2, 4.1. 3.2 place les tests du mode d'ouverture dans `tests/interface/interface.test.mjs`. Ce fichier est le test Chromium de `test:ui` (`packages/plugin-exporter/package.json:15`), que personne ne lance, et il simule le sandbox : il ne peut pas tester une décision de `code.ts`. Gravité : bloquant. Correction : écrire la décision en fonction pure testée seule, et jouer les séquences de sélection dans `tests/code.test.ts`, qui pilote le routeur réel et son `selectionchange` (`code.test.ts:193`).

C14. Case 3.2. Le plan dit « comme Architect ». Architect prend pour sujet le composant ancêtre du calque sélectionné (`sujetDe`, `packages/plugin-architect/src/lectureDuComposant.ts:61-74`, lu par `sandbox/commun.ts:31-37`) : un calque dans un composant ouvre en Composant. La règle du plan ne retient qu'un composant ou un component set sélectionné. Gravité : mineur. Correction : retirer « comme Architect », ou adopter la règle des ancêtres et l'écrire.

C15. Case 3.5. `packages/plugin-exporter/SPEC.md` n'a pas de section « Interface » ; la ligne 789 parle de l'adresse d'une forge. Le comportement de l'interface vit dans « Contexte technique » (lignes 19-42) et « Analyses et publication » (lignes 44-98), dont les lignes 72-74 décrivent la règle de sélection que 4.1 remplace. Gravité : mineur. Correction : viser ces sections, et faire réécrire les lignes 72-74 par 4.1.

C16. Case 3.5. La section « La hiérarchie de l'information » couvre les lignes 261-316 de `CONTRIBUTING.md`, et la borne « une carte est une commande » les lignes 281-288. La borne du compte rendu (lignes 306-316) dit que seuls les points bloquants portent une pastille ; 3.4 donne à chaque constat l'icône et le mot de son type. Gravité : important. Correction : ajouter à 3.5 la réécriture de la borne du compte rendu.

C17. Case 3.1. La règle des plugins sombres n'est pas seulement dans la mémoire : `CONTRIBUTING.md:259` l'écrit et `tests/pluginsSombres.test.mjs` la tient. L'Exporter s'ouvre déjà avec `themeColors: false` (`code.ts:84-88`). Gravité : mineur. Correction : citer ces deux sources.

C18. Case 3.2. `gerer-tokens` est un message (`code.ts:1266`, `messages.ts:86`) ; `config.ts:325-326` est `lireGestionDesTokens`. `exportPage` naît ligne 27 et reçoit les cartes ligne 170, pas lignes 35 à 52. Gravité : mineur. Correction : corriger les renvois.

C19. Cases 7.4, 8.4. Le refus d'une analyse faite avec un autre choix appartient à `publier()` (`code.ts:940-975`), testé dans `code.test.ts`, pas à `prevol.test.ts`. Le message de la demande de fusion est `corpsDeLaDemande` (`src/depot.ts:248`). L'avertissement d'un composant qui cite un token absent vient de `lireAvantEcriture` et `absentesDeTokens` (`depot.ts:494-602`) ; `prevol.ts` ne fait que composer le verdict. Ce cas est aujourd'hui un refus qui retire Publier (`SPEC.md:82-85`), alors que 8.4 parle d'avertissement. Gravité : important. Correction : viser `depot.ts` et `code.test.ts`, et trancher refus ou avertissement pour une collection écartée.

C20. Cases 5.2, 7.5. « La fixture de 400 variables » n'existe pas. `fichierDeVariables()` compte environ 70 variables, sans variable distante ni `key` (`tests/fichierDeVariables.ts:91-235`). Gravité : mineur. Correction : créer la fixture dans 5.1, avec une library simulée (`remote`, `key`, collections distantes).

C21. Règle du plan, cases 2.1, 8.3, 8.4. P19 est archivée (`effe0494`) et P36 aussi (`748dd836`) dans `pistes.json`. Les attentes sur P19 et sur les lots de P36 dans `src/ui/` sont périmées. Gravité : mineur. Correction : retirer ces dépendances, et garder la seule lecture de `git status` pour P22.

C22. Case 2.1. `.bascule` a un second lecteur dans Architect : le niveau de contraste de `nomenclature/configuration.ts:257-261`, avec ses surcharges `styles/nomenclature.css:194-202`. Gravité : important. Correction : faire employer `Bascule` aussi par ce lecteur dans 2.1, ou dire pourquoi il garde ses classes.

C23. Case 5.1. Le dossier est « le premier segment de `name.split('/')` », donc le nom Figma brut. Le chemin publié passe par `normalizeName` (`exportTokens.ts:393`). Un lecteur de `com.ucm.selection` (8.4) qui compare un dossier écarté au chemin cité par un contrat ne le retrouverait pas. Gravité : important. Correction : ranger et publier le segment normalisé, et garder le nom Figma pour l'affichage seulement.

## 3. Ordre, dépendances et taille des lots

C24. Ordre, point 2. « 4 et 5 en parallèle » met deux agents dans `plugin-exporter` (`code.ts`, `messages.ts`, `ui/index.ts`, la galerie), ce que la règle « jamais deux agents qui écrivent dans le même paquet » interdit. Gravité : important. Correction : enchaîner 4 et 5.

C25. Case 6.2. Lire `com.ucm.selection` demande la constante de 7.1 : la règle D-29 refuse le littéral `'com.ucm.'` dans `packages/*/src/**` (`tests/reglesUniques.test.ts:30,271-275`). 6.2 ne cite pas 7.1. Gravité : important. Correction : faire dépendre 6.2 de 7.1, et dériver la forme du choix (6.1) du type de 7.1.

C26. Case 7.2. Publier une library cochée et résoudre ses alias demande la lecture des variables distantes de 5.1 (`collections.ts`). 7.2 ne cite pas 5.1. Gravité : important. Correction : ajouter la dépendance, et faire de 5.1 le seul module qui lit Figma pour les deux usages.

C27. Case 7.4. 7.4 s'appuie sur la reconstruction de 7.5, qui vient après. Gravité : important. Correction : placer 7.5 avant 7.4.

C28. Case 8.2. Sortir des classes d'Architect vers le socle dans ce lot fait écrire un agent dans trois paquets (socle, Exporter, Architect). Gravité : mineur. Correction : sortir ces classes à l'étape 1 ou 2.

C29. Cases 2.2, 3.2, 6.3, 7.2, 8.2. Ces lots dépassent un appel d'agent Sonnet. 2.2 adopte cinq composants dans cinq fichiers d'Architect, avec la fidélité. 7.2 réunit filtre, résolution D2, libraries, identifiants, sélection, axes et constats. Gravité : important. Correction : découper 2.2 par composant, et 7.2 en trois lots (filtre et axes, résolution D2, libraries et `com.ucm.id`).

## 4. Faisabilité dans Figma

C30. Cases 5.1, 6.3, 7.2. Une collection distante donne son nom et sa `key`, pas le nom de sa library. `figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync()` donne `libraryName`, avec la permission `teamlibrary` du manifest. `packages/plugin-exporter/manifest.json` ne déclare aucune permission. Gravité : important. Correction : ajouter la permission et son test (`manifestDistribution.test.ts`), ou nommer la carte par sa collection distante.

C31. Cases 5.1, 7.2. Une variable de library qui cite une autre variable de la même library peut ne pas être importée dans le fichier ; `getVariableByIdAsync` la rend alors `null`. `importVariableByKeyAsync` l'importerait, mais modifie le document, ce que `packages/plugin-exporter/AGENTS.md` interdit à l'analyse. Le plan ne prévoit aucun essai dans Figma avant 10.3. Gravité : important. Correction : ajouter une case du mainteneur avant 5.1 (export d'un fichier dont une chaîne traverse deux variables de library), et interdire `importVariableByKeyAsync` dans 5.1.

C32. Case 7.2, Q9. Une même variable recevrait `variable.id` exportée depuis le fichier de la library, et `variable.key` exportée depuis un fichier qui la consomme : la liste des changements la verrait retirée puis nouvelle. `key` existe sur toute variable, locale ou distante. La stabilité de `id` à la copie d'un fichier ou dans une branche Figma n'est pas vérifiée. Gravité : important. Correction : publier `key` pour toute variable, et vérifier son comportement dans l'essai de C31.

C33. Case 7.5. Une reconstruction relance `analyser()`, qui lit le dépôt par `lireAvantEcriture` (`code.ts:848`) : `ucm.config.json`, `tokens.json`, la liste des demandes ouvertes et un fichier par demande (`depot.ts:551-602`). Chaque case cochée coûterait donc plusieurs requêtes réseau, en plus de `getLocalVariablesAsync`. Une durée mesurée sous Node ne dit rien du sandbox de Figma. Gravité : important. Correction : lire Figma une fois (5.2), construire par une fonction pure à chaque case, et réserver la lecture du dépôt à Actualiser et à la publication.

C34. Cases 4.1, 7.5. Le routeur n'exécute qu'une opération à la fois (`operationEnCours`, `code.ts:507,755-758` ; `SPEC.md:46`), avec une seule variable `annulation` (`code.ts:635`). Une analyse lancée par la sélection pendant une reconstruction des tokens ou une publication reçoit `OPERATION_DEJA_EN_COURS`. Gravité : important. Correction : définir dans 4.1 la priorité entre les deux modes, la file d'attente et une cause d'annulation propre au choix.

C35. Case 4.1. Actualiser relance « le sujet affiché », mais `exporterLeContratSelectionne` lit la sélection courante (`code.ts:1404`, `getSelectedComponent`) : après un clic sur un calque, il n'analyserait rien. `reportSelectionState` lance déjà `analyserLeComposant` à chaque sélection, pour l'offre `creer-internes` (`code.ts:464`) : l'analyse automatique la doublerait. Gravité : important. Correction : passer l'identifiant du sujet à l'analyse, et fusionner les deux analyses.

C36. Case 4.1. Le bouton d'un point écrit pour la racine des variants sélectionne toutes les racines (`CONTRIBUTING.md:160-167`) : la sélection porte alors plusieurs `COMPONENT`, différents du component set affiché. Avec la règle de 4.1, ce clic annulerait l'analyse et en relancerait une. Un variant sélectionné seul est aussi un `COMPONENT`. Gravité : important. Correction : ramener un variant à son component set, et tenir une sélection de variants du sujet pour « le même composant ».

C37. Case 8.3. `clientStorage` a un quota documenté de 5 Mo par plugin. Un contrat pèse environ 50 Ko (`packages/kit/fixtures/contrats/14.0/Button.contract.json`, 50 474 octets), donc 200 contrats environ 10 Mo. Lister un dossier demande l'API des arbres sur GitHub et un arbre paginé par 100 sur GitLab. Gravité : important. Correction : ranger, par empreinte de blob, le seul ensemble des références de tokens du contrat.

C38. Case 6.2. `clientStorage` est commun à tous les fichiers Figma du poste ; la clé `local` ferait partager un seul choix à deux fichiers exportés en local. Gravité : mineur. Correction : le dire dans 6.2, ou ajouter le nom du fichier à la clé `local`.

## 5. Format publié

C39. Case 7.6. D2 contredit le point 2 de la partie 2 de `docs/format/FORMAT.md` (lignes 1877-1882, « jamais la valeur finale ») et la section « Les tokens restent des références » de `CONCEPT.md`. D2 change aussi un export complet : un alias vers une library passe de `null` à une valeur. Le plan prévoit une entrée de `CHANGELOG-FORMAT.md` par extension seulement. Gravité : important. Correction : ajouter à 7.6 `CONCEPT.md`, la réécriture du point 2, et une entrée de `CHANGELOG-FORMAT.md` pour la résolution D2 avec sa classe.

C40. Cases 6.1, 7.2. Le plan ne dit pas que les listes de `com.ucm.selection` sont triées, ni qu'elles se calculent sur le fichier courant plutôt que sur le choix rangé. Sans cela, deux designers au même choix publient deux fichiers différents. Aucun test ne compare deux exports. Gravité : important. Correction : trier, ne publier que les exclusions qui visent un élément présent, et tester qu'un même fichier et un même choix donnent les mêmes octets.

C41. Case 7.1. Les lecteurs ne lisent que les clés qu'ils connaissent (`modes-tokens.mjs:38-41`, `cli/src/tokens-css.mjs:256-258`), et `npm run schema` ne couvre que le contrat (`packages/kit/schema/ucm-contract.schema.json`). `TokenDeDocument.$extensions` ne type pas encore `com.ucm.aliasOpacity` (`packages/kit/src/format/tokens.ts:76-83`). Gravité : mineur. Correction : typer `com.ucm.aliasOpacity` avec `com.ucm.id` dans 7.1.

## 6. Cas limites de la résolution D2

C42. Case 7.2. Un mode écarté d'une collection exportée reste visé par `{theme.x}` depuis une autre collection exportée qui porte un mode du même nom : un lecteur retombe sur le mode par défaut et rend une valeur fausse sans message. La règle « une collection dont il ne reste qu'un mode cesse d'être un axe » (recherche, section 2.3, point 2) manque ; `buildLeaf` teste `collection.modes.length > 1` sur la liste complète (`exportTokens.ts:461`). Gravité : important. Correction : écrire ces deux règles dans 7.2, avec un test chacune.

C43. Case 7.2. « Une library cochée publie les variables citées » ne dit pas si la citation est directe ou transitive. Une variable citée qui vise une autre variable de la library, non citée, perdrait sa référence. Le plan ne dit rien non plus des modes d'une collection de library, qui deviennent un axe. Gravité : important. Correction : publier la fermeture des variables citées, et tester une collection de library à deux modes.

C44. Case 7.2. `reference` et `opacityReference` de `com.ucm.aliasOpacity` passent par `pathById` (`exportTokens.ts:498-506`) et valent `null` pour une cible écartée. Le test « couleur composée dont la référence est écartée » existe, sans règle écrite. Gravité : mineur. Correction : écrire que ces deux champs citent la première variable exportée de la chaîne, sinon `null`.

C45. Case 7.2. Les tests listés ne portent que sur la couleur. Une valeur finale de `FLOAT` prend son unité de la racine de la chaîne (`formatValue`, `exportTokens.ts:437`). Une graisse `STRING` passe par `graissesNumeriques`, et un `EASING` par `ecarterLesEasingsSansCourbe`. Gravité : mineur. Correction : ajouter un test par type (`FLOAT` dimension, `STRING` graisse, `EASING`, `BOOLEAN`) dont la chaîne traverse une collection écartée.

C46. Case 6.1. Le choix range les collections par préfixe et les libraries par nom. Renommer une collection dans Figma la fait repartir cochée sans message, et deux collections de même préfixe partagent une exclusion. Gravité : mineur. Correction : ranger l'identifiant ou la `key` de la collection, et publier le préfixe.

## 7. Tests

C47. Règle du plan, case 9.1. `tests/textesEcrits.test.mjs` refuse tout `TODO(texte)` dans un catalogue (`textes.ts`, dossier `textes/` ou `i18n/`). Avec la règle du plan, `npm test` reste rouge de l'étape 3 à l'étape 9, et la vérification complète avant chaque commit d'étape échoue. L'Exporter n'a aucun catalogue de textes aujourd'hui. Gravité : bloquant. Correction : créer `src/ui/textes.ts`, y écrire les textes provisoires de la maquette sans marqueur, et lister dans `_local/p23/` les textes à faire rédiger par Codex.

C48. Cases 3.2, 5.1, 8.x, 9.2. `galerie.test.ts` exige un état de galerie joué pour chaque message de `PluginMessage`, et refuse un état qui joue un message retiré (`tests/galerie.test.ts:116-136`). Le message `mode` (3.2), puis `collections` (5.1), le font échouer bien avant 9.2. Gravité : bloquant. Correction : faire ajouter par chaque lot l'état de galerie de son message ; 9.2 complète les écrans.

C49. Étapes 3 à 8. `textesAffiches.test.ts` lit une liste fixe de fichiers (`tests/textesAffiches.test.ts:15-27`). `stylesUi.test.ts` ne lit que `src/ui/index.ts` et `src/ui/components/` (`sourcesUi`). Un fichier de vue placé ailleurs échappe au premier et fausse le second. Gravité : important. Correction : ajouter chaque nouveau fichier d'interface à ces deux lectures dans le lot qui le crée.

C50. Case 4.1, 5.2. Des tests de `code.test.ts` décrivent la règle remplacée : « une respiration qui suit un changement de sélection arrête l'analyse » (ligne 314) et « une notification de sélection inchangée conserve le résultat » (ligne 487) ; ceux des lignes 654, 690 et 705 lisent le résumé des tokens à l'ouverture. Gravité : mineur. Correction : nommer ces tests dans 4.1 et 5.2.

C51. Case 7.2. Aucun test ne vérifie qu'un choix vide rend le fichier d'aujourd'hui, au seul ajout de `com.ucm.id` près. Gravité : important. Correction : ajouter ce test de non-régression sur `fichierDeVariables()`.

C52. Étape 1. Le socle n'a pas de double du DOM ; Architect a `tests/domDeTest.ts` (lu par `cochageCommun.test.ts:12`). Gravité : mineur. Correction : déplacer ce double dans `packages/plugin-socle/tests/aides/` au lot 1.1.

C53. Cases 1.2, 1.3. La loi des styles de l'Exporter refuse une règle de `socle.css` qu'aucune source de l'Exporter ou du socle ne pose (`reglesMortes`, `stylesUi.test.ts`). Les lignes 294-478 de `nomenclature.css` portent `.carte.muette`, `.historique-note` et d'autres classes que seul Architect pose. Gravité : important. Correction : ne déplacer que les classes que le composant du socle pose, et laisser le reste dans Architect.

## 8. Règles du dépôt

C54. Étape 1. Palettes charge `socle.css` (`packages/plugin-palettes/scripts/build-ui.cjs:8`) et a ses propres `.bascule` (`styles.css:441`, `choix.ts:105`, `champs.ts:88`) et `.carte` (`carte.ts:58`). L'Exporter a `.carte` et `.pastille` (`src/ui/styles.css:447,472`), et Architect `.liste .carte` (`styles/questions.css:6`). Les règles de `.bascule`, `.carte`, `.tete`, `.case` et `.rang` placées dans `socle.css` changeraient Palettes. Gravité : bloquant. Correction : nommer les classes du composant sans collision, ou placer leurs règles dans `langage.css`, que Palettes ne charge pas.

C55. Étape 1. Les règles déplacées emploient des rôles qu'Architect seul définit : `--fond-arbre` (`.bascule`), `--filet`, `--chasse-fixe` (`styles/commun.css`) et `--police-code` (`styles/nomenclature.css`). Gravité : important. Correction : déplacer ces rôles dans `langage.css` avec leur valeur sombre, avant 1.1.

C56. Cases 1.4, 8.2. Le socle a déjà `creerResultat` (`plugin-socle/src/ui/Changement.ts:61`), `creerLienExterne` et `creerPastilleDeCompte` (`Alerte.ts:168,180`), `creerChemin`, `creerSegmentAncien`, `creerSegmentNouveau` et `creerPastilleDeCouleur` (`Chemin.ts:44-100`), `creerJeton` et `creerRenommage` (`Jeton.ts`). Le plan ne les cite pas, et 8.2 parle de sortir des classes « si elles n'y sont pas ». Gravité : important. Correction : citer ces fonctions dans 1.4 et 8.2, et les employer.

C57. Case 1.4. `PiedDePublication` ne sert que l'Exporter ; la maquette dit qu'Architect « pourra » le prendre (section 7). La règle du plan met dans le socle un composant que deux plugins emploient. Gravité : mineur. Correction : le placer dans l'Exporter, et le déplacer quand Architect l'adopte.

C58. Case 3.4. Le type de l'alerte ne vient pas du kit : le message `diagnostic` porte `severite: 'avertissement' | 'danger'` (`messages.ts:235`). Gravité : mineur. Correction : écrire dans 3.4 la table de `severite` vers `TypeDAlerte`.

C59. En-tête du plan. La piste P23 n'a pas de champ `plan` dans `pistes.json`. Gravité : mineur. Correction : y inscrire `PLAN-MODE-TOKENS.md`.

## 9. Risques et simplifications

C60. Case 3.3. « `PiedDePage.ts` disparaît, ou ne garde que `duree` » laisse le choix à l'agent. Gravité : mineur. Correction : trancher dans la case.

C61. Case 3.2. `figma.showUI` part avant toute lecture (`code.ts:84-88`), et le mode n'arrive qu'avec un message : l'interface peut montrer un mode, puis l'autre. La sélection se lit sans attente. Gravité : mineur. Correction : envoyer `mode` avant `ui-ready`, ou faire attendre l'interface avant son premier rendu.

C62. Case 8.3. `ucm check` dit déjà « Des contrats citent des tokens retirés » (`packages/kit/src/lecteurs/diagnostic-tokens.mjs:57-70`). 8.3 ajoute une lecture de forge et un cache pour le même fait, avant la publication. Gravité : mineur. Correction : placer 8.3 en dernier, à abandonner si les quotas manquent.

C63. Cases 7.3. `diagnostic-architecture.mjs` passe par `catalogueDepuisTokens` de `@ucm-kit/core/controles` (ligne 22) : sauter une collection écartée se fait dans le kit. Avec D2, `primitives` écartée donne au thème des valeurs finales, et chaque variable du thème devient « sans lien vers primitives ». Gravité : important. Correction : situer le saut dans `controles`, et taire le lien vers une collection écartée.

## Tableau des constats

| Constat | Gravité | Case |
|---|---|---|
| C1 | important | 5.1, 6.3 |
| C2 | important | aucune (7.4) |
| C3 | important | 6.1, 6.3, 7.2 |
| C4 | important | aucune (8.1) |
| C5 | mineur | 8.2 |
| C6 | mineur | 8.1, 8.2 |
| C7 | mineur | 3.2, 4.2 |
| C8 | mineur | 6.3 |
| C9 | mineur | 3.2 |
| C10 | mineur | 3.2, 5.2 |
| C11 | mineur | 3.5 |
| C12 | important | 7.2 |
| C13 | bloquant | 3.2, 4.1 |
| C14 | mineur | 3.2 |
| C15 | mineur | 3.5 |
| C16 | important | 3.5 |
| C17 | mineur | 3.1 |
| C18 | mineur | 3.2 |
| C19 | important | 7.4, 8.4 |
| C20 | mineur | 5.2, 7.5 |
| C21 | mineur | règle, 2.1, 8.3, 8.4 |
| C22 | important | 2.1 |
| C23 | important | 5.1 |
| C24 | important | ordre |
| C25 | important | 6.2 |
| C26 | important | 7.2 |
| C27 | important | 7.4 |
| C28 | mineur | 8.2 |
| C29 | important | 2.2, 3.2, 6.3, 7.2, 8.2 |
| C30 | important | 5.1, 6.3, 7.2 |
| C31 | important | 5.1, 7.2 |
| C32 | important | 7.2 |
| C33 | important | 7.5 |
| C34 | important | 4.1, 7.5 |
| C35 | important | 4.1 |
| C36 | important | 4.1 |
| C37 | important | 8.3 |
| C38 | mineur | 6.2 |
| C39 | important | 7.6 |
| C40 | important | 6.1, 7.2 |
| C41 | mineur | 7.1 |
| C42 | important | 7.2 |
| C43 | important | 7.2 |
| C44 | mineur | 7.2 |
| C45 | mineur | 7.2 |
| C46 | mineur | 6.1 |
| C47 | bloquant | règle, 9.1 |
| C48 | bloquant | 3.2, 5.1, 9.2 |
| C49 | important | étapes 3 à 8 |
| C50 | mineur | 4.1, 5.2 |
| C51 | important | 7.2 |
| C52 | mineur | 1.1 |
| C53 | important | 1.2, 1.3 |
| C54 | bloquant | étape 1 |
| C55 | important | étape 1 |
| C56 | important | 1.4, 8.2 |
| C57 | mineur | 1.4 |
| C58 | mineur | 3.4 |
| C59 | mineur | en-tête |
| C60 | mineur | 3.3 |
| C61 | mineur | 3.2 |
| C62 | mineur | 8.3 |
| C63 | important | 7.3 |

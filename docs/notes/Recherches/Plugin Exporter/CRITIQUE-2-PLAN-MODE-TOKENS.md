# Seconde critique du plan PLAN-MODE-TOKENS

Relecture adverse du [plan de P23](./PLAN-MODE-TOKENS.md), dans sa version du 3 décembre qui tient compte du dépôt rebond. Les chemins sont relatifs à la racine du dépôt. Les relevés de `_local/` ont servi à vérifier des faits ; aucun nom ni aucune valeur du fichier du client ne figure ici.

## Constats bloquants et importants de la première revue

L'échantillon demandé a été relu dans le texte du plan.

| Constat | État | Où |
|---|---|---|
| C2, publication qui relit Figma | résolu, mais le « contenu affiché » reste à définir (K19) | 5.7 |
| C12, fonctions de la chaîne | résolu pour la valeur ; la décision de type reste fausse (K2) | 1.6 |
| C13, tests dans `code.test.ts` | résolu | règle, 3.2, 4.1 |
| C19, refus dans `publier()` et `depot.ts` | résolu | 5.7, 6.3, M7 |
| C23, dossiers normalisés | résolu | 1.1, 1.3 |
| C33, lecture unique | résolu, mais aucune case ne crée le constructeur pur (K30) | 5.2, 5.6 |
| C34, une opération à la fois | résolu | 3.2, 4.1, 5.6 |
| C35, sujet passé à l'analyse | résolu | 4.1 |
| C36, variants du sujet | résolu | M6, 4.1 |
| C42, mode écarté et axe | partiel : l'exception des extensions manque (K5), une boucle de modes est oubliée (K4) | 1.5, 1.6, M12 |
| C43, fermeture d'une library | résolu ; le sens de « citée » reste ouvert (K11) | 1.7 |
| C47, `TODO(texte)` | résolu | règle, 3.1 |
| C48, états de galerie | résolu | règle |
| C53, règles mortes | résolu | étape 2 |
| C54, collisions de classes avec Palettes | résolu | règle, 3.1 |
| C63, diagnostic d'architecture | partiel : modes, dossiers et libraries écartés restent signalés (K14) | 1.8 |

## Axe 1. Justesse des données publiées

K1. Case 1.6, critère de fin. Bloquant. Le critère « aucun `"$value": null` » laisse passer une valeur d'un mauvais mode, une unité perdue et un type changé. Aucun test de 1.5 à 1.7 ne compare la valeur résolue d'une feuille filtrée à celle de l'export complet. Le kit sait déjà résoudre une feuille dans un contexte de modes (`valeurDansLeContexte`, `packages/kit/src/lecteurs/modes-tokens.mjs:290`) et lister les références absentes (`referencesAbsentes`, `packages/kit/src/lecteurs/tokens-dtcg.mjs:136`). Correction proposée. Ajouter à 1.6 un test d'équivalence sur la fixture de 1.2, pour une matrice de choix (chaque collection écartée seule, chaque mode, chaque dossier, la library cochée puis décochée) : chaque feuille gardée rend, dans chaque contexte où chaque axe prend le mode du même nom, la même valeur finale et le même `$type` que l'export complet library cochée ; aucune référence absente ; `ucm tokens css` accepte le fichier.

K2. Cases 1.5 et 1.6. Bloquant. Les décisions de type et d'unité lisent l'index des chemins exportés, donc elles changent avec le choix. `buildLeaf` prend `rootPath = pathById.get(root.id) ?? path` (`packages/plugin-exporter/src/tokens/exportTokens.ts:395`), puis `isUnitless` juge ce chemin (lignes 109 à 114). Une feuille `theme.zindex.modal` qui cite une primitive sans scope sort `dimension` aujourd'hui ; si la primitive quitte `pathById`, le chemin de repli est celui de la feuille, et elle sort `number`. `graissesNumeriques` laisse en `string` une graisse dont la cible est hors de l'index (`graisses.ts:48`) : une graisse du thème qui sort `700` aujourd'hui sortirait la chaîne de Figma. `famillesDeTokens` marque « fuyante » une famille de police dont la cible est hors de l'index (`familles.ts:104`), ce qui la rend en conflit (ligne 148) : elle perd `fontFamily` et reçoit un constat faux. Le plan liste ces types dans les tests de 1.6 sans dire la valeur attendue. Correction proposée. Écrire dans 1.5 deux index distincts, celui des variables connues (locales et de library) pour les décisions de type, d'unité, de graisse et de famille de police, et celui des variables exportées pour les références ; le test de K1 vérifie l'égalité des `$type`.

K3. Case 1.5. Important. Les collisions de chemin, les axes et les constats du fichier se calculent aujourd'hui sur toutes les collections (`exportTokens.ts:1357`, `1364` à `1371`). `indexVariablesParEtapes` garde le premier occupant d'un chemin (`packages/plugin-socle/src/composant/variables.ts:197`, commentaire ligne 257). Contre-exemple : deux collections au même préfixe, dont le designer écarte l'ancienne ; si l'ancienne vient en premier, elle prend les chemins, la variable exportée sort de l'index, puis le filtre retire l'ancienne, et le token manque sans message utile. Le même préfixe partagé refuse aussi l'axe de la collection gardée (lignes 806 à 813). Correction proposée. Écrire dans 1.5 que l'index des chemins, les collisions, les axes et les constats du fichier se calculent sur ce qui est exporté, et ajouter ce contre-exemple aux tests.

K4. Case 1.5. Important. Une troisième boucle lit tous les modes de la collection, celle de `com.ucm.aliasOpacity` (`exportTokens.ts:489` à `507`). 1.5 ne nomme que les lignes 461 et 521 à 541. Contre-exemple : une marque écartée dont une couleur est composée garde sa clé dans `com.ucm.aliasOpacity`, donc sa valeur quitte Figma et la feuille contredit `com.ucm.axes`. Correction proposée. Nommer cette boucle dans 1.5, et ajouter un test : aucun nom normalisé d'un mode, d'un dossier ou d'une collection écartés n'apparaît dans le fichier sérialisé, hors de `com.ucm.selection`.

K5. Décision M12, case 1.5. Important. M12 retire l'exception que sa source pose. La recherche dit qu'une collection réduite à un mode reste un axe si des collections étendues la surchargent (section 2.3, point 2), et le code l'applique (`exportTokens.ts:838`). Avec M12 telle qu'écrite, une racine gardée avec son seul mode par défaut perd son axe, et `surchargesDeLaVariable` n'est plus appelée (ligne 477) : les surcharges des extensions gardées disparaissent sans message. Correction proposée. Écrire M12 « sauf si une collection étendue exportée la surcharge », avec un test.

K6. Décision M10, cases 1.4 et 1.5. Important. Décocher une rangée d'extension dont une extension fille reste cochée laisse une parente inconnue. Le kit refuse cette déclaration (`modes-tokens.mjs:116` à `118`), donc `ucm tokens css` sort en erreur. La fille perd aussi les valeurs qu'elle héritait (`surchargeLaPlusProche`, ligne 72). Correction proposée. Écrire dans M10 que décocher une rangée décoche et verrouille ses descendantes, avec un test.

K7. Case 1.6. Important. La règle D2 vise « une variable non exportée », sans distinguer le choix du designer des écarts du moteur. Le moteur écarte aujourd'hui une variable en collision (`insert`, `exportTokens.ts:553` à `603`), un easing sans courbe (lignes 1165 à 1196) et une variable sans collection (lignes 1408 à 1417). Contre-exemple : un alias vers un easing à ressort écarté suit D2 jusqu'à sa valeur finale, qui vaut `null` (`formatValue`, lignes 185 à 192). Un alias vers la variable perdante d'une collision recevrait une valeur finale sans constat. `insert` peut aussi refuser une feuille dont le chemin reste dans `pathById` (lignes 430 et 1420) : une référence vise alors un token absent, défaut antérieur au plan. Correction proposée. Réserver D2 aux exclusions du choix et aux libraries décochées ; garder pour les écarts du moteur le constat d'aujourd'hui ; le test de K1 attrape la référence absente.

K8. Case 1.6. Important. Une collection écartée à plusieurs modes, citée par une collection qui n'a pas ces modes, perd ses autres modes sans message : `valeurDansLeMode` retombe sur le défaut (`exportTokens.ts:266`), et D5 interdit la combinaison. Le relevé local compte 6 alias de la collection à cinq modes vers la collection à deux modes, résolus dans le défaut, y compris depuis des tokens de l'autre mode. Correction proposée. Ajouter à 1.6 un constat d'information sur la carte de la collection écartée, avec le nombre de variables exportées qui perdent ses modes, et son test.

K9. Case 1.6. Mineur. D2 ne dit pas quel nom de mode suit la chaîne après un repli sur le défaut. Le moteur garde le nom du mode de la feuille d'un bout à l'autre (`exportTokens.ts:257` à `262`). Le relevé du 26 novembre prend le nom du défaut pour la suite de la chaîne (`_local/p28/releve-alias/code.js:32` à `34`). Deux agents écriraient deux règles, et l'oracle de K24 divergerait du moteur. Correction proposée. Écrire dans 1.6 que le nom du mode de la feuille est gardé, avec un test sur trois collections.

K10. Case 1.6. Important. « Une cible que Figma ne rend pas reste un constat de la carte, jamais un `null` muet » ne dit pas ce que porte `$value`. Trois lectures sont possibles : `null` avec un constat, la feuille retirée, ou la publication refusée. Le critère de fin interdit le `null`, mais seulement sur la fixture, où toute cible est lisible. Correction proposée. Le mainteneur tranche (voir « Informations manquantes »), puis 1.6 l'écrit avec son test.

K11. Case 1.7. Mineur. « Les variables citées par le fichier » ne dit pas si une variable de library citée seulement par une collection, un mode ou un dossier écartés part. Le nombre de la carte (5.8) dépend de la même lecture. Correction proposée. Écrire « atteintes depuis une valeur exportée » (feuille gardée, mode gardé, rangée gardée), et faire suivre le choix au nombre de la carte.

K12. Case 1.7. Mineur. Le constat de collision de préfixe ne vise qu'une collection locale et une collection de library. Deux libraries dont les collections portent le même nom donnent la même collision. Correction proposée. Étendre le constat à deux collections publiées quelconques.

## Axe 2. Non-régression pour un dépôt UCM complet

Pour un dépôt sans exclusion dont le fichier ne cite aucune library, le seul changement du fichier publié est `com.ucm.id`. Le test de 1.5 le prouve sur `fichierDeVariables()`, et 1.8 prouve que les lecteurs l'ignorent. Le cas d'une library citée n'est pas couvert.

K13. Cases 1.4, 1.7 et 1.5. Bloquant. L'état par défaut d'une library n'est pas décidé. Le choix se range par exclusions et « une collection nouvelle est cochée » (1.4), donc une library part cochée. Pour un dépôt UCM complet dont le fichier cite une library, le premier export après P23 ajoute des tokens sous un nouveau préfixe, un axe si la collection distante a plusieurs modes, et des variables CSS. Il peut aussi tomber sur le constat bloquant de collision de préfixe (1.7) alors que le fichier publiait la veille. Pour le consommateur, une library cochée par défaut publie ses primitives. Le test de non-régression de 1.5 tourne sur `fichierDeVariables()`, qui n'a ni variable distante ni `key` (`packages/plugin-exporter/tests/fichierDeVariables.ts`). Correction proposée. Le mainteneur décide l'état par défaut ; une library décochée par défaut reste la plus proche d'aujourd'hui, puisque M11 change déjà le `null` en valeur. Ajouter un test de non-régression sur la fixture de 1.2 avec un choix vide, octets attendus écrits.

K14. Case 1.8. Mineur. Le diagnostic d'architecture signale aussi un mode light ou dark absent du thème et une variable du thème absente (`packages/kit/src/lecteurs/diagnostic-architecture.mjs:53` et `54`). Écarter un mode ou un dossier du thème donnera ces constats. `libraries` de `com.ucm.selection` porte des noms de library (1.1), que le diagnostic ne peut pas rapprocher d'un préfixe. Le diagnostic reste informatif. Correction proposée. Étendre 1.8 aux modes et aux dossiers écartés, et publier une library écartée par le préfixe de ses collections.

K15. Case 5.5. Important. Le verrou ne couvre que la collection entière. Deux autres gestes retirent un axe déclaré dans `ucm.config.json` : ne garder que le mode par défaut (M12), ou décocher tous les dossiers, car un axe sans feuille n'est pas déclaré (`declarationDesAxes`, `exportTokens.ts:993` et `998`). `ucm tokens css` sort alors en erreur (`packages/cli/src/tokens-css.mjs:130`). Un mode écarté d'un axe déclaré fait disparaître son attribut `data-*` sans erreur (recherche, section 2.2). `RepositoryLayout` ne porte pas `modes` (`packages/plugin-exporter/src/depot.ts:67` à `71`), et 5.1 ne le lit pas. Correction proposée. Faire rendre `modes` par la lecture de 5.1 ; verrouiller dans 5.5 les modes d'un axe déclaré et son dernier dossier coché ; tester avec `exportAccepteParLaCli.test.ts` et une configuration qui déclare l'axe.

## Axe 3. Sécurité de la publication

K16. Cases 5.3, M2 et M3, dépôt rebond. Bloquant. Après la suppression de `tokens.json` par le job, le choix ne vit plus que sur le poste. Un second designer, un autre poste ou un cache vidé ouvrent le plugin avec tout coché, car la demande est fusionnée et la base n'a plus de fichier (ordre des sources de 5.3). L'alerte de M2 se tait, faute de `com.ucm.selection` à comparer. Les notes locales de l'appel disent que la palette primaire ne doit pas sortir de Figma. Correction proposée. Lire en dernier recours la dernière version de `tokens.json` dans l'historique de la branche de base (une requête des commits par chemin, I6, puis le fichier au parent du commit qui l'a supprimé), comme base de M1 et comme source du choix. Quand le choix vient de « tout coché » alors que cet historique porte des exclusions, afficher une alerte à vérifier en tête et dans le pied. Tester sur une forge simulée dont le fichier a été supprimé.

K17. Cases 1.4 et 5.3. Important. Le choix se range par dépôt et nomme les collections par leur `id`, propre au fichier (I1). Un autre fichier qui publie vers le même dépôt, comme une copie, une branche Figma ou un fichier d'essai, ne retrouve aucune exclusion et part tout coché. « Une exclusion qui ne vise plus rien est retirée au rangement suivant » efface ensuite le choix du fichier principal. Correction proposée. Ranger avec chaque exclusion l'`id` et le préfixe, rapprocher par `id` puis par préfixe, et ne jamais retirer une exclusion qui ne vise rien ; ajouter la branche Figma au relevé 0.4.

K18. Case 5.3. Important. Le budget de `clientStorage` n'a pas de plafond total. Chaque dépôt et chaque fichier en export local rangent un aplati jusqu'à 1 Mo, dans les 5 Mo qui portent aussi `depots` et le jeton (`packages/plugin-exporter/src/config.ts:52` à `61`). Une estimation faite sur la forme du relevé local donne un aplati proche de 1 Mo pour les collections que le consommateur garde, avec des couleurs en objet DTCG, et environ 1,4 Mo pour le fichier entier. Le consommateur risque donc de perdre la seule base de M3, et quelques dépôts suffisent à remplir le quota, après quoi l'écriture des réglages échoue. Correction proposée. Ranger un aplati compact (empreinte par mode, couleur en hexadécimal à huit chiffres pour la pastille) ; plafonner le total et retirer l'entrée la plus ancienne ; mesurer la taille réelle en 0.4 ; tester qu'un stockage plein n'empêche pas d'enregistrer un dépôt.

K19. Case 5.7. Important. Le sandbox ne sait pas quel contenu l'interface a affiché. Contre-exemple : le designer coche une case et clique Publier avant la fin des 400 ms de 5.6 ; la liste des changements et le compte du pied décrivent encore l'ancien contenu. Deux agents implémenteraient deux comparaisons. Correction proposée. Le message `changements` porte l'empreinte du contenu construit ; `publier` la renvoie ; le sandbox refuse quand l'empreinte du contenu reconstruit diffère.

K20. Case 5.7. Mineur. Le refus d'une destination changée existe (`packages/plugin-exporter/src/code.ts:966` à `975`), mais 5.7 réécrit `publier()` sans le citer. Le choix affiché appartient au dépôt lu ; après un changement de dépôt actif, il n'est plus celui du dépôt visé. Correction proposée. Écrire dans 5.7 que le refus reste et que le choix du nouveau dépôt se charge, avec un test.

K21. Cases 5.3 et 5.7. Mineur. Deux téléchargements partent d'un dépôt configuré, le repli d'une configuration invalide (`code.ts:978`) et le secours d'une publication échouée (`code.ts:1036`). Le plan ne dit pas sous quelle clé leur choix se lit ni si leur aplati se range. Ranger l'aplati d'un secours sous le dépôt ferait comparer la suite à un contenu que le dépôt n'a jamais reçu. Correction proposée. Lire le choix sous la clé du dépôt, et ne ranger aucun aplati après un secours.

K22. Décision M1. Mineur. L'horodatage de `exportBranchName` est l'heure locale du poste (`depot.ts:105`). Deux designers sur deux fuseaux, ou un passage à l'heure d'hiver, inversent l'ordre des demandes. Correction proposée. Ordonner par la date de création que la forge rend pour chaque demande, que `demandesOuvertes` ajoute.

K23. Case 1.4. Important. Une collection ou une library nouvelle part cochée sans alerte. La bande des changements est repliée par défaut (6.2), donc le designer peut publier une collection qu'il n'a jamais vue. Pour le consommateur, une nouvelle collection de primitives sortirait de Figma. Correction proposée. Ajouter une alerte d'information qui nomme chaque collection ou library apparue depuis le dernier choix rangé ; le mainteneur dit si elle part cochée dans un dépôt qui a déjà des exclusions.

## Axe 4. Le chemin du consommateur

Le chemin principal est la publication vers le dépôt rebond, puis la fusion, la conversion par le job et la suppression de `tokens.json`. L'ouverture, la lecture (5.1, 5.2), le choix (5.3 à 5.5), la construction (5.6), les changements (6.1, 6.2) et la publication (5.7) ont chacun leurs tests. Trois étapes restent sans réponse.

K24. Cases 6.1 et 6.2. Important. Après la suppression, le jugement de 5.1 ne rend jamais `identique`, car la base n'a plus de fichier. La comparaison à l'aplati du poste peut rendre zéro changement. La bande verte dirait « rien à publier » pendant que le pied propose Publier. Correction proposée. Décider l'état « identique au dernier envoi depuis ce poste » et ce que fait le pied, puis l'écrire dans 6.1 avec son état de galerie.

K25. Cases 1.6 et 8.4. Important. Aucune preuve sur le fichier réel ne précède la recette 8.4. Le relevé local du 26 novembre porte, pour chaque variable et chaque mode, la chaîne et la valeur finale. Un oracle local, jamais commité, peut faire tourner les fonctions de l'étape 1 sur ce relevé et compter les écarts avant toute interface, comme pour le moteur de Palettes. La recette 8.4 ne joue ni un second poste après la suppression, ni un stockage vidé, ni la taille de l'aplati. Correction proposée. Ajouter une case 1.11 (conversation principale, `_local/p23/`) : oracle sur le relevé, zéro écart inattendu. Ajouter à 8.4 l'ouverture sur un poste sans mémoire après la suppression, et la vérification que la liste des changements a une base.

K26. Cases 1.1 et 0.2. Important. La forme de `com.ucm.selection` se publie avec des dossiers du premier niveau, alors qu'E1 peut demander plus. L'analyse locale (besoin B3) cite déjà un motif de deuxième niveau avec un joker. Changer cette forme après une publication serait un changement du format, avec son entrée dans `CHANGELOG-FORMAT.md`. Correction proposée. Faire porter à `dossiers` des chemins normalisés de toute profondeur, même si l'interface n'offre que le premier niveau, ou faire attendre 0.2 à 1.1.

K27. Case 5.3. Mineur. En export local, la clé `local:` suivie de `figma.root.name` confond deux fichiers de même nom et perd le choix d'un fichier renommé. Correction proposée. Le dire dans le guide de 8.1, ou ajouter au nom le nombre de collections et leur premier `id`.

## Axe 5. Les décisions M1 à M12

M5, M6, M7, M8, M9 et M11 sont cohérentes avec Q1 à Q11, D1 à D7 et les mémoires citées. M6 s'écarte d'Architect, qui prend l'ancêtre d'un calque ; le plan l'assume. M1 risque de se retourner pour deux raisons : l'heure locale (K22), et la base vide après la suppression (K16). M2 se tait sur le dépôt rebond (K16). M3 dépend d'une taille non mesurée (K18). M4 dépend d'I1, qui ne couvre pas les branches Figma (K17). M10 et M12 contredisent la recherche qu'elles citent (K6, K5). Trois décisions manquent : l'état par défaut d'une library (K13), ce qu'écrit une cible illisible (K10), et l'état « rien de nouveau » sur un dépôt qui a supprimé le fichier (K24).

D2 couple aussi deux axes. Une collection écartée qui forme un axe à elle, dont les modes portent les noms des modes d'une collection exportée, se résout dans le mode du même nom ; le consommateur perd la possibilité de régler les deux axes séparément. Ce point reste une question (voir « Informations manquantes »).

## Axe 6. Incertitudes, points E et relevé

K28. Cases 0.3 et 0.4. Important. Le relevé omet trois mesures. Il ne crée pas de branche Figma, alors que le choix (K17) et `com.ucm.id` (M4) en dépendent. Il ne vérifie pas que lire les variables distantes laisse le document intact (aucune modification non enregistrée, aucune variable importée), que la loi de l'Exporter exige. Il ne mesure pas la taille du `tokens.json` réel ni de son aplati (K18), qu'un export local du plugin actuel donne en un geste. La durée de résolution des chaînes dans le plugin de relevé est superflue : son code n'est pas celui du moteur, et 5.2, 5.6 et 8.4 mesurent le vrai. Correction proposée. Ajouter ces trois mesures à 0.3 et 0.4, et retirer la durée de résolution.

K29. Case 1.3 et section « Ordre ». Mineur. 1.3 nomme les libraries par M5 et constate les cibles illisibles, deux faits que 0.5 tranche (I2, I3), mais 1.3 ne dépend que de 1.2. La section « Ordre » dit que 1.10 n'attend pas 0.5, alors que 1.10 dépend de 1.1, qui dépend de 0.5. Correction proposée. Faire dépendre 1.3 de 0.5 pour son volet library, et corriger la phrase sur 1.10.

Les points E manquent de deux questions, données dans « Informations manquantes » : la lisibilité de l'historique du fichier supprimé, et la présence de `modes` dans `ucm.config.json` du dépôt rebond.

## Axe 7. Exécution par des agents sans contexte

K30. Cases 1.5, 5.2 et 5.6. Important. Aucune case ne crée le constructeur pur que 5.6 suppose. `handleExportTokens` lit Figma lui-même : collections et variables (`exportTokens.ts:1347` et `1348`), liaisons des styles de texte (ligne 1387, fonction lignes 1102 à 1129), profil de couleur et nom du document (lignes 1372 et 1395). 5.6 interdit toute lecture de Figma à la construction. Un agent lirait les styles de texte à chaque case cochée, un autre perdrait les familles de police. Correction proposée. Écrire dans 1.5 la séparation entre une lecture (collections, variables locales et distantes, liaisons des styles de texte, profil, nom du fichier) et `construireLesTokens(lecture, choix)`, pure ; 1.3 et 5.2 emploient le même type de lecture.

K31. Case 7.1. Mineur. Les constats ajoutés par 1.3, 1.6, 1.7 et 6.3, le refus de 5.7 et les lignes du corps de la demande vivent dans `src/tokens/`, `depot.ts` et `code.ts`, hors de `textes.ts`. Codex ne les réécrirait pas. Correction proposée. Les lister dans le prompt de 7.1.

K32. Case 5.6. Mineur. « Moins d'une seconde sur la fixture » dépend de la machine qui lance le test. Correction proposée. Écrire la mesure dans le test sans en faire un échec, et garder la règle de repli de 5.6 comme seule conséquence.

## Axe 8. Ordre et état entre deux commits

K33. Cases 5.2 à 5.7. Important. 5.2 retire le bouton « Analyser les tokens du fichier » et le message `tokens`, alors que 3.3 garde la carte des tokens actuelle jusqu'à 5.4. De 5.2 à 5.7, le mode Tokens ne peut ni analyser ni publier, ce qui enfreint la règle « le plugin reste utilisable entre deux lots ». Correction proposée. Garder le bouton et l'ancien chemin d'analyse jusqu'à 5.7, qui les retire.

K34. Cases 1.8 et 6.3, section « Ordre ». Important. Les quatre tests que 1.8 fait passer vivent dans `packages/plugin-exporter/tests/`, et 6.3 modifie `packages/plugin-exporter/src/depot.ts`. Les deux cases tournent pourtant dans la file du kit, en même temps que celle de l'Exporter. La règle « jamais deux agents qui écrivent dans le même paquet » est enfreinte. Correction proposée. Couper 1.8 et 6.3 en une part kit et CLI, dans la file du kit, et une part Exporter, dans sa file.

K35. Case 5.1. Mineur. 5.1 coupe `lireAvantEcriture` en deux dans `depot.ts`, que la session de P22 peut toucher. La règle du `git status` ne nomme que `code.ts`, `messages.ts` et leurs tests. Correction proposée. Ajouter `depot.ts` et `config.ts` à cette règle.

## Informations manquantes

| Information | Qui peut la donner | Cases qui en dépendent |
|---|---|---|
| L'état par défaut d'une library citée, et d'une collection nouvelle dans un dépôt qui a déjà des exclusions | le mainteneur | 1.4, 1.7, 5.4, 5.8 |
| Ce qu'écrit une cible illisible (I2) dans un export qui écarte quelque chose : `null` avec un constat bloquant, feuille retirée, ou publication refusée | le mainteneur | 1.6, 1.7 |
| Sur le dépôt rebond : le job supprime-t-il `tokens.json` sur la branche de base après la fusion, la demande reste-t-elle ouverte, qui la fusionne, et l'historique du fichier reste-t-il lisible avec le jeton du plugin | l'équipe du consommateur (E7) | M1, 5.1, 5.3, 6.1 |
| `ucm.config.json` du dépôt rebond existe-t-il, et déclare-t-il des `modes` | l'équipe du consommateur (E7) | 5.5 |
| Les `id` et `key` des variables et des collections dans une branche Figma, à sa création et après sa fusion ; l'équipe emploie-t-elle les branches | un relevé dans Figma, l'équipe du consommateur | 1.4, 1.10, M4 |
| La taille du `tokens.json` réel et de son aplati, exportés par le plugin actuel en local | un relevé dans Figma par le mainteneur | 5.3 |
| Le document reste-t-il intact après la lecture des variables distantes | un relevé dans Figma | 1.3, 5.2 |
| Des dossiers plus profonds que le premier niveau, et des motifs à joker, dans la liste d'exclusion | l'équipe du consommateur (E1) | 1.1, 1.3, 5.5 |
| L'étape du consommateur règle-t-elle séparément deux axes dont les modes portent les mêmes noms, ce que D2 fusionne pour une collection écartée | l'équipe du consommateur (E3) | 1.6 |
| L'export local garde-t-il un usage, maintenant que le consommateur publie vers le dépôt rebond | le mainteneur | 5.3, 8.4 |

## Tableau des constats

| Constat | Gravité | Case |
|---|---|---|
| K1 | bloquant | 1.6 |
| K2 | bloquant | 1.5, 1.6 |
| K3 | important | 1.5 |
| K4 | important | 1.5 |
| K5 | important | M12, 1.5 |
| K6 | important | M10, 1.4, 1.5 |
| K7 | important | 1.6 |
| K8 | important | 1.6 |
| K9 | mineur | 1.6 |
| K10 | important | 1.6 |
| K11 | mineur | 1.7, 5.8 |
| K12 | mineur | 1.7 |
| K13 | bloquant | 1.4, 1.5, 1.7 |
| K14 | mineur | 1.8 |
| K15 | important | 5.1, 5.5 |
| K16 | bloquant | 5.3, M2, M3 |
| K17 | important | 1.4, 5.3 |
| K18 | important | 5.3 |
| K19 | important | 5.7 |
| K20 | mineur | 5.7 |
| K21 | mineur | 5.3, 5.7 |
| K22 | mineur | M1 |
| K23 | important | 1.4 |
| K24 | important | 6.1, 6.2 |
| K25 | important | 1.6, 8.4 |
| K26 | important | 1.1, 0.2 |
| K27 | mineur | 5.3 |
| K28 | important | 0.3, 0.4 |
| K29 | mineur | 1.3, ordre |
| K30 | important | 1.5, 5.2, 5.6 |
| K31 | mineur | 7.1 |
| K32 | mineur | 5.6 |
| K33 | important | 5.2 à 5.7 |
| K34 | important | 1.8, 6.3, ordre |
| K35 | mineur | 5.1 |

# Inventaire à jour

## Résultat

La page `INVENTAIRE-UCM.html` calcule ses nombres, ses versions, ses états de piste et ses catalogues depuis le code, mais le texte écrit à la main dans `docs/inventaire/gabarit.html` ne suit pas les livraisons. Codex a relevé 44 écarts entre ce texte et les commits depuis le 18 novembre : 2 en section 1, 9 en section 2, 4 en section 4, 11 en section 5, 8 en section 6, 1 en section 7, 5 en section 8, 4 en section 9. La section 3, la chaîne, n’en a aucun.

Le panneau des variables (section 4) contredit aussi le kit. Il affiche « aucune valeur » pour `layout`, `typography` et les dimensions de `primitives`, et `docs/inventaire/page.js` écrit « Le kit ne définit aucune valeur de référence pour cette collection ».

## Pourquoi le panneau n’affiche pas les valeurs du kit

Le panneau date de la génération de la page (lot G1 de `Evolutions globales/PLAN-INVENTAIRE.md`, `999c0666`). Le kit ne portait alors que les noms des familles et des registres. P21 a ajouté `packages/kit/src/referentiel/reference.ts` (`56534e08`) : `ECHELLES_DE_REFERENCE` porte 61 valeurs hors couleur de `primitives`, 31 variables de `layout` et 60 de `typography`, `variablesAttendues` les variables de `brands`, `utility` et `theme`, et `CIBLES_DE_L_ELEVATION` les cibles d’élévation.

La page n’a pas suivi, pour deux raisons. `docs/inventaire/couverture.ts` exclut ces quatre noms avec le motif « la page montre déjà les collections et le thème », donc `tests/inventaire.test.ts` n’exige pas leur affichage. Le texte « aucune valeur » est écrit en dur dans `page.js` (lignes 47 à 49 et 162 à 188), sans lecture du kit.

Les couleurs de `primitives` restent celles du moteur pour les six palettes de démonstration : le kit n’impose aucune couleur, Palettes les écrit pour chaque design system.

## Livré depuis le 18 novembre, par piste

Les états viennent de `npm run piste` au 9 décembre. Un plan achevé ne prouve pas une recette dans Figma. Les anciens identifiants P2 à P5, P7, P12, P14 et P15 sont retirés du registre ; leur travail est livré dans les pistes qui les ont remplacés.

| Piste | Titre court | Livré dans la période | État rendu par la commande piste | Archivée |
|---|---|---|---|---|
| P1 | Contrats de production | La fiche a été revue, sans preuve de nouveaux exports dans les lectures autorisées (`691eaea9`). | Sans plan ouvert | Non |
| P6 | Préparation du linter | Le kit expose `preparerControle`, la CLI juge les usages du code et l’adaptateur fournit leur lecture (`1b4d86be`, `cbcc28d3`). Le module destiné à l’éditeur reste P26. | Archivée, sans plan ouvert | Oui, `3cb0ecdd` |
| P9 | Stories | La recherche a reçu les idées du mainteneur (`047a566c`). Aucun générateur livré n’est attesté par ces commits. | Sans plan ouvert | Non |
| P10 | Comparateur de rendu | La recherche distingue la comparaison de rendu du linter (`a02f0d70`, `cdef0eb3`). Aucun comparateur livré n’est attesté. | Sans plan ouvert | Non |
| P17 | Verrou de fusion | La fiche a été revue (`691eaea9`). Cette révision ne prouve aucune activation de protection sur une forge. | Sans plan ouvert | Non |
| P18 | Socle React et TypeScript | La fiche du socle a été revue (`691eaea9`). Le plan conserve deux cases ouvertes. | 2/4 cases, 0/0 sous-cases | Non |
| P19 | Verdict de `ucm check` | Le verdict dépend des fichiers de la demande et accepte une dérogation motivée (`476b28a8`, `ea8f104a`). La CLI lit le périmètre Git et publie le rapport (`5149b380`, `e4ee0adf`). | Archivée, sans plan ouvert | Oui, `cbcc28d3` |
| P20 | Vérificateur de rendu | La recherche précise les vérifications que le linter ne réalise pas (`cdef0eb3`). Aucun vérificateur livré n’est attesté. | Sans plan ouvert | Non |
| P21 | Architecture complète | Le kit porte la référence complète et C82 juge les alias de `brands` et `utility` (`56534e08`, `6d2eefd6`). Architect sait créer ces liens (`3ef39e5c`). | Archivée, sans plan ouvert | Oui, `cbcc28d3` |
| P22 | Pièces internes complètes | Le contrat 15.0 publie les pièces, leurs variantes, leurs occurrences, leurs propriétés exposées et leurs pertes (`4f5d4316`, `d82d9a05`, `2377de9f`). Les lecteurs, la CLI et l’adaptateur les résolvent et les comparent, et l’Exporter signale les nouvelles redondances (`328fbd4d`, `5eb56ba0`, `af78e448`). | 72/85 cases, 45/45 sous-cases | Non |
| P23 | Export des tokens | L’Exporter reçoit deux modes, la lecture des collections, la lecture du dépôt, un pied de publication et les couleurs composées (`c5f670d8`, `e3aa980b`, `7da1fa72`, `fb4002c5`, `3ed55a37`). Les diagnostics du composant restent dans le contrat (`3bb586df`). | 25/60 cases, 0/0 sous-cases | Non |
| P25 | Roadmap calculée | L’inventaire calcule les états et les archives des pistes depuis leurs plans (`71488593`). La procédure d’archivage a été ajoutée (`99ade78c`). | Archivée, sans plan ouvert | Oui, `57faf6a6` |
| P26 | Module linter | La piste distingue le module de l’éditeur du travail livré par P6 (`fd5b45df`). Aucun module livré n’est attesté. | Sans plan ouvert | Non |
| P27 | Paramètres partagés | Le kit, les plugins et la CLI partagent les lectures JSON, les chemins, les noms CSS et les seuils (`14662772`, `36e7e52c`, `30e52447`, `ad17a5b2`). La CLI fournit `ucm rapport-github`. Les plugins partagent leur interface sombre (`9ee7d897`, `2c3f1076`). | Archivée, sans plan ouvert | Oui, `7fe554c8` |
| P28 | Palettes d’un DS existant | La recherche et la note de conception ont été livrées (`fa542394`, `a2a0405f`). Le journal consigne la décision de rendre Palettes libre par défaut avec une option UCM (`33d8f441`), sans attester ici sa mise en œuvre. | 2/7 cases, 0/0 sous-cases | Non |
| P29 | Chaîne UCM | La chaîne interactive est calculée depuis le dépôt et intégrée à l’inventaire (`51707604`). Ses textes et ses liens vers la Roadmap ont été validés (`b3772fd1`). | Archivée, sans plan ouvert | Oui, `3cb0ecdd` |
| P30 | Recréation des composants | Le périmètre de la première vague et les noms proposés ont été validés (`2da3a19f`, `85916b22`). Ces décisions ne constituent pas une livraison de tous les composants. | 12/43 cases, 0/44 sous-cases | Non |
| P31 | Construction des composants | L’étude de faisabilité, la mesure de la préparation et les décisions sur les wrappers ont été livrées (`750ecc11`, `f0a2b06a`, `4fbd3409`). Le journal ne prouve pas une construction automatique complète. | 6/14 cases, 0/18 sous-cases | Non |
| P32 | Synchronisation des icônes | Le relevé des icônes employées a été livré (`bc09cff6`, `ab6b6f9b`). Aucun synchroniseur terminé n’est attesté. | 2/9 cases, 0/0 sous-cases | Non |
| P33 | Exporter sans contrôles | Les décisions ont été prises puis intégrées au plan de P23 (`09c50d6a`, `6120148e`). L’Exporter réserve les diagnostics au contrat (`3bb586df`). | 1/1 case, plan propre `PLAN-P33.md` | En cours d’archivage |
| P34 | Sceau de validation | Le kit calcule l’empreinte et le sceau, Architect assemble le contrat et pose la marque, et l’Exporter refuse un sceau invalide en structure UCM (`475d01ab`, `7a768bd4`, `5254f7d1`, `64eb2655`). Le bilan et la marque affichent l’état du sceau (`75301a07`, `1cda97d0`). | 13/16 cases, 0/0 sous-cases | Non |
| P35 | Corpus de composants | La recherche a retenu Material 3 comme corpus candidat (`42bb4eab`, `24a5b269`). Aucun corpus intégré n’est attesté. | Sans plan ouvert | Non |
| P36 | Fiabilisation d’Architect | Les corrections traitent les alias intermédiaires, les noms groupés, les variables distantes, les réglages sans effet et les couleurs composées (`22481fdc`, `692fad32`, `ba97eb04`, `6fc3233a`). Le sujet est archivé (`aa2ebf5e`). | Archivée, sans plan ouvert | Oui, `797cfd49` |
| P37 | Nommage des calques | C89, C90 et C91 signalent les noms Figma par défaut, les textes à renommer et les noms incohérents entre variantes (`c5d7d54c`, `c335cf5c`). Architect écrit les noms proposés et ceux de la préparation (`b2573101`, `1204b3df`). | 15/15 cases, 5/5 sous-cases | Non |
| P38 | Couleur d’icône héritée | C92 signale une icône posée qui conserve la couleur de son composant (`329cf3b4`). Architect conserve les peintures nécessaires au jugement et affiche la carte (`0a80d1aa`). | 9/9 cases, 2/2 sous-cases | Non |
| P39 | Tokens de taille | Un token de taille de composant peut finir par son cran, et `base` se lit Medium (`d3128965`). Les rôles d’axe et les alias de layout reconnaissent cette longueur (`5e179d7a`). | 12/12 cases, 2/2 sous-cases | Non |
| P40 | Constats du composant | Les trois lecteurs du contraste partagent le seuil de `GARANTIES` (`dd560a3c`). C93 retire les liaisons sans effet et C86 lit les épaisseurs par côté (`1b44b3f6`, `fd2993cc`). | 13/13 cases, 2/2 sous-cases | Non |
| P41 | Couleurs des pièces internes | Architect retrouve les hôtes d’une pièce analysée seule et juge les couleurs et les contrastes dans leur contexte (`5b9ba81f`, `d7f4a60b`, `a7847ee0`). C87 signale une couleur brute que l’hôte ne remplace pas et C92 propose le token de l’hôte (`3b7c6fd2`, `bb5deb5e`). | 19/19 cases, 2/2 sous-cases | Non |
| P42 | Langage des mentions | Le kit porte le modèle des mentions et le socle leur rendu (`c6e24657`, `722535af`). Les trois plugins l’emploient pour citer les objets de leurs cartes (`1828e773`, `a2e4f4b7`, `c3834127`). | 11/11 cases, 0/0 sous-cases | Non |
| P43 | Lisibilité des constats | Le kit porte le modèle et les phrases des cartes, et le socle leur rendu commun (`73b50284`, `d2b3bd8d`, `bd0f5c00`). Les trois plugins migrent leurs cartes et une page générée montre les formes par code et genre (`a15b2581`, `bc4454f1`, `c2dde6f6`, `986c9b32`). | 17/22 cases, 0/0 sous-cases | Non |

## Écarts de la page, par section

Chaque ligne donne la ligne du gabarit, la livraison qui la contredit et le fait à écrire. Les parties calculées de chaque section sont déjà à jour à chaque `npm run vues`.

### Section 1. Le concept UCM

Les versions des paquets, la version du contrat et les nombres de la référence sont injectés depuis `versions()` et le référentiel. Le nombre et la version des contrats de recette sont lus par `contratsDeRecette()`. Ces lectures actualisent les nombres à la génération, sans réécrire les phrases.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E1.01 — `docs/inventaire/gabarit.html:40` | L’introduction réduit la description aux props, variantes et tokens de l’hôte. | P22, `2377de9f`, `4f5d4316` | Ajouter que le contrat 15.0 décrit aussi les pièces internes, leurs variantes et leurs occurrences. |
| E1.02 — `docs/inventaire/gabarit.html:43` | Le flux passe du dessin à la publication sans montrer la validation. | P34, `5254f7d1`, `64eb2655` | En structure UCM, faire apparaître l’analyse d’Architect et le sceau valide avant l’export du composant. |

### Section 2. Les outils

Les logos, les états des fiches, le nombre de nuances, les sections du panneau, les seuils d’accessibilité, les commandes CLI et les versions sont injectés. Les rôles, les limites et les tableaux d’actions sont écrits à la main.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E2.01 — `docs/inventaire/gabarit.html:93` | La ligne Gestion ne décrit que la reprise et la synchronisation. | `eb193230`, `ee6a1574`, `38e395a3` | Décrire la palette ouverte et l’encart des couleurs à mettre à jour. Le bouton « Tout mettre à jour » a été retiré. |
| E2.02 — `docs/inventaire/gabarit.html:105` | La liste des écritures d’Architect omet le nom des calques et le sceau. | P37, `b2573101`, P34, `5254f7d1` | Ajouter le renommage des calques et la pose du sceau de validation en structure UCM. |
| E2.03 — `docs/inventaire/gabarit.html:112` | La description de l’analyse n’explique pas le jugement d’une pièce analysée seule. | P41, `d7f4a60b`, `a7847ee0` | Préciser qu’Architect retrouve les hôtes et juge les couleurs et les contrastes dans leur contexte. |
| E2.04 — `docs/inventaire/gabarit.html:127` | La sélection est présentée comme l’unique choix entre composant et variables. | P23, `c5f670d8`, `09084bd4`, `a2c6be1c` | Présenter les modes Composant et Tokens et l’analyse du composant à la sélection. |
| E2.05 — `docs/inventaire/gabarit.html:133` | Le geste de création des règles paraît limité au composant sélectionné. | P22, `262c9364`, `485e6eae` | Indiquer que le geste peut aussi créer les blocs manquants des composants internes à choix. |
| E2.06 — `docs/inventaire/gabarit.html:134` | Le contrôle avant publication ne décrit plus la répartition des contrôles. | P23, `3bb586df`, `43a92692` | Distinguer les constats du dépôt affichés par l’Exporter et les diagnostics du composant réservés au contrat. |
| E2.07 — `docs/inventaire/gabarit.html:131` | La liste des fonctions ne présente aucune condition liée au sceau. | P34, `64eb2655`, `babe9b7e` | Ajouter le sceau dans le pied du mode Composant et le refus d’un composant sans sceau valide en structure UCM. |
| E2.08 — `docs/inventaire/gabarit.html:163` | La lecture de l’adaptateur ne dit rien des pièces internes. | P22, `328fbd4d`, `5eb56ba0` | Décrire la comparaison des props des pièces déclarées dans le code et la génération de leurs types. |
| E2.09 — `docs/inventaire/gabarit.html:169` | Le titre « Huit écarts, tous en avertissement » ne dit pas ce que la CI bloque. | P19, `476b28a8`, `5149b380` | Préciser que le verdict dépend du périmètre de la demande et des dérogations. Un écart de parité peut bloquer une demande qui touche le code. |

### Section 3. La chaîne UCM

`piecesDeLaChaine()` injecte les données de `donneesDeLaChaine()`, les logos et les liens vers les fiches des produits (`docs/inventaire/generer-inventaire.ts:535`). Les états viennent des calculs de la chaîne. Les descriptions des briques restent une source écrite, dont les fichiers ne font pas partie des lectures autorisées.

Aucun écart démontré dans le texte manuel de cette section. P29 est déjà livré et archivé. Le contenu détaillé des cartes de la chaîne n’a pas été relu, car il dépend d’autres fichiers que ceux autorisés.

### Section 4. L’architecture des variables Figma

Le panneau, les nombres de collections et de crans, les couleurs des palettes, les lignes de garanties, les familles, les registres et les seuils de faute sont calculés. Le schéma, la grammaire et plusieurs listes de termes sont écrits à la main.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E4.01 — `docs/inventaire/gabarit.html:220` | La présentation des variables ne décrit aucune couleur composée. | P36, `6fc3233a`, P23, `01d988f7`, `3ed55a37` | Ajouter la lecture d’une couleur avec opacité et son export en couleur finale avec référence et opacité dans `com.ucm.aliasOpacity`. |
| E4.02 — `docs/inventaire/gabarit.html:315` | Le contraste du composant est présenté seulement comme un choix AA ou AAA. | P40, `dd560a3c` | Préciser que le seuil d’une paire du thème est lu dans `GARANTIES` par C49, la garde des propositions et `ucm check`. |
| E4.03 — `docs/inventaire/gabarit.html:342` | La grammaire de layout ne montre pas les chemins à suffixe `-weight`. | P40, `fd2993cc` | Donner l’exemple `stroke/outline-weight` et expliquer la lecture de l’ancien nom par C86. |
| E4.04 — `docs/inventaire/gabarit.html:345` | La forme de taille exige une propriété finale et omet le token qui finit par son cran. | P39, `d3128965`, `5e179d7a` | Ajouter la forme `Composant/Size/<cran>` et sa lecture comme longueur. Mentionner que `base` se lit Medium. |

### Section 5. Le contrat

Le chemin et les compteurs du Button viennent de la fixture 14.0 (`docs/inventaire/releves.ts:460`). Les versions du contrat et des tokens, les fenêtres lues et les versions npm sont injectées. Le JSON illustré et le tableau « Tous les champs » sont écrits à la main.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E5.01 — `docs/inventaire/gabarit.html:453` | Le tableau annoncé comme exhaustif omet les pièces internes. | P22, `4f5d4316`, `2377de9f` | Ajouter `pieces` et la description complète des variantes et des propriétés de chaque pièce. |
| E5.02 — `docs/inventaire/gabarit.html:458` | La ligne des variantes ne décrit ni les renvois de pièce ni leur résolution. | P22, `f996ab4d`, `be301e49` | Expliquer le renvoi d’une occurrence vers une variante de pièce et la résolution de sa vue effective. |
| E5.03 — `docs/inventaire/gabarit.html:457` | La ligne des props omet l’exposition sur plusieurs niveaux. | P22, `a46dd3e7`, `d82d9a05` | Décrire les propriétés exposées et leur source à travers les pièces imbriquées. |
| E5.04 — `docs/inventaire/gabarit.html:463` | La ligne `samples` ne dit rien des échantillons des pièces et des occurrences. | P22, `b596c988`, `8dfab745`, `0374c225` | Ajouter les échantillons des occurrences et leur adresse dans la vue concernée. Leur contenu reste indicatif. |
| E5.05 — `docs/inventaire/gabarit.html:464` | La formule « toute valeur » laisse croire que tous les champs sont des références de token. | P22, `f4109206`, `73062058`, et listes `linter:champs-publies` déjà injectées en section 6 | Limiter cette affirmation aux valeurs que le format publie en référence. Renvoyer aux champs publiés en clair et aux champs sans famille de tokens. |
| E5.06 — `docs/inventaire/gabarit.html:472` | La composition sans copie ne distingue pas dépendance et pièce interne. | P22, `4f5d4316`, `5fb2b61f` | Préciser qu’une dépendance cite son contrat et qu’une pièce interne est décrite dans le contrat de l’hôte. |
| E5.07 — `docs/inventaire/gabarit.html:475` | La couverture portable ne présente que la perte globale. | P22, `f6f06b75`, `a6450949`, `28fffc3c` | Décrire les pertes de l’hôte, des pièces et des occurrences, dont les propriétés 3D, temporelles, de prototype et les effets non représentés. |
| E5.08 — `docs/inventaire/gabarit.html:482` | La carte annonce quatre sortes d’imbriqué et élit un wrapper par ses dimensions. | P22, `5fb2b61f`, `packages/kit/CHANGELOG.md:120` | Présenter les dépendances, les pièces internes et les détails. Le préfixe de pièce est prioritaire et les dimensions n’en changent pas la sorte. |
| E5.09 — `docs/inventaire/gabarit.html:483` | La carte des icônes omet la correction d’une couleur héritée du composant Icon. | P38, `329cf3b4`, P41, `bb5deb5e` | Présenter C92 et la proposition du token de l’hôte pour la variante concernée. |
| E5.10 — `docs/inventaire/gabarit.html:488` | La liste des absences cite encore le mode fixé sur un calque. | P22, `4c67d37d`, `a532c600` | Retirer cette absence et expliquer la lecture des modes forcés des variantes. |
| E5.11 — `docs/inventaire/gabarit.html:502` | L’historique des formats s’arrête à 14.0. | P22, `2377de9f`, `packages/kit/CHANGELOG.md:49` | Ajouter 15.0 et les pièces internes. Expliquer que les lecteurs acceptent 14.0 et 15.0 et demandent le réexport de 13.0. |

### Section 6. Ce qui est vérifié, et où

Le catalogue des codes, les états et les verdicts de chaque demande, les règles du contrôle du code et leurs listes sont lus depuis le kit. Les phrases des deux exemples de rapport sont extraites du code, mais le gabarit choisit manuellement leur scénario et leur titre. Les blocs de décisions sont injectés depuis leur registre.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E6.01 — `docs/inventaire/gabarit.html:514` | Le résumé des contrôles ne présente pas le nommage des calques. | P37, `c5d7d54c`, `c335cf5c`, `b2573101` | Ajouter C89, C90 et C91 et la correction du nom de calque. |
| E6.02 — `docs/inventaire/gabarit.html:514` | Le résumé ne présente pas le jugement d’une pièce dans son hôte ni la couleur héritée d’une icône. | P38 et P41, `329cf3b4`, `d7f4a60b`, `a7847ee0` | Décrire C87, C88 et C92 et le contraste des variantes de pièces dans le contexte de l’hôte. |
| E6.03 — `docs/inventaire/gabarit.html:514` | Le résumé ne décrit pas le retrait d’une liaison sans effet. | P40, `1b44b3f6`, `779415da` | Ajouter C93 pour les épaisseurs et rayons qui ne dessinent rien. Mentionner les cartes groupées de C80 et C86. |
| E6.04 — `docs/inventaire/gabarit.html:510` | La vérification avant export ne présente pas le sceau. | P34, `475d01ab`, `5254f7d1`, `64eb2655` | Distinguer l’analyse d’Architect, la pose du sceau et sa vérification par l’Exporter en structure UCM. |
| E6.05 — `docs/inventaire/gabarit.html:534` | L’encart conserve un point V-11 « à trancher » et deux rapports présentés comme ancien et futur. | P19, `476b28a8`, `5149b380` | Présenter la règle livrée. Une demande qui modifie le code en écart bloque, sauf dérogation. Garder la protection de branche comme condition séparée. |
| E6.06 — `docs/inventaire/gabarit.html:539` | La légende « Aujourd’hui » reste attachée à un rapport sans blocage et à un bouton Fusionner. | P19, `c62ca28e`, `5149b380` | Utiliser le verdict actuel pour une demande de code. Réserver la comparaison à deux périmètres différents, code et contrat seul. |
| E6.07 — `docs/inventaire/gabarit.html:574` | Le texte présente le linter d’éditeur comme disponible. | P6, `1b4d86be`, `fd5b45df`, et P26 sans plan ouvert | Dire que le kit et la CI disposent du juge commun. Présenter le module de l’éditeur comme le travail de P26. |
| E6.08 — `docs/inventaire/gabarit.html:531` | La présentation du rapport omet les limites de comparaison des pièces. | P22, `ebfb8037`, `packages/kit/CHANGELOG.md:62` | Préciser qu’une pièce non comparée figure dans les limites de lecture de la ligne du composant, sans blocage à elle seule. |

### Section 7. Roadmap

Les lignes, les fiches, les compteurs, les états, les étapes, les attentes et les archives sont calculés depuis le registre et les plans. Une piste dont le plan est achevé passe dans Terminés même sans champ `archive` (`docs/inventaire/releves.ts:1267`). Le classement de P37 à P42 n’est donc pas un défaut du gabarit.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E7.01 — `docs/inventaire/gabarit.html:628` | L’introduction appelle toutes les pistes « à venir », alors que plusieurs sont déjà en cours et d’autres terminées. | P25, `71488593`, étapes visibles par `4dcf49c9` et `af1915f3` | Présenter les pistes à suivre et le pli Terminés. Indiquer que les cases décrivent les lots livrés et les travaux restants. |

### Section 8. Expliquer UCM à des développeurs

Les nombres, les versions et le libellé de l’état en retard sur les tokens sont injectés. Les réponses et les définitions du glossaire sont écrites à la main.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E8.01 — `docs/inventaire/gabarit.html:652` | La réponse annonce encore que P3 doit figer l’API des modules. | P3 et P4, `869bd60f`, `736e0dd9` | Dire que les modules importent `@ucm-kit/core/modules` et renvoyer à `docs/guides/MODULES.md`. |
| E8.02 — `docs/inventaire/gabarit.html:680` | Le glossaire annonce quatre sortes d’imbriqué. | P22, `5fb2b61f`, `packages/kit/CHANGELOG.md:120` | Aligner la définition sur les dépendances, les pièces internes et les détails. |
| E8.03 — `docs/inventaire/gabarit.html:666` | La définition du contrat ne présente pas ses pièces internes. | P22, `4f5d4316`, `2377de9f` | Ajouter les pièces, leurs variantes et leurs occurrences au contenu du contrat 15.0. |
| E8.04 — `docs/inventaire/gabarit.html:709` | La définition du verdict cite encore le contrôle avant publication de l’Exporter. | P23, `3bb586df`, P34, `64eb2655` | Distinguer le verdict de Palettes, les constats du dépôt, la validité du sceau et le verdict de la demande calculé par `ucm check`. |
| E8.05 — `docs/inventaire/gabarit.html:655` | Le glossaire ne définit pas le sceau, malgré son rôle dans la publication. | P34, `475d01ab`, `babe9b7e` | Ajouter le sceau de validation et l’empreinte du contrat, avec le périmètre structure UCM. |

### Section 9. Annexes

Les signes, les alertes, les signaux, les icônes de la fixture, les références, les listes d’outillage, les nombres d’exports et de tests sont injectés. Les introductions des plis et la table « Autres éléments » restent écrites à la main, y compris plusieurs phrases du générateur.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E9.01 — `docs/inventaire/gabarit.html:725` | L’introduction dit encore que P3 doit figer les points d’entrée. | P3 et P4, `869bd60f`, `736e0dd9` | Distinguer la prise `./modules` déjà promise aux modules des portes internes aux outils UCM. |
| E9.02 — `docs/inventaire/gabarit.html:761` | La liste des vues générées omet le catalogue des constats. | P43, `986c9b32` | Ajouter `CONSTATS-UCM.html`, avec une carte par code et genre et le rendu commun du socle. |
| E9.03 — `docs/inventaire/gabarit.html:766` | La description des bancs omet les pièces internes et la confrontation aux constats. | P22, `086f0ecc`, `4384e09b`, `7220ce62` | Ajouter les familles à pièces internes, les assemblages des laboratoires et la confrontation des mutations aux constats du dessin. |
| E9.04 — `docs/inventaire/gabarit.html:723` | Les annexes montrent les signes et les alertes sans présenter le modèle commun des cartes et des mentions. | P42, `c6e24657`, `722535af`, P43, `73b50284`, `bd0f5c00` | Ajouter une entrée sur les objets des mentions portés par le kit et sur le rendu des cartes porté par le socle. Renvoyer au catalogue des constats. |

## Questions au mainteneur

| Question | Recommandation |
|---|---|
| Q1. Le panneau des variables montre-t-il les valeurs de la référence du kit ? | Oui. `primitives` montre les dimensions et les réglages de police de `ECHELLES_DE_REFERENCE` avec leur valeur ; `layout` et `typography` montrent chaque variable, l’alias qu’elle vise et sa valeur résolue ; `brands` et `utility` montrent les variables de `variablesAttendues`. Les couleurs restent celles des palettes de démonstration, signalées comme telles. |
| Q2. Quel exemple de contrat montrer en section 5 ? | Garder le Button 14.0 de la recette, avec son numéro, jusqu’au réexport de la recette de P22 (case 11.4), puis passer au contrat 15.0. Les lignes du tableau des champs décrivent déjà 15.0. |
| Q3. Les pistes P37 à P42, dont le plan est achevé, s’archivent-elles maintenant ? | Oui, une par une avec la skill `archiver-un-sujet`. La Roadmap les range déjà dans Terminés ; l’archivage retire leurs documents de l’arbre. |
| Q4. `npm run agents:diff` nomme-t-il les sections du gabarit à relire ? | Oui. Une table section → sources dans `docs/inventaire/sources.json` dit quelle section décrit quel code ; la skill `archiver-un-sujet` relit ces sections avant d’archiver. Sans elle, le texte dérivera de nouveau à la prochaine piste. |

## Décisions du mainteneur

1. Q1 : le panneau des variables montre les valeurs de la référence du kit, selon la recommandation.
2. Q2 : la section 5 garde le Button 14.0 de la recette jusqu’au réexport de P22.
3. Q3 : P37 à P42 s’archivent, une piste par commit, chaque suppression confirmée par le mainteneur.
4. Q4 : `npm run agents:diff` nomme les sections du gabarit à relire, et la skill `archiver-un-sujet` les fait relire.

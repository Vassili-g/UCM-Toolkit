# Inventaire à jour

## Résultat

La page `INVENTAIRE-UCM.html` calcule ses nombres, ses versions, ses états de piste et ses catalogues depuis le code, mais le texte écrit à la main dans `docs/inventaire/gabarit.html` ne suit pas les livraisons. Codex a relevé 44 écarts entre ce texte et les commits depuis le 18 novembre : 2 en section 1, 9 en section 2, 4 en section 4, 11 en section 5, 8 en section 6, 1 en section 7, 5 en section 8, 4 en section 9. La section 3, la chaîne, n’en a aucun.

Le panneau des variables (section 4) contredit aussi le kit. Il affiche « aucune valeur » pour `layout`, `typography` et les dimensions de `primitives`, et `docs/inventaire/page.js` écrit « Le kit ne définit aucune valeur de référence pour cette collection ».

## Pourquoi le panneau n’affiche pas les valeurs du kit

Le panneau date de la génération de la page (lot G1 de `Evolutions globales/PLAN-INVENTAIRE.md`, `5df9c3ba`). Le kit ne portait alors que les noms des familles et des registres. P21 a ajouté `packages/kit/src/referentiel/reference.ts` (`ae75122b`) : `ECHELLES_DE_REFERENCE` porte 61 valeurs hors couleur de `primitives`, 31 variables de `layout` et 60 de `typography`, `variablesAttendues` les variables de `brands`, `utility` et `theme`, et `CIBLES_DE_L_ELEVATION` les cibles d’élévation.

La page n’a pas suivi, pour deux raisons. `docs/inventaire/couverture.ts` exclut ces quatre noms avec le motif « la page montre déjà les collections et le thème », donc `tests/inventaire.test.ts` n’exige pas leur affichage. Le texte « aucune valeur » est écrit en dur dans `page.js` (lignes 47 à 49 et 162 à 188), sans lecture du kit.

Les couleurs de `primitives` restent celles du moteur pour les six palettes de démonstration : le kit n’impose aucune couleur, Palettes les écrit pour chaque design system.

## Livré depuis le 18 novembre, par piste

Les états viennent de `npm run piste` au 9 décembre. Un plan achevé ne prouve pas une recette dans Figma. Les anciens identifiants P2 à P5, P7, P12, P14 et P15 sont retirés du registre ; leur travail est livré dans les pistes qui les ont remplacés.

| Piste | Titre court | Livré dans la période | État rendu par la commande piste | Archivée |
|---|---|---|---|---|
| P1 | Contrats de production | La fiche a été revue, sans preuve de nouveaux exports dans les lectures autorisées (`7f90217c`). | Sans plan ouvert | Non |
| P6 | Préparation du linter | Le kit expose `preparerControle`, la CLI juge les usages du code et l’adaptateur fournit leur lecture (`371b1eb7`, `effe0494`). Le module destiné à l’éditeur reste P26. | Archivée, sans plan ouvert | Oui, `344245d8` |
| P9 | Stories | La recherche a reçu les idées du mainteneur (`b76c8256`). Aucun générateur livré n’est attesté par ces commits. | Sans plan ouvert | Non |
| P10 | Comparateur de rendu | La recherche distingue la comparaison de rendu du linter (`81dc997f`, `32c85b96`). Aucun comparateur livré n’est attesté. | Sans plan ouvert | Non |
| P17 | Verrou de fusion | La fiche a été revue (`7f90217c`). Cette révision ne prouve aucune activation de protection sur une forge. | Sans plan ouvert | Non |
| P18 | Socle React et TypeScript | La fiche du socle a été revue (`7f90217c`). Le plan conserve deux cases ouvertes. | 2/4 cases, 0/0 sous-cases | Non |
| P19 | Verdict de `ucm check` | Le verdict dépend des fichiers de la demande et accepte une dérogation motivée (`bd04e26a`, `35dcbe19`). La CLI lit le périmètre Git et publie le rapport (`54810f28`, `29924f65`). | Archivée, sans plan ouvert | Oui, `effe0494` |
| P20 | Vérificateur de rendu | La recherche précise les vérifications que le linter ne réalise pas (`32c85b96`). Aucun vérificateur livré n’est attesté. | Sans plan ouvert | Non |
| P21 | Architecture complète | Le kit porte la référence complète et C82 juge les alias de `brands` et `utility` (`ae75122b`, `d641fc43`). Architect sait créer ces liens (`f2d9edda`). | Archivée, sans plan ouvert | Oui, `effe0494` |
| P22 | Pièces internes complètes | Le contrat 15.0 publie les pièces, leurs variantes, leurs occurrences, leurs propriétés exposées et leurs pertes (`25ba0f7c`, `a0d4f4fe`, `1c0d0abf`). Les lecteurs, la CLI et l’adaptateur les résolvent et les comparent, et l’Exporter signale les nouvelles redondances (`31507f52`, `9c7857b1`, `55055e9f`). | 72/85 cases, 45/45 sous-cases | Non |
| P23 | Export des tokens | L’Exporter reçoit deux modes, la lecture des collections, la lecture du dépôt, un pied de publication et les couleurs composées (`bf4a24ec`, `331ad4e4`, `7aad81b4`, `e529b15d`, `6c09b11d`). Les diagnostics du composant restent dans le contrat (`3452b5b8`). | 25/60 cases, 0/0 sous-cases | Non |
| P25 | Roadmap calculée | L’inventaire calcule les états et les archives des pistes depuis leurs plans (`13b128b9`). La procédure d’archivage a été ajoutée (`7b714295`). | Archivée, sans plan ouvert | Oui, `4e7e00ed` |
| P26 | Module linter | La piste distingue le module de l’éditeur du travail livré par P6 (`cdc463cf`). Aucun module livré n’est attesté. | Sans plan ouvert | Non |
| P27 | Paramètres partagés | Le kit, les plugins et la CLI partagent les lectures JSON, les chemins, les noms CSS et les seuils (`1e99663f`, `2e4b8b56`, `91bfdf13`, `3b0d5d3c`). La CLI fournit `ucm rapport-github`. Les plugins partagent leur interface sombre (`8746610b`, `df370fa5`). | Archivée, sans plan ouvert | Oui, `05258ab0` |
| P28 | Palettes d’un DS existant | La recherche et la note de conception ont été livrées (`889c3915`, `d69a3707`). Le journal consigne la décision de rendre Palettes libre par défaut avec une option UCM (`ad40e197`), sans attester ici sa mise en œuvre. | 2/7 cases, 0/0 sous-cases | Non |
| P29 | Chaîne UCM | La chaîne interactive est calculée depuis le dépôt et intégrée à l’inventaire (`b3604f29`). Ses textes et ses liens vers la Roadmap ont été validés (`421df09d`). | Archivée, sans plan ouvert | Oui, `344245d8` |
| P30 | Recréation des composants | Le périmètre de la première vague et les noms proposés ont été validés (`c2a8028e`, `ce5e57f7`). Ces décisions ne constituent pas une livraison de tous les composants. | 12/43 cases, 0/44 sous-cases | Non |
| P31 | Construction des composants | L’étude de faisabilité, la mesure de la préparation et les décisions sur les wrappers ont été livrées (`8ee93f66`, `382caf7b`, `ff8ec4db`). Le journal ne prouve pas une construction automatique complète. | 6/14 cases, 0/18 sous-cases | Non |
| P32 | Synchronisation des icônes | Le relevé des icônes employées a été livré (`961b248f`, `ad0656df`). Aucun synchroniseur terminé n’est attesté. | 2/9 cases, 0/0 sous-cases | Non |
| P33 | Exporter sans contrôles | Les décisions ont été prises puis intégrées au plan de P23 (`e588570b`, `10cb050d`). L’Exporter réserve les diagnostics au contrat (`3452b5b8`). | 1/1 case, plan propre `PLAN-P33.md` | En cours d’archivage |
| P34 | Sceau de validation | Le kit calcule l’empreinte et le sceau, Architect assemble le contrat et pose la marque, et l’Exporter refuse un sceau invalide en structure UCM (`2024978d`, `eb6314e9`, `edfd2a2b`, `dd1881d1`). Le bilan et la marque affichent l’état du sceau (`6ac3caa3`, `db119a33`). | 13/16 cases, 0/0 sous-cases | Non |
| P35 | Corpus de composants | La recherche a retenu Material 3 comme corpus candidat (`c6f01f8b`, `86930d27`). Aucun corpus intégré n’est attesté. | Sans plan ouvert | Non |
| P36 | Fiabilisation d’Architect | Les corrections traitent les alias intermédiaires, les noms groupés, les variables distantes, les réglages sans effet et les couleurs composées (`32ad7866`, `19bf30e3`, `6381e0d8`, `6c9244c8`). Le sujet est archivé (`580524b7`). | Archivée, sans plan ouvert | Oui, `748dd836` |
| P37 | Nommage des calques | C89, C90 et C91 signalent les noms Figma par défaut, les textes à renommer et les noms incohérents entre variantes (`fa244394`, `a4544871`). Architect écrit les noms proposés et ceux de la préparation (`e580f220`, `b8b18b2d`). | 15/15 cases, 5/5 sous-cases | Non |
| P38 | Couleur d’icône héritée | C92 signale une icône posée qui conserve la couleur de son composant (`d5b860ba`). Architect conserve les peintures nécessaires au jugement et affiche la carte (`c1d77390`). | 9/9 cases, 2/2 sous-cases | Non |
| P39 | Tokens de taille | Un token de taille de composant peut finir par son cran, et `base` se lit Medium (`6487a324`). Les rôles d’axe et les alias de layout reconnaissent cette longueur (`b8f0f1bd`). | 12/12 cases, 2/2 sous-cases | Non |
| P40 | Constats du composant | Les trois lecteurs du contraste partagent le seuil de `GARANTIES` (`2ac761f8`). C93 retire les liaisons sans effet et C86 lit les épaisseurs par côté (`7fb0e423`, `b0deeeda`). | 13/13 cases, 2/2 sous-cases | Non |
| P41 | Couleurs des pièces internes | Architect retrouve les hôtes d’une pièce analysée seule et juge les couleurs et les contrastes dans leur contexte (`dd7e5048`, `d019245d`, `759469fe`). C87 signale une couleur brute que l’hôte ne remplace pas et C92 propose le token de l’hôte (`d66822cf`, `815aed36`). | 19/19 cases, 2/2 sous-cases | Non |
| P42 | Langage des mentions | Le kit porte le modèle des mentions et le socle leur rendu (`cdf7899c`, `caf52f63`). Les trois plugins l’emploient pour citer les objets de leurs cartes (`e74dd2fa`, `bc680e3c`, `b0d4bff7`). | 11/11 cases, 0/0 sous-cases | Non |
| P43 | Lisibilité des constats | Le kit porte le modèle et les phrases des cartes, et le socle leur rendu commun (`03b6eafe`, `27b4f11b`, `24dc2d9d`). Les trois plugins migrent leurs cartes et une page générée montre les formes par code et genre (`8940b38f`, `a5be8807`, `46778d0c`, `41ba3210`). | 17/22 cases, 0/0 sous-cases | Non |

## Écarts de la page, par section

Chaque ligne donne la ligne du gabarit, la livraison qui la contredit et le fait à écrire. Les parties calculées de chaque section sont déjà à jour à chaque `npm run vues`.

### Section 1. Le concept UCM

Les versions des paquets, la version du contrat et les nombres de la référence sont injectés depuis `versions()` et le référentiel. Le nombre et la version des contrats de recette sont lus par `contratsDeRecette()`. Ces lectures actualisent les nombres à la génération, sans réécrire les phrases.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E1.01 — `docs/inventaire/gabarit.html:40` | L’introduction réduit la description aux props, variantes et tokens de l’hôte. | P22, `1c0d0abf`, `25ba0f7c` | Ajouter que le contrat 15.0 décrit aussi les pièces internes, leurs variantes et leurs occurrences. |
| E1.02 — `docs/inventaire/gabarit.html:43` | Le flux passe du dessin à la publication sans montrer la validation. | P34, `edfd2a2b`, `dd1881d1` | En structure UCM, faire apparaître l’analyse d’Architect et le sceau valide avant l’export du composant. |

### Section 2. Les outils

Les logos, les états des fiches, le nombre de nuances, les sections du panneau, les seuils d’accessibilité, les commandes CLI et les versions sont injectés. Les rôles, les limites et les tableaux d’actions sont écrits à la main.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E2.01 — `docs/inventaire/gabarit.html:93` | La ligne Gestion ne décrit que la reprise et la synchronisation. | `73ebf497`, `2439abfc`, `95a24c3b` | Décrire la palette ouverte et l’encart des couleurs à mettre à jour. Le bouton « Tout mettre à jour » a été retiré. |
| E2.02 — `docs/inventaire/gabarit.html:105` | La liste des écritures d’Architect omet le nom des calques et le sceau. | P37, `e580f220`, P34, `edfd2a2b` | Ajouter le renommage des calques et la pose du sceau de validation en structure UCM. |
| E2.03 — `docs/inventaire/gabarit.html:112` | La description de l’analyse n’explique pas le jugement d’une pièce analysée seule. | P41, `d019245d`, `759469fe` | Préciser qu’Architect retrouve les hôtes et juge les couleurs et les contrastes dans leur contexte. |
| E2.04 — `docs/inventaire/gabarit.html:127` | La sélection est présentée comme l’unique choix entre composant et variables. | P23, `bf4a24ec`, `4298d714`, `81f0f58e` | Présenter les modes Composant et Tokens et l’analyse du composant à la sélection. |
| E2.05 — `docs/inventaire/gabarit.html:133` | Le geste de création des règles paraît limité au composant sélectionné. | P22, `f6656417`, `7daa2c86` | Indiquer que le geste peut aussi créer les blocs manquants des composants internes à choix. |
| E2.06 — `docs/inventaire/gabarit.html:134` | Le contrôle avant publication ne décrit plus la répartition des contrôles. | P23, `3452b5b8`, `5ff93ae4` | Distinguer les constats du dépôt affichés par l’Exporter et les diagnostics du composant réservés au contrat. |
| E2.07 — `docs/inventaire/gabarit.html:131` | La liste des fonctions ne présente aucune condition liée au sceau. | P34, `dd1881d1`, `112eb812` | Ajouter le sceau dans le pied du mode Composant et le refus d’un composant sans sceau valide en structure UCM. |
| E2.08 — `docs/inventaire/gabarit.html:163` | La lecture de l’adaptateur ne dit rien des pièces internes. | P22, `31507f52`, `9c7857b1` | Décrire la comparaison des props des pièces déclarées dans le code et la génération de leurs types. |
| E2.09 — `docs/inventaire/gabarit.html:169` | Le titre « Huit écarts, tous en avertissement » ne dit pas ce que la CI bloque. | P19, `bd04e26a`, `54810f28` | Préciser que le verdict dépend du périmètre de la demande et des dérogations. Un écart de parité peut bloquer une demande qui touche le code. |

### Section 3. La chaîne UCM

`piecesDeLaChaine()` injecte les données de `donneesDeLaChaine()`, les logos et les liens vers les fiches des produits (`docs/inventaire/generer-inventaire.ts:535`). Les états viennent des calculs de la chaîne. Les descriptions des briques restent une source écrite, dont les fichiers ne font pas partie des lectures autorisées.

Aucun écart démontré dans le texte manuel de cette section. P29 est déjà livré et archivé. Le contenu détaillé des cartes de la chaîne n’a pas été relu, car il dépend d’autres fichiers que ceux autorisés.

### Section 4. L’architecture des variables Figma

Le panneau, les nombres de collections et de crans, les couleurs des palettes, les lignes de garanties, les familles, les registres et les seuils de faute sont calculés. Le schéma, la grammaire et plusieurs listes de termes sont écrits à la main.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E4.01 — `docs/inventaire/gabarit.html:220` | La présentation des variables ne décrit aucune couleur composée. | P36, `6c9244c8`, P23, `a44a0342`, `6c09b11d` | Ajouter la lecture d’une couleur avec opacité et son export en couleur finale avec référence et opacité dans `com.ucm.aliasOpacity`. |
| E4.02 — `docs/inventaire/gabarit.html:315` | Le contraste du composant est présenté seulement comme un choix AA ou AAA. | P40, `2ac761f8` | Préciser que le seuil d’une paire du thème est lu dans `GARANTIES` par C49, la garde des propositions et `ucm check`. |
| E4.03 — `docs/inventaire/gabarit.html:342` | La grammaire de layout ne montre pas les chemins à suffixe `-weight`. | P40, `b0deeeda` | Donner l’exemple `stroke/outline-weight` et expliquer la lecture de l’ancien nom par C86. |
| E4.04 — `docs/inventaire/gabarit.html:345` | La forme de taille exige une propriété finale et omet le token qui finit par son cran. | P39, `6487a324`, `b8f0f1bd` | Ajouter la forme `Composant/Size/<cran>` et sa lecture comme longueur. Mentionner que `base` se lit Medium. |

### Section 5. Le contrat

Le chemin et les compteurs du Button viennent de la fixture 14.0 (`docs/inventaire/releves.ts:460`). Les versions du contrat et des tokens, les fenêtres lues et les versions npm sont injectées. Le JSON illustré et le tableau « Tous les champs » sont écrits à la main.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E5.01 — `docs/inventaire/gabarit.html:453` | Le tableau annoncé comme exhaustif omet les pièces internes. | P22, `25ba0f7c`, `1c0d0abf` | Ajouter `pieces` et la description complète des variantes et des propriétés de chaque pièce. |
| E5.02 — `docs/inventaire/gabarit.html:458` | La ligne des variantes ne décrit ni les renvois de pièce ni leur résolution. | P22, `5ee03ce9`, `b41eba99` | Expliquer le renvoi d’une occurrence vers une variante de pièce et la résolution de sa vue effective. |
| E5.03 — `docs/inventaire/gabarit.html:457` | La ligne des props omet l’exposition sur plusieurs niveaux. | P22, `45dd0ac3`, `a0d4f4fe` | Décrire les propriétés exposées et leur source à travers les pièces imbriquées. |
| E5.04 — `docs/inventaire/gabarit.html:463` | La ligne `samples` ne dit rien des échantillons des pièces et des occurrences. | P22, `0510750b`, `e1118872`, `6cab5dcb` | Ajouter les échantillons des occurrences et leur adresse dans la vue concernée. Leur contenu reste indicatif. |
| E5.05 — `docs/inventaire/gabarit.html:464` | La formule « toute valeur » laisse croire que tous les champs sont des références de token. | P22, `658da260`, `bec2703b`, et listes `linter:champs-publies` déjà injectées en section 6 | Limiter cette affirmation aux valeurs que le format publie en référence. Renvoyer aux champs publiés en clair et aux champs sans famille de tokens. |
| E5.06 — `docs/inventaire/gabarit.html:472` | La composition sans copie ne distingue pas dépendance et pièce interne. | P22, `25ba0f7c`, `c808c1a0` | Préciser qu’une dépendance cite son contrat et qu’une pièce interne est décrite dans le contrat de l’hôte. |
| E5.07 — `docs/inventaire/gabarit.html:475` | La couverture portable ne présente que la perte globale. | P22, `1ec2232e`, `feb758aa`, `b628b267` | Décrire les pertes de l’hôte, des pièces et des occurrences, dont les propriétés 3D, temporelles, de prototype et les effets non représentés. |
| E5.08 — `docs/inventaire/gabarit.html:482` | La carte annonce quatre sortes d’imbriqué et élit un wrapper par ses dimensions. | P22, `c808c1a0`, `packages/kit/CHANGELOG.md:120` | Présenter les dépendances, les pièces internes et les détails. Le préfixe de pièce est prioritaire et les dimensions n’en changent pas la sorte. |
| E5.09 — `docs/inventaire/gabarit.html:483` | La carte des icônes omet la correction d’une couleur héritée du composant Icon. | P38, `d5b860ba`, P41, `815aed36` | Présenter C92 et la proposition du token de l’hôte pour la variante concernée. |
| E5.10 — `docs/inventaire/gabarit.html:488` | La liste des absences cite encore le mode fixé sur un calque. | P22, `1a169470`, `a7809aec` | Retirer cette absence et expliquer la lecture des modes forcés des variantes. |
| E5.11 — `docs/inventaire/gabarit.html:502` | L’historique des formats s’arrête à 14.0. | P22, `1c0d0abf`, `packages/kit/CHANGELOG.md:49` | Ajouter 15.0 et les pièces internes. Expliquer que les lecteurs acceptent 14.0 et 15.0 et demandent le réexport de 13.0. |

### Section 6. Ce qui est vérifié, et où

Le catalogue des codes, les états et les verdicts de chaque demande, les règles du contrôle du code et leurs listes sont lus depuis le kit. Les phrases des deux exemples de rapport sont extraites du code, mais le gabarit choisit manuellement leur scénario et leur titre. Les blocs de décisions sont injectés depuis leur registre.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E6.01 — `docs/inventaire/gabarit.html:514` | Le résumé des contrôles ne présente pas le nommage des calques. | P37, `fa244394`, `a4544871`, `e580f220` | Ajouter C89, C90 et C91 et la correction du nom de calque. |
| E6.02 — `docs/inventaire/gabarit.html:514` | Le résumé ne présente pas le jugement d’une pièce dans son hôte ni la couleur héritée d’une icône. | P38 et P41, `d5b860ba`, `d019245d`, `759469fe` | Décrire C87, C88 et C92 et le contraste des variantes de pièces dans le contexte de l’hôte. |
| E6.03 — `docs/inventaire/gabarit.html:514` | Le résumé ne décrit pas le retrait d’une liaison sans effet. | P40, `7fb0e423`, `3be281e8` | Ajouter C93 pour les épaisseurs et rayons qui ne dessinent rien. Mentionner les cartes groupées de C80 et C86. |
| E6.04 — `docs/inventaire/gabarit.html:510` | La vérification avant export ne présente pas le sceau. | P34, `2024978d`, `edfd2a2b`, `dd1881d1` | Distinguer l’analyse d’Architect, la pose du sceau et sa vérification par l’Exporter en structure UCM. |
| E6.05 — `docs/inventaire/gabarit.html:534` | L’encart conserve un point V-11 « à trancher » et deux rapports présentés comme ancien et futur. | P19, `bd04e26a`, `54810f28` | Présenter la règle livrée. Une demande qui modifie le code en écart bloque, sauf dérogation. Garder la protection de branche comme condition séparée. |
| E6.06 — `docs/inventaire/gabarit.html:539` | La légende « Aujourd’hui » reste attachée à un rapport sans blocage et à un bouton Fusionner. | P19, `31d34d5d`, `54810f28` | Utiliser le verdict actuel pour une demande de code. Réserver la comparaison à deux périmètres différents, code et contrat seul. |
| E6.07 — `docs/inventaire/gabarit.html:574` | Le texte présente le linter d’éditeur comme disponible. | P6, `371b1eb7`, `cdc463cf`, et P26 sans plan ouvert | Dire que le kit et la CI disposent du juge commun. Présenter le module de l’éditeur comme le travail de P26. |
| E6.08 — `docs/inventaire/gabarit.html:531` | La présentation du rapport omet les limites de comparaison des pièces. | P22, `58370c25`, `packages/kit/CHANGELOG.md:62` | Préciser qu’une pièce non comparée figure dans les limites de lecture de la ligne du composant, sans blocage à elle seule. |

### Section 7. Roadmap

Les lignes, les fiches, les compteurs, les états, les étapes, les attentes et les archives sont calculés depuis le registre et les plans. Une piste dont le plan est achevé passe dans Terminés même sans champ `archive` (`docs/inventaire/releves.ts:1267`). Le classement de P37 à P42 n’est donc pas un défaut du gabarit.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E7.01 — `docs/inventaire/gabarit.html:628` | L’introduction appelle toutes les pistes « à venir », alors que plusieurs sont déjà en cours et d’autres terminées. | P25, `13b128b9`, étapes visibles par `862bcc2f` et `73a1c86a` | Présenter les pistes à suivre et le pli Terminés. Indiquer que les cases décrivent les lots livrés et les travaux restants. |

### Section 8. Expliquer UCM à des développeurs

Les nombres, les versions et le libellé de l’état en retard sur les tokens sont injectés. Les réponses et les définitions du glossaire sont écrites à la main.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E8.01 — `docs/inventaire/gabarit.html:652` | La réponse annonce encore que P3 doit figer l’API des modules. | P3 et P4, `82b12725`, `245da6a5` | Dire que les modules importent `@ucm-kit/core/modules` et renvoyer à `docs/guides/MODULES.md`. |
| E8.02 — `docs/inventaire/gabarit.html:680` | Le glossaire annonce quatre sortes d’imbriqué. | P22, `c808c1a0`, `packages/kit/CHANGELOG.md:120` | Aligner la définition sur les dépendances, les pièces internes et les détails. |
| E8.03 — `docs/inventaire/gabarit.html:666` | La définition du contrat ne présente pas ses pièces internes. | P22, `25ba0f7c`, `1c0d0abf` | Ajouter les pièces, leurs variantes et leurs occurrences au contenu du contrat 15.0. |
| E8.04 — `docs/inventaire/gabarit.html:709` | La définition du verdict cite encore le contrôle avant publication de l’Exporter. | P23, `3452b5b8`, P34, `dd1881d1` | Distinguer le verdict de Palettes, les constats du dépôt, la validité du sceau et le verdict de la demande calculé par `ucm check`. |
| E8.05 — `docs/inventaire/gabarit.html:655` | Le glossaire ne définit pas le sceau, malgré son rôle dans la publication. | P34, `2024978d`, `112eb812` | Ajouter le sceau de validation et l’empreinte du contrat, avec le périmètre structure UCM. |

### Section 9. Annexes

Les signes, les alertes, les signaux, les icônes de la fixture, les références, les listes d’outillage, les nombres d’exports et de tests sont injectés. Les introductions des plis et la table « Autres éléments » restent écrites à la main, y compris plusieurs phrases du générateur.

| Repère | Phrase, tableau ou absence | Livraison | Fait à écrire |
|---|---|---|---|
| E9.01 — `docs/inventaire/gabarit.html:725` | L’introduction dit encore que P3 doit figer les points d’entrée. | P3 et P4, `82b12725`, `245da6a5` | Distinguer la prise `./modules` déjà promise aux modules des portes internes aux outils UCM. |
| E9.02 — `docs/inventaire/gabarit.html:761` | La liste des vues générées omet le catalogue des constats. | P43, `41ba3210` | Ajouter `CONSTATS-UCM.html`, avec une carte par code et genre et le rendu commun du socle. |
| E9.03 — `docs/inventaire/gabarit.html:766` | La description des bancs omet les pièces internes et la confrontation aux constats. | P22, `8cc94811`, `54c1f0a2`, `b18703be` | Ajouter les familles à pièces internes, les assemblages des laboratoires et la confrontation des mutations aux constats du dessin. |
| E9.04 — `docs/inventaire/gabarit.html:723` | Les annexes montrent les signes et les alertes sans présenter le modèle commun des cartes et des mentions. | P42, `cdf7899c`, `caf52f63`, P43, `03b6eafe`, `24dc2d9d` | Ajouter une entrée sur les objets des mentions portés par le kit et sur le rendu des cartes porté par le socle. Renvoyer au catalogue des constats. |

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

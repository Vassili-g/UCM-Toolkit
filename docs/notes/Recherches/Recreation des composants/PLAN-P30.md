# Plan de P30 : recréer en UCM les composants de la bibliothèque existante

Ce plan suit la piste P30 de `docs/notes/Recherches/Evolutions globales/pistes.json`, la [recherche](./RECHERCHE-RECREATION-DES-COMPOSANTS.md) et la [carte du workflow](./CARTE-DU-WORKFLOW.md). Chaque case cochée porte le hash de son commit.

## Règle du plan

- Aucune donnée du client n'entre dans un fichier suivi par Git d'UCM-Toolkit : relevés, planches, cahiers et registre vivent dans `_local/recreation-composants/`.
- Les scripts du relevé, du banc, du contrôle et du registre sont génériques, testés sur des composants inventés, et se suppriment à la fin de la migration des applications.
- Le chantier livre aux développeurs ce qui rend la migration des applications facile ; les développeurs la font.
- Aucun lot de code ne commence avant la case 1.4.
- L'ordre du document est l'ordre d'exécution. Les cases gardent leur numéro d'origine, que d'autres documents citent : l'étape 6 suit donc l'étape 1.
- Les étapes 2, 4 et 5, puis 7 et 8, attendent le bilan du pilote (6.4). Seul le sous-lot 8.1a se fait avant, en 6.7.
- Aucun push, aucune branche et aucune demande de fusion d'un agent dans les dépôts des applications ni dans celui de la bibliothèque existante.

## Étape 1. Cadrage

- [x] 1.0 Dresser la carte du workflow et la critiquer (passes 1 à 3 de la carte). (f5dc5611)
- [x] 1.1 (mainteneur). Trancher les décisions qui bloquent le relevé : fusion de la v1 et de la v2, durée de vie des scripts, forme du relevé. (74ccf4c0)
- [x] 1.2 (mainteneur). Obtenir des développeurs la liste des marques actives. Deux marques. (30f60c0d)
- [x] 1.3 Vérifier dans les dépôts les points « à vérifier » de la carte (passe 4). (0f0b6f51)
- [x] 1.4 Écrire les lots d'implémentation des étapes 2, 4, 5 et 8 et leurs cas de test. (d0fbf132)
- [ ] 1.4b Réviser les sous-lots d'après la [solution révisée](../Construction%20des%20composants/SOLUTION-REVISEE.md) et la section 5 de l'[analyse des pistes](../Construction%20des%20composants/ANALYSE-DES-PISTES.md) : reporter 2.1g et 2.2b à l'étape 8, 2.3b et 2.6c après le pilote, 4.3b au passage en masse ; couper 2.3c et 2.3d ; écrire la description du pilote à la main. Cette révision attend le bilan du pilote, qui dit quels scripts servent. Dépend de : 1.5, 6.4.
  - Révisions de la critique croisée de P30 et P31, une par ligne, avec l'identifiant de la remarque (rapports dans `_local/recreation-composants/critiques/`) et les décisions du mainteneur de la recherche :
    - 2.1c compte un `styled` exporté comme composant, résout `& any` et porte l'origine de chaque ligne, v1, v2, antd ou application (V12, V17, V20).
    - 2.1d lit les fonctions qui rendent un objet de tokens d'Ant Design depuis un état React, les props transitoires et les fonctions de style par appel (O1, V16).
    - 2.1e ne prépare aucun alias de composant par marque : l'échange de rôle propre à une marque est abandonné, et la v3 rend le même rôle dans les deux marques (Q-F).
    - 2.1f lit les conditions de rendu JSX et part du relevé de P32 pour les icônes (V5, V15).
    - 2.1h est coupé (V8).
    - La fiche est une fiche par composant v3, aux lignes d'origines multiples (O3, V17). Les fiches d'Ant Design et d'application viennent de 2.3a et des usages (O5).
    - 2.2 rend les usages en tuples résolus avec les défauts, l'absence d'une prop optionnelle et les appels opaques élargis (O2, Y1, V2, V28).
    - 2.6b chronomètre dix postes, conception et dessin séparés (D2, X17).
    - 4.2 et 4.3 jouent les interactions réelles par élément, sans `parameters.pseudo` (O1, V9), avec des données qui ouvrent chaque branche (Y1). Ils relèvent les variables CSS, le `fill` SVG, les pseudo-éléments, les `svg` internes et les animations avant la stabilité (chemin B de `CODEX-TOUR-2.md`).
    - 5.1a et 5.1b se fondent en un lot. Un script pré-remplit les égalités exactes entre la v1, la v2, Ant Design et les frères d'un même dossier ; le mainteneur tranche le reste dans le registre, avec le défaut v3 de chaque axe sur la même ligne (Q-C). L'écart à la valeur du système se mesure après le choix du rôle, sans proposition par distance (O8).
    - Les valeurs que seul le rendu porte (taille et padding posés par Ant Design, `style` en ligne) ont leur ligne de couverture (V13).
    - 5.2b range la couverture sous une clé unique (propriétaire, emplacement et champ, rôle ou prop, condition), avec le chemin d'occurrence pour une pièce ou une dépendance, pour les états, les valeurs et les icônes, lignes du code et du rendu comprises (V3, V13, Y4, R1). Elle enregistre la correspondance entre l'emplacement source et le slot cible (R1), porte les défauts (Y2) et traduit `:active` selon la fiche (O19).
    - 5.3a compare les tuples, les états par propriétaire, les icônes et le token décidé contre la vue du contrat (V14), sur les sorties de l'Exporter épinglé (O17). `coverage.portable: partial` bloque sauf exclusion décidée (Y3, O14), et un séparateur manquant bloque quand le contour extérieur de même rôle reste (R1).
    - 5.3b se relance à chaque calcul du registre, sans empreinte ni coche (V4, V26).
    - Le texte passe par les styles de texte Figma tokenisés de la library, sans composant Text, et la mise en page reste en utilitaires de code, hors contrat (Q-E).
    - Progress et Tooltip ont leur fiche et leur cahier de composants à part, que l'Alert et le Tag posent (Q-J).
    - 8.1b écrit un fichier de code par composant, à côté du contrat, qui porte l'API sans rendu, les blocs accessibilité, responsive, textes et exports, et les décisions sur les props héritées (O4, O9, V10).
    - 8.1c fait échouer une pièce non comparée (Y5), exige une assertion par test cité (Y9) et un appel sans props (Y2).
    - Un outil écrit les règles `@default` décidées, jamais la main (V18 ; Q-K, tranchée par C8).
    - 8.2a décide le sort d'une prop d'Ant Design héritée une fois par nom de prop, dans la table globale des traductions (V27), avec une exception par composant possible (Q-D).
    - 8.3 garde les codemods ; leur périmètre se décide en 6.4.
    - Les graphiques, les motifs de trait et le cadrage d'une image arrivent après la première vague, et leur piste s'écrit avant le passage en masse. L'API des 24 composants qui n'ont que des comptages d'usage se relève avant la reconstruction en masse (`CODEX-TOUR-4.md`).
- [x] 1.5 (mainteneur). Valider la priorité par l'usage (essai P1 de la solution révisée) : corriger la portée et le rôle dans `_local/recreation-composants/occurrences/PRIORITE.md`, marquer chaque composant de la traîne et chaque page Figma sans composant, et répondre à Q19 à Q21 et Q23 de la recherche de P31. Q24 tombe avec le retrait de l'essai P3. Le score est corrigé (attributs, gabarits, regroupements par page Figma), et les pages Figma sont rattachées au code par preuves. Décisions dans `_local/recreation-composants/DECISIONS-PERIMETRE.md`, correspondances dans `CORRESPONDANCES-FIGMA.md`.
- [x] 1.6 Relever les écrans où chaque composant paraît, par un graphe d'imports depuis les routes des deux applications, et l'ajouter au calcul de la priorité. Script local `occurrences/ecrans.cjs` : la portée de `priorite.cjs` devient mesurée, et `PORTEE_CORRIGEE` la remplace pour un nom.
- [x] 1.7 Proposer le nom v3 de chaque composant retenu, en un seul passage sur toute la vague pour que les noms se tranchent les uns contre les autres (Tag, Chip et Badge ; Modal, Dialog et Popup ; Switch et Toggle). Pour chaque composant, l'agent part de ce que le composant fait vraiment (fiche, usages, correspondance de sa page Figma) et compare les noms de huit design systems publics au moins, avec leurs sources. Il garde le nom actuel quand il vaut le nom du marché, parce qu'un renommage coûte un codemod, et donne le nombre d'appels à renommer. Il respecte l'écriture des mots du référentiel (`packages/kit/src/referentiel/ecriture-des-mots.ts`) et signale toute collision. Sortie : une table dans `_local/recreation-composants/`, avec nom actuel, nom proposé, deux autres noms possibles, sources et appels touchés. Dépend de : 1.5. Agent : `chercheur`. Faite sur 12 design systems, table dans `_local/recreation-composants/NOMS-V3.md`.
- [x] 1.8 (mainteneur). Valider les noms v3. Le nom retenu entre dans la fiche, nomme le composant Figma, ses tokens et son contrat, et donne une règle de renommage du composant et de son import à la table de correspondances de l'étape 8. Dépend de : 1.7. Choix dans la colonne « Retenu » de `NOMS-V3.md` : quatre renommages et une fusion.

## Étape 6. Pilote, en tranche verticale

Le pilote éprouve toute la chaîne sur un seul écran réel : Figma, Architect, Exporter, contrat, code, mesure du rendu (P10 et P20), Storybook (P9), application. Il passe avant le relevé complet et le banc, parce que la chaîne entière n'a jamais servi un écran de production.

Le Button et l'Alert d'UCM-Playground sont des composants de test. Ils éprouvent l'outillage et n'entrent pas dans intencial-library. Le relevé de décembre les confronte aux deux applications : il manque au Button une couleur neutre et le chargement, et à l'Alert le neutre, la progression et un contenu riche. Plusieurs de leurs variantes n'ont aucun usage.

### A. Le périmètre et la chaîne

- [ ] 6.5 Proposer deux ou trois écrans pour le pilote, depuis le relevé de la case 1.6 : peu de composants différents, un Button et une Alert au moins, et l'effort de chaque écran (composants, props et valeurs employés). Conversation principale. Dépend de : 1.6.
- [ ] 6.6 (mainteneur). Choisir l'écran, son application et le développeur qui fusionnera la demande. Tag reste dans le pilote si l'écran l'emploie ; sinon, un composant de l'écran le remplace. Dépend de : 6.5.
- [ ] 6.7 Préparer intencial-library à livrer un composant : le sous-lot 8.1a, fait maintenant et coché du même hash, puis la construction du paquet que l'application installera. La plage de React suit la recommandation de Q61, 18 ou 19, parce que les deux applications sont en React 18.
- [ ] 6.8 (attend P20). Mesurer le rendu d'Icon et du Button de test, dans UCM-Playground : aucun écart sur le code conforme, et chaque défaut posé signalé. P10 et P20 s'écrivent sur ces contrats de test, sans attendre un composant de production.
- [ ] 6.9 Monter le Button de test dans une copie locale de l'application retenue, sans push : feuille des tokens, polices, styles existants d'Ant Design et de styled-components, React 18. Noter chaque conflit. Dépend de : 6.6, 6.7.

### B. Le système

- [ ] 6.0e Régénérer la planche HTML du système dans `_local/recreation-composants/planche-systeme/` sur les tokens actuels : la version de décembre cite encore les anciens noms de collections. Elle montre Button, Input, Select, Tag et Checkbox côte à côte dans leurs tailles, leurs états, leurs styles et les deux marques, avec deux ou trois options par décision encore ouverte (D13, D20). Le kit tranche déjà la grille de 4, les rayons, les 15 styles de texte, les dossiers du thème, l'anneau de 2 + 2 px et les contrastes C49 à C53. Agent.
- [ ] 6.0f (mainteneur). Prendre les décisions de système sur la planche, dix au plus, et les écrire dans `_local/recreation-composants/SYSTEME.md` (section A.2 de `_local/recreation-composants/critiques/PROPOSITION-TOUR-5.md`). Le fichier tient aussi la table des dossiers par style et par état, d'où le mainteneur répond aux questions de la Préparation, l'axe de sélection croisé avec l'état (F2) et la table globale des traductions de props (V27, Q-D). Dépend de : 6.0e.
- [ ] 6.0g (mainteneur). Vérifier dans le fichier des tokens les variables de `layout` et de `typography` et les styles de texte tokenisés, que le dernier export contient déjà, et créer à la main ceux que les décisions de 6.0f demandent en plus (Q-H, Q-E, M7 de la carte). Dépend de : 6.0f.

### C. La façon de créer dans Figma

Aucune durée de création n'est mesurée. Le choix se fait sur un même composant, avant de concevoir les autres. Le script local, le connecteur Figma de Claude et le dessin à la main restent possibles jusqu'à la case 6.11.

- [ ] 6.10 Écrire la description d'un petit composant du pilote (axes, propriétés, layers, tokens par état) et un script fixe qui le crée dans Figma depuis cette description, variantes et liaisons comprises. Le script se teste hors de Figma sur des doubles, vit dans `_local/`, et peut s'exécuter dans un plugin local ou par le connecteur. Dépend de : 6.6.
- [x] 6.0a Plugin jetable de duplication dans `_local/` : il clone la variante dessinée en dur sur chaque combinaison retenue et la nomme, sans rien lier. Plugin local `_local/recreation-composants/dupliquer-variantes/`, 13 tests de sa logique ; jamais lancé dans Figma.
- [ ] 6.0i (mainteneur). Essai E1 : dessiner une variante du même composant, puis lancer le plugin jetable de 6.0a, en chronométrant, 20 minutes. Dépend de : 6.0a, 6.6.
- [ ] 6.11 (mainteneur). Lancer le script de 6.10 dans un brouillon, chronométrer la retouche, passer Architect, puis comparer à l'essai 6.0i et à la recette 3.3 de P31. Choisir la façon de créer du pilote et l'écrire dans la recherche. Dépend de : 6.10, 6.0i.

Les cases 6.0h, 6.0j, 6.0k et 6.0l servent le dessin à la main. Si 6.11 retient le script, elles se ferment avec cette raison.

- [ ] 6.0h (mainteneur). Dessiner un gabarit Figma par sorte de composant : ossature de layers, nommage, cadre `Ring` de l'hôte plutôt qu'une pièce (D6), icônes en instances d'Icon, et taille dans un wrapper propre à l'hôte quand l'hôte a déjà beaucoup de variantes (Q-L). Un élément d'illustration (contenu d'exemple, comportement dessiné, annotation, rendu de la plateforme) suit la section 6 de la recherche. L'essai E3 est retiré par Q-L. Dépend de : 6.0f, 6.0g, 6.11.
- [ ] 6.0j (mainteneur). Essai E2 : dessiner Tag aux valeurs de l'échelle, avec une hauteur fixe de cadre, lancer la Préparation, puis comparer une liste attendue des dimensions et de leurs liaisons au relevé après Lier et au contrat exporté, 10 minutes (R2). Tant que le lot A de P31 ne relève pas la hauteur fixe, sa liaison se compte comme un geste à la main. Dépend de : 6.0g, 6.11.
- [ ] 6.0k (mainteneur). Essai E4 : dessiner le Button depuis le gabarit, en chronométrant le poste de la variante modèle, 30 minutes. Dépend de : 6.0h.
- [ ] 6.0l (mainteneur). Essai E5 : préparer Tag et Button, puis créer leurs variables et publier en une seule visite au fichier des tokens, 10 minutes (D14). Dépend de : 6.0j, 6.0k.

### D. Les composants de production

- [ ] 6.12 Relever les usages réels des composants de l'écran dans les deux applications : props, valeurs, couples de valeurs, contenus, styles posés à la main. Écrire pour chacun une fiche courte : besoins couverts, besoins absents, variantes sans usage. Button et Alert sont relevés dans `_local/recreation-composants/USAGES-BUTTON-ALERT.md` ; il reste à lire leurs couleurs posées en `style`. Dépend de : 6.6.
- [ ] 6.1 (mainteneur). Valider la fiche de chaque composant du pilote, Button et Alert compris : ce qui se dessine, ce qui reste au code, ce qui disparaît. La fiche courte remplace le cahier de l'étape 5 pour le pilote. Le menu du Button n'a aucun usage relevé : il sort de la première version, et Q62 ne bloque plus le pilote. Dépend de : 6.12, 6.0f, 1.8.
- [ ] 6.2 Créer les composants de production, un par un et jusqu'au code : créer ou reconcevoir dans Figma, contrôler dans Architect, exporter dans intencial-library, reconstruire par `ucm-implementer`. Le mainteneur dessine et exporte, l'agent écrit le code. Un composant se termine avant que le suivant commence. Le temps du designer se note par composant en dix postes, conception et dessin séparés, dans `_local/recreation-composants/chronos.md` (Q50, D2, X17). Après chaque création de variables, l'action « Exporter les tokens » livre `tokens.json` au dépôt avant la reconstruction, et `ucm check` vérifie les références des contrats (R3). Dépend de : 6.1, 6.7, 6.11, 6.0g.
  - [ ] 6.2a Icon, avec les icônes de P32 que l'écran emploie.
  - [ ] 6.2b Button, redessiné d'après la fiche de 6.12.
  - [ ] 6.2c Alert, redessinée d'après la fiche de 6.12. Progress se dessine à part et l'Alert le pose (Q-J), seulement si l'écran montre un chargement.
  - [ ] 6.2d Tag, ou le composant qui le remplace en 6.6. Tooltip se dessine à part et le Tag le pose (Q-J), seulement si l'écran le montre.
- [ ] 6.13 (attend P20). Mesurer le rendu de chaque composant de 6.2 contre son contrat, dès que son code existe, et corriger jusqu'à zéro écart. Dépend de : 6.2.
- [ ] 6.14 (attend P9). Montrer les composants du pilote dans le Storybook généré d'intencial-library. Cette case ne retient pas la mise en production. Dépend de : 6.2.

## Étape 3. Marques

- [ ] 3.1 (mainteneur, attend 1.2). Poser les marques actives dans intencial-library, en trois gestes : UCM Palettes calcule et écrit les primitives de chaque marque, seul périmètre que `CONCEPT.md` lui donne ; Architect pose les alias de `brands` ; le mainteneur valide l'écart de rendu de chaque marque sur une planche (M3 de la carte, Q-I). Le fichier de P30 lie le thème écrit par le kit (M8, Q-G). Cette case se finit avant la publication du paquet (6.15). Les composants citent les tokens de `theme` : les valeurs des marques peuvent changer après leur création sans les retoucher.

## Étape 6, suite. Mise en production et bilan

- [ ] 6.15 (mainteneur). Choisir avec les développeurs le registre où le paquet se publie, puis publier la première version. Dépend de : 6.13, 3.1.
- [ ] 6.16 (mainteneur). Faire remplacer les composants de l'écran retenu par un développeur, dans une demande de fusion qu'il écrit et fusionne. Le chantier lui remet la correspondance des props de cet écran et ne pousse rien dans l'application. Dépend de : 6.15, 6.9.
- [ ] 6.17 (mainteneur). Changer la valeur d'un token dans Figma et suivre ce changement jusqu'à l'écran de l'application, sans retoucher le code d'un composant. Dépend de : 6.16.
- [ ] 6.18 Refaire la boucle de 6.12 à 6.13 sur Input, le composant le plus employé après le Button, la fenêtre modale mise à part. Le chrono d'Input se compare à celui du Button. Dépend de : 6.13.
- [ ] 6.0b (attend P31, mainteneur). Essai P2 de la solution révisée : sur Button et Input, dupliquer par le plugin jetable, préparer et lier par Architect après les lots A à D de P31, en chronométrant les dix postes. Le chrono décide la case 4.1 de P31. L'essai attend, dans l'ordre, la case 1.3 de P31, ses lots A à D, dont l'écriture dans l'instance (case 8.4 de P22), puis leur recette minimale dans Figma. Cet essai ne se fait que si 6.11 retient le dessin à la main. Dépend de : 6.0a, 6.11.
- [ ] 6.4 Faire le bilan du pilote : temps par composant, écarts trouvés, gestes inutiles. Rejouer la critique de la carte (passes 3 et 5), décider quels sous-lots des étapes 2, 4, 5 et 8 gardent leur utilité, et trancher la déclinaison par script (Q30). Dépend de : 6.16, 6.17, 6.18.

## Étape 2. Relevé

- [ ] 2.1 Script du relevé du code, sur la v1 et la v2 : API, styles conditionnels, valeurs dessinées, icônes, composition, accessibilité, responsive, comportements, textes par défaut ; une fiche par composant, en forme de contrat UCM, complétée par un agent dont chaque ligne est marquée « à confirmer ».
  - Objectif : écrire une fiche par composant de la v1 et de la v2, lue par ref, en huit sous-lots d'un appel chacun. Les sous-lots tiennent C1 à C3, C4, C6, C8 à C14, F2, F8, L1, L2, M4, M9, P1, S3, S7, S8, S17, S19 et U6.
  - Conventions de tous les lots de scripts des étapes 2, 4, 5 et 8.
    - Scripts : un module par sujet sous `scripts/recreation/`, un point d'entrée `scripts/recreation/index.mjs`, lancé par `npm run recreation -- <commande> --config <fichier>` (script `tsx` du `package.json` racine). `npm run agents:domicile -- scripts/recreation/index.mjs` rend `CONTRIBUTING.md`, car `scripts/**` relève du domaine `outillage-agents`. `CARTE.md` porte une seule ligne `recreation/` sous `scripts/`.
    - Tests : un fichier `tests/recreation<Sujet>.test.ts` à plat, parce que `scripts/run-tests.cjs` ne découvre que ces fichiers. Chaque test ajoute sa ligne à la section `tests/` de `CARTE.md`. Les composants, applications et dépôts de test sont inventés. Leurs fichiers vivent dans `tests/fixtures/recreation/<cas>/` sous le nom `<nom>.tsx.fixture`, que le typecheck racine et le détecteur de copies ne lisent pas. Le test les copie sous leur vraie extension dans un dossier temporaire et y fabrique ses dépôts Git par `git init`.
    - Lecture des sources : par ref seulement, avec `git grep`, `git ls-tree`, `git show`, `git cat-file`, `git rev-parse` et `git archive`. Aucun checkout, fetch, push, nettoyage ni installation dans un clone du client.
    - Sorties : sous `_local/recreation-composants/`, dans `config/depots.json` (écrit par la conversation principale), `releves/versions.json`, `releves/code/<étiquette>/<Composant>.json`, `releves/usages/<application>.json`, `releves/candidats/<application>.json`, `releves/themes/<étiquette>.json`, `banc/`, `valeurs/`, `cahiers/`, `tables/`, `registre/` et `migration/`.
    - Déterminisme : clés triées, aucune date dans une fiche. Deux lancements sur le même commit rendent les mêmes octets.
    - Une source par élément : `tests/copiesDeCode.test.ts` lit `scripts/`. Un lot importe la fonction d'un autre module au lieu de la recopier.
    - Style : les commentaires et les messages suivent `tests/styleDocumentaire.test.ts`. Un texte lu par le designer s'écrit dans la conversation principale avec la skill `rediger-diagnostics-ucm` ; l'implémenteur pose `TODO(texte)` et le signale.
    - Aucun lot ne lance `npm test` ni `test:ui`. La commande C de chaque lot est `npx tsx --test tests/<test du lot>.test.ts`, puis `npx tsx --test tests/cartes.test.ts tests/domiciles.test.ts tests/copiesDeCode.test.ts tests/styleDocumentaire.test.ts tests/confidentialiteDuDepot.test.ts`, puis `npx tsc --noEmit -p tsconfig.json`.
  - Dépend de : 1.4b, qui révise ces sous-lots d'après la solution révisée et la critique de décembre.
  - [ ] 2.1a Contrôle de confidentialité du dépôt (P1).
    - Objectif : un test racine refuse tout fichier suivi qui contient un nom de la liste locale des noms du client. Il passe avant tout autre script, parce que les fixtures et les commentaires des lots suivants sont les premiers fichiers à risque.
    - Fichiers : `tests/confidentialiteDuDepot.test.ts` et sa ligne dans `CARTE.md`. La liste vit dans `_local/recreation-composants/noms-du-client.txt`, un nom par ligne, `#` pour un commentaire. La conversation principale l'écrit ; l'implémenteur ne la lit pas.
    - Test d'abord, avec des noms inventés dans un dépôt Git temporaire : (1) un fichier suivi qui contient « Acme » échoue, et l'échec donne le chemin et le numéro de ligne sans recopier le fichier ; (2) la casse est ignorée, et un nom au milieu d'un identifiant (`AcmeButton`) échoue aussi ; (3) un fichier non suivi, dans `_local/`, n'est pas lu ; (4) un fichier binaire est ignoré ; (5) la liste absente fait passer le test et écrit sur la sortie « liste absente, contrôle non joué », parce que le CI n'a pas `_local/` ; (6) une ligne vide ou un commentaire de la liste ne devient pas un motif.
    - Commandes : C avec `tests/confidentialiteDuDepot.test.ts`.
    - Fin : les six cas passent. La conversation principale lance le test avec la liste réelle sur l'arbre courant, et il ne rend aucun fichier.
    - Dépend de : rien. Agent : `implementeur`.
  - [ ] 2.1b Lecture par ref et dictionnaire des versions (S3, S7, S8, S17, S19).
    - Objectif : un module lit un dépôt par ref sans toucher à son arbre de travail, et la commande `versions` écrit pour chaque ref le commit, le paquet, son numéro, la version d'Ant Design et les points d'entrée publiés.
    - Fichiers : `scripts/recreation/index.mjs`, `scripts/recreation/lecture-depot.mjs` (liste des fichiers, contenu, commit, liste fermée des sous-commandes Git), `scripts/recreation/source-ts.mjs` (un `SourceFile` TypeScript d'un fichier lu par ref, avec le `typescript` de la racine), `scripts/recreation/versions.mjs`, la ligne `recreation` de `package.json`, la ligne `recreation/` de `CARTE.md`. Entrée : `config/depots.json`, de forme `{ "sources": [{ "id", "type": "bibliotheque" ou "application", "dossier", "sous", "refs": [{ "ref", "etiquette" }] }] }`. Sortie : `releves/versions.json`. Le modèle de méthode est `_local/p32/releve-icones/releve.cjs` (fonctions `git` et `fichiersCandidats`) : le lot le réécrit sans en importer rien et sans recopier ses chemins ni ses noms de dépôts.
    - Test d'abord, dans un dépôt Git temporaire à deux refs : (1) lister les fichiers d'une ref ne change ni `HEAD` ni `git status --porcelain` (S19) ; (2) lire un fichier présent sur la ref et absent de l'arbre de travail ; (3) lire `.storybook/main.ts`, chemin qui commence par un point ; (4) le commit rendu est celui de la ref (S8) ; (5) une sous-commande hors liste (`checkout`, `fetch`, `push`, `clean`, `install`) lève une erreur avant le lancement du processus ; (6) une ref inconnue lève une erreur qui la nomme ; (7) `versions` rend, pour deux refs aux `package.json` différents, deux entrées avec paquet, numéro, version d'Ant Design, `main`, `exports` et `files` (S3, S7), et rend à côté la version que déclare l'application ; (8) un `package.json` illisible devient une question, sans arrêt ; (9) un `.npmrc` qui contient un faux jeton n'est ni listé ni lu ni cité dans une sortie (S17).
    - Commandes : C avec `tests/recreationLectureDepot.test.ts`.
    - Fin : les neuf cas passent, et le dépôt de test garde le même `git status`. La conversation principale lance `npm run recreation -- versions` sur la configuration réelle et vérifie que chaque ref porte un commit et un paquet.
    - Dépend de : 2.1a. Agent : `implementeur`.
  - [ ] 2.1c Fiche, props et héritage (C1, C3, C6, C12, C13).
    - Objectif : la commande `releve-code` écrit une fiche JSON par composant, en forme de contrat. Sa clé `props` reprend les types de `ContractProp` (`enum`, `boolean`, `string`, `icon`, `instance-swap`, `slot`) et ajoute `noeud` et `code` pour ce que le contrat ne porte pas. La fiche porte aussi l'héritage transmis par `...rest` et les types exportés.
    - Fichiers : `scripts/recreation/fiche.mjs` (forme, identifiants stables, `verifierFiche`), `scripts/recreation/lecteurs/index.mjs` (liste unique des lecteurs, une ligne par bloc, où les sous-lots 2.1d à 2.1g ajoutent la leur), `scripts/recreation/lecteurs/props.mjs`, `scripts/recreation/releve-code.mjs`. Un `CompilerHost` lit les fichiers de la ref ; un module hors dépôt reste non résolu, donc son type devient une question. Sortie : `releves/code/<étiquette>/<Composant>.json` et `_index.json` (composants exportés par le point d'entrée, dossiers sans export, `herite: true` pour un dossier de composants hérités). Un identifiant de ligne est stable quand le code se décale (`props.<nom>`, `props.<nom>.<valeur>`). Chaque ligne porte `origine`, `fichier`, `ligne`.
    - Test d'abord : (1, C1) une union importée d'un autre fichier et un défaut de destructuration donnent `enum`, `values`, `default` ; (2) un booléen sans défaut donne `default: false` et `defautImplicite: true` ; (3) `children` et une prop `ReactNode` donnent `type: "noeud"` ; (4) une prop obligatoire porte `obligatoire: true` ; (5) `keyof typeof tailles` donne les clés en `enum` ; (6) un type importé d'un module non résolu donne `type: "code"`, `typeSource` et une question, jamais une valeur devinée ; (7, C3) `interface Props extends BoutonAntd` avec `{...rest}` posé sur `<BoutonAntd>` donne un `heritage` à `transmis: true`, sans `...rest` à `transmis: false`, et `Omit<BoutonAntd, "type">` donne `retire: ["type"]` ; (8) fonction, flèche, `React.FC<Props>`, `forwardRef` et `memo` sont des composants, un `styled(...)` n'en est pas un, export nommé ou par défaut ; (9, C6) un type exporté, union ou interface d'objet, entre dans `types` avec son `genre` ; (10, C13) `verifierFiche` refuse un `enum` sans `values` et un identifiant en double ; (11, C12) une ligne d'origine `script` n'a jamais `aConfirmer` ; (12) deux lancements sur la même ref rendent les mêmes octets, et décaler le code de trois lignes ne change aucun identifiant.
    - Commandes : C avec `tests/recreationFiche.test.ts`.
    - Fin : les douze cas passent. La conversation principale lance `npm run recreation -- releve-code` sur la v2 et lit au hasard trois fiches contre le code.
    - Dépend de : 2.1b. Agent : `implementeur-exigeant`, car cinq lots lisent la forme de la fiche.
  - [ ] 2.1d Styles conditionnels et valeurs dessinées (C2, U6, entrée de M5).
    - Objectif : relever chaque déclaration de styled-components avec la prop, l'état ou la marque qui la déclenche, et chaque valeur dessinée avec son fichier et sa ligne.
    - Fichiers : `scripts/recreation/lecteurs/styles.mjs`, une ligne dans `lecteurs/index.mjs`. Le bloc `styles` porte une ligne par déclaration (`element`, `propriete`, `valeur`, `source` parmi `dur`, `theme`, `prop`, `calcule`, `condition`, `fichier`, `ligne`, `id` = empreinte de l'élément, de la propriété et de la condition). Le bloc `valeurs` range les valeurs distinctes par nature : couleur, espacement, rayon, ombre, typographie, dimension, `z-index`.
    - Test d'abord : (1, C2) `${({ $variant }) => $variant === "error" && "color: #f00;"}` donne une ligne de condition `variant = error` ; (2) `$size === "large" ? "48px" : "32px"` donne deux lignes et leurs conditions ; (3) `&:hover`, `&:focus-visible` et `&:disabled` donnent des conditions d'état ; (4) un `switch` sur une prop dans une fonction qui rend du `css` donne une ligne par `case` ; (5) deux conditions liées par `&&` donnent une condition `tous` ; (6) `theme.colors.primary` donne `source: "theme"` et le chemin ; (7, U6) une table d'objet indexée par nom de marque, `styleParMarque[theme.name]`, donne une condition `marque` par clé ; (8) un fragment `css` déclaré dans un autre fichier du dépôt est suivi jusqu'à sa déclaration ; (9) `${(p) => calcul(p)}` donne une question et aucune valeur ; (10, M5) `#fff`, `#ffff`, `#ffffff`, `#ffffffff`, `rgb()` et `rgba()` sont comptés dans `valeurs.couleur` avec toutes leurs occurrences ; (11) un `@media` donne une condition `media` avec sa requête.
    - Commandes : C avec `tests/recreationStyles.test.ts`.
    - Fin : les onze cas passent, et une fiche de composant à styles conditionnels porte une ligne par branche.
    - Dépend de : 2.1c. Agent : `implementeur-exigeant`, car le bloc `styles` est lu par 2.1e, 5.1 et 5.2.
  - [ ] 2.1e Thèmes, marques et actifs (M4, M9, U6, entrée de C11).
    - Objectif : lire les fichiers de thèmes, dire pour chaque valeur dessinée si elle vient d'un thème et si elle varie avec la marque, et lister les polices et images que la source sert.
    - Fichiers : `scripts/recreation/lecteurs/themes.mjs`, une ligne dans `lecteurs/index.mjs`, un croisement ajouté après `styles` (champs `themeSource` et `varieAvecMarque`). Sorties : `releves/themes/<étiquette>.json` (chemin vers valeur par thème) et un bloc `actifs` (nom, taille, famille de police déduite du nom, et `licence` qui nomme le fichier de licence voisin ou vaut `absente`). La configuration nomme le dossier des thèmes et ceux des actifs.
    - Test d'abord, avec `base` et deux thèmes qui l'étendent par `...base` : (1) un chemin identique dans les trois thèmes donne `varieAvecMarque: false` ; (2) un chemin qui diffère donne `true` et la valeur de chaque thème (M4) ; (3) une couleur dessinée en dur, égale à une valeur de thème, reçoit `themeSource` ; deux chemins de même valeur sont listés tous deux, sans en choisir un ; (4) une valeur de thème calculée (`darken(...)`) donne une question ; (5, M9) `.woff` et `.ttf` sont listés avec leur famille de police ; (6) un dossier de polices sans fichier de licence donne `licence: "absente"` ; (7, U6) une condition de marque de `styles` se retrouve dans la liste des thèmes lus.
    - Commandes : C avec `tests/recreationThemes.test.ts`.
    - Fin : les sept cas passent.
    - Dépend de : 2.1d. Agent : `implementeur`.
  - [ ] 2.1f Icônes et composition (F2, F8).
    - Objectif : relever les icônes (nom, famille d'icônes, style, fixe ou passée par une prop, composant qui la pose) et les composants que chaque composant pose, puis écrire le graphe de composition avec l'ordre de construction, des pièces vers les composés. Le rendu complète le graphe en 4.3b.
    - Fichiers : `scripts/recreation/lecteurs/icones.mjs`, `scripts/recreation/lecteurs/composition.mjs`, deux lignes dans `lecteurs/index.mjs`, sortie `releves/code/<étiquette>/_graphe.json`. Le modèle des icônes est `_local/p32/releve-icones/releve.cjs` (`styleDepuisPaquet`, `analyser`), réécrit avec des noms inventés et sans ses chemins.
    - Test d'abord : (1) `faCircleUser` importé de `@fortawesome/pro-regular-svg-icons` donne `circle-user`, `classic-regular` ; (2) `["fas", "house"]` donne `house`, `classic-solid` ; (3) `icon="house"` donne la même icône par la chaîne ; (4, F8) `iconLeft?: IconDefinition` avec un défaut donne `source: "prop"`, la prop et le défaut, alors qu'une icône posée en dur donne `source: "fixe"` ; (5) un nom construit par gabarit donne une question ; (6) un import jamais utilisé va dans `inutilises` ; (7, F2) un composant d'Ant Design posé en JSX donne une arête `via: "jsx"` et `antd: true` ; (8) un composant posé par défaut dans une prop de type nœud (`icon={<Spinner />}`) donne `via: "prop-noeud"` ; (9) l'ordre de construction range les pièces avant les composés, et un cycle lève une erreur qui nomme ses composants ; (10) un composant importé hors du dossier des composants est marqué `externe`.
    - Commandes : C avec `tests/recreationIcones.test.ts`.
    - Fin : les dix cas passent.
    - Dépend de : 2.1c. Agent : `implementeur`, jamais en même temps que 2.1d, 2.1e ou 2.1g, qui modifient aussi `lecteurs/index.mjs`.
  - [ ] 2.1g Comportements, accessibilité, responsive, textes et exports (C4, C8, C9, C10, L1, L2).
    - Objectif : relever ce que les props ne disent pas, et nommer les hooks et utilitaires que le point d'entrée exporte.
    - Fichiers : `scripts/recreation/lecteurs/comportements.mjs`, `accessibilite.mjs`, `responsive.mjs`, `textes.mjs`, `exports.mjs`, cinq lignes dans `lecteurs/index.mjs`. Blocs : `comportements` (déclencheur, état interne, effet), `accessibilite` (rôles, attributs ARIA, `tabIndex`, touches, mouvement réduit), `responsive` (requêtes média, points de rupture, hooks de largeur), `textes` (libellés par défaut, formats de date et de nombre écrits en dur), `exports` (hooks, fabriques, autres, avec leur fichier). Le bloc `comportements` est celui que 8.1b écrit dans le fichier de comportements.
    - Test d'abord : (1, C8) un `onClick` sur un élément natif et un `useState` ouvert ou fermé donnent une ligne de comportement ; (2) un `useEffect` qui pose `document.addEventListener("mousedown", …)` donne la ligne « fermeture au clic extérieur » ; (3) `onKeyDown` avec `e.key === "Escape"` donne la touche ; (4, C9) `role`, `aria-expanded` et `aria-label` sont relevés avec leur valeur littérale ou `calcule` ; (5) un fichier qui pose `transition` ou `keyframes` sans `prefers-reduced-motion` donne `mouvementReduit: "absent"` ; (6, C10) `@media (max-width: 768px)` donne le point de rupture 768, et un hook de largeur donne une ligne ; (7, L1 et L2) `toLocaleString("fr-FR")` et un libellé par défaut littéral donnent des lignes de `textes` avec leur fichier ; la langue n'est jamais devinée ; (8, C4) un `useXxx` et un `createXxx` exportés donnent `exports` de genre `hook` et `fabrique`, un composant n'y figure pas ; (9) un `setTimeout` de retardement donne un comportement `delai`.
    - Commandes : C avec `tests/recreationComportements.test.ts`.
    - Fin : les neuf cas passent.
    - Dépend de : 2.1c. Agent : `implementeur`.
  - [ ] 2.1h Lignes d'agent et recoupement par react-docgen-typescript (C12, C14).
    - Objectif : fixer la règle C12 dans le code (une ligne ajoutée par un agent porte `aConfirmer`) et recouper le nombre de props de chaque fiche avec une seconde lecture indépendante.
    - Fichiers : `scripts/recreation/complements.mjs` (fusion de `releves/code/<étiquette>/complements/<Composant>.json`, écrit par un agent, dans la fiche, avec `origine: "agent"`, `aConfirmer: true`, `confirme: false` ; commande `confirmer <id>`), `scripts/recreation/recoupement.mjs` (arbre exporté par `git archive` dans un dossier sous `_local/`, puis `react-docgen-typescript`), `package.json` racine (dépendance de développement `react-docgen-typescript`, version exacte). Le recoupement des noms employés par les applications est en 2.2c.
    - Test d'abord : (1, C12) une ligne d'agent sans `aConfirmer` est refusée à la fusion ; (2) une ligne d'agent ne remplace jamais une ligne de script du même identifiant, et le conflit devient une question ; (3) `confirmer` ne change que la ligne nommée et refuse une ligne de script ; (4, C14) une fiche de 5 props face à un relevé de docgen à 6 donne `props-manquantes` qui nomme la sixième ; (5) une prop héritée d'un module hors dépôt n'est pas comptée comme manquante ; (6) le recoupement échoue avec un message clair si `react-docgen-typescript` manque, et `releve-code` n'en dépend pas.
    - Commandes : C avec `tests/recreationComplements.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 2.1c, Q54. Agent : `implementeur`.
- [ ] 2.2 Relevé des usages dans les applications : chaque composant, prop et valeur employés, par application et par fichier.
  - Objectif : compter, pour chaque application, les composants de la v1 et de la v2 employés, avec leurs props et leurs valeurs, et séparer les variantes vivantes des variantes mortes. Les sous-lots tiennent C14, L3, M2, S7, S12, U1 à U5.
  - Dépend de : 2.1.
  - [ ] 2.2a Appels JSX et imports (U1, U2, S7, S12, L3).
    - Objectif : `releve-usages` compte, par application, composant, prop, valeur et fichier, ce qu'il sait lire, et met en question tout ce qui reste opaque. Les refs d'une même application sont réunies avant le décompte, et chaque ligne garde la liste des refs où elle apparaît.
    - Fichiers : `scripts/recreation/releve-usages.mjs`, `scripts/recreation/lecteurs-usages/appels.mjs`. Entrée : `config/depots.json`, avec par application les noms de paquet à lire (`paquets`). Sortie : `releves/usages/<application>.json`, de forme `composants[<nom>] = { fichiers, appels, props: { <prop>: { valeurs: { <valeur>: n }, opaques, spread } }, textesLongs, cheminsProfonds, types, aLire }`.
    - Test d'abord, avec une application inventée à deux refs : (1) un import nommé, un alias (`Button as Btn`) et un espace de noms (`<Lib.Button>`) comptent pour le même composant ; (2) chaîne littérale, booléen raccourci `<Button disabled />` (valeur `true`), nombre et gabarit sans expression sont relevés, et `cond ? "a" : "b"` donne les valeurs `a` et `b` marquées `conditionnel` ; (3, U2) un identifiant, un appel de fonction, `props.type`, `{...props}`, `as={X}` et `React.cloneElement` donnent chacun une ligne `aLire` avec fichier et ligne ; (4, S12) un fichier présent sur deux refs compte une fois et garde ses deux refs ; (5, S7) un import `lib/dist/components/X/types` va dans `cheminsProfonds`, et un import `type` va dans `types` ; (6, L3) le texte enfant le plus long et la valeur de prop texte la plus longue sont gardés par composant, avec leur fichier ; (7) un composant importé et jamais posé va dans `importeSansUsage` ; (8) un dossier compilé (`lib/`, `dist/`) est ignoré ; (9) un fichier illisible donne une question sans arrêt.
    - Commandes : C avec `tests/recreationUsages.test.ts`.
    - Fin : les neuf cas passent. La conversation principale lance `npm run recreation -- releve-usages` et vérifie le total des fichiers contre un `git grep` du paquet.
    - Dépend de : 2.1b. Agent : `implementeur`.
  - [ ] 2.2b Surcharges, lectures du thème et tests de bout en bout (U3, U4, U5).
    - Objectif : relever les surcharges d'un composant par `styled(Composant)` ou par un sélecteur de structure, les lectures des valeurs du thème de la bibliothèque, et les sélecteurs que les tests de bout en bout visent.
    - Fichiers : `scripts/recreation/lecteurs-usages/surcharges.mjs`, `theme.mjs`, `e2e.mjs`, blocs `surcharges`, `lecturesDuTheme` et `selecteursDeTest` du même fichier d'usages. La configuration nomme les dossiers de tests de bout en bout (`e2e`).
    - Test d'abord : (1, U3) `styled(Button)` donne une surcharge de genre `styled` ; (2) le sélecteur `.ant-btn > span` dans un gabarit donne une surcharge de genre `selecteur-de-classe` ; (3) un sélecteur sur une classe propre à l'application n'est pas une surcharge ; (4, U4) `const { colors } = useTheme()` suivi de `colors.primary`, et `theme.colors.primary` dans une interpolation, donnent `lecturesDuTheme["colors.primary"]` avec le nombre et les fichiers, et `colors[nom]` donne une ligne opaque ; (5, U5) un test qui vise `.ant-btn` ou `[class*="sc-"]` est `fragile: true`, alors que `getByRole("button", { name })` et `data-testid` sont `fragile: false` ; (6) un dossier de tests de bout en bout absent de la configuration donne `selecteursDeTest: null` et une question, jamais une liste vide.
    - Commandes : C avec `tests/recreationSurcharges.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 2.2a. Agent : `implementeur`.
  - [ ] 2.2c Variantes vivantes et mortes, marques et recoupement des noms (U1, M2, C14).
    - Objectif : croiser les fiches et les usages pour dire quelle valeur d'union est vivante, morte ou inconnue, lire la table des marques de l'application, et recouper les noms employés avec les noms relevés.
    - Fichiers : `scripts/recreation/croiser-usages.mjs`, blocs `vivantes` et `marques` ajoutés au fichier d'usages, `releves/ecarts-de-noms.json`. La configuration nomme le fichier de la table des marques (`marques`).
    - Test d'abord : (1, U1) une fiche à `enum` a, b, c et des usages `a` cinq fois, `b` une fois donnent `vivante` pour a et b, `morte` pour c ; (2) c employée seulement par une expression opaque donne `inconnue`, jamais `morte` ; (3, C14) une prop employée et absente de la fiche donne `nom-employe-inconnu`, sauf si la fiche transmet `...rest` d'un module externe, ce qui donne `heritee-probable` ; (4, M2) l'objet littéral `{ "a.example": "marqueA" }` donne les noms de marque, par ref, et une ref à table différente est listée à part ; (5) un composant employé sans fiche donne `composant-sans-fiche` ; (6) un composant à zéro usage sur toutes les applications donne `sans-usage` (réponse à Q10).
    - Commandes : C avec `tests/recreationCroiserUsages.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 2.2a, 2.1c. Agent : `implementeur`.
- [ ] 2.3 Relevé des candidats : composants d'Ant Design importés directement, composants locaux employés dans plusieurs fichiers, structures recopiées.
  - Objectif : lister, par application, ce qui pourrait entrer dans la bibliothèque. Le mainteneur tranche la liste dans le registre (U7). Les sous-lots tiennent U7.
  - Dépend de : 2.2.
  - [ ] 2.3a Composants d'Ant Design importés directement.
    - Objectif : lister, par application, chaque composant d'Ant Design importé, ses fichiers et ses props employées, en séparant la mise en page.
    - Fichiers : `scripts/recreation/releve-candidats.mjs`, qui réutilise `lecteurs-usages/appels.mjs` avec le paquet `antd`. Sortie : `releves/candidats/<application>.json`, bloc `antd`. La configuration porte la liste `miseEnPage`.
    - Test d'abord : (1) `import { Tooltip, Flex } from "antd"` classe `Flex` en `miseEnPage` et `Tooltip` en candidat ; (2) un sous-chemin `antd/es/button` compte comme `Button` ; (3) un type (`MenuProps`) va dans `types`, pas dans les candidats ; (4) les props de `Tooltip` (`title`, `placement`) sont relevées ; (5) `message.info(...)`, appel impératif hors JSX, donne `imperatif`.
    - Commandes : C avec `tests/recreationCandidatsAntd.test.ts`.
    - Fin : les cinq cas passent.
    - Dépend de : 2.2a. Agent : `implementeur`.
  - [ ] 2.3b Composants locaux employés dans plusieurs fichiers.
    - Objectif : lister les composants que l'application écrit elle-même et emploie dans plusieurs fichiers, avec les enveloppes qu'elle pose autour d'un composant de la bibliothèque.
    - Fichiers : `scripts/recreation/lecteurs-usages/locaux.mjs`, bloc `locaux`. La configuration porte `candidats.seuilDeFichiers` (2 par défaut) et `candidats.pages` (dossiers de pages et de routes, exclus).
    - Test d'abord : (1) un composant local importé par 3 fichiers est candidat avec `fichiers: 3` ; (2) importé par 1 fichier, il n'est pas listé ; (3) `const Carte = styled.div` exporté et employé 2 fois est candidat de genre `styled` ; (4) un fichier sous `candidats.pages` n'est pas un candidat ; (5) `const MonBouton = (p) => <Button {...p} />` est une `enveloppe` de `Button`, relevée pour 8.3 et 8.4 ; (6) un composant importé sur deux refs compte une fois.
    - Commandes : C avec `tests/recreationCandidatsLocaux.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 2.3a. Agent : `implementeur`.
  - [ ] 2.3c Structures JSX recopiées.
    - Objectif : trouver les structures JSX recopiées d'un fichier à l'autre. Le lot lit l'arbre syntaxique de chaque fichier lu par ref plutôt que de lancer jscpd, qui demanderait un arbre extrait sur disque et une dépendance de plus.
    - Fichiers : `scripts/recreation/lecteurs-usages/clones.mjs`, bloc `clones`. Chaque arbre JSX est normalisé (noms de balises et d'attributs gardés, valeurs et textes remplacés par un jeton), puis son empreinte compte les arbres d'au moins `candidats.tailleMin` nœuds (6 par défaut).
    - Test d'abord : (1) deux fichiers qui recopient une structure de 8 nœuds avec des textes différents donnent un groupe ; (2) des noms d'attributs différents donnent deux groupes ; (3) un sous-arbre de 3 nœuds sous le seuil est ignoré ; (4) un arbre de 10 nœuds recopié ne signale pas aussi ses sous-arbres ; (5) une copie dans un même fichier compte ; (6) la sortie est triée par taille multipliée par le nombre d'occurrences.
    - Commandes : C avec `tests/recreationClones.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 2.3a. Agent : `implementeur`.
  - [ ] 2.3d Gabarits serveur sans React (S14, Q55).
    - Objectif : compter les classes de boutons, de fenêtres, de tableaux et d'alertes des gabarits serveur, par fichier. Le lot ne se fait que si Q55 répond oui.
    - Fichiers : `scripts/recreation/lecteurs-usages/gabarits.mjs`, bloc `gabarits`. La configuration nomme le dossier des gabarits et les classes à compter.
    - Test d'abord : (1) `class="btn btn-primary"` compte `btn` dans le fichier ; (2) deux fichiers qui portent `btn` donnent `fichiers: 2` ; (3) un gabarit sans classe listée n'apparaît pas ; (4) un fichier hors du dossier configuré est ignoré.
    - Commandes : C avec `tests/recreationGabarits.test.ts`.
    - Fin : les quatre cas passent.
    - Dépend de : 2.3a, Q55. Agent : `implementeur`.
- [x] 2.4 Plugin de relevé de la library Figma actuelle : jeux de variants, axes, valeurs et propriétés. Plugin local, hors de Git, dans `_local/recreation-composants/releve-figma/`.
- [x] 2.5 (mainteneur). Lancer le plugin de relevé dans la library Figma actuelle.
- [ ] 2.6 Première version du registre, servie par `npm run registre` : une fiche par composant et par candidat, avec ses usages, sa comparaison avec la library Figma actuelle et l'avancement que le mainteneur y note.
  - Objectif : calculer les données du registre depuis les fichiers des étapes précédentes, les servir sur une page locale qui écrit seulement les choix du mainteneur, et comparer deux relevés. Les sous-lots tiennent G1 à G4, F13, S9, S15 et U7.
  - Dépend de : 2.2, 2.3.
  - [ ] 2.6a Données du registre (G2, G3, S15, U7).
    - Objectif : calculer `registre/donnees.json`, une entrée par composant et par candidat, depuis les fichiers produits et depuis `registre/choix.json`, seul fichier que le mainteneur écrit.
    - Fichiers : `scripts/recreation/registre-donnees.mjs`, `scripts/recreation/registre-etats.mjs` (fonction pure `etatDuComposant(fichiers, choix)`), `scripts/recreation/figma-resume.mjs` (lit une fois `releve-library-figma.json`, qui pèse plusieurs dizaines de Mo, et écrit `registre/figma-resume.json` avec les jeux, les axes et les nombres de variantes). Forme de `choix.json` : `{ "composants": { "<nom>": { "figma", "candidat", … } } }`.
    - Test d'abord, avec des fichiers inventés : (1) un composant qui n'a qu'une fiche est à l'état `releve`, et un composant à couverture sans `a-decider` et à liste cochée par le mainteneur est `cahier-valide` ; (2, S5) un nom présent en v1 et en v2 garde la fiche de la v2 et liste en `aAjouter` les valeurs de la v1 que les usages emploient encore ; (3, S15) un jeu Figma de même nom est `propose`, jamais décidé, un autre nom est `a-relier`, et le choix du mainteneur s'enregistre dans `choix.json` ; (4, G3) un composant qui pose un composant pas encore dessiné est `bloque` avec le nom de la pièce ; (5, U7) un candidat `refuse` garde Ant Design dans l'application (`antdReste: true`) ; (6) le nombre de questions ouvertes est la somme des questions de la fiche et des lignes d'agent à confirmer ; (7) le script ne lit rien hors `_local/recreation-composants/` et des fixtures.
    - Commandes : C avec `tests/recreationRegistreDonnees.test.ts`.
    - Fin : les sept cas passent.
    - Dépend de : 2.2c, 2.3c. Agent : `implementeur`.
  - [ ] 2.6b Page servie par `npm run registre` (G1, G4, F13).
    - Objectif : servir sur la boucle locale une page qui montre chaque composant et chaque candidat, et qui écrit seulement `registre/choix.json` et le chrono de dessin.
    - Fichiers : `scripts/recreation/registre.mjs` (serveur `node:http`, `127.0.0.1`, port libre), `scripts/recreation/registre-page.mjs` (une page, CSS et JS en ligne, aucune ressource externe), la ligne `registre` de `package.json`. Les phrases de la page vivent dans un seul module de textes ; le mainteneur les relit.
    - Test d'abord, serveur sur un port libre : (1) `GET /` rend 200 et la page cite chaque composant ; (2) `GET /donnees.json` rend les données de 2.6a ; (3) `POST /choix` avec `{ composant, champ, valeur }` fusionne dans `choix.json` et rend l'état ; (4) un champ hors de la liste permise rend 400 ; (5) un nom de composant `../x` rend 400 et n'écrit rien hors de `_local/recreation-composants/registre/` ; (6) le serveur n'écoute que `127.0.0.1` ; (7) une écriture passe par un fichier temporaire puis un renommage ; (8) `POST /confirmer` avec l'identifiant d'une ligne d'agent la passe à `confirme: true` par la fonction de 2.1h ; (9, F13) `POST /chrono` avec `start` ou `stop` et une étape (dupliquer, nommer, lier les tokens) enregistre une durée par composant et par étape.
    - Commandes : C avec `tests/recreationRegistre.test.ts`.
    - Fin : les neuf cas passent. La conversation principale ouvre la page sur les données réelles ; la mise en page n'a pas de test d'interface.
    - Dépend de : 2.6a, 2.1h. Agent : `implementeur`.
  - [ ] 2.6c Comparaison de deux relevés (S9).
    - Objectif : comparer un relevé de code à celui qu'il remplace, et faire remonter dans le registre une prop ajoutée, retirée ou renommée.
    - Fichiers : `scripts/recreation/comparer-releves.mjs`, commande `comparer`. `releve-code` garde la génération précédente dans `releves/code/<étiquette>/_precedent/` avant d'écrire. Sortie : `releves/ecarts.json`, lu par `registre-donnees.mjs`. Le diff de contrats de P11 compare deux révisions d'un contrat, pas deux relevés : le lot ne l'emploie pas.
    - Test d'abord : (1) une prop ajoutée et une prop retirée sont listées ; (2) une valeur d'union ajoutée ou retirée est listée ; (3) une prop retirée et une prop ajoutée de même type et de mêmes valeurs donnent `renommee-probable`, proposition que rien n'applique ; (4) un défaut changé est listé avec l'ancienne et la nouvelle valeur ; (5) deux relevés du même commit ne donnent aucun écart ; (6) l'écart d'un composant apparaît dans `donnees.json` de 2.6a.
    - Commandes : C avec `tests/recreationComparer.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 2.6a. Agent : `implementeur`.

## Étape 4. Banc de rendu

- [ ] 4.1 Installer la v1 et la v2 en local et lancer leurs Storybook.
  - Objectif : installer chaque source dans une copie hors du clone, sans jamais écrire dans le clone, puis lancer son Storybook. Les sous-lots tiennent B1, S17 et S19. Le plan suppose la réponse « copie » de Q53 ; modifier la source n'est pas nécessaire.
  - Dépend de : 2.1.
  - [ ] 4.1a Copie hors du clone et installation (B1, S17, S19).
    - Objectif : `banc-installer` exporte l'arbre d'une ref dans `_local/recreation-composants/banc/copies/<étiquette>/`, y copie les fichiers d'authentification que la configuration liste, installe avec le gestionnaire de paquets de la ref, sans afficher aucun jeton.
    - Fichiers : `scripts/recreation/banc/installer.mjs`. La configuration porte `banc.authentification` (noms de fichiers du clone, vide par défaut) et `banc.installation` (commande, version de Node).
    - Test d'abord, avec une commande d'installation injectée et sans réseau : (1) une destination que `git check-ignore` ne dit pas ignorée est refusée avant toute copie ; (2) la copie contient les fichiers de la ref, pas ceux d'un arbre de travail modifié ; (3) les fichiers d'authentification de la configuration arrivent dans la copie et nulle part ailleurs, et un faux jeton `JETON-INVENTE-123` ne figure ni dans la sortie, ni dans l'erreur, ni dans le journal ; (4) le clone garde le même `git status --porcelain` et ne reçoit aucun `node_modules` ; (5) `yarn.lock` de version 1 choisit Yarn classique, `.yarnrc.yml` ou `packageManager` choisit Yarn moderne, `package-lock.json` choisit npm ; (6) une installation qui échoue sort en erreur avec le chemin du journal et garde la copie ; (7) `--supprimer` efface la copie et rappelle de retirer les fichiers d'authentification ; (8) la version de Node demandée (`engines`, `.nvmrc`) est comparée à celle qui tourne, et l'écart est affiché.
    - Commandes : C avec `tests/recreationBancInstaller.test.ts`.
    - Fin : les huit cas passent.
    - Dépend de : 2.1b. Agent : `implementeur-exigeant`, car la règle des jetons a plusieurs lecteurs dans le lot.
  - [ ] 4.1b Lancer le Storybook de la copie (B1).
    - Objectif : `banc-storybook` démarre le Storybook de la copie sur un port libre, attend la réponse d'`iframe.html`, rend l'adresse et la liste des stories, et s'arrête proprement.
    - Fichiers : `scripts/recreation/banc/storybook.mjs`.
    - Test d'abord, avec un faux Storybook (un script Node qui sert `iframe.html` et un index) dans une copie inventée : (1) la commande attend que la page réponde ; (2) un délai dépassé sort en erreur avec la fin du journal ; (3) le port choisi est libre ; (4) l'arrêt tue le processus et ses enfants ; (5) la liste des stories se lit dans `index.json` (versions récentes) et dans `stories.json` (version 6.5) ; (6) un démarrage en échec écrit son journal dans `banc/journaux/`.
    - Commandes : C avec `tests/recreationBancStorybook.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 4.1a. Agent : `implementeur`.
  - [ ] 4.1c (mainteneur) Lancer l'installation et les Storybook de la v1 et de la v2.
    - Objectif : jouer les deux commandes sur les sources réelles. La question 7 aux développeurs (version de Node de la v1) y trouve sa réponse.
    - Fichiers : `_local/recreation-composants/banc/INSTALLATION.md`, qui note la version de Node, la commande qui a marché et les stories qui ne s'affichent pas.
    - Test d'abord : sans objet, geste du mainteneur ou de la conversation principale avec son accord.
    - Commandes : `npm run recreation -- banc-installer --source <étiquette>`, puis `npm run recreation -- banc-storybook --source <étiquette>`.
    - Fin : le Storybook de chaque source répond, et le nombre de stories relevées est noté.
    - Dépend de : 4.1b, Q56. Agent : aucun.
- [ ] 4.2 Générer les stories de combinaisons, d'états forcés, de marques et de largeurs d'écran, avec les calques qu'Ant Design dessinait ouverts.
  - Objectif : écrire dans la copie, jamais dans le clone, les stories qui croisent chaque valeur d'union, chaque booléen, chaque état forcé, chaque marque et chaque largeur. Les sous-lots tiennent B2, B4, B5, B6, B7 et L3.
  - Dépend de : 2.1, 2.2, 4.1.
  - [ ] 4.2a Plan des combinaisons (B2, B4, L3).
    - Objectif : calculer, depuis une fiche et le relevé des usages, la liste des combinaisons avec leur identifiant stable et leur nombre, avant d'écrire un seul fichier de story.
    - Fichiers : `scripts/recreation/banc/combinaisons.mjs`, sortie `banc/plans/<Composant>.json`.
    - Test d'abord : (1) trois `enum` de 3, 2 et 2 valeurs, un booléen, deux états forcés et deux marques donnent 12 × 2 × 3 × 2 = 144 combinaisons, l'état forcé comptant aussi « aucun » ; (2, U1) l'option `--vivantes` ne garde que les valeurs employées, et le nombre baisse ; (3) un nombre au-dessus de `--max` sort en erreur avec les chiffres et n'écrit rien, sans troncature silencieuse ; (4) les props `noeud` et `code` ne se croisent pas et reçoivent une valeur d'exemple ; (5, B4) la valeur d'exemple d'une prop est la plus employée dans les usages, et une prop sans usage donne une question ; (6, L3) une combinaison `texte-long` porte le texte le plus long relevé ; (7) l'identifiant est l'empreinte de l'ensemble trié des paires `prop=valeur`, donc ajouter une prop ne change pas les identifiants existants ; (8) une combinaison que `exclusions` de la configuration retire est omise et comptée à part.
    - Commandes : C avec `tests/recreationBancCombinaisons.test.ts`.
    - Fin : les huit cas passent.
    - Dépend de : 2.2. Agent : `implementeur`.
  - [ ] 4.2b Fichiers de stories dans la copie (B2).
    - Objectif : écrire pour chaque plan un fichier de stories (CSF3) dans la copie, une story par combinaison.
    - Fichiers : `scripts/recreation/banc/stories.mjs`. Le fichier généré se nomme `<Composant>.banc.stories.tsx`, porte un en-tête « généré, jetable » et se range sous `<copie>/src/__banc__/`.
    - Test d'abord : (1) le fichier généré pour une fiche inventée se lit par le compilateur TypeScript sans erreur de syntaxe et exporte une story par combinaison ; (2) l'identifiant de chaque story est celui du plan ; (3) une destination hors de `banc/copies/` est refusée, et le chemin d'un clone aussi ; (4) les stories existantes du composant ne sont pas modifiées ; (5) l'import du composant se calcule depuis `source.fichier`, nommé ou par défaut selon la fiche ; (6) une valeur `noeud` rend le texte d'exemple du plan.
    - Commandes : C avec `tests/recreationBancStories.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 4.2a. Agent : `implementeur`.
  - [ ] 4.2c Calques ouverts (B6).
    - Objectif : forcer l'ouverture des calques qu'Ant Design dessine (liste déroulante, infobulle, fenêtre modale, calendrier), pour que la capture les voie.
    - Fichiers : `scripts/recreation/banc/calques.mjs` et sa table `banc/ouvreurs.json` (composant d'Ant Design vers la prop qui l'ouvre, comme `open: true`, et le conteneur à garder dans la page).
    - Test d'abord : (1) une fiche dont `composes` pose `Tooltip` donne des stories qui passent `open: true` ; (2) une fenêtre modale reçoit un conteneur de rendu qui reste dans la page ; (3) un composant d'Ant Design absent de la table donne une question dans le plan, jamais une ouverture devinée ; (4) la table se complète sans modifier le script ; (5) un composant sans calque ne reçoit rien.
    - Commandes : C avec `tests/recreationBancCalques.test.ts`.
    - Fin : les cinq cas passent.
    - Dépend de : 4.2b. Agent : `implementeur`.
  - [ ] 4.2d Marques, largeurs, états forcés et stabilité (B2, B5, B7).
    - Objectif : ajouter aux stories un décorateur par marque, les largeurs d'écran, les états forcés et la stabilisation du rendu.
    - Fichiers : `scripts/recreation/banc/decorateurs.mjs`, `scripts/recreation/banc/stabilite.css`. La configuration liste les marques par source (`banc.marques`) et les largeurs par défaut.
    - Test d'abord : (1) un décorateur est écrit par marque, avec son `themeName` ; (2, B7) pour chaque point de rupture de la fiche, une capture est prévue à `b` et à `b - 1`, avec les largeurs par défaut, sans doublon ; (3, B5) la feuille de stabilité contient `animation: none`, `transition: none`, `scroll-behavior: auto` et un curseur transparent ; (4) un état forcé donne `parameters.pseudo` avec l'état ; (5) une source en Storybook 6.5 reçoit l'ajout de l'addon dans la configuration de la copie seulement ; (6) une source sans marque configurée donne une question.
    - Commandes : C avec `tests/recreationBancDecorateurs.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 4.2b, 2.1. Agent : `implementeur`.
- [ ] 4.3 Capturer chaque combinaison et relever ses styles calculés ; ajouter la planche de chaque composant au registre.
  - Objectif : capturer chaque combinaison dans Chromium, relever les styles calculés de chaque élément visible, rendre les composants posés vus dans le rendu, et construire la planche. Les sous-lots tiennent B5, B6, B7, F2, K5 et P3.
  - Dépend de : 4.2, 2.6.
  - [ ] 4.3a Lanceur et styles calculés (B5, B6, B7).
    - Objectif : ouvrir chaque story avec Playwright, attendre un rendu stable, capturer l'image et relever les styles calculés.
    - Fichiers : `scripts/recreation/banc/capturer.mjs`, `scripts/recreation/banc/styles-calcules.mjs` (fonction injectée dans la page), commande `essai-banc` qui joue l'essai sur la page inventée `tests/fixtures/recreation/banc/page.html.fixture`. Sorties : `banc/captures/<étiquette>/<Composant>/<combinaison>.png` et `.json`, et `banc/valeurs-rendues.json` (valeurs distinctes par propriété et par composant, avec les combinaisons où elles paraissent). Les captures ne quittent pas `_local/` (P3).
    - Test d'abord, partie pure dans `npm test` : (1) l'adresse de la story porte l'identifiant, la marque et la largeur ; (2) les fichiers de sortie se nomment par identifiant de combinaison ; (3) le filtre écarte `display: none`, `visibility: hidden` et les boîtes de taille nulle ; (4) la liste des propriétés relevées couvre couleur, fond, bordure, rayon, ombre, marges, `gap`, police, graisse, interligne, `opacity`, `z-index`, largeur et hauteur ; (5) l'agrégat classe chaque valeur distincte avec ses combinaisons.
    - Test d'abord, essai Chromium hors de `npm test`, comme `npm run cascade` : (6, B5) un élément en transition de 2 s est capturé à sa valeur finale ; (7) une police qui charge en 300 ms est chargée avant la capture ; (8, B6) un nœud ajouté à `document.body` hors de la racine, comme un portail, est relevé ; (9, B7) deux largeurs donnent deux captures ; (10) une page qui n'a pas fini de charger sort en erreur au délai, sans capture vide ; (11) chaque image écrite n'est pas vide.
    - Commandes : C avec `tests/recreationBancCapture.test.ts`, puis `npm run recreation -- essai-banc` après `npx playwright install chromium`.
    - Fin : les cinq cas purs passent dans `npm test`, et l'essai passe ses six cas.
    - Dépend de : 4.2d. Agent : `implementeur`.
  - [ ] 4.3b Composants posés vus dans le rendu (F2).
    - Objectif : lire dans la page rendue les noms des composants React qui posent chaque élément, et ajouter au graphe de 2.1f les arêtes que l'import ne voit pas, comme un composant passé dans une prop de type nœud.
    - Fichiers : `scripts/recreation/banc/fibres.mjs` (fonction injectée, qui remonte les fibres de chaque élément), fusion dans `releves/code/<étiquette>/_graphe.json` avec `via: "rendu"`.
    - Test d'abord, sur une page inventée où des éléments portent une propriété `__reactFiber$x` simulée, sans React : (1) une fibre `Tag` sous une fibre `Alert` donne l'arête `Alert` vers `Tag` ; (2) un nom qui commence par `styled.` est ignoré ; (3) une arête déjà connue par l'import est fusionnée, et `via` garde les deux sources ; (4) une arête nouvelle est marquée `nouvelle` et passe dans le contrôle de cycle ; (5) une majorité de noms de une ou deux lettres donne `noms-illisibles`, parce qu'une construction minifiée ne se lit pas.
    - Commandes : C avec `tests/recreationBancFibres.test.ts`, puis `npm run recreation -- essai-banc`.
    - Fin : les cinq cas passent.
    - Dépend de : 4.3a, 2.1f. Agent : `implementeur`.
  - [ ] 4.3c Planche par composant et registre (K5, P3).
    - Objectif : construire pour chaque composant une planche qui montre toutes les combinaisons côte à côte, et la montrer dans le registre.
    - Fichiers : `scripts/recreation/banc/planche.mjs`, sortie `banc/planches/<Composant>.html` (une page, images en chemin relatif, aucune ressource externe), champ `planche` dans `registre-donnees.mjs`, lien dans la page de 2.6b.
    - Test d'abord : (1) un plan de six combinaisons dont les captures existent donne une grille de six cellules étiquetées `prop=valeur` ; (2) une capture manquante donne une cellule « manquante » et une ligne dans le résumé, et la planche s'écrit quand même ; (3) les cellules se groupent par marque, puis par largeur ; (4) une destination hors de `banc/planches/` est refusée ; (5) `donnees.json` porte `planche` pour un composant dont le fichier existe ; (6) la page n'appelle aucun hôte externe.
    - Commandes : C avec `tests/recreationBancPlanche.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 4.3a. Agent : `implementeur`.

## Étape 5. Cahier

- [ ] 5.1 Proposer pour chaque valeur relevée la valeur UCM la plus proche, avec l'écart, et grouper les valeurs voisines.
  - Objectif : proposer, jamais corriger. Chaque proposition porte `decision: null` ; le designer la tranche dans le registre (M6). Les sous-lots tiennent K1 et M5.
  - Dépend de : 4.3.
  - [ ] 5.1a Valeurs hors couleur (K1, M5).
    - Objectif : proposer, pour chaque valeur d'espacement, de rayon, d'ombre, de typographie et de dimension relevée dans le code et dans le rendu, la valeur UCM la plus proche avec son écart, et grouper les valeurs voisines.
    - Fichiers : `scripts/recreation/correspondance.mjs`, sortie `valeurs/<Composant>.correspondance.json`. Les valeurs UCM viennent du `tokens.json` d'intencial-library (chemin dans la configuration, `ucm.tokens`) pour ce que Figma porte, et de `packages/kit/src/referentiel/reference.ts` pour les échelles de `layout` et de `typography` qu'aucune variable de Figma ne porte encore : ces propositions portent `source: "reference-du-kit"` et `aCreer: true` (M7). Le script appartient au dépôt : il peut lire `reference.ts`, ce qu'un module consommateur ne ferait pas.
    - Test d'abord : (1) 13 px face à une échelle 12, 16, 20 donne 12 et un écart de 1 ; (2) 14 px, à égalité entre 12 et 16, propose les deux et n'en choisit aucune ; (3, M5) 22 px et 6 px, hors de la grille de 4, proposent 20 ou 24 et 4 ou 8 avec `horsGrille: true` ; (4) 15, 16 et 17 px forment un groupe de trois membres, avec le nombre d'occurrences de chacun ; (5) une valeur exacte donne `ecart: 0` et `exacte: true` ; (6) une ombre à plusieurs couches n'est proposée que face à un style d'effet de même structure, sinon `a-decider` ; (7) une valeur UCM absente de `tokens.json` et présente dans la référence du kit donne `aCreer: true` ; (8) aucune écriture dans un contrat ni dans un fichier de tokens ; (9) chaque proposition porte `decision: null`.
    - Commandes : C avec `tests/recreationCorrespondance.test.ts`.
    - Fin : les neuf cas passent.
    - Dépend de : 2.1d. Agent : `implementeur`.
  - [ ] 5.1b Couleurs (K1, M4).
    - Objectif : proposer pour chaque couleur relevée la couleur UCM la plus proche, marque par marque quand la couleur varie avec la marque.
    - Fichiers : `scripts/recreation/correspondance-couleurs.mjs`, dans le même fichier de sortie. La conversion et la distance reprennent `lireHexa`, `rgb8VersLineaire` et `lineaireVersOklab` de `packages/couleur/src/conversions.ts`, et la distance est celle d'OKLab.
    - Test d'abord : (1) un `#1a73e8` proche d'un token de la marque donne ce token, la distance et l'écart ; (2, M4) une couleur à `varieAvecMarque: true` reçoit une proposition par marque, et une couleur fixe une seule ; (3) `rgba(…, 0.5)` compare la couleur et l'opacité séparément ; (4) deux couleurs plus proches que le seuil de la configuration forment un groupe ; (5) une valeur exacte donne `exacte: true` ; (6) sans palette de marque dans `tokens.json`, la commande sort en erreur claire et ne propose rien ; (7) l'échange de rôle par marque relevé en 2.1d (la couleur secondaire sert de principale) reste une ligne de question, pas une proposition.
    - Commandes : C avec `tests/recreationCorrespondanceCouleurs.test.ts`.
    - Fin : les sept cas passent.
    - Dépend de : 5.1a, 3.1. Agent : `implementeur`.
- [ ] 5.2 Ajouter au registre le cahier et la liste de couverture de chaque composant.
  - Objectif : proposer la forme Figma de chaque ligne de la fiche, tenir la liste de couverture qui enregistre chaque décision, et écrire le cahier court que le registre montre. Les sous-lots tiennent K2, K5, K6, K7, K8 et G3.
  - Dépend de : 5.1, 2.6.
  - [ ] 5.2a Forme Figma des props et des états (K2).
    - Objectif : proposer pour chaque prop et chaque état sa forme dans Figma, parmi axe de variant, booléen, texte, échange d'instance, pièce interne et code seulement. Le lot propose la forme et jamais le nom, que le designer et la nomenclature d'Architect fixent.
    - Fichiers : `scripts/recreation/forme-figma.mjs`, sortie `cahiers/<Composant>.formes.json`.
    - Test d'abord : (1) un `enum` donne `axe-de-variant` ; (2) un `boolean` donne `booleen` ; (3) une prop texte donne `texte` ; (4) `children` donne `slot` et une prop `noeud` donne `echange-d-instance` ; (5) une prop `icon` donne `echange-d-instance` d'`Icon` (F7) ; (6) un gestionnaire ou une fonction donne `code-seulement` ; (7) `hover`, `focus`, `active` et `disabled` donnent `etat` ; (8) une condition de marque de la fiche donne `mode-de-marque` ; (9) un booléen de chargement dont `composes` pose un élément interne donne `a-decider` avec la mention `piece-interne-probable` (F9) ; (10) un objet ou un tableau de données donne `code-seulement` avec la mention `forme-de-contrat-a-proposer` (E9) ; (11) un type inconnu donne `a-decider`.
    - Commandes : C avec `tests/recreationFormeFigma.test.ts`.
    - Fin : les onze cas passent.
    - Dépend de : 5.1a. Agent : `implementeur`.
  - [ ] 5.2b Liste de couverture (K6, K7, K8).
    - Objectif : tenir par composant la liste de couverture, une entrée par identifiant de ligne de la fiche, avec la décision et sa justification, et marquer à refaire ce qu'une décision révisée touche.
    - Fichiers : `scripts/recreation/couverture-liste.mjs` (génération, fusion, `verifierCouverture`), sortie `cahiers/<Composant>.couverture.json`. Une entrée porte `statut` parmi `a-decider`, `dessinee`, `fusionnee-avec`, `abandonnee`, `code-seulement`, puis `avec`, `contrat` (chemin de la cible dans le contrat quand le nom diffère), `ucm` (token choisi parmi les propositions de 5.1), `parce`, `decidePar` et `revision`.
    - Test d'abord : (1) la génération écrit une entrée `a-decider` par identifiant de fiche, et `code-seulement` proposé pour les lignes dont la forme est `code-seulement` ; (2) régénérer garde les décisions par identifiant ; (3) une ligne disparue de la fiche reste visible en `orpheline`, sans être supprimée ; (4, K8) une valeur changée dans la fiche passe l'entrée à `aRefaire: true` avec l'ancienne valeur ; (5, K6) `abandonnee` sans `parce` et `fusionnee-avec` sans `avec` sont refusées, et `avec` désigne un identifiant de la même fiche ; (6, K8) la décision révisée d'un composant pose `aRefaire: "dependance:<nom>"` sur les composants qui le posent (graphe de 2.1f) ; (7, K7) `abandonnee` exige `decidePar`, de valeur libre tant que Q5 est ouverte ; (8) une ligne de valeur choisie parmi les propositions de 5.1 enregistre `ucm`.
    - Commandes : C avec `tests/recreationCouverture.test.ts`.
    - Fin : les huit cas passent.
    - Dépend de : 5.2a, 2.6. Agent : `implementeur-exigeant`, car 2.6, 5.3 et 8.2 lisent la liste.
  - [ ] 5.2c Cahier court et page du registre (K5, G3).
    - Objectif : écrire pour chaque composant un cahier d'une ligne par point, sans la forme du guide en 15 sections que le mainteneur a rejeté, et montrer le cahier, la couverture et la planche dans le registre, avec l'écriture des décisions.
    - Fichiers : `scripts/recreation/cahier.mjs`, `scripts/recreation/textes-cahier.mjs` (toutes les phrases fixes, que la conversation principale écrit avec `rediger-diagnostics-ucm`), sortie `cahiers/<Composant>.cahier.json`, `registre-donnees.mjs` et `registre-page.mjs` (affichage, et `POST /couverture` qui passe par `verifierCouverture`).
    - Test d'abord : (1) le cahier compte une ligne par ligne de fiche qui n'est pas `code-seulement` ; (2) ses sections sont au plus `axes`, `proprietes`, `slots`, `icones`, `etats`, `valeurs` et `questions` ; (3) chaque phrase du cahier d'une fiche inventée vient de `textes-cahier.mjs` ; (4) un point de valeur montre la proposition, l'écart et `decision: null` ; (5) le nombre de questions est celui de la fiche plus les lignes d'agent à confirmer ; (6) `POST /couverture` refuse un `abandonnee` sans `parce` ; (7) `donnees.json` porte `cahier` et `couverture` pour un composant qui les a.
    - Commandes : C avec `tests/recreationCahier.test.ts`.
    - Fin : les sept cas passent, et la conversation principale a écrit les phrases de `textes-cahier.mjs`.
    - Dépend de : 5.2b, 4.3c, 2.6b. Agent : `implementeur`.
- [ ] 5.3 Script du contrôle de couverture : contrat exporté contre relevé et liste de couverture.
  - Objectif : comparer deux contrats, celui de la fiche et celui que le designer a exporté. Une prop, une valeur, un état ou une icône employés, absents du contrat et sans justification dans la liste bloquent. Les sous-lots tiennent E3, E4, E8 et T4.
  - Dépend de : 5.2.
  - [ ] 5.3a Comparaison de la fiche et du contrat (E3, E4, E8).
    - Objectif : lire un contrat par `@ucm-kit/core/modules` et le comparer à la fiche, aux usages et à la liste de couverture.
    - Fichiers : `scripts/recreation/couverture.mjs`, commande `controle-couverture --composant <nom> --contrat <fichier>`, sortie `cahiers/<Composant>.controle.json`, code de sortie 1 quand un constat bloque. Le lot importe `verdictDeVersion` et le type `Contract` de la seule porte permise par `docs/guides/MODULES.md`. Les contrats de test sont écrits à la main, assez pour `props`, `variants` et `icons`.
    - Test d'abord : (1) un contrat à `props.variant` d'`enum` a, b face à une fiche a, b est vert ; (2) la valeur c, employée, absente du contrat et sans justification bloque en `valeur-absente` ; (3) la même valeur `abandonnee` avec `parce` est verte ; (4) une valeur sans usage et absente du contrat donne un signal `a-confirmer`, qui ne bloque pas ; (5) les types `boolean`, `icon` et `slot` se comparent par leur nom ou par `contrat` de la liste ; (6) un état de la fiche absent des variants et du modèle d'états du contrat bloque ; (7, E8) un contrat dont `meta.diagnostics` signale une valeur sans variable donne `valeur-sans-variable`, bloquant si la ligne de fiche est employée ; (8) un contrat que `verdictDeVersion` juge `ancien` ou `recent` est refusé avec un message qui dit quoi faire ; (9) une icône de la fiche absente de `icons` et des props d'icône bloque ; (10) les comportements et l'accessibilité, que le format du contrat ne porte pas (E5), sortent en `hors-contrat`, sans bloquer ; (11, E4) une dérogation d'`ucm deroger` placée dans le dossier de test n'excuse rien, et seule la liste de couverture justifie.
    - Commandes : C avec `tests/recreationControleCouverture.test.ts`, après `npm run build --workspace @ucm-kit/core` par la conversation principale.
    - Fin : les onze cas passent.
    - Dépend de : 5.2b. Agent : `implementeur-exigeant`, car la règle de couverture a plusieurs lecteurs.
  - [ ] 5.3b Rapport et critère de fin d'un composant (T4).
    - Objectif : rendre un rapport par composant et un tableau d'ensemble, et calculer l'état « terminé », qui demande que le contrôle passe sur la fiche courante et que le mainteneur ait coché la liste.
    - Fichiers : `scripts/recreation/couverture-rapport.mjs`, état `controle-passe`, `controle-perime` et `termine` dans `registre-etats.mjs`.
    - Test d'abord : (1) le rapport nomme chaque constat bloquant avec l'identifiant de la fiche et le chemin du contrat ; (2) un contrôle antérieur à la dernière fiche donne `controle-perime`, jamais `controle-passe` ; (3) `termine` exige le contrôle passé et la liste cochée dans `choix.json` ; (4) le tableau d'ensemble compte les composants par état ; (5) le code de sortie est 1 tant qu'un composant retenu bloque.
    - Commandes : C avec `tests/recreationRapportCouverture.test.ts`.
    - Fin : les cinq cas passent.
    - Dépend de : 5.3a. Agent : `implementeur`.

## Étape 7. Passage en masse

- [ ] 6.3 Passer le contrôle de couverture sur les contrats du pilote, et corriger la méthode avant la masse. Dépend de : 6.2, 5.3.
- [ ] 7.1 Relever, cahier, reconcevoir, exporter et contrôler chaque composant retenu, dans l'ordre du graphe de composition : les pièces et les dépendances avant les composés qui les posent (D8). Les variables se créent et se publient par lots de 3 à 5 composants, et chaque lot finit par l'export des tokens (D14, R3). Dépend de : 6.3, 6.4.

## Étape 8. Code et migration

- [ ] 8.1 Reconstruire le code de chaque composant dans intencial-library depuis son contrat, avec la parité de l'adaptateur.
  - Objectif : préparer intencial-library, donner à `ucm-implementer` un dossier complet, et contrôler le code reconstruit. Les sous-lots tiennent C8, R1, R2, R5 à R9, X4, M9 et M10. Le code lui-même s'écrit composant par composant, avec la skill `ucm-implementer`, et chaque composant à calque attend Q62 et chaque composant à dépendance de rendu attend Q65.
  - Dépend de : 6.3.
  - [ ] 8.1a Accueil dans intencial-library (R1, R2, R6, X4).
    - Objectif : préparer le dépôt à recevoir le premier composant. Il lui faut `tsc --noEmit` dans le job `contrats` (case 3 du plan de P18), un lanceur de tests de composants, le chargement des polices libres et des icônes, la plage de versions de React. Le sous-lot n'attend aucun contrat : la case 6.7 le fait au début du pilote.
    - Fichiers, dans le repository intencial-library, sur une branche dont le mainteneur fusionne la demande de fusion : `.github/workflows/ucm.yml`, `package.json`, `package-lock.json`, `tsconfig.json`, la configuration de Vitest avec Testing Library, `src/polices.ts` (polices libres par paquets `@fontsource`, choix par marque plus tard), la déclaration de FontAwesome Pro avec le jeton lu dans une variable d'environnement.
    - Test d'abord, dans le dépôt : (1) `npm ci` puis `npx tsc --noEmit` passent ; (2) un test de fumée rend un `div` sous React 18 et sous React 19 (Q61) ; (3) le job `contrats` lance `tsc` ; (4) aucun `.npmrc` ni `.yarnrc.yml` ne contient de jeton en clair, et un test échoue sur `_authToken=` suivi d'une valeur littérale (S17) ; (5) aucune police commerciale n'est déclarée (M9) ; (6) `npx ucm check` passe encore.
    - Commandes : dans intencial-library, `npm ci`, `npx tsc --noEmit`, `npm test`, `npx ucm check`.
    - Fin : la demande de fusion est ouverte et son CI est vert. La case 3 du plan du socle d'intencial-library se coche avec le hash de la fusion.
    - Dépend de : Q61. Agent : `implementeur`.
  - [ ] 8.1b Dossier de reconstruction et fichier de comportements (R5, C8).
    - Objectif : écrire pour chaque composant le dossier que reçoit `ucm-implementer`, et écrire dans intencial-library le fichier de comportements à côté du contrat.
    - Fichiers : `scripts/recreation/reconstruction.mjs` (commande `preparer-reconstruction <Composant>`, sortie `_local/recreation-composants/reconstruction/<Composant>.md`), `scripts/recreation/comportements-fichier.mjs` (commande `ecrire-comportements`, `verifierComportements`). Le fichier se nomme `<Composant>.comportements.json`, de forme `{ composant, version, lignes: [{ id, declencheur, effet, test }] }` (Q58). Les interfaces d'objets vont dans un `types.ts` du composant, écrit depuis le bloc `types` de la fiche (Q57).
    - Test d'abord : (1) une ligne de comportement encore `aConfirmer` n'entre pas dans le fichier et figure dans la sortie ; (2) `verifierComportements` refuse une ligne sans `effet` et un identifiant en double ; (3, R5) le dossier cite le contrat, la sortie de `ucm guide`, le fichier de comportements, la table de correspondance et la liste de couverture ; (4) il ne cite aucun fichier de la v1 ni de la v2, car le contrat reste la seule source du rendu ; (5) une `ucm` absente donne une erreur qui dit quoi installer ; (6) un composant sans comportement confirmé donne un dossier qui l'écrit, et aucun fichier vide ; (7) une interface d'objet de la fiche donne un `types.ts` qui la reprend telle quelle, marquée « à relire ».
    - Commandes : C avec `tests/recreationReconstruction.test.ts`.
    - Fin : les sept cas passent, et la conversation principale lance la commande sur un contrat du pilote.
    - Dépend de : 5.3b, Q57, Q58. Agent : `implementeur`.
  - [ ] 8.1c Contrôle des comportements et des références de tokens du code reconstruit (R9, R7).
    - Objectif : refuser un composant reconstruit dont un comportement n'a pas de test, ou dont le code cite une variable de token qui n'existe pas.
    - Fichiers : `scripts/recreation/controle-code.mjs`, commande `controle-code --depot <dossier d'intencial-library> --composant <nom>`. Il appelle `ucm tokens references --verifier` sur les fichiers du composant, par une fonction injectable.
    - Test d'abord, avec un dépôt inventé : (1) un comportement sans test bloque ; (2) un test dont le nom contient l'identifiant passe ; (3) un test qui porte le commentaire `// comportement: <id>` passe ; (4) l'identifiant cité par le test d'un autre composant ne compte pas ; (5) une variable de token inconnue dans le code donne un constat avec fichier et ligne ; (6) le code de sortie est 1 quand un constat bloque.
    - Commandes : C avec `tests/recreationControleCode.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 8.1b, Q63. Agent : `implementeur`.
  - [ ] 8.1d Harnais de rendu, planche avant et après, contrastes (R7, R8).
    - Objectif : rendre chaque combinaison du plan avec le code reconstruit, capturer comme en 4.3a, comparer à l'ancien rendu sans jamais bloquer, et vérifier les contrastes sur le rendu de chaque état et de chaque marque.
    - Fichiers : `scripts/recreation/banc/harnais-v3.mjs` (page assemblée par esbuild, déjà dépendance de `tsx`, avec la feuille de `ucm tokens css`), `scripts/recreation/planche-avant-apres.mjs`, `scripts/recreation/contrastes.mjs`, qui reprend `packages/couleur/src/contraste.ts`. Sorties sous `banc/`.
    - Test d'abord : (1) chaque identifiant du plan de 4.2a donne une capture de chaque côté ; (2) une cellule qui n'a qu'un côté est signalée ; (3, R8) un écart de rendu entre l'avant et l'après ne change jamais le code de sortie, qui reste 0 ; (4, R7) `#777777` sur `#ffffff` (4,48) échoue et `#767676` (4,54) passe pour un texte courant, avec le seuil de 3 pour un grand texte ; (5) un état non rendu donne `non-verifie`, jamais « ok » ; (6) un élément désactivé donne `exempte-desactive` ; (7) le résultat se range par état et par marque.
    - Commandes : C avec `tests/recreationHarnais.test.ts`, puis `npm run recreation -- essai-banc`.
    - Fin : les sept cas passent.
    - Dépend de : 8.1c, 4.3a. Agent : `implementeur-exigeant`.
- [ ] 8.2 Écrire pour les développeurs un guide par composant, tiré de la table de correspondance de l'ancienne API vers la nouvelle.
  - Objectif : écrire la table de correspondance, source unique du guide, des codemods et de la liste, puis le guide. Les sous-lots tiennent A3, A6 et K3. Les guides ne touchent aucun dépôt d'application.
  - Dépend de : 6.3.
  - [ ] 8.2a Table de correspondance (K3).
    - Objectif : produire par composant la table de l'ancienne API vers la nouvelle, depuis la liste de couverture, le contrat et les usages.
    - Fichiers : `scripts/recreation/table.mjs`, `scripts/recreation/table-forme.mjs` (`verifierTable`), sorties `tables/<Composant>.table.json` et `tables/_theme.table.json` (chemin de lecture du thème vers variable UCM, tirée des valeurs que le designer a tranchées en 5.1). Une règle porte `ancien`, `nouveau` ou `null`, `statut` parmi `identique`, `renommee`, `valeur-changee`, `retiree`, `acceptee-antd`, `refusee-antd`, `a-ecrire-a-la-main`, et un `exemple` avant et après.
    - Test d'abord, avec une fiche, une liste, un contrat et des usages inventés : (1) une prop `dessinee` sous un autre nom donne `renommee` ; (2) une valeur `fusionnee-avec` donne `valeur-changee` ; (3) une valeur `abandonnee` donne `retiree` avec son `parce` ; (4, C3) une prop d'Ant Design employée et absente du contrat donne `refusee-antd` avec le nombre d'usages, et présente au contrat `acceptee-antd` ; (5) l'exemple s'écrit depuis un usage réel quand la combinaison est simple, sinon `null` ; (6) une ligne de fiche employée sans règle fait échouer la table en `ligne-sans-regle` ; (7) deux lancements rendent les mêmes octets ; (8) `verifierTable` refuse un statut hors liste ; (9) `_theme.table.json` associe `colors.primary` à la variable choisie par `ucm` dans la liste.
    - Commandes : C avec `tests/recreationTable.test.ts`.
    - Fin : les neuf cas passent.
    - Dépend de : 5.3a. Agent : `implementeur-exigeant`, car le guide, les codemods et la liste lisent la table.
  - [ ] 8.2b Guide par composant (A3, A6).
    - Objectif : écrire pour chaque composant un guide en Markdown tiré de sa table, avec l'exemple avant et après de chaque règle et la section des décisions qui reviennent aux développeurs.
    - Fichiers : `scripts/recreation/guide-migration.mjs`, `scripts/recreation/textes-guide.mjs` (phrases fixes, écrites par la conversation principale selon le bloc « Écrire » d'`AGENTS.md`), sortie `migration/guides/<Composant>.md` sous `_local/`, livrée selon Q64 et Q60. Sections : ce qui change, props d'Ant Design, exemples, décisions des développeurs (coexistence des versions, renommage transitoire, règle de lint contre les anciens imports, commit automatique puis manuel, vérification légère et planche avant et après).
    - Test d'abord : (1) le guide d'une table inventée est identique à un fichier attendu ; (2) chaque règle de la table figure une fois dans le guide, aucune ne se perd ; (3) les règles `a-ecrire-a-la-main` forment une section à part, avec leur nombre d'usages ; (4, A6) la section des décisions des développeurs est la même dans tous les guides, écrite une fois ; (5) l'ordre des règles est stable ; (6) les phrases fixes passent `scripts/controle-style.mjs`.
    - Commandes : C avec `tests/recreationGuideMigration.test.ts`.
    - Fin : les six cas passent, et la conversation principale a écrit `textes-guide.mjs`.
    - Dépend de : 8.2a, Q60, Q64. Agent : `implementeur`.
- [ ] 8.3 Écrire les codemods de la table, testés sur des fichiers avant et après, avec le rapport des appels qu'ils ne savent pas réécrire.
  - Objectif : réécrire les appels que la table sait réécrire, signaler les autres par un commentaire `TODO(migration)` et une ligne de rapport, jamais par une supposition. Le chantier ne lance aucun codemod sur un dépôt d'application (A7) ; les tests tournent sur des fichiers inventés. Les sous-lots tiennent A4, U4, S7, C4, C5 et R3.
  - Dépend de : 8.2.
  - [ ] 8.3a Moteur de réécriture par table (A4).
    - Objectif : lire la table, parcourir les fichiers d'un dossier et réécrire les appels par remplacement d'intervalles de texte pris dans l'arbre syntaxique, sans réimprimer le fichier.
    - Fichiers : `scripts/recreation/codemod/moteur.mjs`, `scripts/recreation/codemod/classer.mjs` (la fonction `classerAppel`, que 8.4 importe), `scripts/recreation/codemod/index.mjs`, commande `codemod --table <dossier> --racine <dossier> [--ecrire]`. Par défaut, rien ne s'écrit : la commande montre le diff.
    - Test d'abord, avec des paires `<nom>.tsx.fixture` et `<nom>.apres.tsx.fixture` : (1) `<Tag type="info">` donne `<Tag variant="info">` ; (2) une valeur d'union changée est réécrite ; (3) une prop `retiree` n'est pas supprimée, elle reçoit `TODO(migration)` et une ligne de rapport ; (4) `type={kind}` reçoit un `TODO` ; (5) `{...props}` posé sur le composant reçoit un `TODO` et une ligne `spread` ; (6) un alias d'import (`Tag as T`) est suivi ; (7) une enveloppe de l'application (`const MonTag = (p) => <Tag {...p} />`) est signalée au rapport et n'est pas réécrite ; (8) un deuxième passage ne change rien et n'ajoute aucun `TODO` ; (9) un fichier sans appel garde ses octets ; (10) les fins de ligne CRLF restent ; (11) `type={a ? "x" : "y"}` voit ses deux branches littérales réécrites ; (12) sans `--ecrire`, aucun fichier n'est modifié.
    - Commandes : C avec `tests/recreationCodemod.test.ts`.
    - Fin : les douze cas passent.
    - Dépend de : 8.2a, Q64. Agent : `implementeur-exigeant`, car le moteur, le rapport et la liste de 8.4 lisent `classerAppel`.
  - [ ] 8.3b Rapport des appels non réécrits (A4).
    - Objectif : écrire pour chaque exécution un rapport des appels que le codemod n'a pas réécrits, avec leur raison.
    - Fichiers : `scripts/recreation/codemod/rapport.mjs`, sorties `rapport.json` et `rapport.md` à côté de la copie traitée.
    - Test d'abord : (1) le nombre d'appels réécrits du rapport égale le nombre de modifications ; (2) chaque `TODO(migration)` posé a sa ligne de rapport, et chaque ligne a son `TODO` ; (3) les raisons forment une liste fermée, et une raison inconnue est refusée ; (4) l'ordre est par fichier puis par ligne ; (5) la ligne ne cite pas plus de 80 caractères du code.
    - Commandes : C avec `tests/recreationCodemodRapport.test.ts`.
    - Fin : les cinq cas passent.
    - Dépend de : 8.3a. Agent : `implementeur`.
  - [ ] 8.3c Codemods du thème et des imports (U4, S7, C4, C5, R3).
    - Objectif : réécrire les lectures du thème en variables UCM et les imports de l'ancien paquet vers le point d'entrée de la v3.
    - Fichiers : `scripts/recreation/codemod/theme.mjs`, `scripts/recreation/codemod/imports.mjs`.
    - Test d'abord : (1, U4) `theme.colors.primary` dans une interpolation de styled-components donne la variable CSS de `_theme.table.json`, et un chemin absent de la table donne un `TODO` ; (2, C4 et C5) `useTheme()` donne un `TODO` et une ligne de rapport ; (3, S7) un import par chemin profond vers `…/dist/…/types` vise le point d'entrée unique ; (4) un nom importé que la v3 retire reçoit un `TODO` ; (5) deux imports issus de deux paquets anciens se fusionnent en une instruction ; (6) un `import type` reste un `import type`.
    - Commandes : C avec `tests/recreationCodemodImports.test.ts`.
    - Fin : les six cas passent.
    - Dépend de : 8.3a, Q59, Q60. Agent : `implementeur`.
- [ ] 8.4 Rendre, par application et par fichier, la liste des appels à réécrire.
  - Objectif : écrire la liste que les développeurs suivent, tirée du relevé des usages et de la table, avec les enveloppes de l'application que le codemod signale sans les réécrire. Le lot tient A5, U3 et U5.
  - Fichiers : `scripts/recreation/liste-appels.mjs`, commande `liste-appels --application <nom> --tables <dossier> --usages <fichier>`, sorties `migration/listes/<application>.json` et `.md` sous `_local/`, livrées selon Q64. Le lot importe `classerAppel` de 8.3a.
  - Test d'abord, avec un relevé d'usages et une table inventés : (1) la liste range les appels par fichier, avec composant, ligne, genre et raison ; (2) une prop `renommee` est `automatique`, une prop `retiree` ou une valeur dynamique est `a-la-main` avec sa raison ; (3) une enveloppe de 2.3b est `signalee` ; (4, U3) une surcharge `styled(Composant)` donne `a-verifier-a-la-main` ; (5, U5) un sélecteur de test fragile figure dans une section à part ; (6) sur la même fixture, les nombres de la liste égalent ceux du rapport du codemod en essai à blanc ; (7) une variante morte n'est pas listée ; (8) le composant d'un candidat refusé (U8) est absent ; (9) l'ordre par chemin est stable ; (10) chaque application a ses totaux.
  - Commandes : C avec `tests/recreationListeAppels.test.ts`.
  - Fin : les dix cas passent.
  - Dépend de : 2.2, 8.3, Q64. Agent : `implementeur`.
- [ ] 8.5 Relecture du code v3 de chaque composant par les développeurs, dans la demande de fusion d'intencial-library de la case 8.1 (O16, V29). Dépend de : 8.1.

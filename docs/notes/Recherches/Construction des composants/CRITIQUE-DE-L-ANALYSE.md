# Critique de l'analyse des pistes

Cette critique met à l'épreuve l'[analyse des pistes](./ANALYSE-DES-PISTES.md). Elle attaque d'abord la solution retenue (section 3 de l'analyse), étape par étape, puis ses chiffres, ses verdicts et ses essais. Chaque preuve porte sa nature (fichier du dépôt, calcul, source web relue), et une déduction sans preuve directe porte la mention « inférence ». Les faits du client restent dans `_local/recreation-composants/` ; ce document n'en garde que des rangs et des nombres.

Sources du dépôt relues : l'analyse, la [recherche de P31](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md) (sections 6 et 6 bis, décisions, Q10 à Q18), l'[étude de la génération](./ETUDE-GENERATION.md), le [plan de P31](./PLAN-P31.md), le [plan de P30](../Recreation%20des%20composants/PLAN-P30.md), sa [recherche](../Recreation%20des%20composants/RECHERCHE-RECREATION-DES-COMPOSANTS.md) et sa [carte](../Recreation%20des%20composants/CARTE-DU-WORKFLOW.md), le [plan de P22](../Pièces%20internes/PLAN-P22.md) et ses [décisions](https://github.com/Vassili-g/UCM-Toolkit/blob/a24f27ac/docs/notes/Recherches/Pi%C3%A8ces%20internes/DECISIONS-P22.md), le code cité (`packages/plugin-architect/src/fenetre.ts`, `src/ecriture/liaisons.ts`, `SPEC.md`, `packages/plugin-socle/tests/generateur/`), et, en local, le relevé de la library Figma actuelle, le relevé des imports et le relevé des occurrences JSX.

## 1. La solution retenue, de bout en bout

### 1.1 Où chaque étape échoue

| Étape | Scénario d'échec sur un vrai composant | Ce que le mainteneur perd |
|---|---|---|
| 1. Relever | Aucun outil du marché ne rattache un style conditionnel de styled-components à sa prop (recherche de P30, section 5), et la source compte 455 interpolations dynamiques. Ce que le script ne lit pas devient une ligne « à confirmer », et la description ne lit que les lignes confirmées (A1). Un état de survol écrit par interpolation manque donc à la grille. | Un état manquant se rattrape par une relance, qui ajoute (Q4). Un état en trop devient une variante orpheline, et Q10 reste ouverte. |
| 2. Décider | Le registre (2.6a, 2.6b), les valeurs proposées (5.1) et la forme Figma (5.2a) n'existent pas. 0 des 35 sous-lots des étapes 2, 4 et 5 de P30 est coché. 5.1 dépend du banc (4.3). Pour un menu déroulant ou une fenêtre modale que dessinait Ant Design, le banc doit ouvrir le calque (4.2c) avant de livrer une seule valeur. | Tant que le registre manque, le mainteneur décide dans Figma comme aujourd'hui, et la solution ne démarre pas. |
| 3. Décrire | Sans le bloc `cas`, la description ne dit plus quelle case change de structure. Le Button de la library actuelle a quatre axes (5 types, 3 tailles, 5 états, 3 sous-types). Si les types et les sous-types sont deux axes de style, la grille A2 compte 15 lignes et 5 colonnes. | 75 cases, donc jusqu'à 75 questions de dossier pour un débutant, au lieu des 15 que l'analyse cite pour le Button mesuré, qui n'a qu'un axe de style. |
| 4. Dessiner | Le designer décide seul ce qui est une « structure distincte ». S'il oublie une case dont la structure change (un état de chargement qui remplace le libellé, un état désactivé qui retire le contour), la règle de l'étude (section 5) copie le modèle le plus proche, sans question tant qu'aucune égalité ne se présente. | Toutes les variantes de la case sont fausses (6 sur le Button mesuré, une par couleur), sans alerte. La relance ne les touche pas (Q4), et le diff de mise à jour est rejeté (A4) : il les supprime et relance à la main. |
| 5. Construire | Deux fichiers et une publication par composant (F3 et F4 de P30). Une écriture coupée au milieu d'une variante laisse une variante créée et à moitié liée. La relance la compte comme existante et ne la complète pas (Q4). | Une variante restée en dur. Sous N2, ses couleurs sont des surcharges d'instance, que ni C25 ni C29 ne voient (recherche de P31, section 6 bis). |
| 6. Vérifier | La définition de « fini » (section 1) et le critère d'E4 demandent « aucun C25 ni C29 ». Ces deux constats sautent toute instance imbriquée (`constatsManquantsParEtapes`, `corrections.ts`). Un Button construit en N2 porte toutes ses couleurs en surcharge d'instance : il passe le critère même si toutes ses couleurs sont en dur. Le contrôle de couverture (5.3 de P30) n'existe pas. | Un composant déclaré fini et faux, découvert à l'export ou à la reconstruction du code. |

Quatre composants réels, rangés du plus favorable au moins favorable :

| Composant | Ce que fait la solution | Bilan |
|---|---|---|
| Button à plus de 300 combinaisons | N1 ne retire qu'une valeur morte (Q15). Le Button compte 212 occurrences JSX, v1 et v2 confondues, dans une centaine de fichiers : peu de ses valeurs seront mortes (inférence). 300 variantes à 18 liaisons font 5 400 liaisons dans un seul jeu. Le skill de Figma coupe un jeu au-delà de 30 combinaisons, et le support de Figma conseille de scinder un grand jeu ; le contrat lit un jeu par composant. | C'est le seul cas où la construction gagne plusieurs heures. Il tient si le jeu tient en mémoire. |
| Composant à calque (menu déroulant, fenêtre modale) | Peu de variantes, un arbre profond. La description n'a plus d'arbre, et une fenêtre modale n'a pas d'axe d'état, donc la grille A2 est vide. | Gain des parts (b) à (d) proche de zéro. Le travail est le dessin (a). |
| Composant composé (une Card qui pose des Button et des Tag) | Le clonage copie les instances des dépendances. P-a lit sous la frontière des instances. Appliquée à une dépendance au lieu d'une pièce, cette lecture lie un calque du Button aux tokens de la Card, contre la règle « un layer ne se lie qu'aux tokens de son composant ». Le prédicat de classification existe (case 4.1 de P22), et l'analyse ne dit pas que la construction le lit. | Une liaison fausse posée par l'outil, que P-c (contrôle de la règle) n'attrape pas encore. |
| Tag simple | 4 à 9 variantes. L'analyse lui donne elle-même 0,2 h de gain (section 3). La library actuelle range ses Tag en 11 jeux : la décision de fusion, part (a), domine. | Le détour par le fichier des tokens et la publication coûte autant que la duplication à la main. |

### 1.2 Les choix structurants

- La vue Construction. Elle ajoute un écran, ses états de galerie et au moins trois tours de maquettes, dans une fenêtre de 500 px (`fenetre.ts`). L'analyse cite NN/g pour « ne pas imposer l'ordre » ; l'article dit l'inverse (imposer l'ordre, sinon ne pas faire d'assistant) et réserve l'assistant aux tâches rares, avec une voie rapide pour l'usager fréquent. Le mainteneur construira environ 70 composants pendant le chantier : c'est l'usager fréquent. La Préparation a déjà une liste à cocher, que la question par case complète sans nouvelle vue.
- La description sans arbre. L'analyse retire le bloc `cas` parce que « chaque structure a son modèle dessiné ». Le raisonnement est circulaire : rien ne vérifie que chaque structure a son modèle, puisque seul `cas` disait quelle case change de structure. La fiche du relevé le sait pourtant (2.1d de P30, styles conditionnels). Il faut garder dans la description un drapeau par case, « structure distincte », tiré de la fiche, et faire d'une case marquée sans modèle une question, jamais une copie du plus proche.
- Une variante modèle par structure distincte. Personne d'autre que le designer ne décide qu'une structure est distincte. Une erreur produit une case entière fausse en silence (tableau 1.1, étape 4). La copie du modèle le plus proche est une supposition de structure, que la règle « aucune supposition de mapping » écarterait si elle portait sur un token.
- La liaison par la grammaire seule. Dans la mesure 6 bis, aucune des 582 bonnes cibles ne reprend le nom du token du designer, le plan propose 62 variables là où le designer en avait écrit 192, et le fichier du mainteneur écrit son thème `Primary/Solid/default`, que la grammaire ne trouve pas (0 couleur sur 90 sans la recherche sans casse). Un axe que le référentiel ne classe pas (un axe `libre`, ou un sous-type propre au client) n'a aucune règle : chaque valeur devient une question.
- N2, les variantes en instances d'une pièce. Quatre failles. Primo, l'analyse affirme en A10 « liaison de pièce dans l'instance, jamais dans le maître, confirmée par la mesure (612 des 764 liaisons) ». La recherche dit que ces 612 liaisons sont « dans des instances, en surcharge ou dans le maître de la pièce » : la mesure ne sépare pas les deux, et la décision D8 de P22 recommande l'inverse (« couleur réelle dans le maître, couleur d'aperçu dans l'instance »), en attente de la maquette de P31. Secundo, une surcharge saute quand le maître change de structure (calque enveloppé, renommé, réordonné), d'après le personnel de Figma sur son forum ; sous N2, toute l'identité d'une variante tient dans ses surcharges, et E3 ne teste qu'une marge. Tertio, `.sizeWrapperButton` est exposée dans 90 variantes sur 90, donc un wrapper selon D1 de P22, dont les propriétés entrent dans l'API de l'hôte ; N2 doit trancher l'exposition, ce qui change le contrat. Quarto, N2 transforme le modèle dessiné en maître d'une pièce, ce qui contredit A3 (« la relance ne fait qu'ajouter des nœuds ») et l'idée retenue de N8 (« le modèle reste la première variante du jeu, avec son identifiant »).
- La construction en deux temps autour de la publication. Chaque itération qui ajoute une variable repasse par le fichier des tokens, la publication et le fichier des composants. Figma garde les variables d'une library 5 à 10 s (`SPEC.md` d'Architect). L'analyse ne dit pas ce que fait « Construire » quand le designer a oublié de publier.
- La reprise après interruption. « La relance ne crée que les variantes manquantes » laisse une variante à moitié écrite telle quelle. L'étude cite le remède du socle (`template/ecriture.ts`) : écrire un nœud hors de l'arbre, puis le ranger d'un geste. L'analyse ne le reprend pas.
- Le retour arrière. La documentation de `commitUndo` dit que les actions d'un plugin ne sont pas versées à l'historique sans cet appel, et ne dit rien d'une écriture asynchrone. Architect pose son point après toutes les écritures d'un lot (`ecrireLeLot`, `liaisons.ts`), et ses lots sont courts. Une construction de 90 à 300 variantes rend la main pendant plusieurs dizaines de secondes : une retouche du designer sur le canevas pendant ce temps entre dans le même historique (inférence, que l'issue 4158 de prism3 pose comme non vérifiée). Les variables vivent dans l'autre fichier et s'annulent par l'Historique d'Architect, pas par Ctrl+Z. Un Ctrl+Z ne défait plus rien après la fermeture du fichier. « Un seul Ctrl+Z » ne défait donc que la moitié de la construction, et seulement dans la session.

### 1.3 Ce qui casse après la construction

- La description change. Une valeur ajoutée marche (relance). Une valeur retirée laisse des orphelines que le contrat publie, et Q10 est ouverte. Une valeur renommée sans `renomme` donne un retrait et un ajout, donc des doublons. Un axe ajouté qui doit entrer dans le nom des tokens éclate chaque variable existante en plusieurs : la Nomenclature renomme une variable en une autre, elle n'en fait pas plusieurs. L'étude (section 6) le pose en question ; l'analyse le compte comme couvert pour rejeter A4.
- Le designer retouche une variante construite. Sous N2, la retouche est une surcharge. La relance ne la voit pas, et aucun diff ne la compare au plan, puisque A4 est rejetée. L'écart reste muet jusqu'au contrôle de couverture, qui ne compare que les props et les valeurs, pas les liaisons.
- Deux composants partagent une pièce. D7 de P22 décrit la pièce dans chaque hôte, sans détection. Sous N2, le maître porte les tokens du premier hôte comme couleurs d'aperçu. Une surcharge oubliée dans le second hôte lui montre le token du premier, contre la règle des tokens du composant ; la contre-expertise de P22 décrit un cas voisin où Figma montre la couleur du maître et le contrat n'en publie aucune. Un dessin retouché pour le premier hôte change le second en silence.

### 1.4 Les dépendances non livrées

| Dépendance | État dans le dépôt | Ce qui l'attend |
|---|---|---|
| Gains P-a à P-e, question par case, règle `ring`, recherche sans casse | 0 lot écrit | Toute la qualité de liaison, construction comprise |
| Relevé, usages, banc, cahier et registre de P30 | 65 cases ouvertes, 6 cochées | La description par script (A1) : le nouveau sous-lot 5.2d attend 5.2a, qui attend 5.1a et 2.1d ; 5.1 attend le banc (4.3). La chaîne compte 14 sous-lots environ (calcul sur les « Dépend de » du plan). |
| Contrat 15.0 de P22 | 55 cases ouvertes, 46 cochées ; les lots du moteur 5.1 à 5.12 sont ouverts | L'export d'une variante bâtie sur une pièce (N2) |
| P31 lui-même | 4 cases de P22 attendent P31 (0.15, 5.4b, 8.4, 8.5) | Une attente circulaire : N2 attend l'export de P22, et D8 de P22 attend la maquette de P31 |
| Cahier du pilote (6.1 de P30) | ouvert, attend les étapes 2 à 5 | E1, qui demande « le modèle du Button du pilote » : E1 ne peut pas passer en premier, sauf sur un autre Button |

Calcul de délai, inférence. La chaîne de P30 (14 sous-lots), les 9 lots de la construction et la vingtaine de lots du moteur de P22 font environ 43 lots. À une demi-journée d'agent par lot et deux agents à la fois, cela fait 11 jours ouvrés sans relecture ni recette. Le gain médian de la construction (section 3) vaut moins de deux jours du mainteneur. La solution arrive donc après le moment où elle aurait rendu son temps, sauf si on la découple de P22 (pas de N2) et de P30 (description écrite à la main).

### 1.5 Une solution plus courte, qui garde l'essentiel du gain

Elle tient en quatre gestes.

1. Livrer d'abord les gains P-a à P-e, la question par case, la règle `ring` et la recherche sans casse, plus l'écriture d'une liaison dans une surcharge d'instance (8.3 et 8.4 de P22). L'analyse met déjà ces lots en tête, sans maquette (décision Q7).
2. Pour la part (b), un plugin jetable dans `_local/`, comme `relier-variantes` ou `releve-alias`, clone la variante dessinée en dur sur chaque combinaison et la nomme, sans rien lier. Le script officiel de Figma `createComponentWithVariants.js` fait le produit des axes et `combineAsVariants` en 141 lignes ; il crée des composants vides, et la version qui clone un modèle a la même taille (inférence).
3. La Préparation actuelle (Préparer, Créer, publication, Lier) crée les variables et lie, avec les règles du kit réparées au geste 1. Ce sont les règles que la construction emploierait.
4. Avant la première publication d'un composant, refaire le jeu revient à le supprimer et à recloner. Aucune instance n'existe encore hors du fichier, donc la perte de clé que décrit Vallaure ne joue pas (inférence ; une pièce déjà posée dans un composé fait exception).

| Critère | Construction de l'analyse | Solution courte |
|---|---|---|
| Lots d'agent | 9, plus E2 et E3 | 2 à 3, plus une demi-journée pour le plugin jetable |
| Maquettes | au moins 3 tours pour une vue neuve | la question par case entre dans la liste de la Préparation |
| Promesse d'Architect (`SPEC.md`) | change : Architect crée des nœuds | inchangée |
| Après le chantier | un domaine de plus dans un plugin de 39 300 lignes de TypeScript | plugin supprimé à la fin, comme le veut la décision « Outillage » de P30 |
| Parts (c) et (d) | règles du kit | les mêmes règles du kit |
| Part (b) | un geste | un geste du plugin jetable |
| Ce qu'elle perd | | la grille visible, remplacée par une liste ; la propagation N2, remplacée par une regénération avant publication ; le point d'annulation unique |
| Gain marginal de la construction sur elle | 1,8 à 4,4 h sur tout le chantier (section 3) | |

## 2. Tableau des failles

| Gravité | Visé (section de l'analyse) | Faille | Preuve | À changer |
|---|---|---|---|---|
| bloquante | 3, « Le gain estimé est de 54 heures sur 116 » | La référence est le chemin tout manuel. L'analyse livre pourtant d'abord P-a à P-e, qui portent les mêmes règles que la construction. Le gain des sept lots de construction se limite à la part (b) et à quelques clics. | A9 : « la partie déterministe porte l'essentiel des parts (b) à (d) » et « se confond avec A1 et le plan de construction ». Calcul, section 3 : 4,4 h de gain marginal avec les hypothèses de l'analyse. | Comparer la construction à la solution courte (1.5), pas au tout manuel. |
| bloquante | 1, H1 et H2 (40 composants en trois classes) | Le relevé local des occurrences JSX compte 76 composants posés, dont 3 primitives de texte ou de mise en page qui font, avec le Button, 74 % des 1 770 occurrences. 2 composants à grand jeu de variants seulement dépassent 40 occurrences. | Calcul sur `_local/recreation-composants/occurrences/`, section 3.2. | Refaire l'estimation sur l'usage (section 3). |
| bloquante | 4, E1 | E1 mesure (b) à (d) à la main avant P-a à P-e, et extrapole une rangée de 5 variantes aux 90 en multipliant par 18 : le temps d'installation de la première rangée se multiplie aussi, ce qui gonfle la référence (inférence). E1 demande le Button du pilote, que la case 6.1 de P30 n'a pas encore. | `PLAN-P30.md`, case 6.1 et ses dépendances. | Chronométrer deux rangées séparément sur un Button existant, et mesurer (b) seule après P-a à P-e. |
| bloquante | 1, définition de « fini » ; 4, critère d'E4 | « Aucun C25 ni C29 » est vrai par construction sous N2 : ces constats sautent les instances imbriquées. | Recherche de P31, section 6 bis ; `corrections.ts`. | Critère : liaisons posées contre liaisons attendues, plus le contrôle de couverture, avec P-a livré avant E4. |
| bloquante | 2, A10, « liaison de pièce dans l'instance, jamais dans le maître : confirmée par la mesure (612 des 764) » | La mesure compte ensemble les surcharges et le maître. La phrase contredit la recommandation D8 de P22 et préempte une décision du mainteneur. | Recherche de P31, section 6 ; `DECISIONS-P22.md`, ligne D8. | Retirer la confirmation ; laisser D8 à la case 0.15 de P22 ; compter à part surcharges et maître dans la capture. |
| bloquante | 2, N2, gain « une marge, une icône déplacée se propage aux 90 variantes » | Un calque déplacé, enveloppé ou renommé dans le maître remet les surcharges à zéro. Sous N2, les surcharges portent toutes les liaisons d'une variante. | Réponses du personnel de Figma (forum, deux fils) ; règle « Preserve overrides » citée sur le forum. | E3 teste un changement de structure, pas seulement une marge ; N2 tombe si les surcharges sautent. |
| sérieuse | 1, faits de référence, « Le Button de la library Figma actuelle compte 150 variantes » ; H2 | La library actuelle sert de mesure de taille, alors que 4 de ses pages portent 780 variantes pour 294 occurrences JSX, et que 22 pages (255 variantes) n'ont aucun composant de bibliothèque dans le code. | Rapprochement local de la library et du code, section 3.2. | Tirer les classes de l'usage et du relevé du code, jamais de la library. |
| sérieuse | 1, H3, « une liaison de couleur en 15 secondes », (d) = 2,5 h pour un lourd | Aucune source ne mesure ce geste. Un designer duplique une rangée déjà liée, et « Selection colors » lie d’un geste une couleur en dur à une variable sur tous les calques sélectionnés qui la portent. | Fonction native de Figma décrite par plusieurs guides (section 7). | E1 chronomètre la pratique réelle du mainteneur. |
| sérieuse | 2, A4, « Chaque cas a déjà un geste » | Faux pour un axe qui entre dans le nom des tokens (une variable en devient plusieurs) et pour l'écart d'une variante retouchée. | `ETUDE-GENERATION.md`, section 6, ligne « un axe ajouté ». | Garder un diff en lecture seule, ou écrire la perte. |
| sérieuse | 2, A3, Q14, « un seul Ctrl+Z » | Écriture asynchrone longue, retouches du designer pendant l'écriture, variables dans l'autre fichier, historique perdu à la fermeture. | Documentation de `commitUndo` ; issue 4158 et PR 4267 de prism3 (non vérifié en vrai Figma) ; `liaisons.ts`. | E3 teste une retouche pendant l'écriture, deux constructions de suite et un Ctrl+Z après réouverture ; le rapport dit où s'annulent les variables. |
| sérieuse | 2, A5, « reprend par une relance » | Une variante à moitié écrite compte comme existante. | Q4 ; `template/ecriture.ts` cité par l'étude, section 4. | Écrire chaque variante hors de l'arbre, puis la ranger d'un geste. |
| sérieuse | 3, « une case sans modèle prend le modèle le plus proche » | Supposition de structure muette, sans liste des structures distinctes. | Étude, section 5 ; analyse, A10. | Drapeau « structure distincte » par case, tiré de la fiche ; case marquée sans modèle : question. |
| sérieuse | 2, M1, citation de NN/g | Contresens : NN/g demande d'imposer l'ordre et réserve l'assistant aux tâches rares. | [NN/g, wizards](https://www.nngroup.com/articles/wizards/). | Corriger ; l'usage fréquent plaide pour une liste. |
| sérieuse | 3, coût « six heures du mainteneur » | Aucune recette Figma des lots n'est comptée. Depuis sa reprise, Architect a reçu 370 commits, dont 91 de correction ou de fiabilisation, deux rondes de recette archivées et deux plans de fiabilisation. | `git log -- packages/plugin-architect` ; `docs/notes/Archives/UCM Architect/`. | Compter 2 à 4 rondes de recette, soit 13 à 20 h. |
| sérieuse | 3, « Le contrat 15.0 de P22 précède l'export » | Une phrase pour 55 cases ouvertes et une attente circulaire. | `PLAN-P22.md`, cases 0.15, 5.4b, 8.4, 8.5. | Sortir N2 de la première version. |
| sérieuse | 2, N3, « aucune variable ne sort de story.to.design » | Argument hors sujet : la solution crée les variables depuis des valeurs en dur (mesure 6 bis). La confidentialité tient moins : l'agent local de story.to.design garde les données sur le poste, selon l'éditeur. | [Variables](https://divriots.com/story.to.design/docs/variables/) ; [Connexion locale](https://divriots.com/story.to.design/docs/connect-your-storybook/). | Fonder le rejet sur un nettoyage mesuré, en une heure. |
| sérieuse | 2, A2, « 15 réponses au lieu de 90 variants » | Vrai pour un axe de style ; 75 cases pour deux axes de style. | Relevé local de la library : quatre axes au Button. | Une réponse par colonne d'état et par famille de style, ou une règle par défaut. |
| sérieuse | 2, N2 contre A3 et N8 | N2 transforme le modèle ; A3 dit que la construction ne fait qu'ajouter ; N8 garde le modèle comme première variante. | L'analyse elle-même. | Choisir. |
| sérieuse | 4, E2, « 855 des 900 liaisons » | Les 540 tailles passent déjà aujourd'hui : le seuil n'exige que 315 couleurs sur 360. Les règles se corrigent et se testent sur le même Button. | Recherche de P31, section 6 bis, tableau des écarts. | Seuil séparé sur les couleurs ; second essai sur la capture d'Alert de `_local/recettes/`. |
| sérieuse | 4, E3, « 300 variantes en moins de 2 minutes » | La vitesse n'est pas le risque : 200 variables se créent en 0,30 s dans une mesure publiée. | [figma-mcp-bridge, PR 5](https://github.com/realSeyed/figma-mcp-bridge/pull/5). | Remplacer par les tests de structure et d'annulation. |
| sérieuse | 4, E4, « au plus la moitié de la référence E1 » | Le même Button dessiné deux fois : le second dessin profite du premier. | Inférence. | Comparer les parts (b) à (e) seules, ou un autre composant. |
| mineure | 1, « un jeu de variants interactif, 20 minutes » | La page de l'aide indique seulement « Length: 10 minutes », la durée d'un tutoriel. | [Aide Figma](https://help.figma.com/hc/en-us/articles/14078912322199-Create-a-simple-button-component). | Retirer les 20 minutes. |
| mineure | 1, Lenka Studio, « deux à trois heures » pour Size × Hierarchy × State × Icon | Les deux à trois heures portent sur tout le système du guide, pas sur ce bouton. | [Lenka Studio](https://lenkastudio.com/blog/how-to-build-component-variant-system-figma). | Corriger la citation. |
| mineure | 1, H2, « une vingtaine d'emplacements de couleur » | Le Button mesuré a 4 liaisons de couleur par variant (360 sur 90). | Recherche de P31, section 6 bis. | Une seule définition de l'emplacement. |
| mineure | 3, total 62,4 h | Le lourd fait 3,15 h, arrondi à 3,2 ; le total exact est 62,0 h. | Calcul. | Sans effet sur la conclusion. |
| mineure | 2, N7 | Check designs n'existe que sur les offres Organization et Enterprise. | [Aide Figma](https://help.figma.com/hc/en-us/articles/39592284074263-Check-designs-in-Figma). | Raison de plus pour le rejet. |
| mineure | 2, M2, Vallaure et azukiazusa | Citées pour leurs défauts seulement : Vallaure a bâti sa bibliothèque par agent, composant par composant ; l'essai d'azukiazusa a créé et employé des variables. | Sources relues (section 7). | Citer les deux faces. |
| mineure | 2, N8 | StateBuilder, gratuit, crée un jeu nommé depuis un composant de base ; l'analyse ne cite qu'Instancer et figma-console-mcp. | [BiblioKit](https://www.bibliokit.com/use-cases/build-component-variants-figma), page de l'éditeur. | L'essayer pour la part (b). |

## 3. Recalcul des estimations

### 3.1 L'arithmétique de l'analyse

Les tableaux de la section 1 sont justes : 60 + 40 + 16 = 116 h, dont 40 h de part (a) et 76 h de parts (b) à (e). La cible fait 62,0 h (25,2 + 24 + 12,8), et non 62,4. Le gain se répartit ainsi : 34,8 h sur les 8 lourds (4,35 h chacun), 16 h sur les 16 moyens, 3,2 h sur les 16 légers. 64 % du gain repose donc sur 8 composants lourds.

### 3.2 L'usage réel

Le relevé local des occurrences JSX, v1 et v2 dans les deux applications, compte 1 770 occurrences de 76 composants, après fusion des noms communs aux deux versions et des deux fenêtres modales.

- 4 composants font 74 % des occurrences : 3 primitives (deux de texte, une de mise en page) et le Button (212 occurrences). En Figma, une primitive est un style de texte ou un cadre en auto layout, pas un jeu de variants.
- 7 composants couvrent 80 % des occurrences, et 31 en couvrent 95 %.
- Hors des 5 primitives (71 composants, 659 occurrences), 18 composants couvrent 80 % et 47 en couvrent 95 %.
- 5 composants hors primitives dépassent 40 occurrences : Button (212), Input (60), Modal (44), Label (44), Icon (43). Alert en a 15, Tag 11, Card 10.
- 59 composants ont 6 occurrences ou moins, pour 9 % des occurrences. 32 en ont 2 ou moins, pour 2,7 %.

Croisé avec la library Figma actuelle (191 jeux, médiane de 3 variantes, 4 jeux de 60 variantes ou plus), le nombre de composants lourds réellement employés tombe à 2 (Button, Input), plus une famille de cellules de tableau, posée environ 22 fois par six composants de tableau. Le quatrième grand jeu est un jeu d'icônes, que P32 génère. Modal et Label sont employés mais ont peu de variantes, et Icon relève de P32.

La longue traîne coûte plus qu'elle ne pèse. Avec les durées de l'analyse, les 59 composants de 6 occurrences ou moins coûtent environ 68 h si on les range en légers à 1,15 h (dessin compris), soit 60 % des heures de la référence médiane pour 9 % des occurrences.

La library Figma actuelle ne mesure pas ce que le code emploie. Le rapprochement local, par nom et avec quelques faux positifs, range ses 45 pages ainsi.

- 23 pages, 1 072 variantes, ont un composant de bibliothèque du même nom dans le code. 4 d'entre elles portent 780 variantes pour 294 occurrences JSX : la page Table a 393 variantes pour 11 occurrences, Button 227 pour 212, Input 106 pour 60, Tag 54 pour 11.
- 6 pages, 143 variantes, correspondent à un composant défini dans une application, posé dans 0 ou 1 fichier.
- 16 pages, 112 variantes, n'ont aucun composant du même nom dans le code.
- À l'inverse, 54 composants posés dans le code, soit 1 143 occurrences, n'ont pas de page du même nom. Hors des primitives, il en reste 50, pour 202 occurrences, dont la famille des fenêtres modales (44).

Trois conséquences. L'analyse tire la taille des jeux du Button (150 variantes, F11) et la classe des lourds de la library actuelle, alors que sa masse de variantes porte sur ce que le code emploie peu : une estimation par les variantes de la library surestime la part (b) à (d) des tableaux et des Tag. Les 22 pages sans composant de bibliothèque (255 variantes) sortent du périmètre tant qu'aucune application ne les pose, ce qui confirme la crainte du mainteneur et la décision S15. Pour les 50 composants employés sans page, la seule référence visuelle est le rendu du banc (4.3c de P30), qui n'existe pas encore ; leur part (a) est la plus lourde du chantier, et c'est là qu'un import du rendu (N3) servirait de point de départ.

### 3.3 Trois jeux d'hypothèses

| | Optimiste (l'analyse) | Médian | Pessimiste |
|---|---|---|---|
| Composants | 40 | 71, plus 5 primitives | 71, plus 5 primitives |
| Lourds, moyens, légers | 8, 16, 16 | 3, 8, 60 | 2, 6, 63 |
| Part (a) lourd, moyen, léger (h) | 2 ; 1 ; 0,5 | 4 ; 1,5 ; 0,75 | 4 ; 1,5 ; 0,75 |
| Parts (b) à (e) à la main (h) | 5,5 ; 1,5 ; 0,5 | 3 ; 1 ; 0,4 | 2 ; 0,75 ; 0,3 |
| Parts (b) à (e) avec la construction (h) | 1,15 ; 0,5 ; 0,3 | 1,15 ; 0,5 ; 0,4 | 1,5 ; 0,6 ; à la main |
| Référence | 116 h | 112,5 h | 94,2 h |
| Avec la construction | 62,0 h | 103,0 h | 92,3 h |
| Gain | 54 h | 9,6 h | 1,9 h |
| Coût de l'outil pour le mainteneur | 6 h | 13 h | 20 h |
| Gain net | 48 h | − 3,4 h | − 18 h |
| Gain de la construction sur la solution courte (1.5) | 4,4 h | 1,8 h | moins de 1 h |

Le jeu médian prend la part (a) d'un lourd à 4 h, d'après le bouton à marques qui a pris « presque une journée » (Figma Flow), et compte les 5 primitives à 0,5 h chacune, sans gain d'outil. Il prend la part (b) à (e) manuelle d'un lourd à 3 h, parce que la duplication d’une rangée liée et « Selection colors » remplacent la pose une par une (inférence, à mesurer par E1). Le coût de 13 h compte 4 tours de maquettes, E1, E3, E4 et 3 rondes de recette. La solution courte garde 1,6 h, 0,55 h et 0,4 h par lourd, moyen et léger. Le pessimiste prend le seuil d'E1 (2 h pour un lourd), 75 questions de grille sur le Button et des retours en arrière.

Une piste à part pèse plus que l'outil. Avec les hypothèses médianes, recréer d'abord les 18 composants qui couvrent 80 % des occurrences hors primitives, plus les 5 primitives, coûte environ 52 h, au lieu de 112,5 h, si les 3 lourds et les 8 moyens sont parmi ces 18 (inférence). Le report de la traîne retire 61 h de la première vague sans une ligne de code.

### 3.4 Le seuil de rentabilité

Le gain s'écrit nL × gL + nM × gM, et doit dépasser le coût C de l'outil pour le mainteneur.

- Avec les gains de l'analyse (4,35 h par lourd, 1 h par moyen) et C = 6 h, deux lourds remboursent l'outil.
- Avec les gains médians (1,85 h par lourd, 0,5 h par moyen) et C = 13 h, les 3 lourds réellement employés rendent 5,6 h. Il faut encore 15 moyens, et il n'en existe que 8 : l'outil ne se rembourse pas.
- Contre la solution courte, le gain marginal tombe à 0,45 h par lourd. Il faudrait 29 lourds pour rembourser 13 h.
- Dessiner à la main les 2 à 3 lourds réellement employés coûte 6 à 9 h de parts (b) à (e) selon le jeu médian, et 11 à 16,5 h selon l'analyse.

Le seuil d'E1 (2 h) n'est pas tiré de ce calcul. Contre la solution courte, la construction ne vaut ses lots que si la part (b) seule, dupliquer et nommer, dépasse 4,5 h par lourd avec 3 lourds, et qu'aucun plugin jetable ne la fait.

Le coût en agent s'ajoute : 9 lots, une journée pour E2, une demi-journée pour E3 et les corrections après chaque recette.

## 4. Verdicts renversés ou mis en doute

- La construction dans Architect (voie B, sept lots). Mise en doute. La solution courte obtient les mêmes parts (c) et (d) avec les mêmes règles du kit, et la part (b) par un plugin jetable. La construction ne garde un sens que si E1, refait, mesure plus de 4,5 h de duplication par lourd.
- M1, la vue Construction. Renversé pour ce chantier. NN/g dit l'inverse de ce qui est cité, l'usage est fréquent, et la liste de la Préparation porte la question par case sans nouvel écran.
- N2, les variantes en instances d'une pièce. Renversé pour la première version. Les surcharges sautent au premier changement de structure, l'export attend P22, D8 de P22 recommande l'inverse, et C25 ne voit pas les surcharges.
- A4, la mise à jour. Mise en doute du rejet. Un axe ajouté qui entre dans le nom des tokens n'a pas de geste. Si la construction reste, il faut au minimum une liste en lecture seule des variantes dont les liaisons diffèrent du plan.
- N3, l'import d'un rendu. Le raisonnement du rejet ne tient pas : l'argument des variables est hors sujet et la confidentialité dépend du mode local. Le verdict passe à « à essayer », sans condition, en une heure, pour les composants que la décision de P30 veut « le plus près possible de l'existant ».
- N8, un générateur du marché. Mise en doute : StateBuilder n'est pas essayé.
- A3, le retour arrière par un seul Ctrl+Z. Mise en doute jusqu'aux essais de la section 1.2.
- A1, la description tirée de la fiche. Mise en doute comme dépendance du pilote : la description du pilote s'écrit à la main, le script vient au passage en masse.
- N6, partir d'une variante de la library actuelle. Mise en doute du rejet comme geste. S15 interdit de mettre la library en correspondance, et le rapprochement local lui donne raison pour 22 pages sans composant de bibliothèque. Pour les composants qui ont une page et un fort usage (Button, Input, Label, Alert), copier une variante comme point de départ du modèle ne demande aucun outil, et la Préparation traite un dessin en dur. La règle « aucune fonction sur un geste manuel non validé » vise les fonctions d'un outil, et la copie reste un geste du designer.

## 5. Pistes oubliées

| Piste | Verdict provisoire | Essai rapide qui la tranche |
|---|---|---|
| Prioriser par l'usage : ordre, périmètre, criticité | retenue, en tête | Le relevé des occurrences existe. Il manque les props et les valeurs employées (react-scanner, une demi-journée d'agent, que 2.2a et 2.2c de P30 prévoient) et les pages ou parcours où chaque composant paraît (graphe d'imports depuis les routes, une demi-journée, absent de 2.2). |
| Primitives de texte et de mise en page en styles et en auto layout, sans jeu de variants | retenue | Aucun : une ligne « code seulement » ou « style de texte » dans la liste de couverture. Elles font 3 des 4 composants les plus posés. |
| Reporter ou fusionner la traîne (59 composants de 6 occurrences ou moins) | retenue | Une heure du mainteneur dans le registre : pour chaque composant de la traîne, « fusionné avec » ou « reporté jusqu'à l'écran qui le demande ». La coexistence des versions pendant la migration est déjà décidée (A6 de la carte de P30). |
| Ne pas recréer les 22 pages de la library sans composant de bibliothèque dans le code | retenue | Une heure du mainteneur : relire les 22 lignes du rapprochement local, dont les faux positifs de nom, et marquer chaque page « hors périmètre » ou « candidat ». |
| Copier une variante de la library actuelle comme point de départ du modèle, pour les composants qui ont une page | à essayer | 30 minutes sur le Button : copier une variante, la remettre aux décisions du cahier, chronométrer contre un dessin de zéro, avec le critère d'E5. |
| Plugin jetable de duplication, puis Préparation réparée | retenue | Une demi-journée d'agent et 30 minutes du mainteneur sur le Button du Playground : cloner, nommer, préparer, lier, compter les liaisons justes. |
| StateBuilder pour la part (b) | à essayer | 30 minutes : un jeu de 90 variantes depuis un modèle en dur, puis la Préparation. |
| Regénérer avant la première publication, au lieu de N2 | retenue | Dans E3 : supprimer et recloner un jeu de 90 variantes, chronométré. |
| Faire écrire le script de duplication par un développeur | rejetée comme piste distincte | Aucun : le mainteneur n'a pas de développeur, et le plugin jetable est ce script. |
| Partir d'un kit Figma déjà en variables (par exemple un kit tiers d'Ant Design) | rejetée provisoirement | Une heure, seulement pour un calque qu'Ant Design dessinait et que la library actuelle n'a pas : importer un menu, lancer la Préparation, compter ce qui reste à relier. Le kit lie ses propres tokens, qu'il faut relier aux tokens du composant comme un dessin en dur. |

« Prioriser par l'usage » demande trois mesures que le dépôt n'a pas encore. Les occurrences JSX existent en local. Les props et valeurs employées sont prévues par 2.2a et 2.2c de P30. Les parcours où chaque composant paraît ne sont prévus nulle part : 2.2 compte par application et par fichier. Une demi-journée de relevé des props et une demi-journée de graphe des routes suffisent avant tout autre lot. L'usage de la v1 dans la seconde application reste aussi à vérifier (relevé local des imports).

## 6. Ce qui tient

- L'arithmétique des tableaux : recalculée ligne à ligne, seul l'arrondi de 62,4 h diffère.
- N1, réduire la grille avant de construire : le skill de Figma et le support de Figma recommandent les petits jeux, et aucune source contraire n'a été trouvée.
- A6, des instances d'Icon et jamais de vecteurs : le guide de Figma recommande `INSTANCE_SWAP` plutôt qu'un axe par icône.
- Le rejet de N4, l'importeur maison : Builder.io reste « best-effort » sans composants, et aucune source ne montre un convertisseur maison fiable.
- Le rejet de N7 : Check designs choisit par proximité de valeur, et il manque à l'offre probable du mainteneur.
- Le rejet d'A8, la structure libre dans cette version : P30 recrée l'architecture UCM, et aucun composant du chantier n'en a besoin.
- A7, le plan pur testé sur le générateur : le générateur et son oracle existent dans `packages/plugin-socle/tests/generateur/`.
- Les chiffres de Figma sur les grands jeux (avertissement à 1 000 variantes, environ 2 Go par onglet) et ceux de figma-console-mcp (1,2 s par variante, plafond de 100, coupe conseillée vers 40) : relus, conformes.
- Les citations de Bitovi, de Vallaure (17 %), d'azukiazusa, de Figma Flow et de wpdean : relues, conformes au chiffre près.
- Le point posé après un lot d'écritures courtes : Architect le fait déjà dans `ecrireLeLot`, et ses lots ont passé les recettes Figma.

## 7. Sources web relues

| Source | Nature | Ce qu'elle établit ici |
|---|---|---|
| [commitUndo](https://developers.figma.com/docs/plugins/api/properties/figma-commitundo/) | documentation de Figma | Les actions d'un plugin ne sont pas versées à l'historique sans l'appel ; rien sur l'asynchrone |
| [prism3, issue 4158](https://github.com/adamforrester/prism3/issues/4158) et [PR 4267](https://github.com/prism-ds/prism3/pull/4267) | dépôt d'un plugin tiers | Deux écritures d'une session peuvent se fondre en un pas ; « only a real host can confirm » |
| [Surcharges remises à zéro](https://forum.figma.com/ask-the-community-7/overrides-reset-after-publishing-a-library-component-update-any-way-to-prevent-this-58579) et [composants remis à zéro](https://forum.figma.com/ask-the-community-7/components-suddenly-reset-all-changes-to-the-components-without-any-editing-13948) | forum Figma, réponses du personnel | Un changement de structure, de hiérarchie ou de nom remet les surcharges à zéro |
| [Hiérarchie et surcharges](https://forum.figma.com/ask-the-community-7/is-layer-hierarchy-still-taken-into-account-when-preserving-overrides-14757) | forum Figma, retours d'utilisateurs | Les noms comptent plus que la hiérarchie ; des surcharges sautent malgré des noms identiques |
| [NN/g, wizards](https://www.nngroup.com/articles/wizards/) | article de recherche | Imposer l'ordre ; tâches rares ; voie rapide pour l'usager fréquent |
| [component-creation.md](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-library/references/component-creation.md) et [createComponentWithVariants.js](https://github.com/figma/mcp-server-guide/blob/main/skills/figma-generate-library/scripts/createComponentWithVariants.js) | documentation et script de Figma | Coupe au-delà de 30 combinaisons ; produit des axes en 141 lignes, sans liaison |
| [StateBuilder](https://www.bibliokit.com/use-cases/build-component-variants-figma) | page de l'éditeur | Jeu nommé depuis un composant de base ; liaisons non documentées |
| [story.to.design, variables](https://divriots.com/story.to.design/docs/variables/) et [connexion](https://divriots.com/story.to.design/docs/connect-your-storybook/) | documentation de l'éditeur | Variables depuis les propriétés CSS seulement ; agent local qui garde les données sur le poste |
| [Grands jeux de variants](https://forum.figma.com/t/optimize-performance-in-large-variant-sets/67057) | forum Figma, réponse du support | Tout le jeu se charge en mémoire ; scinder les grands jeux |
| [figma-console-mcp](https://glama.ai/mcp/servers/southleft/figma-console-mcp/tools/figma_create_component_set) | documentation de l'outil | 1,2 s par variante, plafond de 100, coupe conseillée vers 40, modèle gardé en première variante |
| [figma-mcp-bridge, PR 5](https://github.com/realSeyed/figma-mcp-bridge/pull/5) | mesure publiée dans un dépôt | 200 variables créées en 0,30 s |
| [Selection colors](https://huekit.io/blog/replace-hard-coded-colors-with-variables-figma) | guide d’un éditeur | Une couleur en dur liée à une variable sur toute la sélection, d’un geste |
| [Check designs](https://help.figma.com/hc/en-us/articles/39592284074263-Check-designs-in-Figma) | aide de Figma | Proximité de valeur, sans IA ; offres Organization et Enterprise |
| [Vallaure](https://christinevallaure.substack.com/p/building-an-ai-ready-design-system), [Bitovi](https://www.bitovi.com/blog/figma-just-opened-the-canvas-to-agents.-heres-what-actually-happens), [azukiazusa](https://azukiazusa.dev/en/blog/use-figma-mcp-tool/) | retours d'expérience | Bibliothèque bâtie par agent, relue à la main ; variables employées quand la consigne les demande |
| [Figma Flow](https://www.figmaflow.com/p/7-steps-i-followed-in-crafting-the) | retour d'utilisateur | Un bouton à quatre marques en presque une journée, audit et fondations compris |

## 8. Recommandation

Le mainteneur décide d'abord du périmètre et de l'ordre par l'usage. Il range les 3 primitives en styles de texte et en auto layout, sort du périmètre les 22 pages de la library sans composant de bibliothèque, recrée en premier les 18 composants qui couvrent 80 % des occurrences hors primitives, et reporte ou fusionne les 59 composants de 6 occurrences ou moins ; ce geste retire environ 61 h de la première vague, plus que tout outil. Il fait livrer ensuite les gains P-a à P-e, la question par case, la règle `ring`, la recherche sans casse et l'écriture dans les surcharges, sans maquette. Il dessine alors le Button et l'Input avec un plugin jetable de duplication et la Préparation réparée, en chronométrant la part (b). La vue Construction et N2 n'entrent dans le plan que si ce chrono dépasse 4,5 h de duplication par composant lourd.

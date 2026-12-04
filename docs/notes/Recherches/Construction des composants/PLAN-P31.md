# Plan de P31 : UCM Architect relie un composant

Ce plan suit la piste P31 de `docs/notes/Recherches/Evolutions globales/pistes.json`, la [recherche](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md), la [solution révisée](./SOLUTION-REVISEE.md) et la [note de conception](./CONCEPTION-RELIER.md). Chaque case cochée porte le hash de son commit.

## Règle du plan

- Les essais emploient des composants inventés ou les captures de `_local/recettes/` ; aucune donnée du client n'entre dans un fichier suivi par Git.
- Toute liaison dont la cible n'est pas exacte et unique devient une question.
- Aucun lot de code ne commence avant la case 3.1.
- P31 livre sans nouvel écran : les lots A à D passent par la liste actuelle de la Préparation (décision Q-A). La grille Variant × State, le mode agnostique, P-b comme proposition, P-d, le gabarit de réponses et la construction partent dans l'étape 5 (P31b), après la première vague de P30.
- La construction des variantes par Architect est reportée (décision Q22). La case 4.1 décide si elle revient.

## Étape 1. Mesure et conception

- [x] 1.1 Mesurer la Préparation sur la capture du Button de `_local/recettes/` : variables proposées, cible de chaque valeur d'axe, questions, valeurs restées en dur, liaisons que le designer poserait encore à la main. (section 6, 382caf7b)
- [x] 1.1b Refaire la mesure sur un composant dessiné en dur : le Button capturé est déjà relié (section 6 de la recherche). (382caf7b)
- [x] 1.1c Analyser les pistes de construction, les critiquer, puis réviser la solution d'après l'usage réel des composants. (2d95525a, 7c92a031, 5102f509)
- [x] 1.2 [Note de conception](./CONCEPTION-RELIER.md) des gains de précision de « Relier le composant » : P-a à P-e (section 8 de la recherche), la question par case Variant × State dans la liste de la Préparation, la règle `ring`, la recherche du thème sans casse, et le réglage de l'étape 1 en agnostique (section 9). (d5850931)
- [x] 1.3 (mainteneur, fae8d0d8). Répondre à Q25 et Q26 de la recherche, puis valider la note. Q27 est tranchée par la décision Q-M. Q25 est acceptée et Q26 refusée.

## Étape 2. Interface

L'interface part dans l'étape 5 (décision Q-A) : les lots de l'étape 3 n'ajoutent aucun écran.

## Étape 3. Implémentation

Deux décisions du mainteneur fixent le lot A. La taille va dans un wrapper quand l'hôte a déjà beaucoup de variantes (Q-L) : le Button a 90 variantes de type et de couleur, trois tailles en donneraient 270. La liaison d'une pièce s'écrit selon sa sorte (Q-M) : une pièce neutre, comme Icon, reçoit sa couleur en surcharge dans l'instance que le composant pose ; une pièce à couleur propre, comme le label d'un Input, garde ses tokens dans son maître, et le composé ne la surcharge pas.

Les identifiants entre parenthèses renvoient aux rapports de critique de `_local/recreation-composants/critiques/`.

- [ ] 3.1 Écrire les lots détaillés de 3.2 et leurs tests d'abord : fichiers, cas, commandes, agent. Le lot A appartient à P31, et la case 8.4 de P22 se coche du même hash (Z5). Dépend de : 1.3.
- [ ] 3.2 Lots A à D. Dépend de : 3.1.
  - [ ] 3.2a Lot A, emplacements internes sur le circuit complet (W6).
    - Objectif : la Préparation, les mesures de taille, l'appariement et le retour de préparation lisent un même index des emplacements de l'hôte, de ses instances et des wrappers propres à l'hôte. L'inventaire des emplacements peints est distinct de la sélection de C49 : un fond de pièce sans texte ni icône y entre (W2). La liste ne filtre pas sur « changé au maître » (Z1). La cible d'un emplacement interne prend les valeurs que l'occurrence cite (`instanceDe.valeurs`) pour les axes de la pièce, et celles du variant hôte pour les autres ; une cible qui n'en découle pas devient une question (W3, F9). L'écriture suit Q-M. Un wrapper reçoit une écriture dans son maître seulement s'il est déclaré propre à l'hôte, et une question sinon (W1). La Préparation relève la hauteur et la largeur fixes d'un cadre (R2). Les instances non lues au plafond s'affichent, et la préparation ne se dit pas complète (W4). Après Appliquer, la liste attendue des emplacements reliés se compare au relevé suivant, et une liaison disparue se signale (W5).
    - Ordre : un texte, une icône et un fond de bout en bout sur Button et Input d'abord, puis la généralisation aux autres emplacements (W6, W10).
    - Fin : sur la capture du Button dessiné en dur et sur des doubles inventés, une liste attendue des emplacements et de leurs cibles par clé, avec les partages de tokens permis ; zéro liaison fausse, zéro emplacement invisible (X12). Le nombre de variables reste une mesure, et chaque écart aux 192 variables du designer se justifie. Le test rejoue Appliquer jusqu'à `src/ecriture`.
    - Tests principaux : (1) les 270 emplacements d'instance du Button ont une ligne, dont les 108 de même couleur que le maître (Z1) ; (2) une pièce sans texte ni icône et un décor peint imbriqué ont chacun une ligne (W2) ; (3) deux occurrences d'une pièce en `State=Default` et `State=Hover` reçoivent deux cibles (W3) ; (4) l'instance d'Icon reçoit une surcharge et son maître ne change pas, le label d'un Input garde ses tokens dans son maître sans surcharge (Q-M) ; (5) un wrapper partagé par deux hôtes donne une question et son maître ne change pas, un wrapper propre à l'hôte reçoit l'écriture (W1) ; (6) un cadre de hauteur fixe 32 donne une variable quand `layout` porte 32 (R2) ; (7) une instance au-delà du plafond s'affiche comme non lue (W4) ; (8) une liaison retirée entre deux relevés se signale (W5) ; (9) un double à plusieurs tailles, deux marques, un alias absent dans un mode et un maître partagé entre deux composants (X12).
  - [ ] 3.2b Lot B, sûreté des cibles.
    - Objectif : les candidats circulent par clé, de la lecture du catalogue jusqu'à la correction (X7, X8). Une collection en double de même rôle dans la library lue bloque la Préparation (X4). Le thème se cherche sans casse, avec une question sur collision. Le rôle `ring` se donne par peinture et garde l'intensité de la palette (X10). Le Focus suit la réponse à Q25. La clé de case est un tuple (X22). L'appariement réutilise le chemin structurel et le rôle de `propagation.ts` (X11). Les candidats de la grammaire et du token voisin se calculent tous deux et se comparent par clé avant toute correction (X21, W9). Une réponse de dossier vaut comme fin de chemin résolue dans chaque palette ; une réponse par clé ne vaut que pour un emplacement de palette fixée (W7).
    - Fin : aucun anneau ne vise `border`, un thème en `Primary/Solid/default` donne les mêmes cibles qu'un thème en minuscules, et aucune correction automatique ne part quand deux règles désignent deux clés.
    - Tests principaux : (1) deux variables de même chemin dans deux collections `components` de la library lue donnent une question qui liste les deux clés (X7) ; (2) deux collections de même rôle bloquent (X4) ; (3) deux variables qui ne diffèrent que par la casse donnent une question ; (4) l'anneau d'une palette de statut `vivid` vise le `ring` de son intensité, et le fond du même layer garde son rôle (X10) ; (5) le style `A:B` en état `C` et le style `A` en état `B:C` donnent deux cases (X22) ; (6) deux homonymes sous deux parents ne partagent pas leur réponse (X11) ; (7) grammaire et voisin sur deux clés donnent une question, sur une même clé écrite deux fois une correction (X21) ; (8) une réponse de dossier résout chaque palette dans la sienne, une réponse par clé ne s'étend pas à une autre palette (W7).
  - [ ] 3.2c Lot C, cases sans nouvel écran.
    - Objectif : une question par case dans la liste actuelle de la Préparation ; la réponse de ligne vaut pour les cases sans réponse ; l'aperçu de chaque case se calcule à la demande (X23). Un état sans fin de nom (Selected, Checked, Active) devient une question dont les choix sont les variables de fond du dossier répondu, sans présélection (Z6). Un axe de sélection croisé avec `State` est un axe distinct du style : chacune de ses valeurs reçoit sa question, et deux variants qui ne diffèrent que par lui ne prennent jamais la même cible sans réponse (F2). Le mainteneur répond depuis la table des dossiers de son fichier de système ; Architect ne lit pas ce fichier (F6).
    - Fin : le Button pose 15 questions de case au plus, chaque case a son aperçu, et aucun état hors de `default`, `hover` et `pressed` ne reste en dur sans question.
    - Tests principaux : (1) une réponse de ligne remplit les cases sans réponse et laisse les autres ; (2) la quarante-cinquième case garde son aperçu (X23) ; (3) un état Selected propose les fonds du dossier répondu, rien de coché (Z6) ; (4) deux variants coché et non coché, survolés tous deux, posent deux questions (F2).
  - [ ] 3.2d Lot D, plugin jetable de `_local/recreation-composants/dupliquer-variantes/`, hors de Git.
    - Objectif : le plugin propose une copie sans liaison, et refuse une source liée sinon (Z3). Le mode d'emploi fait un lancement par style structurel (X16). Un axe ajouté se reprend sans perdre le jeu précédent, gardé jusqu'à la validation de son remplaçant (X18). Le mode d'emploi place le contrôle visuel après la liaison (Z4).
    - Fin : les tests de la logique du plugin passent avec les cas ci-dessous.
    - Tests principaux : (1) une source liée est refusée, avec l'option de copie sans liaison ; (2) la copie ne porte aucune variable de couleur ni de taille ; (3) un lancement par style écarte les autres styles ; (4) un axe ajouté laisse le jeu précédent intact.
- [ ] 3.3 (mainteneur). Recette dans Figma sur le Button du pilote de P30 : un texte, un contour, un fond et un champ numérique (padding ou gap) écrits sous deux niveaux d'instances, puis leur réparation après un échange d'instance et une réinitialisation des surcharges (W5, F11). Dépend de : 3.2.

## Étape 4. Construction, si la mesure la justifie

- [ ] 4.1 (attend P30). Décider la construction des variantes par Architect sur le gain évitable cumulé des dix postes du chrono de P30 (cases 6.0b et 6.2) : pour chaque poste, la part qu'une construction dans Architect supprimerait encore après le lot D, cumulée sur les composants retenus, moins la conception, la recette et les reprises du mainteneur (X17, W8). Un gain net positif fait entrer la construction dans l'étape 5. Sinon, la case se ferme et le plan l'écrit.

## Étape 5. Après la première vague de P30 (P31b)

Ces cases attendent la fin de la première vague de P30. Leur conception se lit dans la note de conception au commit d5850931 (sections 2, 5, 6 et 7). L'interface se conçoit en plusieurs allers-retours de maquettes HTML avec le mainteneur : une seule maquette ne valide jamais 5.2.

- [ ] 5.1 (attend P30). Maquettes HTML de la grille Variant × State dans la liste de la Préparation, de la carte des composants sans tokens (P-d) et du réglage de l'étape 1 en agnostique, sur la galerie réelle, en sombre, en plusieurs tours : chaque tour reçoit les retours du mainteneur et donne le tour suivant.
- [ ] 5.2 (attend P30, mainteneur). Valider la maquette du dernier tour. Dépend de : 5.1.
- [ ] 5.3 (attend P30). Écrire et livrer les lots de P31b : l'usage du token voisin comme proposition quand la grammaire n'a aucun candidat (P-b), la carte sans tokens (P-d), l'étape 1 en agnostique, le gabarit de réponses de la Préparation, et la construction des variantes si la case 4.1 la retient. La case 8.5 de P22 se coche du hash du lot agnostique. Dépend de : 5.2, 4.1.
- [ ] 5.4 (attend P30). À la livraison de l'agnostique, mettre à jour les textes qui réservent Architect au full UCM : `CONCEPT.md`, `README.md`, `packages/plugin-architect/SPEC.md`, la conception P28 et le risque de P28 dans `pistes.json`. Dépend de : 5.3.
- [ ] 5.5 (attend P30, mainteneur). Essayer la liaison dans un fichier non UCM. Dépend de : 5.3.

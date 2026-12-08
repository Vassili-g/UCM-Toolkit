# Conception des gains de précision de « Relier le composant »

Cette note répond à la case 1.2 du [plan de P31](./PLAN-P31.md). Elle décrit ce que la Préparation et les corrections de liaison d'Architect gagnent en précision, d'après la mesure de la section 6 bis de la [recherche](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md) et la [solution révisée](./SOLUTION-REVISEE.md) (décision Q22). La validation est la case 1.3.

P31 livre ces gains sans nouvel écran, dans la liste actuelle de la Préparation (décision Q-A) : ce sont les lots A à D de la case 3.2 du plan. La grille Variant × State, P-b comme proposition, la carte sans tokens, le mode structure libre et le gabarit de réponses partent dans l'étape 5 du plan (P31b), après la première vague de P30. La construction des variantes attend la case 4.1.

## 1. Ce qui est déjà livré et ce qui reste

| Gain | État | Où |
|---|---|---|
| P-a. Couleurs peintes dans une instance | Livré par la case 8.3 de P22 (205b199c). | `packages/kit/src/controles/corrections.ts`, `couche.ts` |
| P-c. Layer lié au token d'un autre composant | Livré : C19, et la case 8.3 de P22 pour l'icône dont la liaison a sauté. | `packages/kit/src/controles/mapping.ts` |
| Emplacements internes et leur écriture | Lot A (section 8). | `packages/kit/src/controles/preparation.ts`, `releve.ts`, `packages/plugin-architect/src/preparations.ts`, `src/sandbox/preparation.ts`, `src/ecriture/liaisons.ts` |
| Question de dossier par case | Lot C (section 2). | `packages/kit/src/controles/preparation.ts` |
| Focus et rôle `ring` | Lot B (section 3). | Idem, et `packages/kit/src/emplois/dossiers.ts` |
| Recherche du thème sans casse | Lot B (section 4). | `packages/kit/src/controles/catalogue.ts` |
| Candidats par clé, collection en double, P-e | Lot B (section 5). | `packages/plugin-architect/src/sandbox/preparation.ts`, `packages/kit/src/controles/propagation.ts` |
| P-b. Token voisin | Calcul des candidats au lot B ; usage comme proposition dans P31b. | `packages/kit/src/controles/propagation.ts` |
| P-d. Carte des composants sans tokens | P31b. | `packages/plugin-architect/src/sandbox/analyse.ts` |
| Étape 1 en structure libre | P31b. | section 7 |

Les gains des sections 2 à 5 ne lisent que le relevé et le catalogue. Ils valent donc en structure UCM et, une fois l'étape 1 livrée par P31b, en structure libre.

## 2. La question de dossier par case (lot C)

Aujourd'hui, chaque valeur de style pose une question de dossier (`solid`, `surface` ou `page`). La mesure montre qu'aucune réponse unique ne convient à Outlined : `page` donne les 12 contours de Default et de Focus et laisse en dur les 12 fonds de Hover et de Pressed, `solid` fait l'inverse.

La question porte désormais sur la case, le couple valeur de style et valeur d'état. Sa clé est un tuple, jamais une concaténation : le style `A:B` dans l'état `C` et le style `A` dans l'état `B:C` donnent deux clés (X22). Un composant sans axe d'état garde la clé de sa valeur de style. Le Button compte 15 cases pour 90 variants : 15 réponses au plus.

- Les questions de case entrent dans la liste actuelle de la Préparation, sans grille ni geste de copie.
- La réponse donnée pour une valeur de style vaut pour chaque case de sa ligne qui n'a pas sa propre réponse.
- Une case dont aucun variant ne garde de couleur en dur ne pose pas de question.
- L'aperçu de chaque case se calcule à son ouverture : la limite de 40 plans ne coupe donc aucune case sans le dire (X23).
- Un état sans fin de nom (Selected, Checked, Active) pose une question. Ses choix sont les variables de fond du dossier répondu, sans présélection (Z6).
- Un axe de sélection croisé avec l'état (coché et survolé) est un axe distinct du style. Chacune de ses valeurs reçoit sa question, et deux variants qui ne diffèrent que par lui ne prennent jamais la même cible sans réponse (F2).
- Une réponse de dossier vaut comme fin de chemin, résolue dans chaque palette. Une réponse par clé de variable ne vaut que pour un emplacement dont la palette est fixée (W7).

Le mainteneur répond depuis la table des dossiers par style et par état de son fichier local de système ; Architect ne lit pas ce fichier (F6).

La forme `ucm-preparation` ne porte aucune réponse : elle range les variables et leurs cibles une fois chaque question tranchée (`texteDeLaPreparation`, `packages/plugin-architect/src/preparations.ts`). La réponse de ligne vaut donc dans la Préparation en cours (Z8).

## 3. Le Focus et l'anneau (lot B)

Le kit écrit déjà la règle du Focus dans `ETAT_DU_FOND` (`packages/kit/src/emplois/dossiers.ts`) : le fond garde l'état `default`, et l'anneau prend la variable `ring`. La Préparation ne la lit pas. La mesure compte 36 couleurs de Focus laissées en dur et 12 anneaux qui visent `border`.

- Un fond de Focus vise `theme/<palette>/<dossier>/default`, sans question (décision Q25). La ligne reste visible dans la liste de la Préparation, et le designer peut la décocher.
- Le rôle `ring` se donne par peinture. Seul le contour d'un layer que `estUnAnneau` (`packages/kit/src/referentiel/layers.ts`) reconnaît le reçoit, car le référentiel réserve `ring` aux contours (`SUPPORT_DES_VARIABLES`). Un fond du même layer garde son rôle.
- La cible garde l'intensité de la palette : l'anneau d'une palette de statut vise `theme/<statut>/<intensité>/ring`, celui d'une palette de marque `theme/<palette>/ring` (X10).

Le rôle `ring` retire aussi une question de nom. Sur le Button, le contour du wrapper de taille et celui de l'anneau portaient tous deux le rôle `border`, et la Préparation demandait un nom pour les distinguer. Avec `ring`, chacun a son rôle.

## 4. La recherche du thème sans casse (lot B)

Le thème de la capture écrit `Primary/Solid/default`. La Préparation cherche `primary/solid/default` et ne le trouve pas : 90 couleurs restent en dur, contre 36 avec un thème en minuscules.

La recherche d'une cible dans le thème compare les chemins sans la casse. La cible retenue garde le nom réel de la variable, si bien que les relectures exactes de `packages/plugin-architect/src/sandbox/preparation.ts` la retrouvent. Deux variables qui ne diffèrent que par la casse donnent une question qui les liste. La même règle vaut pour la variable du composant déjà existante, sans quoi la Préparation créerait une seconde variable qui ne diffère que par la casse.

`variableParCheminComplet` n'a que ces quatre lecteurs, tous dans la Préparation. Le lot change la fonction elle-même plutôt que d'ajouter une seconde recherche.

## 5. Les candidats et les départages (lot B)

### Candidats par clé

Le catalogue range les variables par clé, avec la liste des clés de chaque chemin, de la lecture jusqu'à la correction (X7, X8). Deux variables de même chemin donnent une question. Une collection en double de même rôle dans la library lue bloque la Préparation, au lieu de l'alerte actuelle (X4). Un emplacement s'apparie par son chemin structurel et son rôle, avec la fonction de `propagation.ts`, et une question si l'appariement change (X11).

### Grammaire et token voisin

La propagation d'un variant modèle (C24, `nomVise` dans `propagation.ts`) remplace dans le nom du token les segments qu'elle lit comme des axes. Elle échoue quand le token écrit une valeur autrement que le variant, par exemple `on` pour `Active=True`. Le token voisin prend les tokens du composant déjà posés sur les autres layers du même variant, et remplace leur dernier segment par le rôle du layer à relier.

Le lot B calcule les candidats des deux règles et les compare par clé avant toute correction (X21, W9). Une même clé sous deux écritures donne une correction. Deux clés différentes donnent une question qui montre les deux. L'usage du voisin comme proposition, quand la grammaire n'a aucun candidat, part dans P31b : un composant dessiné en dur n'a aucun voisin lié (X9).

### P-e, les départages et le nom de layer

- Un départage silencieux devient une question. Chaque fois que deux règles désignent deux cibles pour un même lieu, la Préparation et la propagation montrent les deux, sans préférence.
- Le besoin d'un nom de layer se décide sur tous les variants. Aujourd'hui, un layer reçoit un segment de nom seulement dans les variants où il garde une couleur en dur. Ses tailles prennent donc deux noms selon le variant : `size/.size-wrapper-button/padding-x` sur 144 lieux et `size/padding-x` sur 36. Le nom se décide par le nom du layer, une fois pour le jeu.
- Un token commun à deux variants qui ne diffèrent que par un axe se signale, si le catalogue porte deux tokens du composant dont les chemins ne diffèrent que par un segment. La ligne dit « Ces deux variants reçoivent le même token. Est-ce voulu ? », sans réponse cochée.

## 6. La carte d'un composant sans tokens (P-d)

P-d part dans l'étape 5 du plan (P31b). Sa conception se lit dans cette note au commit d5850931.

## 7. L'étape 1 en structure libre

Le réglage de la collection et du dossier des composants part dans l'étape 5 du plan (P31b), avec la case 8.5 de P22, qui l'attend. Sa conception se lit dans cette note au commit d5850931.

## 8. Les emplacements des pièces (lot A)

### Lecture

Un même index des emplacements de l'hôte, de ses instances et des wrappers propres à l'hôte sert la Préparation, les mesures de taille, l'appariement et le retour de préparation (W6). Aujourd'hui, chacun de ces quatre lecteurs ne parcourt que les layers du variant.

- L'inventaire des emplacements peints est distinct de la sélection de C49 (`dansInstances`, faite pour le contraste des textes et des icônes) : un fond de pièce sans texte ni icône y entre (W2).
- La liste ne filtre pas sur « changé au maître », qui ne sert qu'au constat C88 (Z1). Sur le Button en dur, ce filtre cache 108 des 270 emplacements.
- La cible d'un emplacement interne prend les valeurs que l'occurrence cite (`instanceDe.valeurs`) pour les axes de la pièce, et celles du variant hôte pour les autres. Une cible qui n'en découle pas devient une question (W3, F9).
- La Préparation relève la hauteur et la largeur fixes d'un cadre (R2).
- Les instances non lues au plafond s'affichent, et la préparation ne se dit pas complète (W4).

### Écriture

Le mainteneur a tranché (Q-M) : la règle dépend de la sorte de pièce. D8 de P22 se clôt sur elle (case 0.15).

- Une pièce neutre, comme Icon, reçoit sa couleur en surcharge dans l'instance que le composant pose. Son maître ne change pas.
- Une pièce à couleur propre, comme le label d'un Input, garde ses propres tokens dans son maître. Le composé ne la surcharge pas.
- Un wrapper de taille reçoit une écriture dans son maître seulement s'il est déclaré propre à l'hôte. Sinon, la Préparation pose une question (W1) : un wrapper partagé recevrait dans son maître les tokens du premier composant préparé. La taille va dans un wrapper quand l'hôte a déjà beaucoup de variantes (décision Q-L).

La case 3.1 écrit comment la Préparation reconnaît la sorte d'une pièce ; un cas qu'elle ne range pas devient une question.

Le dépôt n'a jamais écrit une liaison sur un layer d'instance. Le lot vérifie que `packages/plugin-architect/src/ecriture/liaisons.ts` écrit sur le layer que la surcharge vise, et le test rejoue Appliquer jusqu'à `src/ecriture`. Après Appliquer, la liste attendue des emplacements reliés se compare au relevé suivant, et une liaison disparue se signale (W5) : Figma retire une surcharge à la réinitialisation, et l'échange d'instance ne garde les surcharges que selon ses propres règles.

## 9. Le critère de fin

La capture du Button dessiné en dur (`_local/recettes/mesure-dur.ts`) et des doubles inventés servent de critère. Chacun porte une liste attendue des emplacements et de leurs cibles par clé, avec les partages de tokens permis (X12).

- Zéro liaison fausse et zéro emplacement invisible : les 360 couleurs ont une ligne, dont les 270 d'instance.
- Aucun anneau ne vise `border`, et aucune couleur de Focus ne reste en dur faute de règle.
- Le thème en `Primary/Solid/default` donne les mêmes cibles qu'un thème en minuscules.
- Une même mesure prend un seul nom de variable sur tout le jeu.
- Les doubles couvrent plusieurs tailles, deux marques, un alias absent dans un mode et un maître partagé entre deux composants.

Le nombre de variables proposées reste une mesure : 62 aujourd'hui contre 192 chez le designer, et chaque écart se justifie. Le script lit le premier mode d'un alias et fabrique les imports : il ne prouve ni les autres marques ni l'écriture, que la recette de la case 3.3 essaie.

## 10. Questions

Le mainteneur a tranché Q25 et Q26 à la case 1.3. Les décisions se lisent dans la [recherche](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md).

| Question | Sujet | Section | Décision |
|---|---|---|---|
| Q25 | Le fond de Focus et l'anneau prennent-ils la cible d'`ETAT_DU_FOND` sans question ? | 3 | Oui. La règle est écrite dans le kit et donne un seul candidat. |
| Q26 | Dans un fichier non UCM sans aucune liaison, Architect lit-il les valeurs d'axe dans le chemin des tokens du composant ? | 5 | Non. Dans un fichier non UCM, Architect ne déduit aucune liaison du nom des tokens, et le designer relie lui-même chaque variante. |

Q27, l'écriture de la liaison d'une pièce, est tranchée par la décision Q-M (section 8).

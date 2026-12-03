# Conception des gains de précision de « Relier le composant »

Cette note répond à la case 1.2 du [plan de P31](./PLAN-P31.md). Elle décrit ce que la Préparation et les corrections de liaison d'Architect gagnent en précision, d'après la mesure de la section 6 bis de la [recherche](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md) et la [solution révisée](./SOLUTION-REVISEE.md) (décision Q22). La construction des variantes en sort : elle attend l'essai P2 (case 4.1). La maquette est la case 2.1, la validation la case 1.3.

Trois écrans changent : la grille des dossiers par case dans la liste de la Préparation (section 2), la carte d'un composant sans tokens (section 6) et le réglage de l'étape 1 dans la Configuration (section 7). Les autres gains n'ont pas d'écran.

## 1. Ce qui est déjà livré et ce qui reste

| Gain | État | Où |
|---|---|---|
| P-a. Couleurs peintes dans une instance | Livré par la case 8.3 de P22 (205b199c). | `packages/kit/src/controles/corrections.ts`, `couche.ts` |
| P-c. Layer lié au token d'un autre composant | Livré : C19, et la case 8.3 de P22 pour l'icône dont la liaison a sauté. | `packages/kit/src/controles/mapping.ts` |
| Question de dossier par case | À faire. La question porte sur une valeur de style (`dossier:<style>`). | `packages/kit/src/controles/preparation.ts` |
| Focus et rôle `ring` | À faire. La Préparation ne lit pas `ETAT_DU_FOND`, et `roleDeTheme` rend `border` pour un anneau. | Idem, et `packages/kit/src/emplois/dossiers.ts` |
| Recherche du thème sans casse | À faire. `variableParCheminComplet` compare les chemins à la casse près. | `packages/kit/src/controles/catalogue.ts` |
| P-b. Token voisin | À faire. | `packages/kit/src/controles/propagation.ts` |
| P-d. Carte des composants sans tokens | À faire. `sansTokens` rend un booléen, sans dire où Architect a cherché. | `packages/plugin-architect/src/sandbox/analyse.ts` |
| P-e. Départage silencieux et nom de layer | À faire. | `packages/kit/src/controles/preparation.ts` |
| Étape 1 en agnostique | À faire. | section 7 |

Les gains des sections 2 à 5 ne lisent que le relevé et le catalogue. Ils valent donc en full UCM et, une fois l'étape 1 remplie, en agnostique.

## 2. La question de dossier par case

Aujourd'hui, chaque valeur de style pose une question de dossier (`solid`, `surface` ou `page`). La mesure montre qu'aucune réponse unique ne convient à Outlined : `page` donne les 12 contours de Default et de Focus et laisse en dur les 12 fonds de Hover et de Pressed, `solid` fait l'inverse.

La question porte désormais sur la case, c'est-à-dire la paire valeur de style et valeur d'état. Sa clé devient `dossier:<style>:<état>`. Un composant sans axe d'état garde la clé `dossier:<style>`. Le Button compte 15 cases pour 90 variants : 15 réponses au plus.

- Une réponse rangée sous l'ancienne clé `dossier:<style>` vaut pour chaque case de sa ligne qui n'a pas sa propre réponse. C'est le sens qu'elle avait quand le designer l'a donnée.
- Une case dont aucun variant ne garde de couleur en dur ne pose pas de question.
- L'écran montre une grille par composant : une ligne par valeur de style, une colonne par état. Une case sans question reste grise. Un geste du designer copie la réponse d'une case vers les cases vides de sa ligne. Il copie la réponse du designer, jamais une proposition d'Architect.

La forme `ucm-preparation` ne change pas : les réponses sont déjà des paires clé et texte.

## 3. Le Focus et l'anneau

Le kit écrit déjà la règle du Focus dans `ETAT_DU_FOND` (`packages/kit/src/emplois/dossiers.ts`) : le fond garde l'état `default`, et l'anneau prend la variable `ring`. La Préparation ne la lit pas. La mesure compte 36 couleurs de Focus laissées en dur et 12 anneaux qui visent `border`.

- Un fond de Focus vise `theme/<palette>/<dossier>/default`.
- Un layer que `estUnAnneau` (`packages/kit/src/referentiel/layers.ts`) reconnaît reçoit le rôle `ring` et vise `theme/<palette>/ring`, quel que soit le dossier.
- Un état sans règle écrite (Selected) reste une question. Ses choix sont les cibles des cases voisines de la même ligne, sans présélection.

Le rôle `ring` retire aussi une question de nom. Sur le Button, le contour de `.sizeWrapperButton` et celui de `.Ring` portaient tous deux le rôle `border`, et la Préparation demandait un nom pour les distinguer. Avec `ring`, chacun a son rôle.

## 4. La recherche du thème sans casse

Le thème de la capture écrit `Primary/Solid/default`. La Préparation cherche `primary/solid/default` et ne le trouve pas : 90 couleurs restent en dur, contre 36 avec un thème en minuscules.

La recherche d'une cible dans le thème compare les chemins sans la casse. La cible retenue garde le nom réel de la variable, si bien que les relectures exactes de `packages/plugin-architect/src/sandbox/preparation.ts` la retrouvent. Deux variables qui ne diffèrent que par la casse donnent une question qui les liste. La même règle vaut pour la variable du composant déjà existante (ligne 441 de `preparation.ts`), sans quoi la Préparation créerait une seconde variable qui ne diffère que par la casse.

`variableParCheminComplet` n'a que ces quatre lecteurs, tous dans la Préparation. Le lot change la fonction elle-même plutôt que d'ajouter une seconde recherche.

## 5. Le token voisin et les départages

### P-b, le token voisin

La propagation d'un variant modèle (C24, `nomVise` dans `propagation.ts`) remplace dans le nom du token les segments qu'elle lit comme des axes. Elle échoue quand le token écrit une valeur autrement que le variant, par exemple `on` pour `Active=True`.

Le token voisin se tente quand `nomVise` n'a aucun candidat, avant la question. Architect prend les tokens du composant déjà posés sur les autres layers du même variant, et remplace leur dernier segment par le rôle du layer à relier. Il ne lit aucun axe dans le nom. La règle d'exactitude reste celle de C24 : un seul candidat donne une correction marquée « par le token voisin », plusieurs candidats donnent une question qui les liste, et deux voisins qui mènent à deux tokens différents donnent une question qui montre les deux.

En agnostique, sans aucune liaison de départ, il n'y a pas de voisin. C'est la question Q26.

### P-e, les départages et le nom de layer

- Un départage silencieux devient une question. Chaque fois que deux règles désignent deux cibles pour un même lieu, la Préparation et la propagation montrent les deux, sans préférence.
- Le besoin d'un nom de layer se décide sur tous les variants. Aujourd'hui, un layer reçoit un segment de nom seulement dans les variants où il garde une couleur en dur. Ses tailles prennent donc deux noms selon le variant : `size/.size-wrapper-button/padding-x` sur 144 lieux et `size/padding-x` sur 36. Le nom se décide par le nom du layer, une fois pour le jeu.
- Un token commun à deux variants qui ne diffèrent que par un axe se signale, si le catalogue porte deux tokens du composant dont les chemins ne diffèrent que par un segment. La ligne dit « Ces deux variants reçoivent le même token. Est-ce voulu ? », sans réponse cochée.

## 6. La carte d'un composant sans tokens (P-d)

Aujourd'hui, la carte dit « n'a pas de tokens. Ses couleurs sont en dur » dès qu'aucune collection n'a le rôle `components`. Dans un fichier non UCM, la phrase est fausse : les tokens existent dans une collection qu'Architect ne lit pas comme `components`.

`sansTokens` rend désormais la raison et les collections lues.

| Raison | Texte proposé pour la maquette | Bouton |
|---|---|---|
| Aucune collection n'a le rôle `components` (fichier non UCM, étape 1 non remplie) | « Architect a cherché dans 4 collections : Theme, Layout, Primitives, Brand. Aucune n'est désignée pour les composants. » | « Désigner la collection », qui ouvre la Configuration |
| La collection `components` existe et ne porte aucun token de ce composant | « La collection Components ne porte aucun token Button. » | Préparer, comme aujourd'hui |
| La collection désignée a disparu ou changé de clé | « La collection désignée pour les composants n'existe plus dans ce fichier. » | « Désigner la collection » |

Le bouton n'écrit rien. La carte garde sa forme actuelle (`creerLaCarteSansTokens`, `packages/plugin-architect/src/ui/ignores/index.ts`). Les textes définitifs passent par la skill `rediger-diagnostics-ucm`.

## 7. L'étape 1 en agnostique

Décisions Q6 et Q8 de la recherche : Architect prend un mode agnostique, relie les tokens existants et n'en crée aucun.

Dans un fichier non UCM, `collectionsDeReference` (`packages/kit/src/controles/catalogue.ts`) ne donne aucun rôle. Le designer désigne donc une fois où sont les tokens de ses composants. Le réglage vit dans la Configuration, sous l'interrupteur « Ce fichier suit l'architecture UCM ». Il compte deux listes, lues dans le fichier et dans la library choisie : la collection, puis le dossier. Le titre proposé est « Où sont les tokens de vos composants ? ». Rien n'est présélectionné. Une suggestion paraît seulement quand une collection et un seul de ses dossiers s'appellent `components`, à la casse près, et elle demande un clic.

| Élément | Changement | Fichier |
|---|---|---|
| Donnée rangée | Une clé de plus dans `CLES_D_ARCHITECT`, au nœud racine, comme la library choisie : clé de la collection, chemin du dossier, nom lu pour l'affichage. | `packages/kit/src/referentiel/produits.ts`, `packages/plugin-architect/src/ecriture/configuration.ts` |
| Forme et version | Une version, jugée dans l'ordre format, version, champs. Le kit change de version. | `packages/kit/src/protocoles/donnee.ts` |
| Message et sandbox | Un message de Configuration de plus. | `packages/plugin-architect/src/messages/configuration.ts`, `packages/plugin-architect/src/sandbox/configuration.ts` |
| Rôle `components` | La collection désignée reçoit le rôle, et le catalogue ne garde que les variables du dossier désigné. | `collectionsDeReference`, `catalogueDuFichier` (`packages/plugin-architect/src/catalogue.ts`) |
| Refus de `hors-ucm` | La liaison et les corrections n'arrêtent plus un fichier qui a rempli l'étape 1. La création de variables reste refusée. | `packages/plugin-architect/src/sandbox/preparation.ts`, `packages/plugin-architect/src/ecriture/liaisons.ts` |
| Onglet Analyse | Rouvert dans un fichier non déclaré, avec les seuls contrôles qui ne lisent pas la nomenclature : liaisons, contraste résolu, accessibilité. | `packages/plugin-architect/src/ui/vues/horsUcm.ts` |

Architect ne choisit jamais une autre collection à la place du designer. La case 8.5 de P22 (constats de pièces dans un fichier libre) attend ce réglage.

En agnostique, la Préparation ne crée rien. Les sections 2 à 4 servent donc la liaison aux tokens existants, et une couleur sans token reste « à relier », avec le nombre de tokens qui manquent dans la collection désignée.

## 8. Où s'écrit la liaison d'une pièce

La case 0.15 de P22 (D8, F32) attend cette réponse, et la case 8.4 en dépend. Proposition : la liaison d'un emplacement de pièce s'écrit toujours dans l'instance, par une surcharge, jamais dans le maître de la pièce.

- Le maître d'une pièce peut servir plusieurs hôtes. Un token du Button posé dans le maître changerait les autres hôtes.
- Un layer ne se lie qu'aux tokens de son composant. Le maître de la pièce porterait un token du Button.
- Une écriture dans l'instance reste dans les variants du composant ouvert, et un seul point d'annulation défait le lot.
- Le designer procède ainsi : 612 des 764 liaisons du Button relié sont posées dans des instances.

Le dépôt n'a jamais écrit une liaison sur un layer d'instance. Le lot vérifie que `packages/plugin-architect/src/ecriture/liaisons.ts` écrit sur le layer que la surcharge vise, et le test rejoue Appliquer jusqu'à `src/ecriture`. C'est la question Q27.

## 9. Le critère de fin

Le script de mesure de la recherche (`_local/recettes/mesure-dur.ts`), sur la capture du Button dessiné en dur, sert de critère.

- Aucune des 360 couleurs ne reste invisible, et les 270 couleurs d'instance reçoivent une ligne.
- Aucun anneau ne vise `border`, et aucune couleur de Focus ne reste en dur faute de règle.
- Le thème en `Primary/Solid/default` donne les mêmes cibles qu'un thème en minuscules.
- Une même mesure prend un seul nom de variable sur tout le jeu.
- Le nombre de variables proposées se rapproche des 192 du designer (62 aujourd'hui). Le chiffre se mesure au lot.

## 10. Questions

Ces questions entrent dans la section « Questions au mainteneur » de la [recherche](./RECHERCHE-CONSTRUCTION-DES-COMPOSANTS.md) et se tranchent à la case 1.3.

| Question | Sujet | Section | Recommandation |
|---|---|---|---|
| Q25 | Le fond de Focus et l'anneau prennent-ils la cible d'`ETAT_DU_FOND` sans question ? | 3 | Oui : la règle est écrite dans le kit et donne un seul candidat. |
| Q26 | Dans un fichier non UCM sans aucune liaison, Architect lit-il les valeurs d'axe dans le chemin des tokens du composant ? | 5 | Oui, avec une seule règle : le token dont chaque segment, hors le rôle, vaut une valeur d'axe du variant, sans casse. Un seul candidat donne une ligne non cochée ; sinon une question. |
| Q27 | La liaison d'une pièce s'écrit-elle toujours dans l'instance (D8, F32) ? | 8 | Oui. L'écriture dans le maître reste au designer, dans le fichier de la pièce. |

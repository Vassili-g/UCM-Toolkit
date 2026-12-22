# Constats reliés au tableau

Le mainteneur demande ce sujet : depuis un constat du mode Tokens, montrer dans le tableau les variables qu'il désigne, par un geste simple, visuel et commun à tous les constats. Le mode Composant est hors du sujet. Le [plan](./PLAN-CONSTATS-RELIES-AU-TABLEAU.md) découpe le travail.

## 1. Ce que fait le plugin aujourd'hui

| N° | Fait | Preuve |
|---|---|---|
| E1 | « Ouvrir la fiche » n'affiche rien dans un vrai fichier. Le constat porte la clé Figma de la variable, et `suivre` la cherche par son identifiant. | `src/catalogue.ts` écrit `cle: v.cle ?? v.id`, `src/indexation.ts` range les variables par `id`. Rejeu avec une clé `cleB` et un identifiant `VariableID:2:2` : la collection ne change pas et aucune ligne n'est montrée. |
| E2 | Aucun test ne voit E1. | Les données de la galerie et des tests donnent la même valeur à la clé et à l'identifiant. |
| E3 | La fiche couvre la barre latérale, donc les constats. Le designer perd la carte qu'il vient de lire. | `src/ui/index.ts` `poserLaZoneDesFeuilles`, `src/ui/fiche/index.ts`. |
| E4 | Un filtre du tableau (type, nature, provenance) masque la variable demandée, sans message. | `suivre` garde `position.filtres`, et `montrer` s'arrête quand la ligne manque. |
| E5 | 13 genres de constats n'ont jamais le bouton, ni aucune carte qui réunit plusieurs variables, ni aucune correction à cocher. | `src/ui/structure/lecture.ts` `SANS_VARIABLE`, `src/ui/structure/corrections.ts`. |
| E6 | Une question de vocabulaire a déjà « Voir les N variables ». Le lien écrit le mot dans la recherche, qui trouve aussi les variables dont la valeur ou la description contient ce mot. | `src/ui/nomenclature/aTrancher.ts`, `texteCherche` de `src/ui/etat.ts`. |
| E7 | Le tableau ne sait filtrer que par texte, par terme ou par cible. Il ne reçoit pas de liste de variables. | `src/ui/recherche/requete.ts`. |

Le filtre de collection de l'arbre agit seulement sur les renommages. Il ne retire aucun autre constat.

## 2. La mécanique retenue

Chaque carte dit ce qu'elle désigne. Le tableau choisit la vue d'après cette seule donnée.

| La carte désigne | Le tableau montre | Le bouton dit |
|---|---|---|
| Une variable | Son dossier ouvert, sa ligne en avant | Voir la variable |
| Une variable dans un ou plusieurs modes | La même vue, avec les cases de ces modes en avant | Voir la variable |
| Plusieurs variables | Ces variables seules, sous un intertitre par collection et par dossier | Voir les 6 variables |
| Une variable absente | Le dossier où elle doit être, avec une ligne en pointillés à son nom | Voir le dossier |
| Un dossier | Ce dossier ouvert | Voir le dossier |
| Une collection | Cette collection ouverte | Voir la collection |
| Ni variable ni dossier | Rien | Pas de bouton |

Règles communes :

- R1. Le bouton n'ouvre pas la fiche. Les constats restent visibles. Un clic sur la ligne du tableau ouvre la fiche, comme aujourd'hui.
- R2. Une seule carte est montrée à la fois. Un clic sur une autre carte remplace la vue. Un second clic sur la même carte la ferme.
- R3. Une puce au-dessus du tableau nomme la vue et porte une croix. La croix rend la collection, le dossier, la recherche et les filtres d'avant.
- R4. La vue s'ouvre sans filtre, pour qu'aucune variable désignée ne manque.
- R5. Choisir un dossier dans l'arbre, taper une recherche ou suivre un alias ferme la vue et garde le nouveau lieu.
- R6. La liste des constats ne change ni de contenu ni de position.
- R7. Une relecture du fichier garde la vue. Une variable supprimée depuis en sort. La vue se ferme quand il n'en reste aucune.
- R8. Le bouton reste actif pendant une analyse, car il n'écrit rien.
- R9. Les colonnes de mode se montrent quand toutes les variables sont de la même collection, même en vue compacte. Sinon le tableau garde sa colonne unique.
- R10. Le nombre du bouton est celui des variables distinctes, pas celui des lignes ou des modes.
- R11. Le bouton garde le focus au clic. La zone d'annonce dit ce que le tableau montre.

## 3. Le langage visuel

- Un signe accompagne ce bouton et aucun autre. La famille `interface` du kit reçoit ce signe. `loupe` dit déjà « lancer une recherche » et `cible` dit déjà « surface tactile ».
- Le bouton a toujours la même place dans la rangée d'actions. Il n'est jamais l'action principale, qui reste celle qui écrit.
- La carte montrée prend un contour. Son liseré gauche dit déjà la gravité et ne change pas.
- Les lignes, les cases et la puce prennent la même teinte que ce contour. Le rose et l'olive disent déjà « dossier » et « variable », le vert dit « renommé ». La maquette part de la teinte de sélection, `--fond-selection`.
- Le mot est « variable ». Les phrases des cartes et Figma l'emploient.

## 4. L'évaluation de tous les constats

La vue suit une règle : montrer l'endroit où le designer agit. Les noms sont ceux de `GenreDeConstat` dans `packages/plugin-architect/src/ui/structure/lecture.ts`.

### Constats de structure (40 genres)

| Genres | Désignation |
|---|---|
| `alias-supprime`, `library-inactive`, `sans-valeur-en-mode`, `valeur-vide`, `couleur-sans-alias`, `valeur-directe`, `couche`, `cran`, `rampe-autre-palette`, `branche-de-mode`, `alias-de-composant`, `lien-a-corriger` | La variable et le mode |
| `alias-attendu`, `texte-avec-espace` | La variable et chaque mode en écart |
| `scopes`, `type`, `mal-rangee`, `variable-inconnue`, `vocabulaire-du-nom`, `couleur-transparente`, `nom-d-un-seul-cote`, `alias-entre-groupes` | La variable |
| `doublons` | Les variables de même valeur et le mode |
| `role-en-double` | Les variables du même rôle |
| `cible-inaccessible` | Les variables dont l'alias ne se lit pas, avec le mode |
| `dossier-d-un-seul-cote`, `dossier-hors-regle` | Les variables de ces dossiers |
| `style-hors-du-groupe` | La variable liée et son homologue |
| `variable-absente` | La variable absente, dans le dossier de la palette |
| `cran-absent` | La nuance absente, dans la rampe de `brands` ou d'`utility` |
| `lien-manquant` | La variable et le mode si elle existe, sinon la variable absente |
| `charte-a-choisir` | La variable `identity/<famille>` et le mode, absente si elle n'existe pas |
| `palette-a-choisir`, `sens-partage` | Le dossier du groupe et le mode |
| `rampe-a-completer` | Le dossier de la palette dans `primitives` ; sans palette, le dossier du groupe |
| `mode-du-theme`, `theme-en-double` | La collection |
| `style-hors-du-jeu`, `jeux-identiques` | Aucune : le tableau ne montre pas les styles |
| `theme-non-reconnu` | Aucune : une information en tête, sans carte |

Une carte qui réunit plusieurs constats désigne l'union de leurs variables et de leurs modes.

### Corrections à cocher

| Carte | Désignation |
|---|---|
| Variables manquantes | Les variables à créer, absentes, chacune sous son dossier |
| Nuances, modes, alias, textes avec espace | Les variables corrigées et les modes corrigés |
| Scopes, renommage de vocabulaire | Les variables corrigées |
| Dossier d'un seul côté | Les variables des dossiers à renommer |

### Styles locaux

| Constat | Désignation |
|---|---|
| Style en dur (C95), style associé à un mode (`style-du-mode`) | Les variables proposées ; aucune sans proposition |
| Style lié à une variable absente du fichier (C96) | Les variables locales proposées ; aucune sans proposition |

### Cartes de noms

| Carte | Désignation |
|---|---|
| Renommage d'une règle | Toutes les variables que la règle renomme, y compris celles des pages non lues |
| Renommage d'une collection, question sur une collection | La collection |
| Question sur une écriture, question entre deux termes | Les variables qui emploient un des termes, par la règle `emploieUneForme` |
| Nom publié | La variable |

Les cartes gardées et ignorées gardent le bouton de leur constat.

## 5. Ce qu'il manque dans les données

- La plupart des genres de C82 publient le nom de la variable sans sa clé. L'interface la retrouve en découpant l'identifiant du constat. C60, `valeur-vide` et le genre `scopes` de C63 n'ont que le nom. Un même nom peut exister dans deux collections.
- `cible-inaccessible` publie un nombre d'alias, sans dire lesquels.
- Beaucoup de constats donnent le nom du mode, sans son identifiant. Deux modes d'une collection peuvent porter le même nom.

Le kit ajoute donc trois faits : `cle` (la clé de la variable), `idDuMode` (déjà présent pour les liens) et `cles` (plusieurs clés, une par ligne, comme `dossiers`).

## 6. Écarté

- Noms de variables cliquables dans les phrases : une carte en cite plusieurs, et une mention à plusieurs variantes est déjà un bouton.
- Clic sur la carte entière : la carte porte des cases, des menus et du texte à copier.
- Écrire une requête dans le champ de recherche : une liste de clés est illisible, et une recherche par nom trouve d'autres variables (E6).
- Mode Composant : le mainteneur l’écarte pour le moment. Deux formes ont été envisagées, un passage au mode Tokens avec « Retour au constat » ou une fiche de la variable dans le panneau.

## Questions au mainteneur

La maquette (2.1) montre chaque réponse possible. Recommandation entre parenthèses.

- Q1. La puce se montre-t-elle aussi pour une seule variable ? (Oui : la vue se ferme toujours de la même façon.)
- Q2. Quel libellé pour plusieurs variables absentes de dossiers différents ? (« Voir les 3 dossiers ».)
- Q3. Quel signe et quelle teinte ? (Deux signes et deux teintes à comparer sur les vrais écrans.)

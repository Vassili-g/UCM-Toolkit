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
| Plusieurs variables | Ces variables seules, sous un intertitre par collection | Voir les 6 variables |
| Une variable absente | Le dossier où elle doit être, avec une ligne en pointillés à son nom | Voir le dossier |
| Plusieurs variables absentes | Les dossiers où elles doivent être, avec leurs variables et les lignes en pointillés | Voir les 11 dossiers |
| Un dossier | Ce dossier ouvert | Voir le dossier |
| Une collection | Cette collection ouverte | Voir la collection |
| Ni variable ni dossier | Rien | Pas de bouton |

Règles communes :

- R1. Le bouton n'ouvre pas la fiche. Les constats restent visibles. Un clic sur la ligne du tableau ouvre la fiche, comme aujourd'hui.
- R2. Une seule carte est montrée à la fois. Un clic sur une autre carte remplace la vue. Un second clic sur la même carte la ferme.
- R3. Une puce au-dessus du tableau nomme la vue et porte une croix. La croix rend la collection, le dossier, la recherche et les filtres d'avant.
- R4. La vue s'ouvre sans filtre, pour qu'aucune variable désignée ne manque.
- R5. Choisir un dossier dans l'arbre, taper une recherche ou suivre un alias ferme la vue et garde le nouveau lieu. Sous une recherche, la collection et le dossier d'avant la vue reviennent : vider le champ les montre.
- R6. La liste des constats ne change ni de contenu ni de position.
- R7. Une relecture du fichier garde la vue. Une variable supprimée depuis en sort. La vue se ferme quand il n'en reste aucune.
- R8. Le bouton reste actif pendant une analyse, car il n'écrit rien.
- R9. Les colonnes de mode se montrent quand toutes les variables sont de la même collection, même en vue compacte. Sinon le tableau garde sa colonne unique.
- R10. Le nombre du bouton est celui des variables distinctes, pas celui des lignes ou des modes.
- R11. Le bouton garde le focus au clic. La zone d'annonce dit ce que le tableau montre.

## 3. Le langage visuel

- Un signe accompagne ce bouton et aucun autre. La famille `interface` du kit reçoit ce signe. `loupe` dit déjà « lancer une recherche » et `cible` dit déjà « surface tactile ».
- Le bouton est toujours en haut à droite de la carte. L'action principale reste celle qui écrit, dans la rangée du bas.
- La carte montrée prend un contour. Son liseré gauche dit déjà la gravité et ne change pas.
- Les lignes, les cases et la puce prennent la même teinte que ce contour. Le rose et l'olive disent déjà « dossier » et « variable », le vert dit « renommé ». La teinte est celle de la sélection, `--texte-marque`.
- Le mot est « variable ». Les phrases des cartes et Figma l'emploient.

## 4. L'évaluation de tous les constats

La vue suit une règle : montrer l'endroit où le designer agit. Les noms sont ceux de `GenreDeConstat` dans `packages/plugin-architect/src/ui/structure/lecture.ts`.

### Constats de structure (41 genres)

| Genres | Désignation |
|---|---|
| `alias-supprime`, `library-inactive`, `sans-valeur-en-mode`, `valeur-vide`, `couleur-sans-alias`, `valeur-directe`, `couche`, `cran`, `rampe-autre-palette`, `branche-de-mode`, `mode-croise`, `alias-de-composant`, `lien-a-corriger` | La variable et le mode |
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

## 7. Note de conception

Le mainteneur a validé la [maquette 2.1](./Maquettes/MAQUETTE-2.1-VOIR-LA-VARIABLE.html) et suivi les cinq recommandations. Un texte absent de cette note se demande, il ne s'invente pas.

| Question | Décision |
|---|---|
| Q1 | La puce se montre toujours, même pour une seule variable. |
| Q2 | Plusieurs variables absentes de dossiers différents se montrent dans leurs dossiers, avec les variables déjà présentes. |
| Q3 | Le signe est un tableau dont une ligne est pleine. La teinte est `--texte-marque`, le bleu de sélection. |
| Q4 | Le bouton est en haut à droite de la carte. |
| Q5 | Le mot est « variable ». |

### Bouton

| La carte désigne | Libellé | Nom accessible |
|---|---|---|
| Une variable présente | Voir la variable | Voir la variable primary/ring dans le tableau |
| Plusieurs variables, dont une présente au moins | Voir les 6 variables | Voir les 6 variables dans le tableau : Button/bg/default et 5 autres |
| Des variables absentes d'un même dossier, ou un dossier | Voir le dossier | Voir le dossier tertiary dans le tableau |
| Des variables absentes de plusieurs dossiers | Voir les 11 dossiers | Voir les 11 dossiers dans le tableau : primary/surface et 10 autres |
| Une collection, ou une variable absente dont aucun dossier n'existe | Voir la collection | Voir la collection theme dans le tableau |

Avec deux éléments, la fin du nom accessible est « et 1 autre ». Les nombres prennent l'espace des milliers de `nombreLisible`.

Le bouton porte `aria-pressed`. Il vaut `true` quand sa vue est ouverte, et le libellé ne change pas. Sur une carte de renommage ou une question de nom, il se place avant la mention d'origine « UCM ». « Ouvrir la fiche » et le lien « Voir les N variables » des questions disparaissent.

### Puce

La rangée commence par « Constat montré ». La puce suit, avec sa croix. Le nom accessible et l'infobulle de la croix sont « Revenir au tableau d'avant ».

| Vue | Texte de la puce (le premier mot en gris, le reste en gras) |
|---|---|
| Une variable | variable primary/ring |
| Une variable dans un mode, dans deux modes | variable primary/ring, en dark ; variable primary/ring, en light et dark |
| Plusieurs variables | 6 variables |
| Un dossier, un dossier dans un mode | dossier tertiary ; dossier secondary, en light |
| Plusieurs dossiers | 11 dossiers |
| Une collection | collection theme |

Les modes gardent l'écriture de Figma. Un nom trop long se coupe par des points de suspension, et l'infobulle le donne en entier.

### Tête et lignes du tableau

- Une variable, un dossier ou une collection : l'emplacement et le titre habituels du tableau. Avec des variables à créer, la note est « 1 variable, 1 à créer ».
- Une liste a pour titre « Variables du constat ». Son emplacement cite les collections, comme « Interface et theme » ou « brands, Interface et theme ». La note est « 6 variables », « 6 variables, dont 2 à créer » ou « 11 variables à créer dans 11 dossiers ».
- Un filtre posé pendant la vue change la note en « 3 variables sur 6 ».
- Une liste de deux collections ou plus a un intertitre par collection. Une liste qui contient une variable absente a un intertitre par dossier. Une liste d'une seule collection sans variable absente n'en a pas. L'intertitre porte la mention de la collection ou du dossier et son compte : « 4 variables », « 5 variables, 1 à créer ».
- Une variable absente est la dernière ligne de son dossier, où Figma la créera. Chaque colonne de mode dit « à créer ». La maquette la montrait en premier dans `tertiary` : la règle l'emporte. Son type se montre quand la désignation le donne, sinon la case est vide.

### Annonces

Seuls les lecteurs d'écran disent ces phrases (`direAuLecteur`). À l'écran, la puce porte déjà cette information, et le bandeau de `annoncer` couvrirait les cartes.

- À l'ouverture : « Le tableau montre la variable primary/ring. », « Le tableau montre la variable primary/ring, en dark. », « Le tableau montre 6 variables. », « Le tableau montre le dossier tertiary. », « Le tableau montre 11 dossiers. », « Le tableau montre la collection theme. ». Avec des variables à créer, une phrase suit : « La variable solid/default est à créer. » ou « 11 variables sont à créer. »
- À la fermeture : « Le tableau d'avant est affiché. »
- Quand une relecture du fichier ferme la vue : « Les variables du constat ne sont plus dans le fichier. Le tableau d'avant est affiché. »

### Dessin

Les règles CSS de la maquette (`FEUILLE` dans `Maquettes/maquette-2-1.js`) font foi pour les mesures.

- Signe de 14 px sur la grille de 16. Son nom dans la famille `interface` est `voir-dans-le-tableau`.
- Bouton de 22 px de haut, rayon 11 px, 5 px entre le signe et le mot, texte `--corps` en 600, gris au repos. Ouvert : bord `--texte-marque`, fond à 18 % de cette teinte, texte `--texte`.
- Carte montrée : contour intérieur `--texte-marque` de 2 px (bord et `box-shadow: inset`). Le liseré gauche garde la couleur de la gravité. Un contour extérieur dépasse sur le pied « Appliquer ».
- Ligne désignée : barre gauche de 3 px et fond à 13 %. Case d'un mode désigné : bord de 1 px, rayon 5 px, fond à 18 %. En-tête du mode d'un dossier : trait de 2 px dessous.
- Seule la ligne d'une variable présente montrée dans son dossier est en avant. Une liste ne met aucune ligne en avant, sauf ses cases de mode.
- Ligne absente : bord pointillé de 1 px, barre gauche de 3 px, fond à 7 %.
- Toutes les lignes ont la hauteur de la liste virtuelle, 40 px dans la maquette.
- Contrastes mesurés : teinte sur le fond 8,0, nom sur la ligne en avant 10,4, texte gris dans la case 4,9.

# Validations du MVP

L'état du projet et ce qu'il reste à valider. [CONCEPT.md](./CONCEPT.md) porte
les principes, [docs/format/FORMAT.md](./docs/format/FORMAT.md) la forme publiée,
[packages/plugin-exporter/SPEC.md](./packages/plugin-exporter/SPEC.md) le comportement du plugin,
et [PISTES-EVOLUTION.md](./docs/notes/Recherches/Evolutions%20globales/PISTES-EVOLUTION.md) les
options non engagées.
La [page de l'inventaire](./INVENTAIRE-UCM.html) montre cet état d'un coup d'œil.

Le projet est un **prototype avancé**. Les preuves durables portent sur les lois
du moteur, vérifiées à chaque test. Les composants du corpus constatent un
comportement à une date donnée et restent remplaçables.

## L'objectif du MVP

Éprouver un flux complet :

```text
Figma → contrat et tokens → code → contrôles CI → utilisation par un agent
```

Deux résultats à établir :

- **robustesse** : les divergences couvertes sont détectées avant la fusion et
  reçoivent un diagnostic actionnable ;
- **confiance** : le contrat suffit pour utiliser correctement l'API visuelle de
  plusieurs familles de composants.

Le but est de tenir sans aucune règle liée au nom d'un composant, sur au moins
un composant composé. Couvrir un catalogue entier n'en fait pas partie.

## Ce qui fonctionne

| Domaine | État |
|---|---|
| Forme du contrat | Vues exactes publiées sous cinq catalogues de parties, plus un `samples` récursif non normatif. Valeurs neutres élidées, une entrée par ligne sur deux niveaux |
| Lois du moteur | `packages/plugin-exporter/tests/lois.ts` les porte, `exportComponent.test.ts` les applique à chaque contrat fabriqué. Aucune ne cite le nom d'un composant |
| Export DTCG | Variables locales, alias et modes exportés dans la version 2 du format de tokens : couleurs, dimensions, durées et courbes du module `2025.10`, graisses reconnues en nombre, familles prouvées typées, marque et axes à la racine. `ucm tokens css` projette ces axes et les collections étendues en attributs. La cascade passe dans Chromium, Firefox et WebKit |
| Structure portable | Flex, wrap, grille, arbres récursifs, tailles, bornes, typographie, icônes et composition, tous couverts par le vocabulaire du contrat |
| Position et rotation | Un calque hors du flux est placé par `constraints` et `inset`, sa `rotation` écrite en vocabulaire CSS |
| Dépendances composées | Détection sur la page de chaque maître local, graphe acyclique, cardinalité et dépendances conditionnelles contrôlées |
| Consommation | `@ucm-kit/core` lit deux versions et porte les contrôles indépendants du langage. `@ucm-kit/cli` les exécute et découvre l'adaptateur optionnel. `@ucm-kit/adapter-typescript` compare props et composition, puis génère les types dérivés |
| Contrôles chez le consommateur | Forme, version du contrat et du format de tokens, graphe de composition, adresses des échantillons, références de tokens, et parité statique quand l'adaptateur est installé. Tout vient du workflow qu'`ucm init` écrit |
| Rapport CI | Constats et avertissements agrégés dans le terminal, le résumé CI, le commentaire de pull request sur GitHub et la note de merge request sur GitLab |
| Forges | Le plugin publie sur GitHub et sur gitlab.com : une branche, un fichier et une demande de fusion par export. `ucm init` écrit la CI de la forge du repository. Le parcours GitLab de la [recette](./docs/guides/RECETTE.md#parcours-gitlab) a été joué sur un projet gitlab.com |
| Interopérabilité | JSON Schema publié dans `schema/`, dérivé de `types.ts`. Il décrit la forme, jamais la cohérence. Il ne bloque aucune fusion |
| Corpus de recette | Le Playground contient quatre contrats en 13.0 et leurs implémentations jetables. Le build de l'exporteur produit désormais du 15.0 ; ce corpus 13.0 ne prouve donc ni les ajouts de la 14.0 ni ceux de la 15.0 |
| Palettes | Création, Vérification, Comparaison et Gestion, recette au format 12 (lue dès le format 8) avec le texte des boutons par thème, Color shift borné, palettes grises, interface anglaise et française, écriture des variables et reprise de palettes locales |
| Couleurs du thème | Le kit tient la table en dossiers `solid`, `surface` et `page`, ses deux sens et ses neuf garanties, que Palettes et UCM Architect lisent ; `ucm check` n'en garde que la mesure des contrastes, en information. L'architecture cible n'est pas encore déployée dans les exports des deux consommateurs |
| UCM Architect | Remplace l'explorateur et Nomenclature. En mode Tokens, il parcourt les variables de toute architecture, résout leurs chaînes par mode, renomme selon les règles de nommage et corrige scopes et alias de mode d'un fichier UCM. En mode Composant, il analyse un jeu de variants avec les contrôles du kit, propose les seules corrections exactes, pose une question pour le reste et prépare les tokens du composant. Les variables s'écrivent par un journal que l'Historique défait ; un lot sur un composant se défait par Ctrl+Z. Le calcul des noms et les contrôles de structure du mode Tokens tournent dans un Worker de l'interface, avec le sandbox en repli : dans Figma, l'analyse d'un fichier de 2 415 variables passe de 19 s à 2,6 s, et Actualiser de 68 s à 2,3 s. Ses tests portent sur des relevés fabriqués, sur des harnais de familles de failles (`MESURE-DES-FAILLES.md` du dossier [8 Fiabilisation](./docs/notes/Recherches/UCM%20Architect/8%20Fiabilisation/)), sur l'interface compilée dans Chromium et sur la comparaison de la galerie avec la [maquette](./docs/notes/Recherches/UCM%20Architect/2%20Maquettes/MAQUETTE-ARCHITECT.html) |

Les [recherches](./docs/notes/Recherches/README.md) distinguent les chantiers
implémentés des pistes ouvertes. Aucun contrôle de contrat ne compare le rendu à Figma.

## Ce qui n'est pas prouvé

| Limite | Ce qu'elle empêche de dire |
|---|---|
| La comparaison du rendu avec Figma n'est consignée nulle part | Le projet n'a aucune preuve visuelle écrite. C'est l'objet de la [recette externe](./docs/guides/RECETTE.md) |
| Aucun contrat existant ne publie de `SLOT` ni de propriété `INSTANCE_SWAP` native | Ces deux chemins du moteur ne sont éprouvés que par des tests synthétiques |
| Le corpus tient à quatre composants | La généralité du moteur se mesure sur ses invariants, pas sur ce corpus |
| Le jeu de règles d'intencial-library n'exige pas le check `contrats` | L'offre Team de l'organisation porte déjà un jeu de règles actif sur trois branches, sans contrôle obligatoire. La CI détecte l'écart sans empêcher la fusion, donc une pull request rouge reste fusionnable. Seul un administrateur de l'organisation peut ajouter la règle (P17) |
| Le manifeste du plugin ne déclare que `api.github.com` et `gitlab.com` | Une équipe sur une instance GitLab auto-hébergée ne publie pas depuis Figma. Sa CI, elle, fonctionne |
| La version 1 du format de tokens n'est éprouvée qu'en sRGB | Un export Figma réel la produit, déposé par le plugin de la Community, et le CSS du consommateur ne bouge pas d'un bit. Le Display P3 n'a pas d'export réel : un écran qui ne le rend pas prive Figma du réglage de profil |
| Aucun cas mesuré de mode fixé dans un composant ne change une valeur publiée | Le contrat ne décrit pas encore un mode fixé sur un calque. Un cas réel doit montrer une perte avant l'ajout d'un champ |

## Fragilités connues

### Une instance détachée n'est plus identifiable

Une instance détachée redevient un `FRAME`. Plus rien ne la rattache au
composant unifié dont elle vient : ses calques entrent dans le contrat du parent
au lieu d'apparaître dans `composes`, sans diagnostic spécifique.

### Le scan des dépendances charge les pages des maîtres

L'analyse charge, une à une, les pages qui portent les maîtres des dépendances
du composant, et garde leur relevé jusqu'au prochain `nodechange` de chacune.
Deux limites restent à mesurer dans Figma : le coût de ces chargements sur un
fichier de cent pages, et la page d'un maître quand elle n'est pas chargée
(sonde S6 du [plan d'implémentation](https://github.com/Vassili-g/UCM-Toolkit/blob/5d7435d/docs/notes/Recherches/Performance%20de%20l'analyse/PLAN-IMPLEMENTATION-PERFORMANCE-ANALYSE.md)).

### La preuve du rendu reste ciblée

Une référence de token littérale est comparable au contrat, et un chemin
assemblé à l'exécution est refusé. Une donnée visuelle recopiée dans une règle
de code peut en revanche échapper à l'analyse statique.

Aucun contrôle n'exerce le rendu. Le Playground ne porte aucun test par
composant. Aucun vérificateur générique n'exerce les vues exactes d'un composant
arbitraire. Les contrôles disponibles et cette limite sont détaillés dans
[PLAN-CONFORMITE-RENDU.md](./docs/notes/Recherches/Linter%20Dev/PLAN-CONFORMITE-RENDU.md).

Ce qui en approche le plus reste statique : `@ucm-kit/adapter-typescript` lit
l'API publique avec le vérificateur de types et compte, dans le JSX, les
occurrences de chaque dépendance déclarée.

**Ce qu'il ne faut pas faire en attendant :** écrire chez le consommateur une
fonction de reconstruction. Ce serait une seconde implémentation du protocole
que porte la skill `consommer-contrat`. La copie non jetable deviendrait alors
la vérité.

## Prochaines validations

Les validations ci-dessous concernent le contrat et son parcours de publication.
Pour les plugins et les moteurs déjà implémentés, les réserves propres à
chaque chantier figurent dans l'[état des recherches](./docs/notes/Recherches/README.md).
L'ordre des ombres du contrat 14.0 demande notamment une comparaison Figma,
décrite dans le bilan des propriétés visuelles, retiré du dépôt avec les
recherches implémentées et lisible dans l'historique Git (commit `b228cd2`).

### 1. Fermer la validation de projection

Le composé le plus large du Playground a été réexporté et reconstruit à froid.
Il couvre les occurrences multiples, les homonymes, trois niveaux d'imbrication
et un `swaps` avec `masterPath`.

Deux trous restent. Aucun contrat existant ne les touche.

1. Réexporter depuis Figma un composé qui exerce réellement un `SLOT`, une
   `INSTANCE_SWAP` native et un wrapper de dimensions exposé. Ne corriger aucun
   JSON à la main.
2. Reconstruire ce composant en contexte froid avec le protocole récursif, sans
   modifier un composant existant et sans ajouter de branche liée à son nom.
   Comparer ensuite le rendu à Figma, et consigner cette comparaison. Cette
   comparaison est la seule preuve visuelle du projet. Rien ne la consigne
   encore.

Le coût du relevé de composition sur une grosse matrice n'entre pas dans cette
clôture : c'est une dette de performance, rangée avec les fragilités connues.

### 2. Éprouver d'autres familles de composants

Choisir les cas pour leur différence, pas pour leur nombre :

- un composant interactif avec booléens et états ;
- un composé avec plusieurs types de dépendances ;
- un composant qui exerce réellement wrap ou grille ;
- un composant dont la typographie ou la structure varie entre deux vues ;
- un composant qui expose un champ à côtés asymétriques.

Une limite ne justifie un nouveau champ que si le contrat ne permet aucune
décision correcte sur un cas réel.

### 3. Éprouver le workflow d'équipe

- rendre les contrôles bloquants après décision sur le plan GitHub ou la
  visibilité des repositories ;
- installer UCM chez une première équipe consommatrice, sur gitlab.com, et
  relever ce que son `.gitlab-ci.yml` existant demande à la main ;
- demander à cette équipe si ses designers ont le droit de modifier ses
  fichiers de composants : la création des règles d'usage y pose un conteneur
  à côté de chaque composant ;
- faire relire de vraies pull requests d'export par un designer et un
  développeur ;
- vérifier que chaque diagnostic est compréhensible sans ouvrir les logs ;
- mesurer les faux positifs et le coût quotidien des contrôles.

### 4. Renforcer la parité utile

L'adaptateur TypeScript avertit lorsqu'une union omet une valeur publiée ou
lorsqu'un enum déclaré n'a aucun effet dans le composant. Il ne prétend pas
analyser les branches, les tables, les valeurs transmises ni les règles métier.
La CLI bloque l'écart de parité, comme tout écart du code sur les quatre familles de propriétés CSS `couleur`, `dimension`, `typographie` et `effet`,
sauf quand le designer vient de changer le contrat ; le [guide des
designers](./docs/guides/POUR-LES-DESIGNERS.md#6-ce-qui-bloque-la-fusion-et-ce-qui-avertit)
donne les cas.

Le défaut d'un axe vient uniquement d'une règle Figma `@default`. Son absence
laisse le choix au développeur. La parité statique ne compare pas ce défaut à
celui du code. Elle ne couvre pas toutes les écritures possibles ; son silence
passerait alors pour une garantie.

### 5. Stabiliser l'interopérabilité

Le schéma dérive de `types.ts` et documente les champs dont l'absence ou la
valeur oriente une décision. La [politique de
compatibilité](./docs/format/COMPATIBILITE.md) relie le contrat, le schéma, les tokens,
les paquets et les adaptateurs.

L'alignement DTCG donne à `tokens.json` sa propre version. Le plugin publié sur
la Community produit la version 2 et déclare les axes de modes.
`@ucm-kit/core` lit les versions 1 et 2, et
`ucm tokens css` produit la feuille du consommateur depuis la version 2.

Limite : aucun export d'un document Figma réglé sur Display P3 n'a été mesuré.
Le fichier simulé couvre ce profil dans les tests, jusqu'au CSS
`color(display-p3 …)`.

La version 2 ajoute les trois types que la version 1 laissait en `string` :
`duration`, `cubicBezier` et `fontFamily`. Elle ajoute aussi les axes et les
collections étendues expérimentales. Le passage complet de la recette externe
reste à faire.

### 6. Passer la recette externe

La [recette externe](./docs/guides/RECETTE.md) suit la publication de l'alignement
DTCG. Elle part d'un dépôt vidé de tout UCM, ouvre le plugin depuis la Figma
Community, installe le CLI publié, exporte les tokens puis un composant vers une
vraie pull request, reconstruit le composant et laisse le workflow publier son
rapport. C'est la seule preuve du projet qui traverse Figma, GitHub et npm dans
le même geste. Aucun test de ce dépôt ne la remplace.

Les trois paquets que le dépôt porte sont servis par le registre, et chacun a
été réinstallé depuis un dossier vide par l'épreuve de registre de
`publish.yml`. La recette ajoute ce qu'aucune de ces épreuves ne couvre : Figma,
une vraie pull request et la comparaison d'un composant reconstruit avec sa
maquette.

### 7. Recettes dans Figma de la piste P27

La piste « Paramètres partagés » a corrigé 78 écarts entre des règles écrites en plusieurs endroits. Aucun agent n'ouvre Figma : chaque ligne ci-dessous attend un geste du mainteneur. Une ligne est passée quand le résultat attendu se voit ; sinon le mainteneur note ce qu'il a vu.

| Recette | Geste | Passée quand |
|---|---|---|
| Valeur par défaut d'un `instance-swap` | Lancer `npm run build:plugin -- exporter`, puis réexporter depuis Figma chaque contrat qui porte une propriété `instance-swap` | Le `default` de chaque propriété nomme un composant, et non un identifiant Figma |
| Nom de collection qui ne diffère que par la casse (PP-102) | Dans un fichier Figma, créer une collection dont le nom ne diffère d'une autre que par les majuscules | Figma refuse le nom, comme `memeNomFigma` le suppose. Si Figma l'accepte, la préparation d'Architect créerait un doublon : noter le cas et rendre la question |
| Nom fait seulement de symboles (PP-105) | Nommer une collection, puis une variable, avec des symboles seuls | Figma refuse le nom. S'il l'accepte, l'export avertit d'un nom CSS vide |
| Nom de variable collé en forme décomposée (PP-106) | Coller dans Figma un nom de variable écrit sous sa forme décomposée | Figma modifie le nom. S'il le garde tel quel, `tokens.json` publie le chemin composé |
| Composante de couleur hors de 0 à 1 (PP-405) | Obtenir dans Figma une variable de couleur dont une composante dépasse un peu 1 ou passe sous 0, par un collage ou une conversion d'espace, puis analyser le composant avec Architect et lancer `ucm check` sur son export | Figma range la variable, ou la refuse. Si elle existe, Architect écrit « a une valeur hors des limites d'une couleur » et `ucm check` écrit « valeur hors des limites d'une couleur » : les deux la disent non vérifiée |
| Palettes, thème sombre | Ouvrir UCM Palettes dans Figma en thème clair | L'interface reste sombre, avec les mêmes couleurs qu'en thème sombre |
| Palettes, seuils de contraste | Ouvrir les textes qui citent un seuil (aide des minimums, garanties) | Chaque seuil écrit est celui du référentiel, avec toutes ses décimales |
| Palettes, destination et chroma 0,05 | Choisir la destination des palettes, puis ranger une palette de chroma 0,05 exactement | La destination est celle du référentiel, et la palette de chroma 0,05 se range parmi les palettes colorées |
| Palettes, noms de palette | Créer deux palettes dont les noms donneraient le même nom CSS | Palettes dédoublonne le segment par son nom CSS, sans en perdre une |
| Palettes, contrastes minimums | Saisir un minimum de texte sous 4,5, un minimum d'éléments graphiques sous 3, puis 7 pour le texte, puis importer une recette sous ces bornes | La saisie et l'import refusent sous le niveau AA, avec le texte de `seuils-positifs`. À 7, les nuances de texte changent et `aideMinimums` le dit |
| Palettes, lieu d'une garantie manquée | Provoquer une garantie manquée | Le lieu écrit « intensité » devant le nom, et non « profil » |
| Exporter, thème sombre | Ouvrir l'Exporter dans Figma en thème clair | L'interface reste sombre, avec les mêmes couleurs qu'en thème sombre |
| Architect, seuils de contraste | Ouvrir un constat de contraste et la page Nomenclature | Chaque seuil écrit est celui du référentiel |
| Architect, règle renommée (C45) | Analyser un composant dont une règle d'usage diffère de sa propriété par la forme seule | Architect rend le constat « règle renommée » et rattache la règle à sa propriété |
| Architect, renommage refusé | Renommer une variable pour qu'elle donne la même variable CSS qu'une autre | Le renommage est refusé avec le texte « donneraient la même variable CSS dans le code » |
| Architect, textes partagés | Ouvrir un constat de cran sans sens et le constat « Le composant a changé depuis l'analyse » | Les deux textes sont ceux d'avant la correction, mot pour mot |
| Architect, icône sous 4,5:1 (C49) | Analyser un composant dont une icône a un contraste de 3,45:1 sur la page | Le constat C49 est levé, et `ucm check` donne le même manque sous 4,5:1 |
| Architect, « nuance » et page | Parcourir la vue Structure et la préparation d'une palette, avec une recette de Palettes dont le fond de page est `#F7F7F7` et un fichier dont `elevation/page` vaut `#EBEBEB` | Le mot « nuance » remplace « cran » dans les phrases de couleur, et une information dit que la page du fichier n'a pas la couleur du fond réglé dans Palettes. Sans recette lue, aucune information |
| Architect, deux variables de même forme | Préparer les tokens d'un composant avec une library qui porte deux variables au même chemin à la casse près | Aucune des deux n'est liée, et la carte « Lier les layers » dit « Deux variables de la library portent ce nom à la casse près » |

### 8. Ce que les deux chasses aux défauts n'ont pas couvert

Deux chasses ont éprouvé le code de P27 et les publications qui ont suivi (`@ucm-kit/core` 0.18.1, `@ucm-kit/cli` 0.4.2, `@ucm-kit/adapter-typescript` 0.3.2). Deux preuves restent hors de leur portée.

| Validation | Geste | Passée quand |
|---|---|---|
| Tests d'interface après les changements de P27 | Créer `_local/autorise-test-ui`, puis lancer `npm run test:ui` pour Palettes, Architect et l'Exporter | Les tests passent. Le retrait des thèmes clairs, les minimums de Palettes et les textes « nuance » d'Architect ont modifié ces tests sans qu'ils tournent |
| Rapport publié sur une vraie pull request | Dans UCM-Playground, ouvrir une pull request qui modifie un contrat, puis pousser un second commit | Le job publie un commentaire qui commence par le marqueur du rapport, puis le remplace au second push sans en créer un autre. La pull request de test #182 n'a prouvé que le cas sans fichier suivi |

### 9. Recette du mode Tokens de l'Exporter (P23)

Le mode Tokens remplace une chaîne d'export payante par un `tokens.json` choisi collection par collection. Ses tests tournent sur des fichiers fabriqués et sur un relevé du fichier réel. La recette dans Figma prouve le parcours entier, vers un dépôt gitlab.com dont le job convertit puis supprime `tokens.json`. Avant chaque recette, lancer `npm run build:plugin -- exporter`.

| Recette | Geste | Passée quand |
|---|---|---|
| Choix et publication | Décocher des collections, ouvrir une collection et écarter un dossier, puis publier | La demande de fusion contient seulement les collections et dossiers cochés. Une variable liée à une collection décochée porte la valeur finale ou la première variable publiée de sa chaîne |
| Fusion puis suppression par le job | Fusionner la demande, laisser le job supprimer `tokens.json`, puis rouvrir le plugin | La bande des changements compare avec la publication fusionnée, retrouvée dans l'historique du dépôt |
| Modification et renommage | Changer une valeur et renommer une variable dans Figma, puis Actualiser | La bande montre une ligne modifiée et une ligne renommée, sans ligne retirée ni nouvelle pour le renommage |
| Second poste | Ouvrir le fichier sur un autre poste, ou après avoir vidé le stockage du plugin | Le choix et la liste des changements viennent de la dernière publication du dépôt |
| Export local | Activer l'export local, télécharger, modifier une variable, puis Actualiser | Le téléchargement contient le choix, et la bande compare avec le dernier téléchargement de ce poste |
| Durée à l'ouverture | Ouvrir le mode Tokens sur le fichier réel | Noter la durée de lecture des variables et du dépôt |

## Critères de sortie du MVP

Le MVP est validé lorsque :

- plusieurs familles de composants passent sans règle liée à leur nom ;
- un composé réutilise réellement plusieurs dépendances et passe la parité ;
- les contrats invalides, les versions incompatibles et les tests rouges
  empêchent la fusion avec un diagnostic actionnable ;
- les écarts de parité statique couverts bloquent la demande d'un développeur
  sans accuser le contrat ;
- un contrat peut précéder son code sans désactiver les contrôles futurs ;
- un agent en contexte froid n'invente ni prop, ni variante, ni token ;
- les limites non vérifiables sont documentées sans être présentées comme des
  garanties.

L'interface a été regardée dans un fichier Figma réel, dans les deux thèmes. La
[recette externe](./docs/guides/RECETTE.md) reste la preuve manquante avant de proposer
le projet à une expérimentation sur un catalogue plus large.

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
| Export DTCG | Format de tokens 4 : les collections et dossiers cochés, avec leurs alias et leurs modes, puis les styles de texte, d'ombre et de dégradé. Couleurs, dimensions, durées et courbes suivent le module `2025.10`, les axes de modes sont déclarés à la racine. Un alias vers une collection décochée cite la première variable publiée de sa chaîne. Un export réel de 2 020 tokens, relu à froid, ne porte aucune valeur nulle ni référence cassée. `ucm tokens css` projette les axes et les collections étendues en attributs, et la cascade passe dans Chromium, Firefox et WebKit. Le mode Tokens peut déposer, dans la même demande de fusion, des fichiers TypeScript ou JSON aux valeurs finales par mode, un par type ou un seul, et `ucm tokens sorties` écrit les mêmes depuis `tokens.json`. [FORMAT-TOKENS-UCM.html](./FORMAT-TOKENS-UCM.html) explique ces fichiers au développeur qui les reçoit |
| UCM Exporter | Deux modes, Composant et Tokens. Le mode Tokens compare le choix courant à la dernière publication du dépôt et liste les changements avant de publier. Dans un fichier en structure UCM, le mode Composant publie seulement un composant validé par UCM Architect et non retouché depuis |
| Structure portable | Flex, wrap, grille, arbres récursifs, tailles, bornes, typographie, icônes et composition, tous couverts par le vocabulaire du contrat |
| Position et rotation | Un calque hors du flux est placé par `constraints` et `inset`, sa `rotation` écrite en vocabulaire CSS |
| Dépendances composées | Détection sur la page de chaque maître local, graphe acyclique, cardinalité et dépendances conditionnelles contrôlées |
| Consommation | `@ucm-kit/core` lit deux versions et porte les contrôles indépendants du langage. `@ucm-kit/cli` les exécute et découvre l'adaptateur optionnel. `@ucm-kit/adapter-typescript` compare props et composition, puis génère les types dérivés |
| Contrôles chez le consommateur | Forme, version du contrat et du format de tokens, graphe de composition, adresses des échantillons, références de tokens, et parité statique quand l'adaptateur est installé. Tout vient du workflow qu'`ucm init` écrit |
| Rapport CI | Constats et avertissements agrégés dans le terminal, le résumé CI, le commentaire de pull request sur GitHub et la note de merge request sur GitLab |
| Forges | Le plugin publie sur GitHub et sur gitlab.com : une branche et une demande de fusion par export, avec un fichier, ou `tokens.json` et ses fichiers pour le code en un seul commit. `ucm init` écrit la CI de la forge du repository. Le parcours GitLab de la [recette](./docs/guides/RECETTE.md#parcours-gitlab) a été joué sur un projet gitlab.com |
| Interopérabilité | JSON Schema publié dans `schema/`, dérivé de `types.ts`. Il décrit la forme, jamais la cohérence. Il ne bloque aucune fusion |
| Corpus de recette | Le Playground contient quatre contrats en 13.0 et leurs implémentations jetables. Le build de l'exporteur produit désormais du 15.0 ; ce corpus 13.0 ne prouve donc ni les ajouts de la 14.0 ni ceux de la 15.0 |
| Palettes | Création, Vérification, Comparaison et Gestion, recette au format 12 (lue dès le format 8) avec le texte des boutons par thème, Color shift borné, palettes grises, interface anglaise et française, écriture des variables et reprise de palettes locales |
| Couleurs du thème | Le kit tient la table en dossiers `solid`, `surface` et `page`, ses deux sens et ses neuf garanties, que Palettes et UCM Architect lisent ; `ucm check` n'en garde que la mesure des contrastes, en information. L'architecture cible n'est pas encore déployée dans les exports des deux consommateurs |
| UCM Architect | Remplace l'explorateur et Nomenclature. En mode Tokens, il parcourt les variables de toute architecture, résout leurs chaînes par mode, renomme selon les règles de nommage et corrige scopes et alias de mode d'un fichier UCM. En mode Composant, il analyse un jeu de variants avec les contrôles du kit, propose les seules corrections exactes, pose une question pour le reste et prépare les tokens du composant. Un composant sans constat ouvert reçoit le sceau de validation que l'Exporter exige. Les variables s'écrivent par un journal que l'Historique défait ; un lot sur un composant se défait par Ctrl+Z. Dans Figma, l'analyse d'un fichier de 2 415 variables prend 2,6 s |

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
| Les exports réels de tokens sont tous en sRGB | Le Display P3 n'a pas d'export réel : un écran qui ne le rend pas prive Figma du réglage de profil. Les tests couvrent ce profil jusqu'au CSS `color(display-p3 …)` |
| Les fichiers pour le code n'ont été publiés depuis Figma que vers UCM-Playground, sur GitHub | Leur forme est validée par le développeur d'un consommateur sur une sortie produite hors de Figma. La publication vers son dépôt GitLab n'a pas été jouée. Un token dont la valeur dépend de deux axes de modes ne s'écrit pas dans ces fichiers : P54 traite cette forme |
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
L'ordre des ombres du contrat demande encore une comparaison avec Figma,
décrite dans le bilan des propriétés visuelles (historique Git, commit `b228cd2`).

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
- vérifier sur une vraie pull request de UCM-Playground que le rapport publié
  au premier push est remplacé au second, sans second commentaire ; la pull
  request de test #182 n'a prouvé que le cas sans fichier suivi ;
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

### 5. Passer la recette externe

La [recette externe](./docs/guides/RECETTE.md) part d'un dépôt vidé de tout UCM, ouvre le plugin depuis la Figma
Community, installe le CLI publié, exporte les tokens puis un composant vers une
vraie pull request, reconstruit le composant et laisse le workflow publier son
rapport. C'est la seule preuve du projet qui traverse Figma, GitHub et npm dans
le même geste. Aucun test de ce dépôt ne la remplace.

Les trois paquets que le dépôt porte sont servis par le registre, et chacun a
été réinstallé depuis un dossier vide par l'épreuve de registre de
`publish.yml`. La recette ajoute ce qu'aucune de ces épreuves ne couvre : Figma,
une vraie pull request et la comparaison d'un composant reconstruit avec sa
maquette.

### 6. Comportements de Figma à constater

La piste « Paramètres partagés » a fait des suppositions sur des comportements
de Figma que seul un essai dans Figma confirme. Une ligne est passée quand le
résultat attendu se voit ; sinon, noter ce que Figma a fait.

| Recette | Geste | Passée quand |
|---|---|---|
| Valeur par défaut d'un `instance-swap` | Lancer `npm run build:plugin -- exporter`, puis réexporter chaque contrat qui porte une propriété `instance-swap` | Le `default` de chaque propriété nomme un composant, et non un identifiant Figma |
| Nom fait seulement de symboles (PP-105) | Nommer une collection, puis une variable, avec des symboles seuls | Figma refuse le nom. S'il l'accepte, l'export avertit d'un nom CSS vide |
| Nom de variable collé en forme décomposée (PP-106) | Coller dans Figma un nom de variable écrit sous sa forme décomposée | Figma modifie le nom. S'il le garde tel quel, `tokens.json` publie le chemin composé |
| Composante de couleur hors de 0 à 1 (PP-405) | Obtenir une variable de couleur dont une composante dépasse 1 ou passe sous 0, par un collage ou une conversion d'espace, puis lancer `ucm check` sur l'export | Figma range la variable, ou la refuse. Si elle existe, `ucm check` écrit « valeur hors des limites d'une couleur » |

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

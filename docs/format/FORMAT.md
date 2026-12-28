# Le format de contrat UCM

Ce que le repository consommateur doit savoir pour lire un `*.contract.json` et
un `tokens.json` : la forme de chaque champ, ce que son absence signifie, et ce
que le contrat garantit, ou refuse de garantir. [CONCEPT.md](../../CONCEPT.md)
porte le pourquoi des responsabilités ;
[packages/plugin-exporter/SPEC.md](../../packages/plugin-exporter/SPEC.md) décrit la façon dont le
plugin lit Figma pour produire tout ceci.

Le vocabulaire est celui du contrat : « le moteur » désigne le plugin qui
l'écrit, « le consommateur » le repository qui l'implémente.

Le moteur conserve la traçabilité Figma tout en exprimant la sémantique visuelle
dans un vocabulaire stable. Les assets et l’API applicative restent du ressort
du repository consommateur.

## Nommer et citer un token

- **`normalizeName()` est commune aux deux commandes** :
  `Brand Tokens/Primary/default` → `brand-tokens.primary.default`
  (`/`→`.`, espaces d'un segment → `-`, minuscules). Un token s'écrit donc
  pareil dans `tokens.json` et dans un contrat, les références de la Partie 1
  recoupent la Partie 2.
- **Un segment de chemin ne porte ni accolade ni `$` de tête.** Une accolade
  couperait la référence `{…}`, et un lecteur DTCG lit une clé en `$` comme une
  métadonnée de groupe. Figma accepte les deux dans un nom de collection, et
  l'export les retire : la collection `{$Brand}` donne le préfixe `brand`. Deux
  collections qui se rejoignent ainsi se disputent leurs tokens, et l'export
  signale la collision.
- **Références de tokens entre accolades** : dans un contrat, un token est cité
  comme référence `"{chemin.du.token}"`, jamais comme chemin nu ni valeur
  aplatie, même syntaxe que les références DTCG de `tokens.json`. Les accolades
  sont un simple enrobage autour du nom produit par `normalizeName()` ; un
  consommateur retire `{…}` avant de résoudre. Un nom de **text style** n'est
  pas un token ; en revanche, les variables liées au style sont exportées comme
  références dans `textStyles.*.tokens`, et comptent comme telles.

**Projeter un token en propriété personnalisée CSS.** Le contrat n'impose aucune
projection : il publie des noms de tokens, et un consommateur choisit comment
les écrire. Celui qui installe `@ucm-kit/core` emploie `tokenCssVariable` ;
celui qui écrit la sienne applique la même règle, décrite ici pour qu'une copie
dans une autre langue tombe juste : décomposition `NFKD`, accents `U+0300` à `U+036F` retirés,
recomposition `NFC`, minuscules, toute suite de caractères qui n'est ni lettre, ni marque, ni chiffre devient un
seul tiret, tirets de bord retirés. `Café/Fond` donne `--cafe-fond`, que l'accent
arrive composé ou décomposé ; le chemin du token, lui, garde ses accents. Elle
ne coupe pas sur les bosses de casse, ce qui la distingue d'un `kebabCase` de
bibliothèque. Elle n'est pas une bijection, `50%` et `50` se rejoignant : c'est
au consommateur de refuser la collision, le format ne prétend pas l'empêcher.
Le signe moins d'un nombre disparaît de même : `sizing/-4` et `sizing/4` donnent
`--sizing-4`. Le kit écrit un tel segment avec le mot `negative`
(`sizing/negative-4`), et le constat de l'Exporter le propose.

## Hypothèses sur le design system

Aucune convention de nommage n'est imposée aux couleurs de variante. Aucun
renommage n'est demandé au designer : le dernier segment du token est la **clé
de base**, ce que la couleur peint se déduit du calque qui la porte, et deux
surfaces dont les variables finissent pareil gardent chacune la sienne. [2.
Tokens de variantes](#2-tokens-de-variantes) porte la règle et son pourquoi.

Un set clairsemé n'est pas complété artificiellement : le champ `variants`
publie uniquement les combinaisons réellement présentes et un diagnostic nomme
l'écart avec le produit cartésien des axes. Un consommateur compose les enums
avec cette liste exacte ; il ne présume jamais que leur produit cartésien est
valide.

## Ce que le contrat publie, champ par champ

### La règle commune

Plusieurs champs (gap, paddings, rayons, taille d'un slot, bornes, largeur d'un
stroke) répondent au même silence, cité plus bas sous ce nom :

- une valeur reliée à une variable se publie, comme référence de token ;
- une valeur figée qu'aucune variable ne nomme avertit et reste absente : un
  nombre brut n'est jamais contractuel, une variable liée l'est toujours ;
- une valeur neutre effectivement fournie par Figma (un gap, un padding ou un
  rayon à zéro) reste absente sans un mot, la publier n'apprenant rien.

### Pièces internes (15.0)

Le moteur publie ce contrat depuis la 15.0, avec ou sans pièce. Cette section décrit la forme que le kit lit.

Une pièce interne est un composant dont le nom Figma commence par `.` ou `_`. L'hôte décrit ses variantes dans `pieces`, sans contrat autonome pour cette pièce. Une dépendance conserve son propre contrat.

#### Entrée et catalogues

Chaque entrée de `pieces` porte `name`, `nodeId`, `variants` et `structure`. Elle peut porter ses propres `props`, `figmaVariantLabels`, `stateModel`, `rendering.keyRoles`, `icons`, `composes` et `intent`. Un champ absent décrit une absence dans cette pièce. L'entrée ne reprend pas les propriétés ni le modèle d'états de l'hôte.

Les catalogues de vues, de structures, de typographies, de compositions, d'icônes, de placements de peintures, d'effets, de liaisons et d'échantillons appartiennent à la racine. `textStyles` et `effectStyles` sont aussi communs. `rendering.roles` décrit les rôles de toutes les pièces. Chaque `rendering.keyRoles` reste propre à son propriétaire.

`contratDeLaPiece` rend une façade de lecture avec les champs de l'entrée et ces catalogues. Elle reçoit seulement `meta.contractVersion` depuis les métadonnées de l'hôte. Son `rendering` assemble les rôles de la racine et les clés de l'entrée, après la lecture des champs de l'entrée. Une entrée sans `stateModel` reste une pièce sans axe d'états.

#### Slot de pièce

Un slot `piece` nomme une clé de `pieces`. Il ne porte ni `composes` ni `children`. Son `slot` vient du nom normalisé du calque, sans préfixe. Les frères répétés reçoivent les suffixes `-2`, `-3` et suivants.

Le slot porte l'identité du calque et sa place dans le parent. Le flux intérieur appartient à la racine de la vue du renvoi.

| Famille | À l'occurrence |
|---|---|
| largeur et hauteur | `size`, `flexGrow`, `alignSelf`, `structuralSize` du slot, dont l'absence vaut Hug |
| bornes | `bounds` du slot |
| rotation et opacité | `rotation` et `opacity` effectives du slot |
| place hors du flux et en grille | `position`, `constraints`, `inset`, `columnStart`, `rowStart`, `columnSpan`, `rowSpan` du slot |
| flux intérieur | `layout`, alignements, gaps, padding, rayons et pistes de la racine de la vue |

Le slot fait autorité sur sa boîte, y compris par ses champs absents. La racine de la pièce ne réintroduit aucune borne, rotation ou opacité absente du slot.

Un axe de `size` du slot, égal à l'axe `sizing` de la racine de la variante citée par le renvoi, suit la variante que les props résolvent : le lecteur prend l'axe de la racine de la variante résolue, comme Figma, qui ne garde pas à un changement de variante une surcharge égale à la valeur de sa variante (A22d). Un axe différent reste imposé par le slot.

Le moteur construit cet arbre pour chaque variant de l'hôte : son parcours s'arrête à l'instance de la pièce, qui devient un slot `piece` de placement seul, avec l'opacité que Figma donne à l'instance et sa visibilité propre.

#### Renvoi complet

Chaque variante porte un renvoi par slot `piece`, sous `pieces`. Cette règle vaut aussi pour un slot masqué par une propriété du propriétaire. Un calque statiquement masqué sort de la vue avec son renvoi.

| Champ du renvoi | Sens |
|---|---|
| `slotPath` | adresse relative au propriétaire qui pose la pièce |
| `nodeId` | identifiant exact de l'instance posée |
| `variant` | `nodeId` de la variante citée dans l'entrée ciblée |
| `view` | vue exacte de l'occurrence, relative à la racine de la pièce |
| `values` | valeurs posées des propriétés BOOLEAN et INSTANCE_SWAP, aux clés publiques de la pièce |
| `tokens` et `strokes` | feuilles effectives complètes, aux clés placées par cette vue |
| `pieces` | renvois intérieurs complets de cette occurrence |

Le moteur relève un renvoi par slot `piece` de chaque variant de l'hôte et de chaque pièce, sur l'instance elle-même : `variant` est le maître que l'instance montre, échange compris, et un renvoi imbriqué cite la variante que l'instance imbriquée montre dans cette occurrence, non celle que le maître intermédiaire pose dans son propre variant. Ils portent la vue de l'occurrence (structure, dépendances, typographie et effets, relevés comme ceux d'une variante) et ses couleurs, sans clé décidée, puis `values`. Les icônes de la vue se placent à l'assemblage, d'après les définitions de la pièce.

Le moteur pose `values` après l'analyse de la pièce, dont il lui faut les clés publiques. Une clé par booléen ou échange de l'API de la pièce, propre ou venu d'une instance que la pièce expose, que ce slot l'expose ou non : la valeur est lue sur l'instance de l'occurrence et sur la copie de l'instance exposée. Un échange porte le nom du composant que l'instance liée place, et manque quand ce composant ne se lit pas. Un axe n'y entre jamais, ni une propriété TEXT. Une API sans booléen ni échange n'a pas de `values`.

Le contenu par défaut d'un `SLOT` de l'hôte se décrit dans les slots de l'hôte, et chaque pièce qu'il contient a son slot `piece` et son renvoi, au chemin qui traverse le `SLOT`. Un `SLOT` de pièce que l'hôte remplit dans une occurrence reçoit une perte, que le moteur range dans `pertes` du renvoi de cette occurrence. Le moteur compare les enfants du `SLOT` de l'instance à ceux du `SLOT` du maître : un enfant ajouté, retiré ou déplacé compte comme un remplissage, et le contenu d'origine laissé tel quel n'en est pas un. La perte nomme le `SLOT`, la pièce interne et l'instance, et prend le code `UCM_PORTABLE_PROJECTION_WARNING`. Le contenu du `SLOT` sort de la vue du renvoi, de sa feuille, de ses dépendances, de ses renvois intérieurs et de son échantillon : le `SLOT` reste un calque de la vue, sans enfant. Un `SLOT` que contient ce contenu n'a pas de perte propre.

Le moteur relève aussi, sur chaque renvoi, les écarts de l'échantillon de l'occurrence (`echantillon`, §9). Il compare l'échantillon de l'instance, lu dans le relevé de l'hôte qui s'arrête aux pièces, à celui de la variante citée, lu dans l'analyse de sa pièce. Il garde les textes de propriété `TEXT` que le propriétaire n'expose pas à ce slot, les textes saisis sans propriété, l'usage des dépendances dont l'entrée change, et les écarts des occurrences intérieures. Une valeur égale à celle de la variante citée n'est pas un écart, même posée par l'hôte (A22d). Une couleur, une mise en page ou une taille n'en sont pas non plus : la vue et la feuille du renvoi les portent. La typographie, les effets et les icônes n'en sont pas non plus : la vue du renvoi les porte. Le contenu d'un `SLOT` rempli sort de cette comparaison, comme de la vue. Un renvoi sans écart n'a pas d'échantillon.

Un renvoi absent de `tokens` ne peint aucune couleur. Le lecteur ne lui prête jamais la feuille de la variante citée. Il lit ses renvois intérieurs dans `renvoi.pieces`. Les axes viennent des coordonnées de `renvoi.variant`. Un texte de l'échantillon se lit selon la section 9, « Texte d'illustration et texte final ».

Chaque valeur BOOLEAN ou INSTANCE_SWAP posée s'écrit aussi lorsqu'elle égale le défaut. Sans réglage par le code, le lecteur prend cette valeur posée. Le défaut de la propriété de l'hôte ne décrit pas la pose.

Une liaison déplacée se joint par `"I" + parent.replace(/^I/, "") + ";" + enfant.replace(/^I/, "")`. L'enfant comprend le suffixe de sa définition. Cette jointure conserve un seul `I` initial dans les chaînes d'instances intérieures.

Le moteur partage les liaisons natives sur ce modèle. Celle d'une prop venue d'une instance exposée passe à la variante que le renvoi de cette instance cite, quand la liaison de cette variante, jointe à l'identifiant du renvoi, redonne l'identifiant Figma exact du calque lié. Sinon elle reste au propriétaire. Une liaison d'une prop du propriétaire lui reste toujours, même quand son calque est dans une pièce, avec son `figmaPath` complet. Un calque qu'une surcharge masque sans propriété sort de la vue de l'occurrence, sans valeur ni liaison.

Le moteur assemble ensuite le contrat 15.0 de l'hôte, qu'il publie : l'hôte à la racine, une entrée de `pieces` par pièce qu'un renvoi cite, un renvoi par occurrence, tous rangés dans les mêmes catalogues. Une vue, une définition de liaison ou un échantillon que deux propriétaires partagent garde la même clé. `nodeSuffix` d'une définition se décide sur toutes ses occurrences, hôte et pièces ensemble : une fin que seules les occurrences d'un propriétaire partagent ne se hisse pas. Les clés de couleur appartiennent à une entrée. L'hôte décide les siennes sur ses variantes, une pièce sur ses variantes et sur tous les renvois qui la citent : une couleur de l'hôte n'allonge aucune clé de la pièce, et `pieces.<P>.rendering.keyRoles` donne le rôle des clés de la pièce. Deux styles de texte ou d'effet de même clé et de même définition sont un seul style, et un catalogue ne garde que les styles qu'une vue cite.

Le moteur range ensuite les pertes du contrat assemblé dans `meta.diagnostics`, voir « Métadonnées ».

Les icônes suivent leur propriétaire. Une règle `@icons` de l'hôte qui nomme l'icône d'une pièce exposée décrit cette icône dans l'entrée de la pièce, avec la prop d'icône et la clé de visibilité de la pièce, et donne à l'hôte la même prop avec `source` et sa propre clé de visibilité. Une pièce non exposée lit seulement la règle de son bloc. Une règle `@icons` peut nommer le calque d'une instance de dépendance : la définition garde `runtimeProp`, `visibilityProp`, `slot` et `variants`, sans `size` ; `figmaName` y nomme le glyphe que la dépendance affiche, lu sur son instance intérieure (celle qu'une INSTANCE_SWAP pilote, sinon la première), et le nom du calque reste celui qui situe l'icône dans chaque vue. Un calque ordinaire qui est une instance reliée à une INSTANCE_SWAP par `mainComponent` suit la même règle : `figmaName` est le glyphe qu'il affiche. Quand ce glyphe change selon le variant, la règle donne une définition par glyphe (clé du glyphe, `variants` des variantes où il s'affiche, même `slot`, même `policy`, même `visibilityProp`, même `runtimeProp`), et chaque vue ne place que la définition de son glyphe. Quand l'hôte échange dans une occurrence le glyphe qu'une définition de la pièce nomme, la vue de cette occurrence place la définition du même calque à ce glyphe ; sans elle, elle garde la définition et écrit le glyphe affiché dans son propre `figmaName`. La vue d'une occurrence se lit avec les noms d'icône du propriétaire de la pièce : ses règles, et celles de l'hôte quand l'instance est exposée. Une règle `@icons` modifiable ne fabrique pas de prop d'icône quand son propriétaire publie déjà l'échange du glyphe : `runtimeProp` désigne alors cette prop `instance-swap`, qu'elle soit native (le calque est relié par `mainComponent`) ou exposée (une prop `instance-swap` dont la `source` donne le chemin de slots du calque, par exemple le `glyph` d'une instance d'`Icon` exposée, à la racine ou dans un cadre). Un composant publie ainsi une seule prop par icône, sur l'hôte comme dans la pièce. Deux props d'échange exposées au même slot ne disent pas laquelle pilote le glyphe : la règle garde alors sa prop de type `icon`. Une règle `strict` ne désigne aucune prop.

Le composant qui pose une dépendance publie la couleur qu'il donne à son dessin. Chaque calque de l'instance se compare au calque de même position dans le maître du composant placé, après échange, sur la liaison effective et jamais sur `overrides`, qui exclut ce que l'instance hérite du maître de son propriétaire. Une liaison qui diffère entre dans la feuille de la variante de la pièce ou du renvoi, et `paintPlacements` la place au slot qui porte `composes`. Son rôle vaut `foreground` pour un texte de la dépendance, `icon` pour un tracé, `background` ailleurs, sauf quand le dernier segment du token nomme un rôle. Une peinture non reliée ou un contour qui diffère reste hors du contrat.

#### Résolution

`variant-views.mjs` porte la résolution des occurrences. `resoudreVueDuVariant` ouvre les pièces d'un variant. `resoudreOccurrence` ouvre un renvoi dans son entrée. Les demandes intérieures sont indexées par l'identifiant d'instance. Une demande explicite par `nodeId` désigne une variante par identité.

Le lecteur cherche le renvoi au `slotPath` du slot et la variante V par `renvoi.variant`. Sans changement d'axes ni d'état, il lit ce renvoi complet. Un réglage d'axe exposé remplace la coordonnée de V. Les autres axes gardent cette coordonnée. L'état choisi par le code remplace seulement l'axe de `stateModel`. Le contrat ne commande aucun événement.

Une propriété exposée porte `source`, avec un `slotPath` relatif au propriétaire et la clé publique `prop` de la cible. Une source vers `composes` porte aussi `component`. Une pièce exposée présente aussi les props de ses propres instances exposées, sur autant de niveaux que Figma en montre. Chaque niveau vise la prop publique de sa pièce immédiate. Le lecteur reprend le chemin depuis chaque propriétaire successif. Il garde les couples propriétaire et propriété visités pour refuser une boucle. Une dépendance se lit avec son contrat autonome disponible. Une source absente ou une dépendance indisponible reste non résolue.

Le lecteur cherche toutes les variantes aux coordonnées demandées. Une sélection vide ou multiple reste non résolue. Deux variantes au même rendu ne justifient aucun choix arbitraire.

Pour une variante d'arrivée V′ différente de V, le lecteur prend la vue et les feuilles de V′. Il relève les écarts entre le renvoi et V, par identité de calque et par champ. Une peinture se compare par son placement et son rôle, indépendamment du nom de sa clé. Une suppression de peinture constitue un écart. Un calque absent de V′ ne reçoit rien.

Une valeur que l’hôte impose à une occurrence de pièce (couleur, texte, visibilité, échange d’icône) vaut dans toutes les variantes que l’occurrence peut prendre ; les dimensions que l’auto layout calcule ne sont pas des valeurs imposées ; le contrat ne lit pas la règle de conservation de Figma.

Les écarts s'appliquent à V′ quelle que soit sa valeur initiale. Une occurrence sans écart prend les couleurs de V′. Les valeurs de propriétés de composant ne constituent pas des écarts. Un booléen ou un échange exposé prend le réglage du code transmis par les sources, puis la valeur posée si le code ne le règle pas.

Une pièce intérieure garde la pose de V′, sauf pour un axe que l'hôte a réglé différemment de la pose de V. Ses écarts se relèvent contre sa propre variante citée. Une valeur d'axe égale à la pose suit cette convention, dans l'attente de la décision sur les valeurs imposées égales.

Deux pertes d'état sont admises, la sélection non unique et l'appariement ambigu. Un écart qui traverse deux frères de même nom ne se départage pas par leur rang. La pose de départ garde alors le renvoi complet, car sans changement d'axes ni d'état rien ne se transfère. Seules les coordonnées atteintes par un changement d'axe exposé ou d'état restent non résolues.

La boîte du slot s'applique après la résolution du contenu. Le fond d'une peinture à la racine de la pièce se cherche dans l'hôte au plus long préfixe du chemin déplié, selon la section 2. Le lecteur garde une pile des entrées ouvertes et refuse un cycle avant de descendre. La profondeur du chemin déplié comprend l'hôte et les cadres, avec une borne de 12 niveaux.

#### Refus de la validation

`champsInvalidesDuContrat` refuse un contrat 15.0 qui viole l'un de ces points, et `refusDesPieces` rend chaque refus avec son numéro dans la liste ci-dessous. Seul le point 7 d'une source vers une dépendance vient du graphe des contrats. Une version antérieure garde sa validation.

- Point 1 : un slot `piece` nomme une clé de `pieces`. Il ne porte ni `composes`, ni `children`, ni champ de flux intérieur.
- Point 2 : un renvoi atteint chaque entrée de `pieces`.
- Point 3 : les renvois d'une variante, ou d'un renvoi, couvrent exactement les slots `piece` de sa vue, sans `slotPath` répété. Chaque écart de `samples[].pieces` porte le `slotPath` d'un renvoi du variant qui cite l'échantillon, une fois, et change au moins une valeur ; ses textes de propriété sont des chaînes que le propriétaire n'expose pas à ce slot, et ses `text` et `composes` s'adressent dans la vue du renvoi.
- Point 4 : `renvoi.variant` désigne une variante de l'entrée, `renvoi.view` une vue de `variantViews`, et deux variantes d'une entrée n'ont pas le même `nodeId`.
- Point 5 : les clés de `renvoi.tokens` et de `renvoi.strokes` sont celles que la vue du renvoi place à une adresse qui existe.
- Point 6 : `renvoi.values` porte une clé, du bon type, pour chaque propriété `boolean` et `instance-swap` de la pièce, et aucune autre. Un échange que l'export ne sait pas nommer reste absent quand le renvoi porte une perte de code `UCM_PORTABLE_PROJECTION_WARNING` et que la couverture est `partial`.
- Point 7 : une `source` relative à son propriétaire vise un slot `piece` ou `composes`. La propriété visée d'une pièce existe, avec le même type et les mêmes valeurs. `component` est interdit pour une pièce, et il égale le contrat que le slot `composes` cite. Une boucle de sources est refusée. La clé publique, le type et les valeurs d'une source vers une dépendance se jugent contre le contrat de cette dépendance, avec le graphe des contrats. Sans ce contrat, ou avec deux contrats du même nom, le résultat est incomplet : rien n'est refusé et la source n'est pas validée.
- Point 8 : la clé d'une entrée égale `codeIdentifier(name)` et diffère de celle de l'hôte.
- Point 9 : le graphe des pièces n'a aucun cycle, et le chemin déplié compte au plus 12 niveaux, hôte et cadres compris. Dans le graphe des contrats, les dépendances sont l'union des `composes` de l'hôte et de ses entrées, et un cycle qui traverse une dépendance est refusé.
- Point 10 : un catalogue de la racine ne garde aucune entrée orpheline, comptée sur l'hôte, les pièces et leurs renvois ensemble.
- Point 11 : `structure.sizes` n'existe ni à la racine ni dans une pièce.
- Point 12 : le `nodeId` d'un renvoi est un texte. Celui d'un renvoi imbriqué prolonge celui de son renvoi parent : un seul `I` initial, puis la chaîne du parent, puis l'identifiant de l'enfant. Un `nodeId` direct n'encode pas son parent Figma, et seul son texte se contrôle.
- Point 14 : un renvoi dont une coordonnée atteignable n'a pas de variante unique porte une perte de code `UCM_PIECE_SELECTION_NON_UNIQUE` à son chemin. Un renvoi dont un écart traverse deux calques frères de même nom porte une perte de code `UCM_PIECE_APPARIEMENT_AMBIGU`. Les coordonnées atteignables combinent les axes que le propriétaire expose à ce slot et l'axe de `stateModel` de la pièce. La validation lit le code et `contractPath`, jamais le message.
- Point 15 : une perte dont `contractPath` est `variants` ou `pieces.<P>.variants` porte `slotPath` et finit par « Dans N variantes. », N étant le nombre de variantes du propriétaire dont la vue contient ce `slotPath`.
- Point 16 : deux props d'un même propriétaire n'ont pas la même `source`.

Chaque pièce se valide aussi comme un contrat 14.0, contre ses propres icônes, avec les catalogues de la racine. `clesRepeteesDuTexte` lit une clé répétée dans le texte, avant `JSON.parse` (point 13). Le graphe des contrats rend le point 7 d'une source vers une dépendance par `refusDuGrapheDesContrats`, et le dit aussi dans `validerGrapheDesContrats`.

La parité compte les dépendances par occurrence dans la vue effective de chaque variant de l'hôte, pièces dépliées, et garde le maximum entre variants (`dependancesAttendues`). Elle compare `<Pièce>Props` quand le code la déclare, exportée ou non. Sinon la pièce n'est pas comparée : le relevé la nomme dans `piecesNonComparees`, sans écart.

### 1. Props

Traduire chaque propriété : `VARIANT` → enum, `BOOLEAN` → boolean, `TEXT` →
string, `INSTANCE_SWAP` → `instance-swap`, `SLOT` → `slot`.
Un axe de variante dont les valeurs sont `true` et `false` reste un enum de chaînes, jamais un booléen.
`propertyBindingDefinitions` catalogue le nom technique Figma complet, le chemin
et la cible native (`visible`, `characters`, `mainComponent`). Chaque
`variants[].bindings` référence cette définition et conserve le `nodeId` exact
du calque dans ce variant. Les internes d'une dépendance composée restent dans
son contrat. Le moteur lit les propriétés propres du Component ou du
Component Set sélectionné, puis celles de chaque instance exposée de ses
variants. Les props propres gardent leur clé. Les instances exposées se lisent
dans l'ordre de l'arbre publié : la première qui présente une clé la garde, et
une instance suivante dont la clé est déjà prise reçoit le préfixe de son slot
(`segment-2` et `selected` donnent `segment2Selected`), puis le plus petit
suffixe entier libre à partir de 2. Un hôte qui a son propre axe `size` garde
`size`, et l'axe exposé de `.sizeWrapperButton` devient `sizewrapperbuttonSize`.
Une règle `@fixed` (section 7) retire une de ces props de l'hôte, quand le
designer dit qu'elle est fixe.
Une règle `@icons` retire aussi le glyphe exposé d'une icône `strict` et sa
taille exposée quand seul `size-strict` est visible. Les valeurs de chaque
variante restent dans ses vues et ses renvois.
Deux occurrences du même set comptent comme deux instances, et une même
instance garde sa clé dans tous les variants. Une instance exposée dans une
partie des variants publie ses props. Une instance absente de certains variants
reçoit une seule perte (`UCM_PORTABLE_PROJECTION_WARNING`, `contractPath` de sa
première prop publiée) qui nomme ces variants et toutes ses props. Une instance
présente mais non exposée dans un variant reçoit une perte par prop
(`props.<clé>`). Quand deux
poses du même composant changent de nom ou de place entre variants sans que rien
ne dise laquelle est laquelle, la source du premier variant reste et une perte
nomme les variants ambigus : aucun appariement par ordre, par rang ou par
apparence. La `source` de ces props (chemin de slots de l'instance et clé
publique du propriétaire ciblé) et la surface exposée suivent la section
« Pièces internes ». Deux règles auto-détectées :

- *Convention State* : un axe `State`, `States`, `État` ou `Etat` décrit des états d'interaction
  dérivés du runtime (hover, focus…), pas des choix d'API, il est donc **exclu
  des props**. Un axe `Status` nomme un résultat (succès, erreur), pas un état d'interaction : il reste une prop enum ; seule sa valeur `Disable` (orthographes `Disable` ou `Disabled`
  acceptées) devient `disabled: boolean`. Un axe `State` dont une valeur désigne la désactivation (`Disable` ou `Disabled`) publie de la même façon `props.disabled` (boolean, défaut `false`, vrai quand la valeur par défaut de l'axe est cette valeur), tandis que l'axe reste exclu des props. Si deux axes portent un nom d'états, `stateModel` publie le premier qui a une valeur désactivée, sinon le premier ; l'autre reste une prop enum. Exclu des props ne veut pas dire
  absent du contrat : `stateModel` le publie avec toutes ses valeurs, et il
  indexe les arbres de variantes. Sa documentation `@prop` est donc rangée là, et
  non dans `props`. La convention porte sur un **axe**, donc sur
  le seul type `VARIANT` : une `BOOLEAN`, une `TEXT`, un `INSTANCE_SWAP` ou un
  `SLOT` que le designer a nommé `State`, `States`, `État` ou `Etat` reste une prop de son type,
  puisque `stateModel` ne la décrit pas.
- *Couche sémantique* : les noms Figma peu parlants sont mappés vers le
  vocabulaire partagé, ex. un enum dont toutes les valeurs sont des tailles
  (`big/medium/small`, `xs`…`3xl`) → prop `size`. Le nom Figma d'origine est
  conservé dans `figmaName`. Mapping piloté par les **valeurs**, jamais par le
  composant. La même table de correspondance renomme les clés de
  `structure.variantAxes` et des valeurs de chaque variant : `props.size`,
  `variantAxes` et les arbres de tokens ne peuvent pas diverger.

`figmaVariantLabels` publie les étiquettes Figma des axes (`axes`) et de leurs valeurs (`values`) ; il est absent quand chaque variant porte son nom.

**Slots, valeurs préférées et liaisons natives.** Une prop `slot` ou `instance-swap` publie `preferredValues` quand Figma en déclare dont le contrat nomme au moins une : les composants recommandés, chacun avec son `type` (`COMPONENT` ou `COMPONENT_SET`), sa clé de publication `key` et son `name`, le nom du composant ou de son jeu de variantes, selon la même règle que le `default` d'un `instance-swap`. Une clé se résout quand son composant est sur la page du composant exporté, ou quand une instance de ses variants l'utilise. Une clé qui ne se résout pas n'est pas publiée : `preferredValuesOmitted`, un entier strictement positif, dit combien de valeurs préférées Figma déclare et le contrat ne nomme pas. Il est absent quand le contrat les nomme toutes, et `preferredValues` est absent quand il n'en nomme aucune. Une prop exposée d'une pièce ou d'une dépendance (`source`) porte le même tri et le même compte que sa cible. Un contrat 15.0 ou antérieur publie aussi les clés sans nom, jusqu'au réexport. Le tri n'a lieu qu'à la publication : la perte d'un échange dont une valeur préférée est une pièce se juge sur la liste entière que Figma déclare. Une prop `slot` publie aussi `settings` quand le composant en déclare : `minChildren` et `maxChildren` (un nombre, ou `null` pour une borne absente), `allowPreferredValuesOnly`, `stretchChildOnInsert` et `displayEmptyByDefault` (des booléens). Un champ absent n'est pas déclaré dans Figma. Les `settings` d'un slot et les `preferredValues` d'un `slot` ou d'un `instance-swap` rapportent les réglages de la maquette. Ils ne lient pas le code : aucune borne ni liste ne s'impose à l'exécution. Les `preferredValues` n'entrent pas dans le graphe de composition (`composes`) : un cycle de valeurs préférées n'est pas un cycle de composition, et rien ne le refuse.

Chaque définition de `propertyBindingDefinitions` porte `figmaPropName`, le nom technique complet de la prop dans Figma (`iconLeft#12:3`), et `target`, la cible native : `visible`, `characters` ou `mainComponent`. Chaque entrée de `variants[].bindings` désigne sa définition par `definition`, la clé de ce catalogue. Une définition publie aussi `nodeSuffix`, la fin d'identifiant commune à toutes ses occurrences, point-virgule compris (`;3:429`). Les `nodeId` de `variants[].bindings` l'omettent, et la concaténation des deux champs redonne l'identifiant exact. `nodeSuffix` est absent quand la définition ne vise pas un calque d'instance, ou quand ses occurrences ne partagent pas la même fin.

#### D'où vient une valeur par défaut

Chaque type de prop a une source différente, et l'absence du champ a partout la
même signification : **aucun défaut publié**, jamais « inconnu ».

| Prop | Source du `default` | Absence possible |
|---|---|---|
| enum | la règle `@default` de `.componentRules`, et elle seule | oui, cas courant |
| boolean | le `defaultValue` de la boolean property Figma | non, le champ est toujours écrit |
| string | le `defaultValue` Figma, s'il existe : un texte d'illustration (§9) | oui |
| icon, slot | le `defaultValue` Figma, s'il existe | oui |
| instance-swap | le nom du composant que désigne le `defaultValue` Figma, s'il se résout | oui |

Un `default` publié s'applique tel quel, sauf celui d'une prop `string`, qui ne se recopie pas dans le code ; son absence laisse le choix au développeur. Le `default` d'une prop `instance-swap` nomme un composant, jamais un identifiant Figma.

**Le réglage du défaut d'un échange (`defaultArgs`, 15.2).** Une prop `instance-swap` de l'hôte ou d'une pièce publie aussi `defaultArgs` : les valeurs que l'instance par défaut porte dans le variant de référence ou, s'il ne la pose pas, dans tous les autres variants qui la posent, une par prop que le contrat du composant `default` publie, sous la clé de ce contrat. Il a la forme d'`args` d'un échantillon : une valeur d'enum, un booléen, un texte, ou le nom d'un composant échangé à l'intérieur, et il garde les valeurs égales au `default` de la dépendance, comme `args`. Sans `defaultArgs`, le développeur rend le composant avec les défauts de la dépendance. Le champ est absent quand l'instance n'a aucune prop publiée, quand elle ne pose pas le composant que `default` nomme, quand ces autres variants portent des réglages différents, ou quand le contrat de ce composant manque à l'export. Une prop exposée (`source`) porte le même `defaultArgs` que sa cible. `ucm check` refuse une clé que le contrat de la dépendance ne publie pas, et une valeur qu'il n'admet pas.

Le défaut d'un axe **se déclare** : `@default` avec la cible `color.secondary`
dans le calque `prop` de la règle. Sans cette règle, l'axe ne publie aucun
défaut. Ce que Figma appelle le `defaultValue` d'une variant property est le
variant de **première position** du component set : rien dans l'éditeur ne
l'affiche, et l'ordre d'un set se choisit pour la lisibilité. Le lire publierait
un effet de bord de mise en page comme une décision de design. Pour la même raison, `variants` suit l'ordre des calques du dessin et ne porte aucun sens : un lecteur n'en déduit ni défaut ni priorité.

Un `default` publié doit rester dans les `values` de sa prop, et la combinaison
formée par les défauts des axes doit correspondre à un variant publié. Les deux
règles ne portent que sur les axes qui déclarent un défaut.

**Ce que le contrat ne garantit pas.** Le défaut publié ici et celui que le code
applique sont deux décisions distinctes. Aucun outil ne les arbitre. Le designer
corrige un `@default` qui ne correspond plus à l'usage ; le développeur corrige
un défaut de composant qui contredit le contrat. Un contrôle statique ne verrait
cet écart que lorsque le code écrit son défaut à la signature, et resterait muet
lorsqu'il l'applique dans le corps : il se lirait alors comme une garantie qu'il
n'offre pas.

### 2. Tokens de variantes

Parcourir **tous les variants réellement présents**, sans fabriquer les cases
absentes d'un produit cartésien. Pour chacun, relever les tokens liés
(`boundVariables.fills` et `.strokes` sur tout le sous-arbre), rangés par
**clé**, dont la base est le dernier segment du token. Un composant unifié
imbriqué n'y contribue rien : ni son contenu, ni le calque de l'instance
elle-même, dont le fond appartient à son propre contrat. Le relever ferait
entrer dans `variants[].tokens` une couleur que ce contrat-ci ne peint pas, et
qui, sur une clé partagée, évincerait la sienne. Un sous-arbre `visible ===
false` est ignoré, sauf si sa visibilité est liée à une prop de composant ou à
une variable : il peut alors être rendu dans une autre configuration et reste
exporté. Un sous-arbre statiquement masqué qui portait des variables produit un
warning sur sa racine.

Deux variants qui aboutissent aux mêmes valeurs d'axes après normalisation
restent deux entrées autonomes de `variants`, chacune avec ses propres tokens,
strokes, liaisons et référence de vue. Aucun index public n'a à trancher entre
ces coordonnées identiques : aucune feuille n'est écartée et aucun renommage
compensatoire n'est demandé au designer.

La clé **identifie** la couleur ; elle ne dit pas ce qu'elle peint. Ce que la
couleur peint se lit sur le **calque qui la porte**, jamais sur son nom : un
`fill` sur un texte est un `foreground`, sur un calque désigné par une règle
`@icons` un `icon`, ailleurs un `background` ; un `stroke` est un `border`, et
c'est son `align`, déjà publié sur la feuille, qui dit **de quel côté** de la
boîte le dessiner. `inLayout` indique si son épaisseur participe à la mise en page.
Une clé qui ne nomme aucun rôle
partagé reçoit le sien dans `rendering.keyRoles`.

Un design system reste libre de nommer ses rôles (`…/background`,
`…/foreground`, `…/icon`, `…/border`, `…/ring`) : cette **déclaration fait
autorité** sur la déduction, seul moyen de distinguer un `ring` d'un `border`.
Elle se lit sur le dernier segment du **token**, jamais sur la clé publiée. En
revanche elle n'est pas exigée : l'exiger imposerait au design system un
renommage que rien ne justifie. Un nom qui contredit son support, un `…/border`
posé en remplissage, ne donne aucun message : le contrat publie le rôle du support.
Un rôle n'apparaît que s'il est réellement lié, rien n'est forcé ni inventé.

Le contrat ne publie que les couleurs **liées**. Une peinture unie posée à la
main sur un calque que l'extraction parcourt produit un avertissement et rend
`meta.coverage.portable` partiel : sans elle, le développeur rendrait ce calque
sans encre. Trois cas n'en produisent aucun, un paint masqué ou d'opacité nulle
et un stroke d'épaisseur zéro ne peignent rien, et une peinture non unie relève
du relevé des propriétés non portables.

Une peinture liée à une variable à 0 % publie son token : la variable peut être
visible dans un autre mode. Une opacité à 0 que le designer pose sur la peinture
l'écarte du contrat.

**Couleurs d'une pièce (15.0).** Le maître d'une pièce porte souvent un gris d'aperçu, que chaque occurrence repeint. Le moteur juge chaque couleur d'une variante de pièce à son emplacement : le chemin du calque publié, le champ (`fills` ou `strokes`) et le token. Un token du composant hôte (dossier des composants désigné, nom de l'hôte en premier segment) est une couleur réelle. Un autre token est d'aperçu quand au moins une occurrence peut montrer la variante et que chaque occurrence qui le peut repeint l'emplacement ; une couleur d'aperçu n'entre dans aucune entrée ni aucun renvoi. Une occurrence peut montrer la variante qu'elle cite, et celles qu'elle atteint par l'axe d'états de la pièce ou par un axe que son propriétaire expose à ce slot. Tout autre cas est une anomalie : elle se publie comme une couleur réelle et ne reçoit aucun diagnostic de perte, Architect seul la signale. Une peinture libre (sans variable) n'entre jamais dans le contrat, quel que soit son verdict : Architect la signale (C87 d'origine `en-dur`), et l'Exporter garde son diagnostic de couleur non transmise. Sans dossier désigné, aucun token n'est du composant : seul le repeint compte, et les autres emplacements se publient comme en 14.0, où le moteur ne jugeait rien.

**Une clé que deux couleurs partagent s'allonge.** Deux calques d'un même
variant dont les variables finissent par le même segment ne s'évincent pas : la
clé garde ce segment comme base et lui ajoute les segments du chemin qui
**séparent** les deux couleurs. `…info.userinput.colors.background` et
`…info.divider.colors.background` deviennent `userinput.background` et
`divider.background` : `colors`, commun aux deux, n'apporte rien et reste
dehors. Le design system nomme déjà ces surfaces distinctement ; aucun renommage
n'est demandé au designer.

Le choix des segments est décidé **une seule fois pour tout le composant**, et
`colorKeys` en est l'unique autorité : il décide sur des feuilles séparées pour
les peintures et pour les contours, si bien que deux tokens différents finissant
par le même segment peuvent porter la même clé courte de part et d'autre. Pour
au plus seize profondeurs candidates, le moteur retient exactement la sélection
qui produit **le moins de clés distinctes**. Au-delà, il emploie une sélection
gloutonne déterministe puis retire les profondeurs inutiles : le coût reste
borné au lieu d'explorer `2^n` combinaisons. Dans les deux cas, seules les
couleurs **cohabitant dans une même feuille** doivent être séparées, et celles
que leurs calques peignent dans des rôles différents : une clé n'a qu'un rôle.
C'est ce
qui garde une coordonnée de variant hors de la clé : trente couleurs
`…<color>.<variant>.<state>.background` qui ne se côtoient jamais gardent une
seule et même clé, et seule une surface qui les côtoie vraiment s'en détache.
Une clé allongée contient donc un point, et une clé simple jamais : un segment
de token n'en contient aucun. La clé d'un token est la même dans toutes les
feuilles.

Chaque vue exacte situe aussi les couleurs dans
`paintPlacements.{fills,strokes}`. Une clé y référence tous les chemins de slots
qui la portent ; `[]` désigne la racine de la vue. Ces chemins sont collectés
pendant l'unique construction de `structure.children`, jamais recalculés depuis
un nom de calque. Deux couleurs **empilées sur un même calque** sont publiées
toutes les deux et reçoivent le même chemin, mais leur ordre reste
irreprésentable : un warning le signale.

**Le fond d'une couleur se lit sur ces chemins.** Dans un variant, une couleur
`foreground`, `icon` ou `border` placée au chemin P est posée sur la couleur
`background` dont un chemin de `paintPlacements.fills` est le plus long
préfixe de P, P compris. Un `ring` se dessine hors de la boîte : son fond est
le plus long préfixe strictement plus court que P. Sans un tel préfixe, la
couleur est posée sur le fond de la page. Deux `background` empilés sur le
chemin retenu laissent le fond indéterminé. Le contrat ne publie rien de plus
pour cela : `ucm check` applique cette règle pour mesurer le contraste d'une
couleur contre son fond.

Le chemin publié est celui du calque **publié** qui porte la peinture. Une
couleur posée **sous une feuille** appartient à cette feuille : le contrat ne
descend pas dans les tracés d'une icône importée, alors que le fill d'une icône
se trouve précisément sur son tracé. Situer cette couleur sur le slot de l'icône
est la seule lecture qui laisse le consommateur la peindre, et le rendu
l'applique de toute façon là : `color` et `fill` cascadent du slot vers le
dessin. Deux tracés d'une même icône ne produisent donc **qu'une** cible. Aucun
avertissement n'accompagne ce cas : le moteur refuse par principe de publier ces
tracés, qu'aucun geste du designer n'y fera entrer. Chaque feuille décrit
indépendamment l'état visuel complet du variant Figma : si un rôle est absent
des `tokens` ou `strokes` d'un variant, cela signifie toujours **« ne pas rendre
ce rôle dans cet état »**. Un consommateur ne doit jamais fusionner
implicitement cette feuille avec celle de l'état `default`. Résolution :
`VariableAlias.id` → `getVariableByIdAsync(id).name` → `normalizeName()` →
enrobage en référence `{…}`. Pour un rôle porté par un `fill`, la feuille
contient la référence du token. Un id de variable ou sa collection introuvable
produit un warning contextualisé par le premier calque concerné et aucune
référence n'est écrite. Les strokes sont rangés séparément dans
`variants[].strokes` :

```json
"ring": {
  "color": "{components.button.colors.primary.contained.focus.ring}",
  "width": "{layouts.stroke.ring}",
  "align": "outside"
}
```

`color` et `width` sont des **références de token** entre accolades ; `align`
est une donnée structurelle Figma, pas un token, jamais d'accolades. Une largeur
est uniforme si `strokeWeight` est lié, ou si ses quatre côtés sont liés au même
token. Une représentation absente vaut `null`. Une représentation par côté peut
être partielle : les côtés tokenisés sont publiés, les côtés neutres à zéro
restent absents, et tout côté fixe non neutre produit un warning. Elle n'est
jamais remplacée par une valeur brute ni par le premier côté trouvé. Les strokes
sont publiés dans le champ séparé `strokes` de chaque variant pour que `tokens`
reste une feuille de pures références chaînes. `values` porte les coordonnées
exactes, sans reconstruire un arbre cartésien :

```json
{
  "values": { "color": "primary", "variant": "contained", "state": "focus" },
  "tokens": { "background": "…", "foreground": "…" },
  "strokes": { "ring": { "color": "…", "width": "…", "align": "outside" } }
}
```

### 3. Layout

Le moteur élit un calque de layout depuis la racine de chaque variant. Ses
dimensions liées donnent `gap`, `padding.x/y` et `radius`. Une instance
imbriquée ne reçoit aucune sorte particulière pour ses dimensions.

Une racine de variant ou de pièce dont le calque de layout n'a pas d'auto layout omet `layout`. Ses enfants se placent par leurs contraintes, comme ceux d'un conteneur intérieur sans auto layout. Cette absence ne reçoit aucun avertissement de disposition.

Une dimension uniforme n'est exportée que si sa représentation commune se
résout. La taille d'un slot exige une variable unique pour ses deux axes.

**Les côtés peuvent différer.** `padding.x`, `padding.y`, `radius` et la largeur
d'un stroke publient le détail par côté dès que leurs côtés citent plusieurs
variables. L'élection du node de layout continue de ne compter que les groupes
complets : une valeur partielle ne choisit jamais le calque de layout, mais elle reste
publiée sur un calque qui l'est déjà. Le détail d'un `radius` s'écrit en `topLeft`, `topRight`, `bottomRight` et `bottomLeft`, dans l'ordre CSS ; une clé absente n'a pas de variable liée.

La taille d'un slot n'entre pas dans cette liste : ses deux axes ne sont pas
deux côtés d'un même champ, et deux variables y décrivent une dimension qu'aucun
champ du contrat n'écrit. Elle garde donc l'exigence d'une variable unique, et
le reste suit la règle commune.

**Un tracé n'est pas une boîte.** Sur un `VECTOR`, un `BOOLEAN_OPERATION`, un
`STAR` ou un `POLYGON`, la largeur et la hauteur sont celles que Figma calcule
sur la géométrie du chemin : c'est le dessin, pas une décision du design system.
Le contrat ne leur réclame donc aucune variable, la demander enverrait le
designer relier la bounding box d'un chemin de Bézier, et publie la dimension
quand une variable est bien liée, comme partout ailleurs. C'est le même
mécanisme que pour un enfant de grille, pour une raison voisine : la dimension
est déjà expliquée ailleurs.

- **pas d'auto-layout** (`layoutMode: NONE`, ou un node qui n'en a pas), gap
  et paddings restent absents et un warning unique par calque dit au designer
  que leur absence **ne vaut pas zéro** ; c'est ce qui permet à un consommateur
  de distinguer « neutre » de « la question ne se pose pas » ;
- **espacement « Auto »** (`primaryAxisAlignItems: SPACE_BETWEEN`), Figma
  ignore `itemSpacing` et répartit l'espace disponible. Le `gap` reste donc
  absent, mais `justifyContent: "space-between"` décrit la répartition ; une
  liaison conservée sur `itemSpacing` ne produit ni token ni warning ;
- **auto layout en grille** (`layoutMode: GRID`), Figma y espace les enfants
  par `gridColumnGap` et `gridRowGap`, tous deux **liables à une variable**.
  Le contrat les publie donc comme `columnGap` et `rowGap`, à côté de
  `columns` et `rows`, et `layout` vaut `grid`. `itemSpacing` reste lisible
  sans aucun effet : le `gap` reste absent et rien n'est signalé, puisque plus
  rien ne manque.

La même règle vaut pour l'élection du porteur de layout : une liaison
inapplicable ne désigne pas un calque comme conteneur de dimensions, sinon le
calque élu n'exporterait rien. **Dimensions par taille** : l'axe de tailles est
cherché sur le Component Set sélectionné. Les dimensions de chaque taille
sont dans les vues exactes, et `structure.sizes` n'existe plus. La typographie n'est pas une
dimension du conteneur. Elle est décrite pour chaque texte dans la vue exacte
du variant. Les vues exactes décrivent aussi les dimensions qui varient selon
un autre axe.

### 4. Modèle d'interaction

Lorsqu'un axe `State`, `States`, `État` ou `Etat` est présent, le contrat ajoute `stateModel`
avec le déclencheur et, si une règle `@prop` la déclare, la description de
chaque état connu : `hover` → `:hover`, `focus` → `:focus-visible`, `pressed`
→ `:active`, `disabled` → `[disabled]`. `pressed` et `disabled` sont les termes
UCM. `press`, `disable`, `hovered` et `focused` restent reconnus avec le
déclencheur de leur terme UCM, et le contrat les publie sous le nom qu'ils ont
dans Figma ; l'exporteur avertit alors le designer du terme UCM à employer. La
priorité générique est `disabled > pressed > selected > focus > hover > default`, et
chaque forme tolérée prend le rang de son terme UCM. Les états reconnus, leurs
formes tolérées et cette priorité viennent du référentiel UCM
(`packages/kit/src/referentiel/vocabulaire.ts`). `active`
n'est pas reconnu : ce nom désigne souvent un état sélectionné, que `:active`
déclencherait au clic. Un état inconnu reste exporté avec
un déclencheur `null` et un warning. Les `selector` visent l'implémentation CSS
de **production** (pseudo-classes) ; l'outil de test froid, en styles inline,
reproduit les mêmes états via des événements. `selected` publie
`[aria-selected="true"]`, et l'élément rendu décide de l'attribut réel : un bouton
bascule emploie `aria-pressed`, une case à cocher `:checked` (aide `etats` de la CLI).
`stateModel.precedence` liste les états du plus fort au plus faible, et le consommateur y lit quel état l'emporte quand plusieurs s'appliquent.

### 5. Typographie

Comment un text style est lu dans Figma, et ce dont le moteur avertit quand une
propriété n'est pas liée, est décrit par [5.
Typographie](../../packages/plugin-exporter/SPEC.md#5-typographie).

Chaque `variantViews.*.typography` liste `{ slotPath, style }` pour situer le
style de chaque texte dans la structure de cette même vue. `slotPath` est une
liste de slots depuis `structure.children` jusqu'à la part concernée. Le
catalogue ne contient que les styles réellement utilisés. Un layer sans style,
un style introuvable ou deux noms normalisés en collision avertissent et l'usage
ambigu reste absent.

Une entrée de `textStyles` porte au moins l'un de ces deux blocs :

- `tokens` cite les variables reliées au style : `fontFamily`, `fontSize`,
  `fontWeight`, `lineHeight`, `letterSpacing`, `paragraphSpacing` et
  `paragraphIndent` ;
- `literals` porte les propriétés du style qu'aucune variable Figma ne peut
  porter. Chaque clé est une propriété CSS, et sa valeur s'écrit telle quelle
  dans la déclaration.

| Clé de `literals` | Valeurs | Propriété Figma du text style |
|---|---|---|
| `textTransform` | `uppercase`, `lowercase`, `capitalize` | `textCase` `UPPER`, `LOWER`, `TITLE` |
| `fontVariantCaps` | `small-caps`, `all-small-caps` | `textCase` `SMALL_CAPS`, `SMALL_CAPS_FORCED` |
| `textDecorationLine` | `underline`, `line-through` | `textDecoration` `UNDERLINE`, `STRIKETHROUGH` |
| `fontStyle` | `italic` | `fontName.style` contenant `Italic` ou `Oblique` |
| `textWrapStyle` | `balance`, `pretty` | `textWrapStyle` `BALANCE`, `PRETTY` |
| `textBox` | `trim-both cap alphabetic` | `leadingTrim` `CAP_HEIGHT` |

Une propriété à sa valeur par défaut dans Figma est absente. `fontStyle` est
aussi absent quand `tokens.fontWeight` cite la variable reliée à `fontStyle`,
dont la valeur contient déjà `Italic`.

`textTransform` change les lettres affichées et laisse le contenu intact :
`samples` garde le texte tel que la maquette l'écrit. CSS applique `text-transform` selon la
langue de l'élément (`lang`), et Figma ne publie pas la règle qu'il applique.
Un texte en turc ou en grec peut donc s'afficher différemment dans les deux
rendus.

Un usage porte en plus quatre champs lus sur le calque texte, absents à la
valeur par défaut de Figma. Deux calques du même style peuvent donc publier deux
usages différents. Un style sans token ni littéral portable reste absent du catalogue.
Une perte nomme chaque champ d’usage actif omis (`textAlignHorizontal`, `textAlignVertical`, `maxLines` et `textTruncation` sous `ENDING`).

| Champ d'usage | Valeurs | Propriété Figma du calque texte |
|---|---|---|
| `textAlign` | `center`, `right`, `justify` | `textAlignHorizontal` `CENTER`, `RIGHT`, `JUSTIFIED` |
| `alignContent` | `center`, `end` | `textAlignVertical` `CENTER`, `BOTTOM` |
| `lineClamp` | entier supérieur ou égal à 1 | `maxLines`, sous `textTruncation` `ENDING` |
| `textOverflow` | `ellipsis` | `textTruncation` `ENDING`, publié seulement avec `lineClamp` |

L'alignement est publié même dans une boîte en `Hug` : il place chaque ligne
d'un texte qui en compte plusieurs.

La troncature n'est publiée qu'avec `maxLines`, que `line-clamp` rend à
l'identique. Sans `maxLines`, Figma coupe le texte à la taille de sa boîte, et
`text-overflow: ellipsis` ne coupe qu'une ligne. La troncature reste alors
absente, et un avertissement le dit.

### Effets

Comment un effect style est lu dans Figma est décrit par [Effets](../../packages/plugin-exporter/SPEC.md#effets).

Chaque `variantViews.*.effects` liste `{ slotPath, style }` pour situer un
effect style sur un calque de cette même vue. `slotPath` suit la règle de la
typographie, et `[]` désigne la racine du composant. Le catalogue
`effectStyles` ne contient que les styles réellement utilisés ; `figmaName`
garde le nom Figma du style.

`effectStyles.<clé>.effects` liste les effets dans l'ordre de CSS : le premier
peint au-dessus des autres. Chaque champ est une référence de token.

| Effet | `type` | Champs | Propriété CSS |
|---|---|---|---|
| Drop shadow | `drop-shadow` | `color`, `offsetX`, `offsetY`, `blur`, `spread` | `box-shadow`, `filter: drop-shadow()` ou `text-shadow` |
| Inner shadow | `inner-shadow` | `color`, `offsetX`, `offsetY`, `blur`, `spread` | `box-shadow` en `inset` |
| Layer blur | `layer-blur` | `blur` | `filter: blur()` |
| Background blur | `backdrop-blur` | `blur` | `backdrop-filter: blur()` |

Un champ absent parmi `offsetX`, `offsetY`, `blur` et `spread` vaut zéro, ou
manque sous un avertissement quand Figma y porte une valeur sans variable. Une
ombre sans `color` n'a pas de couleur à rendre : son absence a toujours averti.

`blur` est le rayon de Figma. Une ombre le reçoit tel quel, et `blur()` le
reçoit divisé par deux, comme Dev Mode l'écrit. Une ombre suit la forme dessinée
du calque : sa boîte quand il a un fill, son contenu quand il n'en a pas, les
lettres d'un texte. D'où les trois propriétés CSS d'une ombre portée.
`filter: drop-shadow()` et `text-shadow` n'écrivent pas `spread`.

Figma mesure une ombre intérieure depuis le bord du cadre, et CSS depuis
l'intérieur de la bordure. Sous une bordure à `inLayout: true` de même largeur
sur les quatre côtés, le consommateur retire cette largeur au `spread`. Une
bordure de largeur inégale n'a pas d'équivalent exact dans une seule ombre.

Le moteur n'écrit ni le bruit, ni la texture, ni le verre, ni un shader, ni le
flou progressif, ni une ombre hors du mode de fusion « Normal » ou visible
derrière un calque transparent. Chacun avertit, et le style se publie sans lui.
Un effet que le moteur n'écrit pas du tout donne une perte par champ de
l'API qu'il porte, avec le type de l'effet nommé. Un effet masqué ne se rend
pas et n'avertit pas.
Un calque dont les effets ne viennent d'aucun effect style avertit et ne publie
aucun usage.

### 6. Structure

`children` = enfants directs réels du node de layout. Le slot d'un enfant se lit sur son contenu, à n'importe quelle profondeur : un enfant qui contient un texte prend `label`, même s'il contient aussi une icône ; sinon un enfant qui contient une icône désignée prend `icon` ; sinon il garde le nom de son calque. Une instance composée ou une pièce ne se lit pas ainsi et garde le nom de son calque.
- calque **texte** → slot `label` (nom d'origine dans `figmaLayer`) ; son style
  est situé par la `typography` de sa vue (étape 5) ;
- calque **graphique désigné par une règle `@icons`** → slot `icon`, `optional:
  true`, `size` ;
- **conteneur** → slot décrit par `children`, récursivement, plus sa
  disposition et ses dimensions propres ; voir ci-dessous ;
- autre calque **graphique** → nom du calque comme slot, `optional: true`, `size`.

**La descente ne connaît ni profondeur, ni nature de composant.** Un calque est
un conteneur dès qu'un de ses descendants porte une information qu'une feuille
ne sait pas exprimer : un calque texte, une icône, une dépendance composée, un
effect style ou un effet visible, ou n'importe quelle liaison de variable. Une feuille dit son nom, sa taille, ses
bornes et sa place dans le flux ; elle ne sait dire ni la disposition interne,
ni les couleurs, ni les tailles de ce qu'elle contient. Un auto layout dans un
auto layout dans une grille est donc décrit jusqu'au bout, chaque niveau avec
son `layout`, son `gap`, son `padding`, son `radius`, sa `size` et ses `bounds`.

La règle a une borne, et elle compte autant : **un calque dont aucun descendant
ne porte d'information reste une feuille.** Sans elle, l'export publierait les
trente tracés d'une icône importée. C'est aussi pourquoi une liaison de
variable, et non le type du node, est le signal : le contrat décrit ce que le
design system a nommé, pas ce que Figma contient. `structureTree.ts` en est
l'unique autorité, partagée par l'extraction, les chemins de la typographie des
vues et les signatures de comparaison des variants : un second calcul finirait
par viser un slot que `structure.children` ne contient pas.

Un conteneur publie **tous** ses calques rendables, jamais une sélection : un
titre, une description, un dessin voisin et un tag sont tous des calques de ce
contrat-ci. Le taire ferait annoncer au contrat des couleurs qu'aucun calque
publié ne porte, puisque `variants[].tokens` les relève sur le variant entier.

La profondeur est bornée à **12 niveaux**. Une coupure qui emporte un sous-arbre
réellement porteur produit un avertissement ; une coupure qui ne laisse qu'un
dessin ne dit rien.

`layout`, `justifyContent`, `alignItems` et `wrap` sont relevés dès que le
conteneur est un auto layout linéaire ; `columns`, `rows`, `columnSizes`,
`rowSizes`, `columnGap` et `rowGap` dès qu'il est une grille. `gap` n'est relevé
qu'à partir de deux enfants, un conteneur qui n'en range qu'un n'espace rien.
Un gap négatif lié à une variable se publie comme les autres, par la référence
de son token : les enfants se chevauchent. CSS n'a pas de `gap` négatif, et le
consommateur l'écrit en marges négatives.
`padding` et `radius` sont relevés sur chaque conteneur, à la règle commune.
Pour un node sans disposition, `layout` reste absent. Sous un cadre, un
composant ou une instance, ses enfants sont placés par leurs contraintes (voir
[Position absolue](#position-absolue)), et un warning dit que leur place ne
suivra pas leur contenu. Sous un groupe, rien ne les place, et le warning dit
que la disposition interne manquera. Dans les deux cas, un conteneur à un seul
enfant ne dit rien.

Les parts sont nommées par la règle qui nomme déjà les slots (`label`,
`label-2`…) : aucune heuristique sur le nom du calque, et `figmaLayer` conserve
« Titre » ou « Description » pour les distinguer.

**Deux enfants d'un même parent ne portent jamais le même slot.** Le numéro se
cherche parmi les slots déjà attribués sous ce parent, et non sur le compte des
homonymes : des calques `box`, `box` et `box-2` reçoivent `box`, `box-2` et
`box-2-2`, là où un simple compte donnait deux `box-2`. Un slot est une adresse
relative à son parent, et qui descend un `slotPath`, un chemin de peinture ou un
`icons.*.slot` retient le premier enfant qui la porte : deux homonymes lui
feraient rendre le mauvais calque. Le nom Figma d'un calque renommé reste dans
`figmaLayer`. L'unicité ne vaut qu'entre enfants d'un même parent : deux slots
homonymes sous deux parents distincts sont séparés par leur chemin, et les
lecteurs refusent le premier cas sans toucher au second.

La projection de référence `structure.children` est comparée sur toute la
matrice. Une différence de cardinalité, d'ordre ou de disposition avertit en
nommant les variants ; un changement de nom Figma avertit aussi, sauf pour une
icône reconnue dont le slot stable et la vue exacte portent déjà l'identité.
L'écart n'est jamais perdu. `variantViews` catalogue chaque vue distincte, et
chaque entrée de `variants` la référence par `view`, à côté de ses feuilles
exactes `tokens` et `strokes`. Une vue est faite de **six renvois**
(`structure`, `typography`, `composes`, `icons`, `paintPlacements`, `effects`)
vers six catalogues séparés (`viewStructures`, `viewTypographies`,
`viewComposes`, `viewIcons`, `viewPaintPlacements`, `viewEffects`).

L'égalité stricte reste l'unique règle de partage, appliquée à chaque partie :
aucun merge, défaut ou héritage ne peut masquer une divergence, et résoudre les
six renvois redonne la vue exacte, au bit près. Ce qui change est la
granularité, et elle vaut cher : deux vues qui ne diffèrent que par leurs
peintures republiaient tout leur arbre de slots. Deux réserves closent la règle,
l'ordre des clés d'un objet ne compte pas dans la signature (deux extractions du
même arbre peuvent le produire dans un ordre différent), et une partie vide
n'est pas cataloguée : son renvoi est simplement absent.

Deux variants qui rendent le même arbre avec des couleurs différentes partagent
donc leur structure et séparent leurs peintures. Ici, `v1` et `v2` renvoient à
la même `st1`, et aucun n'a de typographie à cataloguer :

```json
"variantViews": {
  "v1": { "structure": "st1", "paintPlacements": "pp1" },
  "v2": { "structure": "st1", "paintPlacements": "pp2" }
}
```

Un consommateur qui veut l'arbre exact du second lit
`viewStructures[variantViews[variants[i].view].structure]`.

`structure` suit la même mécanique : elle publie un renvoi vers
`viewStructures`, **inconditionnellement**. Quand l'élection du node de layout
la fait différer de toute vue, elle ajoute son
entrée au catalogue plutôt que de recopier un arbre. Une seule forme, donc un
seul chemin de lecture.

`icons.<clé>.slot` nomme un slot de **premier niveau**, y compris pour une icône
imbriquée dans un slot à parts. Le nommer par son rôle le rend **stable sur
toute la matrice** : des icônes qui s'excluent entre variants (`circle-info` en
info, `circle-check` en success) partagent un seul slot, là où leurs noms de
calques en auraient inventé un par variant, et `children` décrivant le variant
de référence, seul le premier y apparaît.

Une prop BOOLEAN Figma liée à la visibilité d'un calque donne `visibilityProp`
+ `optional` sur son slot, **quel que soit le type de calque**. Un label
masquable (bouton à icône seule) est donc décrit comme tel : sans cela le
contrat exposerait une prop booléenne sans dire ce qu'elle montre ou cache. La
liaison portée par un descendant reste sur ce descendant. Son enveloppe garde
sa place dans le flux quand l'enfant est masqué. `visibilityTargets` conserve
la prop et le chemin Figma relatif de chaque cible sans slot propre. Dans un
slot décrit par ses parts, les cibles représentées dans
l'arbre portent leur visibilité à leur place exacte. Les cibles non textuelles
restent dans `visibilityTargets` : les retirer ferait perdre une prop que
l'arbre textuel n'a nulle part où publier. Une visibilité liée à une variable
conserve également le calque, sans inventer de prop publique. Un calque
statiquement masqué est exclu avec tout son sous-arbre ; s'il portait des
variables, le warning indique ce qui a été ignoré.

#### Flux et alignement

Sur un auto-layout `HORIZONTAL` ou `VERTICAL`, le contrat publie toujours les
deux alignements du conteneur : `primaryAxisAlignItems` devient `justifyContent`
(`MIN` → `flex-start`, `CENTER` → `center`, `MAX` → `flex-end`, `SPACE_BETWEEN`
→ `space-between`) et `counterAxisAlignItems` devient `alignItems` (`MIN`,
`CENTER`, `MAX` et `BASELINE`). Ils restent absents pour `NONE`, `GRID` ou une
propriété illisible : aucune valeur CSS par défaut n'est devinée.

Chaque enfant direct du flux peut porter `alignSelf` quand son `layoutAlign`
diffère de `INHERIT` (`STRETCH` inclus) et `flexGrow: 1` quand Figma publie
`layoutGrow: 1`. Les valeurs neutres `INHERIT` et `0` restent absentes.

Le menu de dimensionnement du layer (`layoutSizingHorizontal` /
`layoutSizingVertical`) prévaut sur ces deux API historiques, **axe par axe**.
Sur l'axe secondaire : `FILL` donne `alignSelf: stretch`, `HUG` laisse
`alignSelf` absent même si une instance expose encore un `layoutAlign: STRETCH`
contradictoire. Un `MIN`, `CENTER` ou `MAX` reste en revanche publié, puisqu'il
aligne le layer sans rien dire de sa taille. Sur l'axe principal : `FILL` donne
`flexGrow: 1`, `HUG` l'omet. Les deux axes sont indépendants : une hauteur en
hug ne retire pas une largeur en fill, sans quoi le contrat perdrait un
remplissage encore vrai dans Figma.

Une exception, sous un auto layout linéaire : un axe `FIXED` accompagné de
`layoutAlign: STRETCH` sur l'axe secondaire, ou de `layoutGrow: 1` sur l'axe
principal, se lit `FILL`. Figma rend ainsi un enfant masqué réglé `Fill` : son
menu affiche `Fixed`, et il garde son étirement. Le contrat publie alors
`alignSelf: stretch` ou `flexGrow: 1`, et ne réclame aucune variable pour cet
axe. Un `HUG` reste un `HUG`. La racine du composant, un enfant absolu et un
enfant de grille lisent le menu seul.

**Une absence de dimensionnement vaut `Hug`.** Le contrat ne publie que les
exceptions, et cette lecture est valide parce que les deux autres intentions
sont couvertes ailleurs : un `Fill` devient `flexGrow` ou `alignSelf`, une
dimension fixe reliée à une variable devient `size`, et une dimension fixe sans
variable produit un avertissement au lieu d'être tue. Un consommateur peut donc
rendre un slot sans `flexGrow`, sans `alignSelf` et sans `size` comme un
`fit-content`.

#### Dimensions et bornes

**Dimensions figées des slots.** Le relevé vise **tous** les slots, texte
compris, et se fait axe par axe : un axe en `Hug` ou en `Fill` est déjà décrit
et ne réclame rien, un axe figé doit citer une variable. `size` porte alors la
référence seule quand les deux côtés sont identiques, le carré des icônes, et `{
"width": "…", "height": "…" }` sinon, chaque côté figé nommant le sien. Une
dimension figée sans variable produit un avertissement et reste absente : c'est
ce qui autorise à lire une absence comme un `Hug`. Seul le calque qui est une
dépendance composée échappe au relevé, sa taille appartenant à son propre
contrat ; le cadre qui l'enveloppe est un calque de ce contrat-ci et publie la
sienne.

**Dimensionnement du composant.** `structure.sizing` publie le comportement du
composant lui-même, en valeurs de `width` et de `height`, et il est toujours
présent : c'est la première décision de qui l'intègre, et la déduire d'une
absence reviendrait à la deviner. Le vocabulaire est celui de CSS, pas celui du
panneau Figma, et chaque axe se lit séparément :

| menu Figma | liaison | valeur publiée |
| --- | --- | --- |
| `Hug` | — | `fit-content` |
| `Fill` | — | `stretch` |
| `Fixed` | une variable | la référence du token |
| `Fixed` | aucune | `stretch` |

**La liaison de variable est ce qui sépare les deux dernières lignes**, à la
règle commune.

Un axe en `Hug` ou en `Fill` ne lit aucune liaison : une variable y survivrait
au changement de menu et publierait une taille que le rendu n'a pas. Un axe figé
sans variable n'avertit pas non plus : le contrat ne perd rien, `stretch` est
une lecture assumée, et le réclamer avertirait sur presque tous les component
sets, dont le cadre fixe est la norme. Une variable désignée mais introuvable
avertit en revanche, comme partout ailleurs.

Un composant sans auto layout fait exception. Ses layers sont placés par leurs
contraintes et ne lui donnent aucune taille : `stretch` hors d'un parent
dimensionné rendrait une boîte vide. Un axe figé sans variable y avertit donc,
et le contrat publie toujours `stretch`.

Le dimensionnement est lu sur le variant, jamais sur le wrapper de layout, et
comparé sur toute la matrice comme le reste du flux. La comparaison porte sur
l'identifiant de la variable, sans quoi deux variants de tailles différentes
passeraient pour identiques.

**Bornes de taille.** `bounds` publie `minWidth`, `maxWidth`, `minHeight` et
`maxHeight`, sur le composant à côté de `sizing` et sur chaque slot à côté de
`size`. Le champ est indépendant du menu de dimensionnement, lu sur la seule
présence de la borne, et chaque côté se lit seul : Figma laisse poser un `max
width` sans `min width`. Le silence suit la règle commune, car une borne
appartient au design : c'est au contrat de savoir la porter, non au designer de
la retirer.

Le contrat n'a que deux propriétaires de bornes, le composant et un slot. Un
calque intermédiaire (le wrapper de layout, qui prête son flux au composant sans
jamais paraître comme un node) avertit donc au lieu d'être publié : sa borne
retient le contenu, et la porter sur le composant retiendrait le cadre. Les
bornes entrent dans la comparaison des variants comme le reste du flux, y
compris sur les calques d'icônes, qu'`icons.*.size` ne couvre que pour la
taille.

#### Position absolue

Un layer en position `Absolute` sort du flux, et le contrat le place. Il publie
`position: "absolute"`, les `constraints` : les bords auxquels il s'accroche, en
vocabulaire CSS (`left`/`center`/`right`/`stretch`/`scale`,
`top`/`center`/`bottom`/…), et `inset`, sa distance à ces bords. `constraints.horizontal` prend `left`, `center`, `right`, `stretch` ou `scale` ; `constraints.vertical` prend `top`, `center`, `bottom`, `stretch` ou `scale`. La lecture
précède celle du flux, car une grille aussi porte des enfants en position
absolue.

Un enfant d'un cadre, d'un composant ou d'une instance sans auto layout n'a pas
de flux : il est placé de la même façon. Un enfant de groupe ou d'opération
booléenne ne l'est pas : ces deux types n'ont pas de contraintes, et la position
de leurs enfants se rapporte au cadre englobant. Sur un axe en `stretch` ou en
`scale`, le parent décide de la dimension, et `inset` en publie les deux côtés :
`size` n'y figure pas, et aucune variable n'est réclamée, même si le menu de
Figma affiche `Fixed`. Un anneau de focus posé à 2 px autour d'un bouton en est
le cas type. Les autres axes suivent la règle commune, `center` compris.

Sans contrainte lisible, l'ancrage est celui de Figma, le début de chaque axe.

Le calcul passe par le **centre** du layer, ce qui le rend juste pour un layer
tourné : Figma tourne autour du coin haut-gauche, CSS autour du centre. La boîte
CSS non tournée se déduit du centre réel (`relativeTransform` appliqué à `(w/2,
h/2)`), et `rotation` la ramène exactement où Figma la montre. Le consommateur
pose `position: relative` sur le parent.

#### Rotation

Une rotation est une décision de design comme une autre (un badge incliné, un
chevron retourné) et le contrat l'écrit, `rotation`, sur le composant comme sur
chaque layer publié, dans l'unité et la convention de CSS.

Reste un écart que CSS ne comble pas, écrit ici plutôt que dans un diagnostic
d'export : dans un auto layout, Figma espace ses enfants d'après la boîte
tournée, là où `transform` ne change aucune boîte de flux. Le layer est rendu
comme dans Figma, la place de ses voisins peut différer de quelques pixels.
Aucun geste n'est demandé, le redresser lui retirerait sa rotation, donc
l'export n'en dit rien.

Sous un quart de tour, `flexGrow` et `alignSelf` parlent des axes du parent, et
`size` parle de ceux du layer. Un layer qui remplit la largeur de son parent y
étire sa hauteur, et `size.width` porte sa largeur fixe.

Un layer placé par ses contraintes, tourné d'un quart de tour et étiré par son
parent, n'a pas d'équivalent. `left` et `right` d'`inset` se lisent sur la boîte
droite et étirent la largeur du layer, alors que Figma étire sa hauteur. L'export
le signale et demande un layer dessiné sans rotation.

#### Opacité

`opacity` cite le token qui porte l'opacité du layer, sur le composant comme
sur chaque layer publié. Le token s'exprime de 0 à 100, comme le panneau de
Figma : le consommateur divise sa valeur par 100. Un layer opaque n'écrit
rien. Une opacité partielle sans variable n'est pas publiée et avertit, comme
toute dimension écrite à la main.

Une dépendance ne porte `opacity` que si son instance diffère de son composant
principal. Le contrat de la dépendance publie déjà l'opacité du principal, et
la republier à égalité la ferait appliquer deux fois. Une instance ramenée à 1
sous un principal atténué réclame donc sa variable, comme une autre valeur.

#### Grilles

Les grilles de repérage `layoutGrids` ne deviennent jamais des pistes de layout.
Une grille seule ne produit aucune perte, quel que soit son `pattern` ou sa visibilité.
Un enfant placé par ses contraintes reçoit une perte nommant `layoutGrids` si son parent porte une grille `COLUMNS` sur l’axe horizontal ou `ROWS` sur l’axe vertical, même masquée.
Le contrat publie ses contraintes et ses distances au cadre, sans leur relation aux colonnes ou rangées.
La perte vise l’adresse de l’enfant, une seule fois si les deux axes sont concernés.
Une grille de repérage `GRID` et un enfant en flux restent silencieux.
Une occurrence égale à sa variante ne reçoit aucune perte de renvoi.
Une grille ou une contrainte ajoutée ou changée sur l’occurrence reçoit sa perte au seul renvoi concerné.

Un enfant de **grille** publie sa place dans sa cellule : `columnStart`,
`rowStart`, `columnSpan`, `rowSpan`, puis `justifySelf` et `alignSelf`, absents
sur `AUTO` comme toute valeur neutre.

Un enfant sans `columnStart` ni `rowStart` se place automatiquement, ligne par ligne,
dans l'ordre des enfants. Une grille Figma en `ROW_AUTO_FLOW` omet ces deux champs
si chaque enfant occupe une seule cellule. Une grille en `MANUAL`, ou dont au moins
un enfant s'étend sur plusieurs cellules, garde les cellules de tous ses enfants.

**Sous une grille, c'est la cellule qui décide de la boîte.** Remplir sa cellule
est le défaut d'un enfant de grille (`stretch` en CSS, « Fill » dans le panneau
de Figma) et le menu de dimensionnement cesse d'y faire autorité : Figma
n'expose pas de remplissage dans une piste qui hug, pas plus qu'une piste `FLEX`
n'est valide sous un conteneur qui hug, et son API rend alors la taille calculée
du calque là où le panneau affiche « Fill ». Réclamer une variable dans ce cas
enverrait le designer vérifier un champ qui lui donne déjà raison.

Un enfant de grille ne publie donc sa dimension que s'il cite une variable, une
décision qu'il porte malgré la cellule, et son absence ne se réclame jamais :
`columnSizes`, `rowSizes` et sa place disent quelle place il occupe. Un enfant
explicitement aligné fait exception, avec le même mot qu'en CSS : il ne s'étire
plus, sa dimension redevient la sienne, et la règle commune s'applique, figée
sans variable, elle avertit.

`columnSizes` et `rowSizes` traduisent chaque piste Figma : `FLEX` en `"1fr"`
avec son facteur, `HUG` en `"fit-content(100%)"`, `FIXED` en `"120px"`. La
valeur fixe ne rend pas la couverture portable partielle. Rien ne manque et
aucun geste n'existe : l'exception est écrite ici, et l'export n'en dit rien. Un
runtime Figma qui n'expose pas ces champs ne publie rien et n'avertit de rien :
une propriété absente n'est pas une valeur. Une piste dont la taille est
illisible, elle, avertit : le contrat publie « auto » à sa place, et le designer
a bien quelque chose à vérifier.

**Cette exception s'étend de la piste à la cellule, et là seulement.** Une piste
`HUG` est le seul endroit d'une grille où la cellule ne décide de rien :
`GridTrackSize.value` n'existe que sur `FIXED` et `FLEX`, et la mesure ne porte
plus que sur l'enfant. Un enfant dont toutes les pistes couvertes sur un axe
sont `HUG` publie donc sa taille résolue en pixels dans `structuralSize` ; une
seule piste non `HUG` sous son étendue rend l'axe indécis, la place vient
d'ailleurs et rien n'est publié.

Deux bornes la tiennent. `size` reste strictement tokenisé, et `structuralSize`
se tait dès qu'une variable est liée : publier les deux ferait porter deux
vérités au même axe. Et l'exception tient à ce que le panneau affiche « Fill »,
qu'un alignement explicite retire : l'enfant reprend alors la règle commune, sa
dimension figée réclame une variable, et `structuralSize` se tait, sans quoi le
contrat publierait en pixels la valeur que son propre avertissement, devenu
faux, déclarerait absente.

Direction, alignements, dimensions figées et propriétés de flux des slots ne
sont jamais généralisés depuis le variant de référence : chaque combinaison a sa
vue exacte, qui porte les siens. `structure` reste la projection de référence,
et la différence n'a donc rien à signaler, elle est publiée.

#### Propriétés non portables

**Ce que Figma porte et qu'aucun champ du schéma n'écrit** avertit plutôt que de
disparaître, puisque le rendu, lui, en dépend. C'est la contrepartie de tout ce
qui précède : le contrat ne prétend pas décrire Figma en entier, mais il ne perd
rien en silence.

- les bornes d'un calque intermédiaire, entre le composant et ses slots, n'ont
  aucun propriétaire dans le contrat ;
- sur **chaque calque publié**, et sur lui seul, les propriétés à effet visuel
  qu'aucun champ ne porte : un **mask**, une peinture non unie (**dégradé**,
  image) en `fill` ou en `stroke`, l'opacité ou le blend mode d'une couleur unie
  liée, que le contrat publie pleine et normale (une opacité égale à celle de la
  variable liée n'est pas une perte, le token la porte), plusieurs peintures « mixed » sur un même
  calque, un **blend mode** non neutre, un **pointillé**, et pour un texte :
  une liste à puces ou numérotée, et sur un texte qui contient une liste
  `listSpacing` et `hangingList` (le contrat ne décrit aucune liste), `hangingPunctuation`, un réglage du soulignement ou
  d'`openTypeFeatures` que CSS ne rend pas sans déclaration, et une troncature
  sans `maxLines` ;
- sur une peinture `IMAGE`, `VIDEO` ou `PATTERN` non représentée, le type, puis chaque sous-champ qui change le rendu. `scaleMode` à `FILL`, des filtres à zéro, une rotation à 0 et une transformation identité ne reçoivent pas de perte propre. `scalingFactor` d’une image ou d’une vidéo en reçoit une seulement en `TILE`. Le contenu (`imageHash`, `videoHash`, `sourceNodeId`) se dit par le type. Une peinture shader nomme seulement `SHADER` ;
- sur chaque calque publié encore, un réglage sans champ dont la valeur
  change le rendu : `maskType`, un découpage (`clipsContent`) qui coupe un
  enfant visible, au bord du cadre ou dans un coin arrondi, `itemReverseZIndex`, la géométrie d'un
  tracé hors d'une icône (`booleanOperation`, `vectorPaths`, `vectorNetwork`,
  `handleMirroring`, `pointCount`, `innerRadius`), l'arc d'une ellipse qui
  n'est pas pleine (`arcData`), un lien de texte (`hyperlink`),
  `textPathStartData`, `gridAutoTracks` et
  `targetAspectRatio`. La perte nomme la propriété dans `figma.property`.
  `constrainProportions` est un verrou de l'éditeur et n'en reçoit aucune ;
- sur un contour de rôle `ring`, intérieur et compté dans l'auto layout,
  `strokesIncludedInLayout` reçoit une perte « stroke layout ». Le code rend
  ce ring sans déplacer le contenu. Aucun autre contour ne reçoit cette perte ;
- sur un calque texte, une valeur de `textCase`, `textDecoration`,
  `textWrapStyle` ou `leadingTrim` qui diffère de celle de son text style, ou
  qui varie dans le calque (« mixed ») : `literals` publie la valeur du style.
  Du gras ou de l'italique ajouté par-dessus le style avertit de même.

Une propriété que le contrat écrit n'entre pas dans ce relevé de ce qui manque,
`rotation`, `opacity` et `inset` compris : la réclamer enverrait le designer
redresser un layer que le développeur rend incliné. Les effets ont leur propre
relevé, décrit en [Effets](#effets).

Le `mask` est le seul de cette liste dont le contrat ne perd pas la propriété
mais en **invente** une : la couleur du calque masquant entre normalement dans
`variants[].tokens`, et un développeur qui la peint recouvre le contenu qu'elle
était censée découper.

#### Passage à la ligne

Un auto layout en `layoutWrap: WRAP` publie `wrap: true`, sur le composant comme
sur n'importe quel conteneur de `children`. L'espace entre les lignes est un
token, `rowGap`, et suit la règle commune. Trois silences y répondent chacun à
une question distincte :

- **pas de wrap** : `counterAxisSpacing` reste lisible sans effet, comme un
  `itemSpacing` sous une grille. Rien n'est exporté et rien n'est signalé : il
  n'y a pas de deuxième ligne, donc rien ne manque ;
- **champ synchronisé** : `counterAxisSpacing` ne renvoie jamais `null`, il
  renvoie la valeur d'`itemSpacing` sans liaison propre, et `rowGap` reste donc
  absent, sans warning ;
- **répartition « Auto »** (`counterAxisAlignContent: SPACE_BETWEEN`), Figma
  répartit lui-même l'espace entre les lignes. Aucun champ ne l'écrit, à la
  différence de `justifyContent` sur l'axe principal : le warning le dit.

Slots dédupliqués (`label`, `label-2`…). Un calque rendable inattendu est inclus
tel quel, jamais supprimé silencieusement.

### 7. Intention et documentation des props

L'intention et la documentation des props sont lues dans une **instance de
`.componentRules`**, posée **sur la même page** que le composant. Le lien entre
les deux passe par le calque texte `component-name` du conteneur, qui écrit le
nom du composant documenté. Le rapprochement ignore la casse et les espaces
(`button` et `Icon Button` conviennent) : une majuscule écrite à la main n'est
pas une intention de design, et ne doit donc bloquer aucun export. Le nom de
l'instance elle-même n'entre dans aucune lecture.

Les maîtres `.componentRules`, `.rulesSection` et `.ruleItem` sont publiés sur
la Figma Community dans le [kit de
règles](https://www.figma.com/community/file/1684536749543631522), pour une
équipe qui ne les a pas ([KIT-DE-REGLES.md](../guides/KIT-DE-REGLES.md)).

Chaque règle est une instance de `.ruleItem` dont un calque nommé `@usage`,
`@prop`, `@boolean`, `@do`, `@dont`, `@pairs`, `@icons`, `@default` ou `@fixed`
porte le tag, et dont le calque `content` porte le texte. Le tag se lit sur ce calque
parce qu'il est le seul des deux témoins à s'afficher : Figma auto-nomme un
variant ajouté `TypeN` sans toucher à ce que la règle montre. La valeur de
variante reste lue quand aucun calque ne nomme de tag, et deux témoins qui
nomment chacun un tag différent produisent un warning.

Les sections `.rulesSection` qui regroupent les règles servent la lecture dans
Figma. Aucune n'entre dans le contrat, et le tag d'une règle ne dépend pas de la
section où elle est rangée. Une instance de `.ruleItem` qui n'écrit ni texte
ni cible met en page, `divider` par exemple : elle est écartée sans warning,
puisque rien n'en est perdu. Une instance qui affiche un tag et un texte sans
venir de `.ruleItem`, ou dont le maître a disparu, n'entre pas dans le contrat
et produit un warning.

Un texte d'aide commence par `[À compléter]`. Une règle dont un calque lu
contient ce marqueur n'est pas rédigée : elle n'entre pas dans le contrat, et
elle ne produit aucun autre warning que le sien. Un warning par tag regroupe
toutes les règles marquées de ce tag et les désigne dans Figma. Le marqueur se
reconnaît sans tenir compte de la casse, après normalisation Unicode.

| Tag | Calques où le marqueur se cherche |
|---|---|
| `@usage`, `@do`, `@dont`, `@pairs` | `content` |
| `@prop`, `@boolean` | `content`, `prop` |
| `@default`, `@fixed` | `prop` ; leur `content` n'est pas lu |
| `@icons` | `icon` |

Un conteneur dont le calque `component-name` contient le marqueur est vierge :
il ne documente aucun composant. Quand aucun conteneur ne nomme le composant
exporté, le warning de l'absence désigne ce conteneur vierge, comme il désigne
un conteneur au calque vide.

Chaque tag remplit un champ :
- `@usage` (un), `@do`/`@dont` (répétables), `@pairs` (virgules) → `intent`.
  `@pairs` liste les composants du design system qui s'associent bien à
  celui-ci (ex. `Icon, Tooltip`) : un agent peut s'en servir pour composer ;
- `@prop` + calque `prop` (ex. `variant.contained`) → doc par valeur, rangée
  dans `props.<prop>.descriptions.<valeur>`. Une règle qui vise l'axe
  `State`, `States`, `État` ou `Etat` est rangée dans `stateModel.states.<état>.description` : cet
  axe est publié par `stateModel` et non par `props`, la documentation suit donc
  l'axe là où il est publié. Un nom ou une valeur introuvable reste un warning.
- `@boolean` + calque `prop` (ex. `icon-left`) → description de la prop BOOLEAN,
  rangée dans `props.<prop>.description`. Le nom est normalisé comme les props
  exportées (`icon-left` → `iconLeft`) ; une cible absente ou non booléenne
  produit un warning et aucune prop n'est inventée.
- `@default` + calque `prop` (ex. `color.secondary`) → `props.<prop>.default`
  d'un axe de variantes. Son calque `content` n'est pas lu : sa cible est
  tout son contenu. Un axe sans `@default` ne publie aucun défaut. Deux
  `@default` sur le même axe, un axe introuvable ou une valeur absente des
  `values` produisent chacun un warning ; rien n'est publié.
- `@fixed` + calque `prop` (ex. `icon-left-size`) retire la prop de l'hôte qu'une
  instance exposée remonte : elle n'est pas publiée. Cette règle sert aux
  propriétés qui ne viennent pas d'une icône. Les règles déjà posées sur une
  icône restent lues. Le nom se normalise comme les props
  exportées (`icon-left-size` → `iconLeftSize`). La cible est une prop de l'hôte
  qui a une `source`, axe de variantes ou échange d'instance. La valeur de
  chaque variante reste dans le renvoi de l'instance (taille de la pièce citée,
  `values` d'une pièce). Une taille égale dans tous les variants ne suffit pas
  à retirer une prop. Une
  cible introuvable, une prop propre à l'hôte (sans `source`), une prop qui n'est
  ni un axe de variantes ni un échange d'instance, une cible répétée et une prop
  d'échange que la règle `@icons` d'une icône modifiable désigne comme
  `runtimeProp` produisent chacune un warning, et la prop reste publiée.
  Une taille que `@fixed` fixe et que `size-modifiable` déclare modifiable reste
  aussi publiée, avec un warning qui demande d'accorder les deux règles.
- `@icons` → politique d'icône dans `icons` :
  - **Déclaration**, la variante de règle contient un calque texte `icon`
    (nom du calque graphique du composant), plus les calques
    `modifiable`, `OR`, `strict`, `size-modifiable`, `size-OR` et `size-strict`.
    Les calques `OR` et `size-OR` servent au dessin et ne sont pas lus ;
  - **Politique**, exactement un des calques `modifiable` / `strict` doit
    être visible : le premier autorise le remplacement de l'icône par le
    consommateur, le second impose celle de Figma et retire sa prop d'échange
    exposée, avec ses liaisons et ses valeurs appliquées. La définition dans
    `icons` garde sa politique `strict` et son glyphe ;
  - **Taille**, seul `size-strict` visible retire la prop de taille exposée de
    cette instance. Seul `size-modifiable` visible conserve cette prop. Les deux
    calques visibles, masqués ou absents ne donnent aucune réponse et ne
    produisent aucun warning. Les anciens blocs gardent donc leur surface de
    taille. La taille se lit même quand le glyphe attend sa réponse. Le warning du glyphe reste présent. Le lien suit l'instance d'origine de la prop, sans déduire un nom de
    propriété. Une icône sans prop exposée ne retire rien. Les règles de la
    pièce et celles que l'hôte lui prête suivent le même retrait avant la
    remontée des props chez l'exposant ;
  - **Rapprochement**, uniquement par égalité de nom avec un calque
    graphique de l'un des variants, sans les espaces du début et de la fin des
    deux noms ; aucun rôle de position n'est deviné. Les
    occurrences répétées d'un même calque à travers la matrice sont résumées,
    tandis que plusieurs occurrences dans un même variant ou des liaisons de
    visibilité contradictoires produisent un warning ;
  - **Variants**, si le calque n'existe que dans une partie de la matrice,
    `icons.<clé>.variants` liste les combinaisons exactes d'axes où il est
    présent. Le champ est absent lorsqu'il existe dans tous les variants.
    Il dit aussi où un glyphe s'affiche : quand une instance reliée à une
    INSTANCE_SWAP affiche un glyphe différent selon le variant, la règle publie
    une définition par glyphe, à la clé normalisée du glyphe (`circleInfo`),
    et `variants` liste les combinaisons où ce glyphe s'affiche. Ces
    définitions partagent le slot, la politique, la visibilité et la prop
    runtime de l'instance, et chaque vue ne place que celle de son glyphe ;
  - **Emplacement**, `icons.<clé>.slot` nomme le slot de `structure.children`
    que l'icône remplit, et `icons.<clé>.size` son token de taille. Ces deux
    champs rendent une icône **auto-suffisante** : celle qui n'existe pas dans
    le variant de référence n'apparaît dans aucun slot, et sans eux le contrat
    dirait quand la rendre sans dire ni où ni à quelle taille. Le slot est celui
    de l'**enfant direct du node de layout qui contient le calque**, dans le
    variant concerné : la même attribution que `structure.children`, produite
    par un calcul unique. Deux icônes rangées dans le même enfant direct
    partagent donc son slot. Un calque situé hors de ce conteneur n'occupe aucun
    slot ; un slot ou une taille qui change selon les variants, y compris une
    taille présente ici et absente ailleurs, produit un warning et aucune
    valeur déduite ;
  - **Emplacement exact**, `variantViews[variants[].view].icons.<clé>.slotPath`
    situe l'icône
    dans l'arbre de cette combinaison, y compris lorsqu'elle est absente de la
    référence ou imbriquée à plusieurs niveaux. La clé renvoie au catalogue
    global `icons`, qui garde politique, prop runtime et taille ;
  - **Prop runtime**, une icône `modifiable` reçoit toujours une prop runtime
    qui dit quelle icône rendre. Si son instance lie nativement `mainComponent`
    à une `INSTANCE_SWAP`, ou si son instance de dépendance est exposée et que
    le propriétaire publie la prop `instance-swap` de cette exposition (même
    slot, `source` renseignée), cette prop fait autorité et aucune seconde prop
    n'est inventée. Sinon, le nom synthétique suit le BOOLEAN de visibilité quand le
    calque graphique lie `visible` à l'un d'eux (`iconLeft` → `iconLeftName`, qui
    se lisent alors en paire) ; sans cette liaison, il vient du calque lui-même
    (`chess` → `chessName`) et `visibilityProp` est absent. Une icône toujours
    visible est remplaçable comme une autre : l'absence de booléen n'est donc pas
    un défaut et ne produit aucun warning. Si le composant expose déjà une
    component property du même nom, aucune n'est remplacée et un warning demande
    un renommage. Une liaison `INSTANCE_SWAP` qui varie entre variants produit
    également un warning au lieu d'une seconde API concurrente.

  Les trois responsabilités sont distinctes. La deuxième ne dépend pas de la
  première, précisément parce qu'elles le sont :

  | Qui | Contrôle | Défini où |
  |---|---|---|
  | Booléen Figma (`iconLeft`…) | **si** le calque s'affiche | liaison native
  `visible` dans Figma |
  | `INSTANCE_SWAP` ou prop runtime `<nom>Name` | **quelle** icône afficher |
  liaison native `mainComponent`, sinon ajoutée par l'exporteur |
  | `figmaName` | l'icône de **repli** | glyphe que l'instance affiche quand
  une INSTANCE_SWAP la pilote, sinon nom du calque Figma ; utilisé quand la
  prop runtime est vide |
Convention uniforme (aucune logique par composant). **Lire les règles n'écrit
rien dans Figma.** Un seul geste du plugin y écrit, « Créer les règles
d'usage », et il pose le conteneur vide de ses textes. Les règles sont
facultatives : leur absence laisse `intent: null`
et produit un diagnostic de documentation, sans réduire
`meta.coverage.portable`. Un `@prop` visant une prop/valeur inexistante produit
un warning non bloquant.

#### Ce que le contrat ne dit pas d'une icône

Les trois responsabilités ci-dessus décrivent ce que le contrat **décide**. Une
quatrième existe, et elle appartient entièrement au repository consommateur :
**traduire un nom d'icône vers quelque chose qui se dessine.** Elle n'est écrite
nulle part ailleurs, et un repo qui la découvre à l'exécution la découvre trop
tard.

**Ce que le contrat garantit.** `icons.<clé>.figmaName` est le nom du calque
graphique dans Figma, tel quel, sauf pour une instance qu'une INSTANCE_SWAP
pilote (dépendance, ou calque relié par `mainComponent`) : il est alors le
nom du glyphe qu'elle affiche, que le jeu d'icônes sait dessiner. Autour de lui, le contrat dit **quand** rendre
l'icône (`variants`), **où** (`slot`, et `slotPath` par vue exacte), **si** le
consommateur a le droit de la remplacer (`policy`), par quoi il la remplace
(`runtimeProp`), et **quel carré elle occupe** (`size`, un renvoi de token comme
tous les autres).

**Ce qu'il ne garantit pas, et ne garantira pas.** Il ne nomme aucun jeu
d'icônes ; il ne porte aucune correspondance entre `figmaName` et l'identifiant
d'un tel jeu ; il ne dit rien de la taille du **glyphe à l'intérieur** du carré
qu'il donne. Ces trois décisions sont des choix de rendu du repository, au même
titre que sa police ou son moteur de style, et le contrat n'a aucun moyen de les
connaître. Cette décision a écarté pour cette raison un champ `icons` de
`ucm.config.json` : une correspondance écrite dans la configuration aurait fait
porter au format une question à laquelle seul le code répond.

*Ce que cela donne chez un consommateur*, avec l'ordre de grandeur
du travail attendu : le repository de référence résout ces trois points en une
vingtaine de lignes : un préfixe de style constant, une concaténation du
`figmaName` vers le nom du jeu, et un ratio du glyphe dans le carré que le
contrat fournit. Le ratio est une convention de ce repository, assumée comme
telle dans son propre commentaire ; rien dans le contrat ne l'impose ni ne la
contredit.

**La contrepartie de cette responsabilité est `ucm icons`.** Une responsabilité
qu'on confie sans la rendre visible est une responsabilité aveugle : la commande
énumère, triés et dédoublonnés, tous les `figmaName` que les contrats du
repository réclament, avec les contrats qui les citent, le nom seul ne suffit
pas à agir. **Elle liste ce qu'il y a à couvrir, jamais ce qui est couvert :**
elle n'a aucune idée de ce qu'est un jeu d'icônes ici, et juger sans le savoir
reviendrait à inventer la règle qu'elle prétend vérifier.

### 8. Rendu sémantique et garde-fous

Le contrat publie aussi le mapping générique des rôles vers les propriétés de
rendu : `rendering.roles`, avec `background` → `background-color`, `foreground`
→ `color`/`fill`, `border` → `box-shadow`, `ring` → contour extérieur. Chaque rôle porte un `kind` : `paint` pour une couleur, `stroke` pour une couleur accompagnée de géométrie.

**Une clé de couleur n'est pas un rôle**, et `rendering.keyRoles` porte la part
propre au composant : le rôle de chaque clé observée qui n'en porte pas le nom,
clés allongées comprises, dont le rôle est celui que leur dernier segment
déclare, et clés qui s'appellent comme un rôle sans en avoir la nature. La règle
reste sans logique par composant, seules les clés observées changent d'un
contrat à l'autre, et un composant dont toutes les clés nomment leur rôle ne
publie aucun `keyRoles`.

Peindre une clé demande donc deux accès, le second seulement quand la clé ne
nomme pas son rôle :

```json
"tokens":   { "background": "{…}", "divider.background": "{…}" },
"rendering": { "keyRoles": { "fills": { "divider.background": "background" } } }
```

`background` se résout dans `roles` directement ; `divider.background` passe
d'abord par `keyRoles.fills`, qui rend `background`. Les deux se peignent avec
`background-color`.

`cssProperties` nomme la famille de propriétés qui porte les tokens du rôle, et
non la liste exhaustive des déclarations. Un rôle de contour rendu par `outline`
pose aussi `outline-style: solid`, puisque le trait publié est plein, et tire
`outline-offset` de `align` et de `width` : `0` pour `outside`, moins la largeur
pour `inside`, moins la demi-largeur pour `center`.

Un `ring` se dessine hors du flux et ne déplace aucun voisin. Il se rend en
`box-shadow`, même quand Figma compte son contour dans la mise en page.
Sa table conserve `outline-color`, `outline-width` et le `fallback` `box-shadow`.
Une largeur détaillée se rend par une ombre décalée par côté, exacte pour
`inside` seulement. Sur une cible qui porte aussi un `border` sans `inLayout`,
les deux contours se composent dans la même `box-shadow`.

Une ombre d'effect style et un `border` sans `inLayout` sur une même cible se composent dans la
même `box-shadow` : le contour en premier, puisque Figma peint le stroke
au-dessus des ombres, puis les ombres dans l'ordre de `effects`.

Un contour de rôle `border`, `inside`, porté par un auto layout dont `strokesIncludedInLayout` vaut
`true` publie `inLayout: true`. Le champ est absent dans tous les autres cas,
y compris sur un calque sans auto layout. Seule la valeur `true` est admise,
avec `align: "inside"`.

Le contour à `inLayout: true` se rend en `border-width`, `border-style: solid`
et `border-color`, sous `box-sizing: border-box`. Une largeur détaillée se rend
côté par côté. Son épaisseur s'ajoute au padding pour placer les enfants et
participe à la taille en hug.
`inLayout` concerne seulement le rôle `border`.
Un `ring` intérieur compté par Figma ne publie pas ce champ et reçoit une perte
`strokesIncludedInLayout`, sous le libellé « stroke layout ».
Le designer doit exclure ce stroke de la mise en page dans les réglages de l'auto layout.
Les distances `inset` publiées restent mesurées depuis le cadre Figma.
Sous une bordure comptée, le consommateur soustrait la largeur de la bordure
du côté concerné pour obtenir la distance CSS.

Le rôle `border` cite `box-shadow`, `border-color` et `border-width`.
Sans `inLayout`, il se rend avec `box-shadow`, et `align` en donne la forme, `inside`
→ `inset 0 0 0 <width> <color>`, `outside` → `0 0 0 <width> <color>`, `center` →
la moitié de la largeur de chaque côté. Toute propriété pertinente sans variable
liée → warning précis (calque + propriété), non exportée, **export non bloqué**.
Le contrat ne publie **aucun index de ses tokens**. Cette liste se dérive du
contrat terminé et n’apporte aucune information propre.

Un consommateur qui a besoin de la liste la relève lui-même, et la règle est
celle que le moteur appliquait : balayer tout le contrat **sauf `samples` et
`meta`**. L'exclusion n'est pas cosmétique, un texte de maquette peut valoir «
{montant.total} » sans nommer aucun token, et un avertissement peut citer une
référence dans une phrase. Une référence se reconnaît à la chaîne **entière** :
un nom de style de texte reste une chaîne nue ; ses variables, elles, sont de
vraies références.

### 9. Échantillon de maquette

`samples` capture ce que Figma **affiche**, le contenu textuel et les valeurs de
props réellement appliquées, pour le composant exporté comme pour chaque
composant enfant qu'il embarque, récursivement. Chaque entrée de `variants` en
référence une par `sample` ; le catalogue déduplique par égalité stricte du bloc
JSON, si bien qu'un component set dont tous les variants montrent le même
contenu n'en publie qu'une.

`figmaLayer` porte uniquement l’identité Figma du calque. Figma peut donner à un
calque texte non renommé le même nom que son contenu, mais cette égalité ne
change pas la responsabilité du champ : le contenu se lit dans `samples`, ou
nulle part.

**Texte d'illustration et texte final.** Une propriété TEXT dit que l'écran
donnera le texte. Son contenu dans Figma est une illustration, et le code ne
l'écrit jamais, même comme défaut. Un texte sans propriété n'est pas modifiable.
Le code l'écrit tel quel et ne crée pas de prop. Le contrat garde cette
différence sans champ de plus :

| Texte | Où il se lit | Sens |
| --- | --- | --- |
| prop `string` du contrat cible | `default` et `args` | illustration |
| `text` d'un échantillon, écart d'une occurrence de pièce compris | `value` | final |
| prop `string` d'une dépendance ou d'une pièce, que son propriétaire n'expose pas | `args` de son usage | final |

UCM Architect demande au designer si un texte sans propriété peut changer (C104).
Un contrat exporté sans cette réponse se lit de la même façon.

**Ce que l'échantillon porte.** `args` donne les valeurs appliquées dans ce
variant : la visibilité réelle d'un slot optionnel (que `optional` ne disait
pas, il annonçait seulement qu'un slot peut être masqué), le texte d'une TEXT
property, le composant d'un INSTANCE_SWAP. `text` donne le contenu des slots
qu'aucune prop ne porte, situé par son chemin de slots et par le nom de son
calque. `composes` donne l'usage de chaque dépendance : ses `args` aux clés
publiques de son contrat, `overrides` pour ce que ce parent a écrit dedans, et
`swaps` pour les calques dont il y a remplacé le composant.

`args` est une projection fermée de l'API publique, jamais une copie libre de
`componentProperties` : une clé n'entre que si le modèle de propriétés l'a
acceptée, et une collision ou une propriété rejetée ne réapparaît pas sous son
nom brut. Les valeurs portables sont celles de `VARIANT`, `BOOLEAN`, `TEXT` et
d'un `INSTANCE_SWAP` dont le composant peut être nommé. `SLOT` est omis : son
contenu libre n'est pas une valeur qu'un développeur peut reconstruire depuis ce
champ. Pour une dépendance, `args` porte les propriétés de son owner, puis celles
qu'il tient de ses instances exposées, récursivement à travers ses pièces
internes. Elles ont les clés que son propre contrat publie (section « 1.
Props ») et la valeur que l'instance posée porte. Une prop qu'une règle `@fixed`
de la dépendance retire n'y entre pas.

Un texte que ce parent écrit dans une pièce d'une dépendance se publie dans les
`overrides` de la dépendance, `figmaPath` passant par le calque de la pièce. La
pièce n'ouvre aucune entrée `composes`. Une pièce du composant exporté garde son
propre échantillon.

Le **relevé positionnel nu** suit la visibilité **effective** de l'instantané :
le calque et tous ses parents jusqu'à la racine du composant exporté doivent
être visibles, et non jusqu'à l'instance de dépendance, car un cadre optionnel
masqué au-dessus d'une dépendance ne montre rien de ce qu'elle contient. La
règle vise `ContractSample.text`, `SampleOverride.text` et `swaps`, et son
critère est « ce relevé rapporte ce qu'un calque porte sans rapporter la
condition qui le masque ».

Cela explique l'exception apparente d'`args` : le texte d'une TEXT property et
le composant d'un INSTANCE_SWAP sont bien affichés, mais le booléen qui les
masque voyage dans le même `args`, et la reconstruction n'a donc rien à retirer
pour être juste. Filtrer `args` publierait `false` pour une prop qui vaut
`true`. Restent donc publiés sous un calque masqué une valeur `false` d'`args`,
un `override.visible` et l'entrée de la dépendance : ces valeurs décrivent
l'état masqué que la reconstruction doit conserver.

La perte est assumée et se lit dans l'autre sens : un remplacement posé sous un
cadre que ce variant masque n'est pas publié par ce variant, et le variant qui
affiche ce cadre le publie. L'échantillon décrit un instantané, variant par
variant, pas la réunion de ce que la maquette pourrait montrer.

**La règle d'adressage.** On adresse par slot ce que ce contrat décrit, et par
nom de calque Figma ce qu'il ne décrit pas. Le nom de calque est la seule
identité que deux contrats partagent : celui de la dépendance publie
`figmaLayer` sur chacun de ses slots, qui sert de clé de jointure. D'où
l'asymétrie, `ContractSample` n'a pas d'`overrides`, `SampleInstance` n'a pas de
`text` : un contrat n'a de slots que dans son propre arbre, et ne surcharge que
dans celui d'une dépendance.

**La frontière avec la composition.** Le parent ne réexporte pas les internes
d'une dépendance, et ce que `overrides` publie n'en est pas :
`InstanceNode.overrides` répond « qu'est-ce que ce parent a changé ici », par
opposition à ce que le composant fournit, et un texte que le parent a saisi dans
une dépendance n'est écrit nulle part ailleurs. Deux champs seulement sont
retenus, `characters` et `visible` ; toute autre surcharge décrit du rendu et
signale plutôt un manque du contrat normatif de la dépendance. Un texte dont le
parent a retiré le style de texte reçoit donc une perte dans
`meta.diagnostics`, et le contrat ne porte pas sa typographie. Une surcharge de
peinture y est particulièrement trompeuse : remplacer une icône fait rapporter
par Figma les `fills` des `Vector` du nouveau tracé, et rien ne distingue ce
relevé d'une couleur posée à la main. `swaps` est le seul champ qui décrive ce
remplacement. Le contrat publie la couleur que le composant pose dans une dépendance,
en comparant sa liaison à celle du même calque dans le maître du composant placé
(voir Pièces internes).

**Ce que `overrides` ne peut pas voir : `swaps`.** Figma ne rapporte pas un
remplacement d'instance, `NodeChangeProperty` ne contenant pas `mainComponent`,
et la prop d'icône que les règles `@icons` fabriquent (`chessName`,
`iconLeftName`) n'a aucun porteur Figma, donc n'apparaît jamais dans
`componentProperties` ni dans `args`. `swaps` est l’unique propriétaire de cette
information et se lit en comparant l'instance à son composant maître, **position
par position**, la structure d'une instance étant isomorphe à celle de son
maître hors contenu libre d'un `SLOT`.

Cinq bornes le tiennent :

- la comparaison porte sur le composant **propriétaire**, non sur la variante :
  choisir une autre variante d'un même component set n'est pas un remplacement,
  et le contrat de la dépendance décrit déjà ce choix ;
- elle s'arrête sur une dépendance de la dépendance, dont l'échantillon est
  ailleurs ;
- elle s'arrête sous un calque déjà déclaré remplacé, dont plus aucune position
  ne correspond au maître ;
- un `SLOT` la coupe, son contenu pouvant différer librement entre le maître et
  l'instance. Cette borne est propre au positionnel : la résolution nominale
  d'une INSTANCE_SWAP, joindre `componentPropertyReferences` à une propriété
  déclarée, traverse un `SLOT`, sans quoi la clé quitterait `args` sans que
  `swaps` reprenne la main ;
- elle s'arrête sur un calque dont `args` répond déjà, voir « Quand la
  dépendance expose son remplacement » ci-dessous.

`masterPath` nomme les calques du maître, pas ceux de l'instance : Figma renomme
le calque qu'on remplace d'après son nouveau composant, si bien que le chemin lu
dans l'instance répéterait `component` et ne joindrait plus rien, alors que le
nom du maître est celui du calque que le contrat de la dépendance place au
`slot` de `icons.*` (son `figmaLayer`) dans la vue du variant posé, et non `icons.*.figmaName`, qui nomme le
glyphe affiché quand une INSTANCE_SWAP pilote l'icône. Les définitions par glyphe
d'un même calque partagent leur slot et comptent pour une seule icône. Ce nom
distinct, et non `figmaPath`, empêche le doute qui a coûté `figmaLayer`.

**Quand la dépendance expose son remplacement.** Tout ce qui précède décrit le
cas où Figma n'offre aucun porteur. Lorsque la dépendance déclare une
INSTANCE_SWAP sur ce calque, elle en a un, et son contrat en tire une prop :
`mergeIconRules` pose alors `runtimeProp` sur la prop native plutôt que d'en
fabriquer une seconde, « pour ne pas obliger le consommateur à choisir entre
deux sources de vérité ». Une instance de dépendance exposée a le même porteur : la prop `instance-swap` qu'elle remonte avec sa `source` (voir « Les icônes suivent leur propriétaire »). `args` répond donc, et `swaps` se tait, un même fait
n'a jamais deux propriétaires.

Encore faut-il qu'`args` réponde quelque chose de lisible. Pour une
INSTANCE_SWAP, `componentProperties` rend l'identifiant du node placé (« 1:1 »),
jamais son nom : publié tel quel, il donnait une clé publique à une valeur que
la règle 1 interdit. La valeur publiée est donc le nom du composant
propriétaire, résolu comme le fait déjà `propertyBindings.appliedValue` pour le
composant exporté, sans aucun aller-retour, le scan de composition connaissant
le maître de chaque instance rencontrée. Un remplacement qu'on ne sait pas
nommer est **omis** d'`args`, et `swaps` redevient alors le seul relevé : la
règle 2 interdit d'inventer, elle n'autorise pas à perdre.

**Ce qu'il ne demande jamais.** L'échantillon n'avertit de rien, ne dégrade
jamais `meta.coverage.portable`, et n'entre dans aucun relevé de tokens, un
texte de maquette en forme de référence n'est pas un token. Ce qu'il ne sait pas
lire, il l'omet. En contrepartie, `args` est publié comme un **sous-ensemble**,
et voici ce qu'il ne sait structurellement pas porter :

- une prop exposée dont la provenance est indécidable : calque introuvable ou
  masqué sans liaison, maître illisible, instance ambiguë d'un variant à l'autre ou composant
  remplacé sous l'instance exposée ;
- un échange d'instance d'une prop exposée que la dépendance fixe par `@fixed` et
  qu'une règle `@icons` désigne : `args` l'omet, alors que le contrat de la
  dépendance le publie ;
- un remplacement sans prop dans une pièce d'une dépendance : `swaps` s'arrête à
  la pièce ;
- une prop d'une dépendance dont l'owner n'a pas été indexé par le relevé de
  composition : `args` se tait plutôt que de répondre depuis une surface
  reconstruite à la volée ;
- une prop d'icône synthétique (`iconLeftName`), fabriquée par les règles `@icons`
  sans component property Figma derrière : aucune valeur ne peut entrer dans
  `args`, ce qui est précisément la raison d'être de `swaps` ;
- un remplacement dont le composant maître est illisible, qui se trouve sous un
  calque effectivement masqué, ou dans le contenu libre d'un `SLOT`, la
  maquette n'en donne aucune comparaison fiable ;
- une valeur en conflit entre deux calques d'un même variant, la clé est omise ;
- le second texte d'une feuille qui en porte plusieurs ;
- une dépendance sous un calque statiquement masqué, déjà absente de `composes`.

En cas de désaccord entre un échantillon et une donnée normative, **la normative
l'emporte** : l'échantillon décrit la maquette du jour de l'export.

**Le contenu d'une dépendance se lit en deux temps** : ses valeurs par défaut
dans son contrat, l'échantillon du variant que `args` désigne, et les écarts
dans `overrides`. C'est la mécanique de Figma elle-même, composant plus
surcharges, et elle évite de recopier le contenu d'une dépendance dans chaque
contrat qui l'emploie.

Une occurrence de pièce suit la même règle (15.0) : `samples[].pieces` ne garde que les écarts de l'occurrence contre l'échantillon de sa variante citée, un par renvoi, sans entrée vide.

**La reconstruction est un zipper récursif, pas une recherche globale.** Pour
chaque variant, le consommateur résout d'abord sa vue et son `sample`, applique
`args` et `text` à ce composant, puis rapproche chaque dépendance racine du slot
exact donné par `slotPath`. Dans une `SampleInstance`, les enfants de `composes`
se rapprochent des dépendances directes de leur propriétaire immédiat, dans
l'ordre, avec le couple `component` + `figmaLayer` ; deux occurrences homonymes
restent donc deux positions de la séquence. Le consommateur ouvre alors le
contrat de cette dépendance, choisit son variant depuis les valeurs connues de
`args`, applique son propre échantillon, puis superpose les `args`, `overrides`
et `swaps` du parent. Une valeur `false` est explicite ; une clé absente hérite
du défaut de la dépendance. La même opération continue jusqu'aux feuilles, sans
limite de profondeur arbitraire. Une adresse absente ou ambiguë fait omettre
l'atome indicatif concerné ; elle n'autorise ni une recherche par nom dans tout
l'arbre, ni la dégradation d'une donnée normative.

**Ce qu'il ne publie pas, faute d'apporter quoi que ce soit.** Les icônes du
composant exporté sont déjà dans `variantViews[].icons`, par vue exacte : leur
emplacement comme leur nom de calque. Celles d'une dépendance non plus, tant que
la maquette laisse celles que son contrat fournit : c'est son échantillon qui
les décrit, et une seconde copie pourrait contredire la première. `swaps` ne
publie donc que l'écart, le calque du maître et le composant que ce parent y a
mis à la place.

### Sortie

#### Fichier et exemple

`<IdentifiantCode>.contract.json` est téléchargé ou déposé par PR. Le champ
`name` conserve le nom Figma exact ; le fichier emploie son identifiant
PascalCase ASCII canonique (`Icon / Button` → `IconButton.contract.json`, `2e
bouton` → `Component2eBouton.contract.json`). Ce même identifiant nomme le
dossier, et le symbole que le code lui donne, sans faire du nom d'affichage un
identifiant de code. Ce que ce symbole est, une fonction, une classe, une
struct, appartient au repository ; le contrat ne nomme aucune stack. Le contrat
décrit une **API unifiée** : les props d'un composant interne exposé
appartiennent au composant et nomment leur `source`.

Exemple Button, sortie du moteur 15.2 sur une capture de Button, réduite à deux
variants sur 90 (deux états d'une couleur), à l'icône de gauche, à une des trois
pertes de `.Ring` et à trois rôles de `rendering`. `.sizeWrapperButton` porte
les tailles, les icônes et le libellé ; `.Ring` dessine l'anneau de focus.

```json
{
  "name": "Button",
  "meta": { "contractVersion": "15.2", "exportedAt": "…",
            "figma": { "fileName": "…", "nodeId": "3:122", "componentKey": "…" },
            "coverage": { "portable": "partial" },
            "diagnostics": [{ "code": "UCM_PORTABLE_PROJECTION_WARNING", "severity": "warning",
                              "message": "Layer « Property 1=Default », height : aucune variable associée. …",
                              "contractPath": "pieces.Ring.variants[0]" }] },
  "props": {
    "disabled": { "type": "boolean", "default": false },
    "color": { "type": "enum", "values": ["primary", "secondary"],
               "descriptions": { "primary": "Couleur principale — avec parcimonie, pour un CTA mis en avant." } },
    "variant": { "type": "enum", "values": ["contained", "outlined", "text"],
                 "descriptions": { "contained": "Action la plus importante d'une page (parcours, upload…).",
                                   "text": "Action secondaire dans un conteneur déjà bordé (card avec stroke)." } },
    "size": { "type": "enum", "values": ["medium", "large", "small"],
              "source": { "slotPath": ["sizewrapperbutton"], "prop": "size" },
              "descriptions": { "medium": "Taille par défaut, tous écrans." } },
    "label": { "type": "boolean", "default": true, "source": { "slotPath": ["sizewrapperbutton"], "prop": "label" } },
    "iconLeft": { "type": "boolean", "default": true, "source": { "slotPath": ["sizewrapperbutton"], "prop": "iconLeft" } },
    "iconLeftName": { "type": "icon", "policy": "modifiable", "visibilityProp": "iconLeft",
                      "source": { "slotPath": ["sizewrapperbutton"], "prop": "iconLeftName" } }
  },
  "figmaVariantLabels": {
    "axes": { "color": "Color", "variant": "Variant", "state": "State" },
    "values": { "color": { "primary": "Primary", "secondary": "Secondary" },
                "variant": { "contained": "Contained", "outlined": "Outlined", "text": "Text" },
                "state": { "default": "Default", "focus": "Focus" } }
  },
  "variants": [
    { "nodeId": "3:151", "values": { "color": "primary", "variant": "contained", "state": "default" },
      "view": "v1", "sample": "s1",
      "pieces": [
        { "slotPath": ["sizewrapperbutton"], "nodeId": "3:152", "variant": "3:428",
          "values": { "iconLeft": true, "label": true }, "view": "v3",
          "tokens": { "background": "{components.button.color.primary.contained.default.background}",
                      "foreground": "{components.button.color.primary.contained.default.foreground}" } }] },
    { "nodeId": "34:454", "values": { "color": "primary", "variant": "contained", "state": "focus" },
      "view": "v2", "sample": "s1",
      "pieces": [
        { "slotPath": ["ring"], "nodeId": "1140:1447", "variant": "1140:1426", "view": "v4",
          "strokes": { "ring": { "color": "{components.button.color.primary.contained.focus.ring}",
                                 "width": "{layout.stroke.ring-weight}", "align": "inside" } } },
        { "slotPath": ["sizewrapperbutton"], "nodeId": "34:455", "variant": "3:428",
          "values": { "iconLeft": true, "label": true }, "view": "v3",
          "tokens": { "background": "{components.button.color.primary.contained.focus.background}",
                      "foreground": "{components.button.color.primary.contained.focus.foreground}" } }] }
  ],
  "structure": { "view": "st1", "variantAxes": ["color", "variant", "state"] },
  "stateModel": {
    "axis": "state",
    "states": { "default": { "description": "Etat par défaut du composant" },
                "focus": { "selector": ":focus-visible",
                           "description": "Etat focus du composant lors de la sélection avec tab. …" } },
    "precedence": ["focus", "default"]
  },
  "intent": { "usage": "Action déclenchant une opération ; le choix des variantes dépend de l'importance et du contexte." },
  "variantViews": {
    "v1": { "structure": "st1" },
    "v2": { "structure": "st2" },
    "v3": { "structure": "st3", "typography": "ty1", "icons": "ic1", "paintPlacements": "pp1" },
    "v4": { "structure": "st6", "paintPlacements": "pp2" },
    "v5": { "structure": "st3", "typography": "ty1", "icons": "ic1" },
    "v6": { "structure": "st4", "typography": "ty1", "icons": "ic1" },
    "v7": { "structure": "st5", "typography": "ty1", "icons": "ic1" },
    "v8": { "structure": "st6" }
  },
  "viewStructures": {
    "st1": { "layout": "flex-row", "sizing": { "width": "fit-content", "height": "fit-content" },
             "justifyContent": "flex-start", "alignItems": "flex-start",
             "children": [{ "slot": "sizewrapperbutton", "figmaLayer": ".sizeWrapperButton", "piece": "SizeWrapperButton" }] },
    "st2": { "layout": "flex-row", "sizing": { "width": "fit-content", "height": "fit-content" },
             "justifyContent": "flex-start", "alignItems": "flex-start", "radius": "{layouts.radius.md}",
             "children": [
               { "slot": "ring", "position": "absolute", "constraints": { "horizontal": "stretch", "vertical": "stretch" },
                 "inset": { "top": "-4px", "bottom": "-4px", "left": "-4.5px", "right": "-4.5px" },
                 "figmaLayer": ".Ring", "piece": "Ring" },
               { "slot": "sizewrapperbutton", "figmaLayer": ".sizeWrapperButton", "piece": "SizeWrapperButton" }] },
    "st3": { "layout": "flex-row", "sizing": { "width": "fit-content", "height": "fit-content" },
             "justifyContent": "center", "alignItems": "center", "gap": "{components.button.size.medium.gap}",
             "padding": { "x": "{components.button.size.medium.padding-x}", "y": "{components.button.size.medium.padding-y}" },
             "radius": "{components.button.size.medium.radius}",
             "children": [
               { "slot": "icon", "figmaLayer": "arrow-left-long", "visibilityProp": "iconLeft", "optional": true,
                 "size": "{components.icons.sizes.sm}" },
               { "slot": "label", "figmaLayer": "Suivant", "visibilityProp": "label", "optional": true }] },
    "st4": { "…": "st3, avec les tokens components.button.size.large" },
    "st5": { "…": "st3, avec les tokens components.button.size.small" },
    "st6": { "sizing": { "width": "stretch", "height": "stretch" }, "radius": "{layout.radius.lg}" }
  },
  "viewTypographies": { "ty1": [{ "slotPath": ["label"], "style": "label.large", "alignContent": "center" }] },
  "viewIcons": { "ic1": { "arrowLeftLong": { "figmaName": "arrow-left-long", "slotPath": ["icon"] } } },
  "viewPaintPlacements": {
    "pp1": { "fills": { "background": [[]], "foreground": [["icon"], ["label"]] } },
    "pp2": { "strokes": { "ring": [[]] } }
  },
  "propertyBindingDefinitions": {
    "b1": { "prop": "iconLeft", "figmaPropName": "Icon-Left#1261:147", "target": "visible", "figmaPath": ["arrow-left-long"] },
    "b2": { "prop": "label", "figmaPropName": "Label#234:0", "target": "visible", "figmaPath": ["Suivant"] }
  },
  "samples": {
    "s1": { "args": { "iconLeft": true, "label": true } },
    "s2": { "args": { "iconLeft": true, "label": true },
            "text": [{ "slotPath": ["label"], "figmaLayer": "Suivant", "value": "Label" }] }
  },
  "rendering": {
    "roles": {
      "background": { "kind": "paint", "cssProperties": ["background-color"] },
      "foreground": { "kind": "paint", "cssProperties": ["color", "fill"] },
      "ring": { "kind": "stroke", "cssProperties": ["outline-color", "outline-width"], "fallback": "box-shadow" }
    }
  },
  "textStyles": {
    "label.large": { "figmaName": "Label/Large",
                     "tokens": { "fontFamily": "{primitives.fontfamily.base}",
                                 "fontSize": "{typography.label.large.fontsize}",
                                 "fontWeight": "{typography.label.large.fontweight}",
                                 "lineHeight": "{typography.label.large.lineheight}",
                                 "letterSpacing": "{typography.label.large.letterspacing}" } }
  },
  "pieces": {
    "SizeWrapperButton": {
      "name": ".sizeWrapperButton", "nodeId": "3:423",
      "props": {
        "size": { "type": "enum", "values": ["medium", "large", "small"] },
        "label": { "type": "boolean", "default": true },
        "iconLeft": { "type": "boolean", "default": true },
        "iconLeftName": { "type": "icon", "policy": "modifiable", "visibilityProp": "iconLeft" }
      },
      "figmaVariantLabels": { "axes": { "size": "Size" },
                              "values": { "size": { "medium": "Medium", "large": "Large", "small": "Small" } } },
      "variants": [
        { "nodeId": "3:428", "values": { "size": "medium" }, "view": "v5",
          "bindings": [{ "definition": "b1", "nodeId": "3:429" }, { "definition": "b2", "nodeId": "3:430" }], "sample": "s2" },
        { "nodeId": "3:424", "values": { "size": "large" }, "view": "v6",
          "bindings": [{ "definition": "b1", "nodeId": "3:425" }, { "definition": "b2", "nodeId": "3:426" }], "sample": "s2" },
        { "nodeId": "3:432", "values": { "size": "small" }, "view": "v7",
          "bindings": [{ "definition": "b1", "nodeId": "3:433" }, { "definition": "b2", "nodeId": "3:434" }], "sample": "s2" }
      ],
      "structure": { "view": "st3", "variantAxes": ["size"] },
      "icons": { "arrowLeftLong": { "policy": "modifiable", "figmaName": "arrow-left-long", "slot": "icon",
                                    "size": "{components.icons.sizes.sm}", "visibilityProp": "iconLeft",
                                    "runtimeProp": "iconLeftName" } }
    },
    "Ring": {
      "name": ".Ring", "nodeId": "1140:1427",
      "props": { "property1": { "type": "enum", "values": ["default"] } },
      "figmaVariantLabels": { "axes": { "property1": "Property 1" }, "values": { "property1": { "default": "Default" } } },
      "variants": [{ "nodeId": "1140:1426", "values": { "property1": "default" }, "view": "v8" }],
      "structure": { "view": "st6", "variantAxes": ["property1"] }
    }
  }
}
```

Le variant `3:151` de Button pose `.sizeWrapperButton` en taille medium : son
renvoi cite la variante `3:428` et la vue `v3`, qui ajoute à la structure de
cette variante les couleurs de Button par `pp1`. Les variantes de
`.sizeWrapperButton` n'ont aucune couleur propre ; leurs fonds gris du maître
sont d'aperçu. Le développeur qui rend Button en `size=large` prend la vue `v6`
de la variante `3:424` ([résolution](#résolution)) et y applique les couleurs du
renvoi.

**Une dimension géométrique se lit dans la vue exacte de chaque variante.**
Chaque vue porte son `gap`, son `padding` et son `radius`, même quand un autre
axe que la taille les fait varier. Le contrat n'a pas de `structure.sizes`.
Ce que le moteur en déduit pour ses propres avertissements est [de son
ressort](../../packages/plugin-exporter/SPEC.md#ce-que-lexport-écrit).

La typographie suit la même discipline d'adresse unique : rien n'en est écrit
dans `structure`. Le catalogue `textStyles` porte les styles, et
`variantViews[].typography` dit lequel s'applique où.

#### Composition et dépendances

`composes` liste les composants unifiés que celui-ci embarque, vide pour un
composant simple. Une instance ainsi déclarée n'est pas parcourue : ses calques,
ses tokens et ses props appartiennent à son propre contrat. Le slot
correspondant de `children` la nomme par `composes`, sans relever ni sa taille
ni sa typographie. Tout `COMPONENT_SET` et tout `COMPONENT` standalone
sélectionné est exportable, même sans règles. Cette capacité ne le transforme
pas automatiquement en dépendance. Le préfixe `.` ou `_` du composant
désigne une pièce interne, même si un conteneur de règles le nomme. Sans
préfixe, une instance de `.componentRules` qui écrit ce nom déclare une
dépendance. Sans préfixe ni règles, l'instance est un détail décrit à plat.
Ses propriétés offrant un choix produisent une perte de portabilité. Un axe
à une seule valeur reste déclaré sans exiger de règles.

`sorteDeLImbrique` (`packages/kit/src/referentiel/composition.ts`) porte ce
classement commun au socle et à Architect. Les dimensions liées et
l'exposition ne changent pas la sorte. Un variant prend le nom de son set.
Le marqueur de dépendance ne compte que posé sur la page du maître qu'il
documente. Une dépendance venue d'une bibliothèque n'est jamais reconnue
([spec](../../packages/plugin-exporter/SPEC.md#7-intention-et-documentation-des-props)).

Une pièce interne se décrit par son entrée et ses renvois, section « Pièces
internes ».

##### Cadre de dépendance

**Un cadre qui enveloppe une ou plusieurs dépendances.** Le slot peut être
l'instance, ou l'envelopper : une Alert range son bouton dans un calque « Action
» dont l'auto-layout le centre et remplit la hauteur. Ce cadre appartient à ce
contrat-ci, pas au Button, et se décrit donc comme n'importe quel conteneur :
son `layout`, son `justifyContent`, son `alignItems`, sa dimension figée, puis
la dépendance dans `children`. Seul le calque qui est l'instance porte
`composes`.

Leur nombre ne change pas la règle : un cadre qui range trois liens publie trois
enfants, chacun avec son emplacement et son `composes`. Le contrat ne saurait
sinon ni où ils vont, ni combien il en faut.

Un cadre sans auto-layout linéaire avertit au lieu de laisser deviner sa
disposition.

Un cadre à un seul enfant ne publie pas de `gap` : il n'espace rien, et réclamer
une variable pour lui enverrait le designer relier une valeur qui ne se voit
pas.

Une dépendance garde sa `visibilityProp` sur son instance. Le cadre publie
seulement sa propre liaison de visibilité, même avec une seule dépendance.

```json
{ "slot": "action", "alignSelf": "stretch", "figmaLayer": "Action",
  "layout": "flex-row", "justifyContent": "center", "alignItems": "center",
  "children": [
    { "slot": "button", "figmaLayer": "Button", "composes": "Button",
      "visibilityProp": "action", "optional": true }
  ] }
```

Ce que le cadre range à côté de ses dépendances lui appartient tout autant : un
tag, un texte, un dessin y sont des calques de ce contrat-ci, décrits par la
règle commune, avec leur slot, leur typographie et leur visibilité. Ne publier
que les branches de dépendance les ferait disparaître alors que leurs couleurs
entrent dans `variants[].tokens` : le contrat annoncerait des couleurs qu'aucun
calque publié ne porte.

Un cadre dont aucune branche exportable ne mène à une dépendance fait exception
: ses instances sont rangées sous un calque masqué, le contrat se replie sur le
seul nom du composant et n'ouvre aucun `children`. Les chemins de la typographie
des vues suivent cette même réponse, sinon ils viseraient des slots que
`structure.children` ne contient pas.

Le relevé couvre toute la matrice. Chaque
`variantViews[variants[].view].composes` se dérive de son arbre exact et en
garde l'ordre et la cardinalité. Le champ global `composes` en est l'union
ordonnée à cardinalité maximale : une dépendance conditionnelle n'est jamais
perdue parce qu'elle manque au variant de référence. Ces champs se dérivent du
contrat terminé. La séquence se lit sur chaque arbre, et non dans l'ordre où
l'extraction a rangé ses trouvailles : celui-ci dépend de l'ordonnancement des
lectures asynchrones, et deux cadres frères pourraient se doubler sans qu'aucun
design ait changé. Le scan dit ce que Figma contient ; seul `structure.children`
dit où le développeur doit rendre quoi.

Une dépendance qu'aucun arbre exact n'a su situer, par exemple rangée sous un
calque masqué, sort donc des deux champs à la fois, jamais d'un seul, et un
warning la nomme. Le consommateur comptant les occurrences de `composes` pour
vérifier la parité du code, un composant qui disparaît ainsi du contrat rendra
sa parité rouge tant que le code continuera de le rendre : c'est le diagnostic
voulu, le contrat ne le demandant plus.

Si la composition varie dans la matrice, rien n'est signalé et rien n'est perdu
: `structure` reste la projection de référence, les vues cataloguées portent les
dépendances exactes de chaque combinaison, et le `composes` global garantit que
le graphe n'oublie aucune cible conditionnelle.

`figmaLayer` y nomme le calque de **l'instance**, jamais le cadre qui
l'enveloppe : ce calque est celui qu'on retrouve dans Figma.

```json
"composes": [
  { "component": "Button", "figmaLayer": "Button", "visibilityProp": "action" }
]
```

#### Métadonnées

`meta` porte la version du schéma (`contractVersion`), la date d’export (`exportedAt`, en ISO 8601), la
couverture portable, les diagnostics et la traçabilité Figma : nom du fichier,
id du nœud, clé du composant et URL lorsqu’elles sont disponibles. `meta.figma.componentKey` est la clé que Figma donne au composant. Un composant local la porte avant sa publication dans une library, donc sa présence ne prouve pas la publication. Le champ est absent quand Figma ne la donne pas.

`diagnostics` documente l’export, pas le composant. Chaque entrée porte un
`code`, `severity`, qui vaut toujours `warning`, et `message`, le constat en français adressé au designer, seul champ à afficher tel quel. Le
champ est absent quand l’export n’a rien à signaler. Une perte portable rend
`coverage.portable` partiel ; une note ou un avertissement sans perte portable
ne le dégrade pas.

Le contrat 15.0 y range les pertes de l'hôte, de chaque pièce posée (toutes ses variantes, posées ou non) et de chaque occurrence. Un constat de l'hôte qui ne vise que des calques d'une pièce n'est pas à l'hôte : la pièce le publie. Une perte de maître porte `pieces.<P>.variants[<rang>]` (`variants[<rang>]` pour l'hôte). Quand la même perte touche au moins deux variantes d'un propriétaire, exactement celles dont la vue contient l'adresse du calque, elle se publie une fois, à `variants` ou `pieces.<P>.variants`, avec `slotPath` (l'adresse, `[]` pour la racine), `figma.property` quand une propriété de l'API la nomme, et un message qui finit par « Dans N variantes. » ; le lecteur retrouve la liste des variantes en gardant, dans l'ordre du tableau, celles dont la structure contient `slotPath`. Une perte qui dépend de la valeur (la largeur d'un contour liée dans quelques variantes seulement) reste une perte par variante. Une occurrence reçoit une perte à son renvoi (`variants[2].pieces[0]`) seulement quand sa valeur diffère de la variante citée : un `SLOT` de pièce rempli, un mode de variables forcé qui change un rendu (`explicitVariableModes`), une largeur de contour changée (`strokeWeight`), une surcharge de couleur sans variable dans une dépendance, un échange qui ne se nomme pas (il manque alors à `values`, et la perte l'excuse). Un échange exposé dont une valeur préférée désigne une pièce reçoit une perte à sa propriété. Les réglages de contour et de coin que le contrat ne porte pas (`strokeCap`, `strokeJoin`, `strokeMiterLimit`, `dashPattern`, `variableWidthStrokeProperties`, `complexStrokeProperties`, `cornerSmoothing`) reçoivent une perte qui nomme la propriété dans `figma.property`, quand leur valeur s'écarte de celle que Figma rend sans réglage et, pour les réglages de trait, quand un contour est visible ; la 14.0 n'en dit aucune. Cinq autres propriétés que le contrat ne porte pas reçoivent une perte 15.0, sans perte 14.0, quand leur valeur n'est pas neutre : `relativeTransform` pour un miroir ou une inclinaison (une rotation ou l'identité n'en reçoit aucune), `scaleFactor` pour un facteur différent de 1 (celui d'une occurrence de pièce se dit à son renvoi, quand elle diffère de la variante citée), `constraints` pour la contrainte « Scale » d'un calque que ses contraintes placent, `vectorPaths` pour un texte posé sur un tracé (`TEXT_PATH`) et `transformModifiers` pour un groupe de transformation (`TRANSFORM_GROUP`). Une largeur de contour non liée reçoit une perte `strokeWeight` et ne publie aucune largeur ; un côté lié se publie. Une ombre dont la couleur n'est pas liée reçoit une seule perte par style, au chemin `effectStyles.<clé>.effects[<rang>].color` avec `figma.property` valant `effects`, que la variante qui l'emploie soit posée ou non. Un effet masqué n'entre pas dans le style et ne reçoit aucune perte. Les deux pertes d'état ont leur code : `UCM_PIECE_SELECTION_NON_UNIQUE` et `UCM_PIECE_APPARIEMENT_AMBIGU`, au renvoi. Le rôle contradictoire d'une couleur d'aperçu ne se publie pas. Toute perte rend `coverage.portable` partiel.

Une entrée de `diagnostics` porte aussi `contractPath`, le champ du contrat que le constat vise ; il est absent pour un constat qui porte sur l'export plutôt que sur une valeur publiée. Elle porte `figma` quand un nœud précis a été relevé, avec `nodeId`, `nodeName`, `variantName` et `property`, chacun facultatif. `figma` est absent pour un constat qui vise le composant entier : le consommateur n'a alors que `meta.figma` pour fabriquer un lien vers la maquette.

**`meta.figma.url` est optionnel, et son absence est un état normal.** Les
contrats produits aujourd’hui ne le portent pas, la raison tient au mode de
distribution du plugin, décrit [dans la spécification du
moteur](../../packages/plugin-exporter/SPEC.md#métadonnées). Ce qu’un lecteur doit en
retenir tient en une règle : **accepter les deux formes.** Des contrats
antérieurs portent l’URL, les contrats courants ne la portent pas, et cet écart
n’a jamais incrémenté `contractVersion` : un champ qui passe de « presque
toujours là » à « jamais là » sans changer de type ne change pas la forme du
contrat. Un lecteur qui traiterait l’absence d’`url` comme une anomalie
refuserait tout export récent.

La traçabilité repose donc sur `meta.figma.nodeId` et `meta.figma.fileName`, que
le contrat porte toujours.

---

## Partie 2 — Export tokens

**But** : exporter les variables locales en `tokens.json` DTCG, chaîne
d'alias préservée sur tous les tiers et tous les types, **modes de Brand Tokens
inclus**. Les couleurs, les dimensions, les familles, les durées et les courbes
suivent le module de format DTCG `2025.10`. Style Dictionary 5 lit ces valeurs
avec ses transforms standard, la durée exceptée : son groupe `css` n'en porte
aucun, et le consommateur enregistre le sien. Il ne lit pas les styles de
dégradé du groupe `styles` : il écrit `[object Object]` à leur place, et le
consommateur enregistre un transform ou lit la feuille de `ucm tokens css`.
Style Dictionary 4 ne lit aucune
de ces formes : il écrit `[object Object]` à la place, sans faire échouer le
build.

Une variable `EASING` dont aucune courbe cubique ne décrit la valeur est la
seule que l'export laisse dehors, avec celles qu'une collision de nom écarte.

**La racine porte la version du format de tokens.** La racine est l'objet JSON
de premier niveau. Elle reçoit `$extensions`, écrit une fois et avant les
groupes, puis les groupes de tokens :

```json
{
  "$extensions": { "com.ucm.formatVersion": 4 },
  "primitives": { "terracota": { "600": { "$value": { "colorSpace": "srgb", "components": [0.7568627450980392, 0.26666666666666666, 0.054901960784313725], "alpha": 1 }, "$type": "color" } } }
}
```

La valeur est un entier positif, et la version courante est `4`. Un groupe ne
porte jamais cette marque, et une propriété homonyme sous un groupe ne compte
pas. Un fichier sans marque est dans la **forme d'origine**, celle que le plugin
publiait avant la version `1` : couleur en hexadécimal `#rrggbb` ou
`#rrggbbaa`, dimension en chaîne `"8px"`, graisse stockée en `STRING` laissée
en `"$type": "string"`. La version `1` publie les couleurs et les dimensions
dans la forme du module, et laisse en `string` les familles, les durées et les
easings. Ce que le kit fait de chaque valeur de la marque, et qui corrige un
refus, est dans
[COMPATIBILITE.md](./COMPATIBILITE.md#la-version-du-format-de-tokens).

La version `4` ajoute les styles locaux sous le groupe réservé `styles`, avec
les branches `typography`, `shadow` et `gradient`. Les dossiers du nom Figma
deviennent des groupes normalisés dans leur branche. Une collection publiée
dont le préfixe normalisé vaut `styles` ou commence par `styles.` bloque la
publication. `stylesheet` et `theme.styles` restent admis. Cette réserve ne
change pas la lecture des collections des versions `1` à `3`.

| Style | `$type` | `$value` |
|---|---|---|
| Texte | `typography` | objet avec `fontFamily`, `fontSize`, `fontWeight`, `lineHeight`, `letterSpacing` |
| Ombre | `shadow` | tableau ordonné d'objets avec `color`, `offsetX`, `offsetY`, `blur`, `spread`, `inset` |
| Dégradé | `gradient` | tableau ordonné d'arrêts avec `color` et `position` |

Une typographie porte une famille de police, une taille en dimension px, une
graisse numérique, un interligne en rapport et un espacement des lettres en
dimension px. L'interligne Figma en px est divisé par la taille. L'interligne
en pourcentage est divisé par 100. L'espacement des lettres en pourcentage
devient la taille multipliée par ce pourcentage, divisé par 100.

Une ombre conserve l'ordre des effets Figma. Ses décalages, son flou et son
étalement sont des dimensions en px. `inset` vaut `true` pour une ombre interne
et `false` pour une ombre portée. Un arrêt de dégradé porte une couleur et une
position entre 0 et 1. Chaque champ composé peut citer un token par une
référence entre accolades.

Une valeur de style sans liaison à une variable est en dur. Une valeur
neutre suit D6 selon les [champs des styles du kit](../../packages/kit/invariants/referentiel.md#champs-des-styles),
avant conversion en CSS. Une valeur en dur se publie avec un constat en
structure libre et bloque la publication en structure UCM. Un champ requis
absent ou illisible bloque le style.

La feuille conserve les réglages sans champ DTCG dans
`$extensions["com.ucm.figmaStyle"]`, seulement s'ils diffèrent du défaut Figma.
Les clés gardent les noms Figma. `textCase`, `textDecoration`,
`paragraphSpacing`, `paragraphIndent` et `leadingTrim` conservent leur
valeur. `lineHeight` conserve `{ "unit": "PIXELS", "value": 24 }` quand le
rapport provient de pixels. `letterSpacing` conserve son unité `PERCENT` ou
`PIXELS` et sa valeur avant conversion. `fontStyle` conserve le style de
police, ou sa référence quand `fontWeight` reçoit une graisse convertie depuis
la valeur finale. Quand `fontWeight` cite une variable de graisse, `fontStyle`
garde le nom d'un style italique ou d'une chasse, que la variable ne porte pas,
même quand cette variable est écartée de la publication. Quand `fontWeight` et
`fontStyle` sont reliés à deux variables, `fontStyle` cite la seconde. Une typographie cite la variable dans `fontWeight`
seulement si son token est publié en `number`. Sinon, elle porte le poids
numérique donné par la table du kit. `gradientType` et `gradientTransform`
conservent le type et la matrice Figma du dégradé.

Un interligne `AUTO` bloque le style, car DTCG ne le représente pas. Un effet
de flou de calque ou d'arrière-plan bloque le style pour la même raison, comme
une ombre hors du mode de fusion « Normal » ou visible derrière les zones
transparentes, et un dégradé hors du mode de fusion « Normal ». Un effet ou une peinture masqué ne se publie pas et n'avertit
pas. Un
nom de graisse inconnu de la table du kit bloque la typographie. Les mots
italiques et les mots de chasse (« Condensed », « Expanded ») ne changent pas
la graisse : « Condensed Bold » donne 700, « Condensed » seul reste inconnu.
`fontStyle` garde alors le nom du style, d'où le consommateur lit la chasse
(`chasseDuStyle` du kit). Une variable de graisse dont une valeur nomme un
italique ou une chasse reste une `string`. Une valeur
finale qui change entre les modes d'une collection exclue bloque le style si
la résolution de son alias perd cette différence.

**1. Forme des valeurs.** Le `$type` et la forme de `$value` suivent le type de
la variable Figma :

| Variable Figma | `$type` | `$value` littéral |
|---|---|---|
| `COLOR` | `color` | `{ "colorSpace": "srgb", "components": [1, 0, 0], "alpha": 1 }` |
| `FLOAT` qui mesure une longueur | `dimension` | `{ "value": 8, "unit": "px" }` |
| `FLOAT` sans unité | `number` | `600` |
| `STRING` dont chaque valeur est un nom de graisse connu | `number` | `600` |
| `STRING` dont la composante d'alias est prouvée famille | `fontFamily` | `"Open Sans"` |
| autre `STRING` | `string` | `"Condensed"` |
| `BOOLEAN` | `boolean` | `true` |
| `TIMING` | `duration` | `{ "value": 0.2, "unit": "s" }` |
| `EASING` exprimable | `cubicBezier` | `[0, 0, 0.58, 1]` |

- **Couleur.** `colorSpace` vaut `srgb` ou `display-p3`, d'après le profil
  colorimétrique du document Figma. Un document sans profil est exporté en
  `srgb`, et l'export en avertit le designer. `components` porte les trois
  canaux rouge, vert et bleu, entre 0 et 1, avec la précision que Figma
  fournit : l'export n'arrondit rien. `alpha` est toujours écrit, `1`
  compris. Aucun repli `hex` n'est publié.

  Une couleur composée de Figma, `{ color, opacity }`, s'écrit en couleur
  finale. La couleur est un alias ou une couleur brute, l'opacité un alias vers
  une variable FLOAT ou un nombre de 0 à 100, et l'un des deux au moins est un
  alias (un gris à 70 %, une couleur brute à l'opacité d'une variable).
  `$value`, comme chaque valeur de `com.ucm.modes`, porte la forme ci-dessus, et
  son `alpha` est celui de la couleur littérale où la chaîne aboutit, multiplié
  par l'opacité de chaque couleur composée rencontrée, ramenée dans [0, 1]. Un
  lecteur qui ignore l'extension lit donc la bonne couleur. La feuille garde
  les références dans `$extensions["com.ucm.aliasOpacity"]` : un objet par nom
  de mode normalisé, écrit aussi pour une collection à un seul mode et seulement
  pour les modes dont la valeur est une couleur composée,
  `{ "reference": "{chemin.cible}", "opacity": 0.7, "opacityReference": "{chemin.opacite}" }`.
  `reference` n'existe que si la couleur est un alias, et `opacityReference`
  que si l'opacité en est un ; chacune vaut `null` quand sa chaîne échoue
  (cible supprimée ou illisible, cycle, variable que le moteur écarte). Un
  export filtré les omet à la place quand la chaîne ne rencontre aucune variable
  publiée (point 2, « Résolution D2 »). `opacity` est toujours écrite, en
  fraction : celle de la couleur composée seule, résolue quand l'opacité est
  liée, et `null` si sa chaîne échoue. Sous D2, quand `opacityReference` est
  omis, `opacity` porte le produit des opacités traversées entre la feuille et
  la première variable publiée côté couleur, ou de toute la chaîne quand
  `reference` est omis. La clé vient après les autres clés de `$extensions`. Chaque
  maillon de la chaîne, couleur ou opacité, se lit dans le mode de sa
  collection qui porte le même nom normalisé que le mode décrit, sinon dans son
  mode par défaut. Une cible supprimée ou illisible, une variable que le moteur
  écarte et un cycle, côté couleur comme côté opacité, donnent `$value: null`,
  comme un alias vers une variable absente.
  Une surcharge d'extension qui est une couleur composée s'écrit en couleur
  finale, sans entrée d'extension.
- **Dimension.** L'unité est toujours `px`. Zéro, une fraction et une valeur
  négative gardent leur nombre tel quel.
- **Opacité.** Une variable d'opacité porte `$type: "number"` et une fraction de 0 à 1 en version 3. La valeur Figma de 70 s'écrit `0.7`, dans `$value`, les modes et les surcharges. Les alias gardent leurs références. Dans les versions 1 et 2 et la forme d'origine, la valeur d'une variable citée par `opacityReference` est un pourcentage à diviser par 100. En version 3, elle se lit directement. Le champ `opacity` de `com.ucm.aliasOpacity` reste une fraction dans toutes ces versions. La CLI écrit une feuille `number` telle quelle, car son type ne prouve aucune unité.
- **Graisse.** Un nom de graisse connu est un nom que la table
  `poidsDeGraisse` de `@ucm-kit/core/format` traduit en poids : `Regular`
  donne `400`, `SemiBold` `600`. Une `STRING` rangée sous un segment
  `fontweight` ou `font-weight` devient `number` quand chacun de ses modes
  porte un tel nom ou un alias vers une graisse déjà `number`. Chaque
  valeur littérale est alors publiée en poids. Un nom libre et la chaîne
  `"700"`, qui n'est pas un nom, restent en `string`, valeur inchangée. La
  règle complète, alias compris, est dans la
  [spécification du moteur](../../packages/plugin-exporter/SPEC.md#partie-2--export-tokens).
- **Famille.** Une `STRING` devient `fontFamily` quand sa composante d'alias
  porte une preuve d'usage et aucun conflit : un text style local relie l'un de
  ses membres par son champ `fontFamily`, ou un membre n'offre que le scope
  `FONT_FAMILY`. Le nom du token ne décide jamais. La valeur publiée est le nom
  de la famille tel que Figma le donne, sans guillemets ni repli. La règle
  complète est dans la
  [spécification du moteur](../../packages/plugin-exporter/SPEC.md#partie-2--export-tokens).
- **Durée.** Figma compte une `TIMING` en secondes, et l'unité publiée est `s`.
  Le nombre est recopié sans conversion ni arrondi, bruit flottant compris :
  deux exports du même fichier restent identiques à l'octet. Le module admet
  aussi `ms`, que cet export n'écrit pas.
- **Courbe.** Une `EASING` devient `[x1, y1, x2, y2]` dès que l'API joint ses
  quatre points, recopiés sans arrondi. `CUSTOM_CUBIC_BEZIER` les porte, et
  Figma joint aussi ceux de certains préréglages, dont « Ease in and out
  back ». `LINEAR` donne `[0, 0, 1, 1]`. Le module borne les abscisses à
  `[0, 1]` et laisse les ordonnées libres : une courbe à dépassement est
  publiée telle quelle. Un ressort, un `HOLD` et un préréglage sans points
  joints ne décrivent aucune courbe cubique que l'API expose. L'export écarte alors la variable
  entière du fichier et nomme au designer le mode fautif.

Le fichier reste un dialecte de `2025.10` sur trois sortes de feuilles :
`"$type": "boolean"` et `"$type": "string"`, que le module ne définit pas ; et
`"$value": null`, écrit quand un alias vise une variable que le fichier ne
publie pas. Les modes rangés sous `$extensions["com.ucm.modes"]`, l'axe d'une
feuille et la déclaration des axes ne sont pas un écart : `$extensions` est un
membre prévu par le module et le namespace appartient au projet. Le module de résolution `2025.10` décrit une autre façon
d'exprimer un contexte, qui reste une évolution possible.

**2. Résolution des alias (tous types)**, `valuesByMode[modeId]` = valeur
directe **ou** `{ type: "VARIABLE_ALIAS", id }`. Si alias → écrire une
**référence DTCG** `"{cible}"`, jamais la valeur finale. Vaut pour COLOR comme
FLOAT : `sizes.fontsize.base` sort `"{sizes.spacing.8}"`, pas
`{ "value": 8, "unit": "px" }`. Les feuilles (Primitives, Spacing) portent la
valeur directe. Deux exceptions. Une couleur composée (un alias avec une
opacité) s'écrit en couleur finale (point 1, puce Couleur). Un alias vers une
variable que le choix exclut ou qu'une library décochée porte s'écrit en
référence vers la première variable publiée de sa chaîne, sinon en valeur
finale (résolution D2, ci-dessous). Cette seconde exception vaut aussi pour un
export complet : un alias vers une library décochée donnait `null` et donne la
valeur de la variable de la library.

**Résolution D2.** Elle s'applique aux variables que le choix exclut (collection,
mode, dossier, rangée d'extension) et aux libraries décochées. Une feuille dont
l'alias vise l'une d'elles suit la chaîne jusqu'à la première variable publiée
et la cite. Une chaîne qui n'en rencontre aucune s'écrit en valeur finale, de
la forme du `$type` de la feuille. La chaîne traverse toute variable lue, locale
ou de library. Dans une collection exclue à plusieurs modes, elle prend le mode
de même nom normalisé que celui de la feuille, sinon le mode par défaut, et
garde le nom du mode de la feuille pour la suite. Quand la variable citée
appartient à une collection publiée dont le mode de la feuille est écarté, la
feuille porte la valeur finale de ce mode. Quand un maillon exclu applique une
opacité, citer la variable publiée qui le suit perdrait ce facteur : la feuille
devient une couleur composée, avec la couleur finale dans `$value` et
`com.ucm.aliasOpacity` (point 1). Une collection exclue à plusieurs modes, citée
depuis une collection qui n'a pas ces modes, perd les valeurs de ses autres
modes : l'export le dit en point bloquant, qui nomme chaque variable publiée
touchée et la collection exclue.

**Limite de D2.** Elle ne couvre pas une variable que le moteur écarte lui-même :
collision de chemin, `EASING` sans courbe cubique, variable sans collection.
Un alias vers elle garde `$value: null` et son constat, comme dans un export
complet.

**3. Modes et axes.** Une collection à plusieurs modes, comme **Brand Tokens**
dont chaque mode est une marque, n'est jamais ignorée. `$value` porte la valeur
du mode par défaut, et `$extensions["com.ucm.modes"]` porte chaque mode sous son
nom normalisé (`{ nom-du-mode: valeur }`). Chaque valeur de mode a la forme que
le `$type` de sa feuille donne à `$value` : objet de couleur, objet de
dimension, poids ou référence. Une collection à un seul mode ne publie que
`$value`, sauf quand elle est un axe.

**La racine déclare les axes.** Une collection à plusieurs modes est un axe,
comme une collection à un seul mode que des collections étendues surchargent.
`$extensions["com.ucm.axes"]` suit la marque de version, et s'écrit dès qu'une
feuille porte `com.ucm.modes` :

```json
"$extensions": {
  "com.ucm.formatVersion": 3,
  "com.ucm.axes": { "brand-tokens": { "modes": ["marque1", "marque-2"], "default": "marque1" } }
}
```

- La clé d'un axe est le préfixe que sa collection donne aux chemins de ses
  tokens.
- `modes` suit l'ordre des modes de la collection, et `default` nomme son mode
  par défaut. Un lecteur ne déduit jamais le défaut de l'ordre.
- Une feuille d'un axe nomme cet axe dans `$extensions["com.ucm.axis"]`. Le
  premier segment de son chemin ne le désigne pas : une variable dont le nom
  répète le préfixe de sa collection ne le reçoit pas deux fois, et la
  collection `Color/Brand` a pour préfixe `color.brand`.
- Un axe que l'export écarte laisse `com.ucm.modes` sur ses feuilles, sans
  `com.ucm.axis`, et `com.ucm.axes` vaut `{}` quand l'export les écarte tous.
  Le designer en reçoit la cause : préfixe vide ou partagé par deux collections
  à modes, mode sans nom ou en collision, mode par défaut introuvable.
- Dans chaque mode et chaque surcharge d'extension, un alias vise une feuille du
  même `$type`. L'export nomme au designer la variable qui s'en écarte, sans
  écarter l'axe ; le contrôle typographique du kit et `ucm tokens css` refusent
  ce fichier.

**Collections étendues, à titre expérimental.** Une collection étendue de
Figma, réservée au plan Enterprise, surcharge une partie des valeurs de sa
collection parente. Sa lecture est prouvée sur une simulation de l'API, et pas
encore sur un fichier réel. L'axe déclare ses extensions et la parente de
chacune, `base` désignant la collection elle-même :

```json
"com.ucm.axes": { "color": { "modes": ["light", "dark"], "default": "light", "extensions": { "marque-b": { "parent": "base" }, "sous-marque": { "parent": "marque-b" } } } }
```

Une feuille surchargée garde dans `com.ucm.modes` les valeurs de la collection,
et porte ses surcharges dans `$extensions["com.ucm.extensions"]`, où seuls les
couples d'extension et de mode surchargés sont écrits :
`{ "marque-b": { "dark": "{palette.bleu-nuit}" } }`. Dans l'extension `e` et le
mode `m`, sa valeur est la première surcharge trouvée en remontant `e` et ses
parentes jusqu'à `base`, puis `com.ucm.modes[m]`. Elle reste un alias quand la
surcharge en est un. Un nom d'extension tient en un segment. Son nom CSS, que
`tokenCssVariable` en tire, n'est ni vide, ni `base`, ni celui d'une autre
extension du même axe : une variable CSS intermédiaire le porte. Les extensions
d'un axe forment dans la feuille CSS l'axe `<axe>-extensions`, et aucun axe du
fichier ne donne ce nom CSS. L'extension locale d'une collection de bibliothèque
n'est pas publiée, et l'export le dit au designer.

Un lecteur juge les cycles d'alias par contexte : un cycle ne compte que si un
même contexte réalise toutes ses arêtes. Au-delà de 10 000 cycles énumérés, la
vérification s'arrête et refuse de conclure.

Les axes qu'un composant touche comptent ceux de ses dépendances, de façon transitive. Pour un contrat 15.0, ces dépendances sont l'union des `composes` de l'hôte et de ses entrées de `pieces`, une dépendance posée à plusieurs endroits ne comptant qu'une fois ; `axesDuContrat` le lit par `composesDesPieces`, comme le graphe des contrats.

`TOKENS_FORMAT_VERSION` ne monte pas pour ces deux extensions : aucune forme de
valeur ne change, et un lecteur de valeurs ignore `$extensions`. Un fichier dont
des feuilles portent des modes sans que la racine déclare d'axe vient d'un
export antérieur, que `ucm tokens css` refuse en demandant un réexport.

**Un export fait avec un choix.** Il écrit la sélection à la racine, après
`com.ucm.axes` : `$extensions["com.ucm.selection"]`, même quand tout est coché.
Un export sans choix ne l'écrit pas.

```json
"com.ucm.selection": {
  "collections": [
    { "prefixe": "color", "ids": ["a1b2c3"], "exportee": true,
      "dossiers": ["internal"], "modes": ["print"], "extensions": ["marque-b"] }
  ],
  "libraries": [
    { "prefixe": "core", "key": "d4e5f6", "exportee": false }
  ],
  "styles": [
    { "sorte": "typography", "exportee": true, "dossiers": ["print", ""] },
    { "sorte": "shadow", "exportee": false }
  ]
}
```

- `collections` liste chaque collection locale, exportée ou non, et `libraries`
  chaque collection de library citée par une valeur lue. `prefixe` est celui que
  la collection donne aux chemins de ses tokens, sans être la racine d'un chemin
  quand le nom a plusieurs segments (`Color/Brand` donne `color.brand`).
- `ids` garde les `key` Figma de la collection, au plus dix, la plus ancienne
  sortant d'abord. Une copie du fichier garde les `id` de l'original mais pas
  les `key` du fichier principal : un second poste retrouve donc l'entrée par
  l'une de ses `key` déjà vues.
- `dossiers`, `modes` et `extensions` listent les éléments exclus de la
  collection, absents quand la liste est vide. Un dossier s'écrit en chemin
  normalisé relatif à la collection, de toute profondeur. Le mode par défaut ne
  s'exclut jamais. Une rangée d'extension dont la parente est exclue l'est
  aussi.
- `exportee: false` sur une collection exclut tout ce qu'elle contient. Sur une
  library, il n'écrit aucune de ses variables : leurs valeurs servent seulement
  aux alias qui les visent (D2).
- Chaque liste est triée par préfixe.
- `styles` est facultatif. Chaque entrée porte une `sorte` (`typography`,
  `shadow` ou `gradient`), son état `exportee` et ses `dossiers` exclus.
  Le premier dossier du nom Figma donne son segment normalisé. Le segment
  vide désigne les styles sans `/`. Une sorte décochée exclut tous ses styles.
  Les entrées sont triées par sorte et les exclusions par segment.
  Sans entrée pour une sorte, tous ses styles sont cochés. Sans `styles`,
  toutes les sortes et tous leurs dossiers sont cochés.
- Un lecteur de `tokens.json` ignore cette clé. Seul le catalogue du kit la lit,
  pour taire les absences qu'une exclusion explique.

**Identité d'une variable.** Chaque feuille porte `$extensions["com.ucm.id"]`,
la `key` Figma de sa variable, locale ou de library, en premier dans ses
`$extensions`. La `key` est la même dans le fichier d'une library et dans un
fichier qui la consomme. Une copie du fichier ne reprend pas celle du fichier
principal. Une variable sans `key` n'écrit pas la clé.

**Une library cochée.** Elle publie, sous le préfixe de sa collection, les
variables qu'une valeur publiée atteint et toute variable de la library que leurs
chaînes traversent. Une variable qu'une collection, un dossier ou un mode exclu
est seul à citer ne sort pas. Une collection de library à plusieurs modes devient
un axe. Deux collections publiées de même préfixe, locales ou de libraries, sont
un conflit que l'export dit en point bloquant, hors deux collections locales qui
gardent leurs constats d'axes et de collision de chemin. Deux versions d'une
collection de même `key` publient sous un seul préfixe, et un point bloquant dit
le cas où leurs modes diffèrent et où l'une en a plusieurs.

**Une cible de library illisible.** Figma peut rendre une variable de library
sans la lire : l'export n'a alors que sa `key`, dans un identifiant
`VariableID:<key>/<id local>`. Quand une valeur publiée atteint cette cible,
l'export refuse la publication, car aucun fichier juste n'en sort. Le point
bloquant nomme les variables locales dont la chaîne atteint la cible, et leur
collection. Une cible illisible que seule une collection exclue atteint ne
bloque rien.

**Une valeur absente.** Une feuille publiée dont `$value`, un mode ou une
surcharge vaut `null` refuse la publication et le téléchargement. Le point
bloquant nomme chaque variable et ses modes sans valeur. Le constat de la cause
reste : alias vers une variable supprimée, boucle, mode sans valeur, easing sans
courbe, collision. Le format garde `null` pour un fichier construit hors de la
publication.

`com.ucm.formatVersion` ne monte pas pour `com.ucm.selection`, `com.ucm.id` ni
pour D2 : le fichier d'un export sans choix ne change qu'à `com.ucm.id` près,
et un lecteur de valeurs ignore `$extensions`.

**4. DTCG** : chaque variable → `{ $value, $type }`, groupes = objets imbriqués.
Une description de variable non vide après retrait des espaces de bord est recopiée telle quelle dans `$description`, après `$type` et avant `$extensions` si ces extensions existent.
Types : `COLOR`→`color` ; `FLOAT`→`dimension` **sauf** groupes sans
unité (`opacity`, `fontweight` / `font-weight`, `z-index`, `aspect-ratio`) →
`number` ; `STRING`→`string`, sauf la graisse reconnue du point 1 → `number` et
la famille prouvée → `fontFamily` ; `BOOLEAN`→`boolean` ; `TIMING`→`duration` ;
`EASING`→`cubicBezier`. Les six membres de `VariableResolvedDataType` sont
traités sans branche par défaut : un septième arrête la compilation, plutôt que
de laisser une valeur de l'API Figma entrer dans le fichier. Le scope Figma précis
prévaut (`LINE_HEIGHT`, `FONT_SIZE`, `LETTER_SPACING` restent des dimensions ;
`FONT_WEIGHT` et `OPACITY` donnent `number`). Lorsqu'une variable est disponible dans tous
les scopes, le repli compare chaque segment normalisé du chemin en ignorant
seulement ses tirets : un token `FLOAT` `Font Weight/Bold` devient donc un
nombre sans unité, tandis que `Font Weighted/Bold` reste une dimension. **Le
type se décide sur la racine de la chaîne d'alias**, pas sur le token courant :
Figma garde le même `resolvedType` le long d'une chaîne, mais le nom change à
chaque maillon. Ex. `lineheight` alias `spacing` (des px) → `dimension`, et non
`number` : sans ça, un token `number` référencerait un token `dimension`
(incohérence). Exemple, chaîne préservée sur 4 niveaux :

```json
{
  "$extensions": { "com.ucm.formatVersion": 3 },
  "primitives":  { "terracota": { "600": { "$value": { "colorSpace": "srgb", "components": [0.7568627450980392, 0.26666666666666666, 0.054901960784313725], "alpha": 1 }, "$type": "color" } } },
  "brands":      { "marque1": { "primary": { "600": { "$value": "{primitives.terracota.600}", "$type": "color" } } } },
  "brand-tokens":{ "primary": { "default": { "$value": "{brands.marque1.primary.600}", "$type": "color" } } },
  "components":  { "button": { "colors": { "primary": { "contained": { "default": {
    "background": { "$value": "{brand-tokens.primary.default}", "$type": "color" } } } } } } }
}
```

`normalizeName()` et `indexVariables()` sont partagés avec l'export de contrat :
les deux commandes nomment un token de la même façon. Une collision de chemin ou
feuille/groupe conserve la première variable, écarte l'autre, et refuse tout
alias vers la cible écartée. Dans l'export tokens, deux variables au même
chemin, ou une feuille qui sert de groupe à une autre, sont un point bloquant
qui les nomme. Une exclusion du choix qui lève la collision lève le point.

---

## Versions

La version actuelle du contrat est celle que publie `CONTRACT_VERSION`, dans
`packages/kit/src/format/version.ts`, l'unique endroit où elle est écrite.

Toute information exacte se lit dans une entrée de `variants`, la vue qu’elle
référence et ses placements de bindings ; le partage des six catalogues de vues
est réglé en [6. Structure](#6-structure), et `propertyBindingDefinitions` en
[1. Props](#1-props). La projection de référence `structure` reste disponible
pour l’entrée générale du composant et les dimensions par taille ; elle ne
remplace jamais la vue exacte d’une variante.

`samples` est le seul champ non normatif du contrat, et il est rangé hors de
`variantViews` pour que le contenu, volatil, ne fasse pas éclater la
déduplication des vues normatives.

Un consommateur ne doit jamais présumer qu’une version mineure est compatible :
il accepte uniquement les versions qu’il a explicitement auditées.

Toute modification de forme incrémente `meta.contractVersion` et adapte la
présente spécification, le schéma, les tests et les consommateurs concernés.

`tokens.json` porte son propre numéro, la version du format de tokens, qui ne
suit pas `contractVersion`. `TOKENS_FORMAT_VERSION`, dans
`packages/kit/src/format/tokens.ts`, est l'unique endroit où la version courante
s'écrit. [Partie 2](#partie-2--export-tokens) en donne la forme.

### Ce que le schéma décrit, et ce qu'il documente

`packages/kit/schema/ucm-contract.schema.json` est dérivé de
`packages/kit/src/format/types.ts` par `npm run schema`, jamais rédigé. Il
décrit la **forme** : il ignore les renvois entre catalogues, les collisions
d'identifiants, la fenêtre de compatibilité et la résolution des vues, et sa
propre `description` énonce ces limites.

Le schéma est fermé et refuse les clés inconnues.
Le lecteur du kit tolère ces clés et contrôle seulement les champs que lisent les consommateurs.

Les descriptions du schéma viennent du JSDoc des membres de `types.ts`, qui est
donc le seul endroit à toucher. Une phrase qui décrit **un** champ y est écrite
; une phrase qui relie **deux** champs reste dans la présente spécification,
sans quoi la règle de cohérence rentrerait dans le schéma par la documentation.

La règle est qualitative : *un champ dont l'**absence** a une signification, ou
dont la valeur oriente une décision du consommateur, porte une description.* Une
couverture complète n'est pas visée, et le prix est mesuré : la documentation
pèse plus de la moitié du schéma publié, que tout consommateur télécharge, y
compris celui qui ne l'ouvre jamais. Un discriminant décrit par son propre nom
ajouterait ce poids sans ajouter de sens. Aucun compteur ne garde cette règle en
CI, délibérément : un seuil ferait écrire des phrases pour le satisfaire.

# Contribuer à UCM Toolkit

Ce document dit **comment travailler** sur ce dépôt : écrire du code, un
message, un test, un document, et vérifier avant de proposer un changement.

Il ne dit pas ce que le produit garantit. Les règles que le code doit tenir sont
les invariants des fichiers `packages/*/invariants/`, que
[AGENTS.md](./AGENTS.md#routage) indexe et qui donnent pour chacune sa borne et
son fichier autorité. Les deux spécifications portent leur
raisonnement : [docs/format/FORMAT.md](./docs/format/FORMAT.md) pour la forme de ce qui est
publié, [packages/plugin-exporter/SPEC.md](./packages/plugin-exporter/SPEC.md) pour ce que le
plugin lit dans Figma. Lire la spécification concernée avant de modifier, et
l'invariant avant de croire qu'une règle n'existe pas.

Le code doit rester générique, lisible et prudent face aux données Figma
incomplètes.

## Code

- Préférer des fonctions courtes et pures aux orchestrateurs monolithiques.
- Le code doit être le plus simple possible, lisible même pour un débutant.
- Donner une seule responsabilité à chaque module.
- Utiliser des noms complets ; éviter les abréviations et les astuces
  implicites.
- Respecter TypeScript `strict` et limiter les dépendances.
- Ne jamais conditionner une règle au nom d’un composant.
- Centraliser le vocabulaire sémantique dans
  `src/contract/semantics.ts`.
- Conserver les noms Figma d’origine lorsqu’une valeur est normalisée ou
  renommée.

Le code du kit s’écrit en français : noms, commentaires et messages. Le format
publié (noms des champs du contrat) et le README de la CLI s’écrivent en
anglais.

Les commentaires sont en français. Ils expliquent une décision, une
particularité de l’API Figma ou une limite ; ils ne paraphrasent pas le code.
Chaque fichier décrit brièvement son rôle, et chaque fonction exportée non
triviale précise son contrat. Les règles de [Rédiger un
document](#rédiger-un-document) valent pour eux, et le même contrôle les lit.

## Une seule source

Chaque élément du toolkit a un seul propriétaire : fonction, constante, type,
liste, règle CSS, texte, définition UCM. Cette règle guide chaque choix
d’architecture.

- Avant d’écrire, chercher par `rg` ce qui existe, dans cet ordre :
  `packages/kit/src/`, `packages/plugin-socle/src/`, puis le paquet touché.
  Ce qui existe s’importe.
- Un équivalent presque juste s’étend chez son propriétaire. Il ne se recopie
  pas pour être adapté.
- Une règle lue par deux paquets va chez un propriétaire commun avant que le
  second l’emploie. Elle va dans le kit si la CLI, l’adaptateur ou le format la
  lisent, et dans le socle si seuls les plugins la lisent. Une définition UCM
  va dans `packages/kit/src/referentiel/`.
- Une expression répétée devient une fonction, même d’une ligne.
  `tests/copiesDeCode.test.ts` refuse une copie de 6 lignes ou plus. En
  dessous, la relecture la cherche.
- Un document, un schéma ou une liste qui découle du code se génère, et un test
  de fraîcheur le garde.
- Le rapport d’un agent nomme ce qu’il a réutilisé, et chaque copie qu’il garde
  avec sa raison.

La liste de référence `tests/copiesDeCode.reference.json` ne fait que
rétrécir. Une copie gardée volontairement porte sa `raison` dans cette
référence. La régénération conserve ce champ pour un bloc inchangé ou sa
réduction non ambiguë. Une entrée sans `raison` reste à examiner.

## Messages destinés au designer

Les messages de l’interface, des pull requests et des rapports CI sont lus par
un designer. Ils donnent un constat et une action, sans raconter le
fonctionnement interne des contrôles.

UCM Palettes s’affiche en anglais ou en français, au choix du designer. Ses
textes vivent dans les catalogues de `packages/plugin-palettes/src/i18n/`.
Écrivez un texte nouveau d’abord en français, la référence validée, puis dans
chaque catalogue, avec le même constat et le même geste. Traduisez une phrase
entière : un catalogue ne recolle pas des fragments dans l’ordre du français.
Les textes des planches, UCM Exporter, les pull requests et les rapports CI
restent en français.

Un diagnostic agrégé suit cet ordre :

1. le problème principal, puis le nombre d’éléments concernés ;
2. la liste des composants, contrats ou tokens concernés ;
3. les écarts précis, sous forme de liste ;
4. l’action, avec son responsable ;
5. l’état de la fusion.

```md
### ❌ Le code n’est plus conforme aux contrats (2 composants)

Les tests de conformité échouent pour :

- Alert
- Button

#### Écarts détectés

- Alert : le texte n’utilise pas le style déclaré par le contrat.

#### Action

Un développeur doit mettre à jour les composants.

La fusion reste bloquée.
```

Le titre commence par le problème, jamais par une liste de composants. Une
phrase porte une seule idée et un paragraphe deux phrases au maximum. Le texte
principal reste court ; les chemins, piles d’erreur et autres détails réservés
au développeur peuvent être placés dans un bloc repliable.

Règles de rédaction :

- employer la voix active et des verbes concrets ;
- nommer la personne qui doit agir : designer, développeur ou mainteneur du
  plugin ;
- écrire explicitement si le point bloque la fusion ;
- distinguer le fait observé de sa cause supposée ;
- gérer le singulier et le pluriel, sans forme comme `composant(s)` ;
- ne pas employer de tiret cadratin, de métaphore, de question rhétorique ou
  d’introduction narrative ;
- supprimer toute phrase qui n’aide pas à comprendre le problème ou à agir.

Une assertion de conformité en échec prouve un écart entre le code et le
contrat. Une erreur d’exécution prouve seulement que le contrôle n’a pas pu
aboutir. Le message ne doit jamais attribuer une cause que le contrôle n’a pas
établie.

### Avertissements de l’export

Les avertissements d’un export sont adressés au **designer**, et lui parviennent
par le corps de la pull request que le plugin ouvre. Ils sont donc écrits dans
son vocabulaire, jamais dans celui du code.

**Un export ne remonte au designer que ce qui demande une décision.** L’export
n’a que trois portes d’entrée : le point bloque l’export, il rend le contrat
partiel, ou il demande une vérification ou une correction dans Figma.

Une transformation entièrement prise en charge reste **silencieuse partout** :
dans le plugin, dans la pull request et dans `meta.diagnostics`. C’est le cas
d’une piste FIXED de grille publiée en pixels, d’un calque hors du flux dont la
distance aux bords est calculée, d’une rotation publiée, ou d’une structure
propre à un variant que sa vue exacte conserve. Leur règle appartient au format
et à ses tests, pas à un résultat d’export.

Il n’existe aucun canal pour un constat sans geste. Un compte rendu qui fait
relire au designer le fonctionnement interne de l’exporteur, pour lui dire qu’il
n’a rien à faire, lui apprend que ces listes se survolent. Le jour où un
avertissement demandera un geste, il le survolera aussi.

Un constat qui ne nomme aucun geste ne s’écrit donc pas. La forme unitaire
ci-dessous est ce qui distingue les deux.

Une seule exception : la section Informations d’UCM Architect. Elle vient en
dernier dans le panneau des constats et arrive repliée. Elle range ce que
l’analyse n’a pas mesuré, comme un contraste sur un variant désactivé. Ses
lignes ne comptent dans aucun nombre. Une ligne n’est pas une carte : ni
sévérité, ni chevron. Une information sans geste va dans cette section,
jamais dans une carte.

`meta.diagnostics` est l’unique représentation publiée dans le contrat. Son
`code` répond à une seule question, celle de savoir si la projection portable a
perdu quelque chose : `UCM_PORTABLE_PROJECTION_WARNING` pour une perte de
portabilité, `UCM_EXPORT_NOTICE` pour le reste. Attention : « sans perte de
portabilité » ne veut pas dire « sans geste à faire » : une combinaison de
variants absente ne coûte rien à l’arbre exact, et le designer doit pourtant y
retourner. Les deux codes demandent un geste ; seul le premier dégrade
`meta.coverage.portable`, et seul le premier remonte dans le rapport de CI.

Chacun répond à trois questions, dans cet ordre :

| | Champ | Contenu |
|---|---|---|
| **Où + Quoi** | `titre` | Le nom exact de l’élément Figma — calque, variante, propriété — tel qu’il s’affiche dans le panneau des calques, puis ce qui manque ou ce qui est illisible |
| **Et alors** | `impact` | Ce que le développeur n’aura pas, en une phrase |
| **Comment** | `action` | Le geste à faire dans Figma, à l’impératif |

Un point écrit pour la racine de tous les variants du set exporté fait
exception à la première ligne : le nom d'une racine change d'un variant à
l'autre, et un titre qui le porte donne une ligne par variant. Ce titre ne nomme
aucun calque. `pousserPourLesVariants` (`src/contract/localisation.ts`) l'écrit
une fois, et le bouton de sa carte sélectionne toutes les racines. Les sites qui
peuvent viser une racine consultent `estUneRacineDeVariant` ; un set d'un seul
variant n'en déclare aucune. Un passage entre `**` s'affiche en gras dans le
plugin et, en Markdown, dans la demande de fusion.

**Les trois voyagent séparées, du moteur jusqu’à l’interface.** Un site
d’émission n’écrit pas une phrase : il écrit un `Constat`
(`src/contract/localisation.ts`), et l’autorité en compose le titre puis la
phrase compacte. Deux lois le tiennent. L’une refuse qu’un message s’écrive
ailleurs, l’autre refuse qu’un message sorte du moteur sans ses parties.

```ts
pousserLocalise(warnings, 'Layer', node, {
  // `champ` est facultatif : « Layer « Card », padding : … ».
  manque: 'l’alignement du stroke est illisible.',
  impact: 'Le contrat ne dira pas s’il est inside, center ou outside.',
  action: 'Vérifiez ce réglage dans Figma, puis réexportez.',
});
```

La phrase compacte, celle que le journal, `meta.diagnostics` et la pull request
publient, s’en dérive et ne se rédige jamais une seconde fois :

```text
{Élément Figma}[, {champ}] : {ce qui manque}. {impact}. {action}.
```

Un point bloquant, celui d'un composant imbriqué sans règles, porte une
quatrième partie : `elements`, la liste que son titre annonce par « : ».
L'interface la pose une ligne par élément ; la phrase compacte l'écrit après le
titre, séparée par des virgules et suivie d'un point.

L’interface, elle, ne recoupe pas cette phrase : elle met les trois parties en
page, sous une pastille qui nomme la sévérité. C’est pour cela qu’elles voyagent
séparées : un paragraphe unique fait lire le geste en dernier, après deux
phrases de contexte.

Un message emploie **les intitulés que Figma affiche**, repris tels quels : le
designer doit pouvoir chercher dans son écran le mot que le message emploie. La
phrase reste en français, sauf dans UCM Palettes, décrit plus bas ; seul le
nom de l’élément Figma est repris à l’identique. Ne traduisez jamais un libellé de panneau : `padding` ne devient
pas « marges intérieures ».

Cette règle vaut pour l’interface de chaque plugin, pas seulement pour les
messages de l’export. Un réglage de variable garde son nom Figma : un scope
reste un scope, jamais une « portée ». Dans un message de l’export, un variant
s’écrit comme Figma le nomme : `Severity=info, Variant=standard`.
Les mentions suivent [la règle du kit](./packages/kit/invariants/referentiel.md),
définie dans `packages/kit/src/referentiel/mentions.ts`.
`tests/loiDesMentions.test.ts` contrôle les sources des plugins.

Les termes du modèle UCM restent aussi tels quels : `solid`, `surface`, `page`,
`soft`, `vivid`, `background`, `foreground`. Une description en français peut
suivre le terme, jamais le remplacer : `surface`, le fond teinté.

| Terme du code | Terme employé | | Terme du code | Terme employé |
|---|---|---|---|---|
| `node de layout` | auto layout frame | | `itemSpacing` | gap, ou horizontal gap sous le wrap |
| `sous-arbre` | le layer et son contenu | | `padding*` | left / right / top / bottom padding |
| `matrice` | les variants | | `cornerRadius` | corner radius |
| `slot`, `calque` | layer | | `strokeWeight` | stroke weight |
| `componentPropertyDefinition` | component property | | `fills` | fill |
| `prop enum` | variant property | | `strokes` | stroke |
| `prop BOOLEAN` | boolean property | | `fontSize`, `lineHeight` | font size, line height |
| `Component Set` | component set | | `feuille` / `groupe` | token / groupe de tokens |
| `layoutWrap` | wrap | | `counterAxisSpacing` | vertical gap |

Dans une phrase française, « property » s’écrit « propriété » : « la propriété
`Size` ». Le type de Figma garde son nom anglais : `Instance swap`, variant
property.

Un intitulé de Figma reste en anglais dans tous les plugins, socle et Exporter compris : fill, stroke, layer, library, blend mode, mask, slot. Les notions des composants internes s'écrivent ainsi au designer :

| Notion du code | Terme employé | | Notion du code | Terme employé |
|---|---|---|---|---|
| pièce interne | composant interne | | occurrence, renvoi | instance |
| variante citée | variante utilisée | | composant hôte | composant contenant |
| dépendance | composant référencé | | exposition | instance exposée |
| perte | réglage non transmis | | mode forcé | mode de variables imposé |
| couleur d'aperçu | couleur d'aperçu | | adresse dans le contrat | chemin du layer |

Au développeur, une occurrence reste une « occurrence dans le code » et un renvoi reste un renvoi. Un nom de champ de l'API (`strokeCap`, `explicitVariableModes`, `INSTANCE_SWAP`, `SLOT`) ne s'affiche jamais : le message nomme le réglage tel que le panneau de Figma le montre. Une couleur d'aperçu qui ne demande aucun geste reste silencieuse.

`fieldLabel()` dans `src/contract/nodeBindings.ts` tient cette table pour les
propriétés Figma citées dans un message ; les libellés passés à `resolveField()`
suivent la même règle. Aucune couche de remplacement : la traduction se fait à
la source.

## Interface du plugin

Ce que le designer voit dans la fenêtre du plugin se juge contre deux choses
écrites : une hiérarchie de l’information et un protocole de relecture. Elles
existent parce qu’une refonte d’interface sans critère ne produit que des avis.
Ce qui suit fait autorité.

**Thème.** Tous les plugins UCM sont sombres. `figma.showUI` reçoit `themeColors: false`, et l'interface garde ses couleurs sombres quel que soit le thème de Figma. `tests/pluginsSombres.test.mjs` tient la règle.

Un onglet (`.onglets`, `.onglet` du socle) mène d'une vue à une autre, par exemple de « À appliquer » à « À trancher » dans Architect. Un choix segmenté change seulement l'affichage des éléments d'une même vue, par exemple Soft et Vivid dans Palettes. Deux listes distinctes sont deux vues, donc deux onglets. Une exception existe : la bascule Tokens et Composant d'Architect et d'UCM Exporter garde le dessin du choix segmenté, par décision du mainteneur (question Q8 de la maquette du mode Tokens).

### La hiérarchie de l’information

Trois rangs, et le moyen visuel de chacun.

| Rang | Ce qui en relève | Signalé par |
|---|---|---|
| 1 — ce qui décide de l’action | la cible (nom du composant), le verdict du résultat (« 3 points à corriger », « prêt à publier », « identique au dépôt ») | la position — en tête, sans rien défiler — et la taille |
| 2 — ce sur quoi on agit | l’action principale, chaque avertissement | le poids : bouton plein, bloc à filet de sévérité |
| 3 — ce qui informe sans rien demander | constats, version de schéma, surtitre d’une carte | la couleur secondaire et la densité |

Quatre bornes, sans quoi la table ne tient pas :

- **un élément signale son rang par deux moyens au plus** : position et taille,
  ou poids et couleur, jamais les quatre, sans quoi aucun rang ne ressort ;
- **la couleur sémantique ne signale que la sévérité, jamais le rang.**
  autrement un constat vert paraît plus important qu’un avertissement gris, ce
  qui est l’inverse de la doctrine du projet ;
- **un rang 1 hors de vue n’est pas un rang 1.** La position est un signal, et
  la limite de la fenêtre en fait partie : ce qui décide de l’action se lit sans
  défiler, y compris quand le contenu en dessous grandit ;
- **UCM Exporter a un mode par commande : Tokens et Composant, chacun avec
  un pied de publication.** La bascule de la barre passe d'un mode à l'autre,
  et disparaît quand la gestion des tokens est désactivée. Un mode regroupe son
  sujet, son état, le geste qui porte dessus et tout ce que ce geste produit.
  Le pied, fixe hors de la zone qui défile, porte ce qui part, la destination
  et le bouton principal. Rien de ce qui concerne l’autre mode n’y entre. Les
  cartes cochables du mode Tokens sont des éléments de choix et ne portent
  aucune commande ;
- **un résultat ne survit pas à son sujet.** Le verdict et la publication
  disparaissent quand le sujet qui les a produits n’est plus là. En mode
  Composant, le sujet est le dernier composant analysé, et l’analyse d’un autre
  composant le remplace. C’est l’identité du sujet qui décide, jamais l’arrivée
  d’un message, car le sandbox en envoie deux par sélection et le second peut
  retomber pendant une analyse. La destination fait partie du sujet : un
  résultat d'une autre clé de destination est écarté ;
- **rien ne disparaît pendant une lecture ou une vérification.** La vue garde
  ce qu'elle montre jusqu'à l'arrivée de la nouvelle lecture. Publier et les
  contrôles qui changeraient le résultat se grisent, et l'état du pied porte
  l'anneau de chargement du socle (`chargement`, `.chargeur`). Le mode
  Composant vide sa vue sur un changement de clé seulement quand il n'est
  pas affiché ;
- **un chevron pointe à droite quand l’élément est replié, vers le bas quand il
  est ouvert**, dans tous les plugins. Le socle porte la règle
  (`socle.css`, `creerChevron`) ; un plugin ne la redéfinit pas. Une liste
  déroulante (`aria-haspopup`) garde la flèche vers le bas ;
- **une carte de constat d’UCM Architect garde son chevron en haut à droite,
  sur la ligne de la sévérité, et ses boutons dans une ligne d’actions en bas,**
  alignés à gauche sous le texte. Sélectionner y rejoint les autres gestes.
  Une carte de correction garde son Appliquer dans l’en-tête, et Sélectionner
  dans son corps déplié. Ouvrir une carte ne sélectionne rien ;
- **le compte rendu d’UCM Exporter se range par famille de point.** En mode
  Composant, il montre seulement les refus du dépôt et la consigne des tokens à
  fusionner d’abord, puisque UCM Architect juge le composant. Chaque constat
  porte l’icône et le mot de son type (`creerAlerte` du socle). Les points
  bloquants (`severite: 'danger'`) viennent en tête, hors de toute section, et
  seuls portent une pastille. Les autres vont sous une ligne de total (« À
  corriger dans Figma · N points, K types »), dans une section repliable par
  famille non vide, selon l’ordre de `FAMILLES_DE_POINT`. L’en-tête d’une
  section porte le titre, le compte de points et, replié, les calques visés ;
  il ne fait que déplier, et aucun bouton de sélection n’existe hors des
  cartes. Les sections arrivent ouvertes jusqu’à cinq points non bloquants ou
  avec une seule famille, repliées au-delà. Un clic du designer sur un
  en-tête, ou sur « Tout déplier », fixe l’état choisi ; ce choix survit à une
  nouvelle analyse du même sujet et s’oublie quand le sujet change.

### Les surfaces d’UCM Palettes

La table des rangs, la borne des deux moyens et le rôle de la couleur
sémantique valent pour UCM Palettes. La règle des deux cartes décrit l’écran
d’UCM Exporter. UCM Palettes a quatre onglets, Création, Vérification, Comparaison et
Gestion, portés par `ongletCreation.ts`, `ongletVerification.ts`,
`ongletHarmonisation.ts` et `ongletGestion.ts`. Création et Vérification partagent la barre du sélecteur,
qui se place dans l’onglet actif. L’onglet Création applique celles-ci :

- dans un fichier sans palette, un encart au fond teinté de la couleur de
  marque porte la seule action de l’onglet, « Nouvelle palette », sous une
  rampe d’exemple, un titre et une phrase ; la barre du sélecteur ne paraît
  pas, et la carte de création remplace l’encart ;
- dans un fichier qui porte des palettes, aucune n’est choisie à l’arrivée
  dans l’onglet : la barre du
  sélecteur, puis, sous le filet, une invitation, un titre de premier rang et
  une phrase, sans geste propre ; les gestes sont ceux de la barre ;
- la barre du sélecteur vient en tête : la liste déroulante prend toute la
  largeur libre, « Nouvelle palette » et « … » gardent leur largeur naturelle
  et la hauteur de la liste. La barre est un bloc ordinaire, qui défile avec la
  page. Suit la ligne du titre : le titre de premier rang, « Palette [nom] »,
  avec le nom que le sélecteur affiche, qu'un nom long coupe, puis la bascule
  « Aperçu » Light/Dark, calée à droite. Cette ligne reste en haut du panneau
  pendant le défilement. « Nouvelle palette » est le bouton principal
  de l’onglet, qui ne génère rien. Un filet sépare la barre et la carte de
  création de la palette ouverte, à 15 px de chacune. Chaque sous-section
  de la configuration est une carte de même facture : fond secondaire de
  Figma, bordure du socle, rayon de 8 px, sans ombre. Trois niveaux de titre,
  pas davantage : le titre de premier rang, le titre de carte et le libellé de
  champ ;
- la création d’une palette s’ouvre sous le sélecteur, dans une carte
  disposée comme « Configuration de la palette » : le nom et la couleur de
  référence sur une ligne, libellé au-dessus du champ, le code hexadécimal
  sur le reste de sa colonne, puis une rangée pour
  le Modèle et une pour les Intensités, puis ses gestes sur une ligne ;
- à la création, le choix des intensités tient en deux cartes côte à côte,
  chacune avec la rampe qu’elle donnerait. La carte choisie prend la bordure
  de marque, et porte la suite de son choix : « Référence exacte dans » ne
  paraît que dans « Deux intensités ». Dans la configuration, des segments
  « Une · Deux », de même facture que le Modèle, les remplacent, la suite du
  choix dessous ;
- les cartes se suivent dans cet ordre : Configuration de la palette, carte
  d’aperçu, Teinte, saturation, luminosité, Dérive de teinte, puis Interface
  de test. La carte « Garanties de contraste » est dans l’onglet
  Vérification, fixe et toujours ouverte : la palette se règle dans Création
  et se juge dans Vérification.
  Une palette à une intensité n’a ni segments « Soft · Vivid · Les deux », ni
  choix Soft et Vivid : aucune surface ne montre un profil que la palette
  ne porte pas. Le module de la carte « Teinte, saturation, luminosité » est
  `reglagesDeLaPalette.ts`. Les cartes
  Réglage global, Color shift et Interface de test se replient et sont repliées
  à l’ouverture ; la configuration se replie aussi, ouverte à l’ouverture du
  plugin, et se replie à la création d’une palette. Le bouton de repli d’une
  carte porte le chevron, le titre et un résumé aligné à droite, sur une
  ligne ;
- chaque choix d’affichage, thème, profil ou vue, a une seule forme : un
  libellé, puis des segments (`createChoix`, `src/ui/choix.ts`). Il se place
  dans l’en-tête de sa carte ouverte, calé à droite, hors du bouton de repli,
  et la carte repliée le cache pour montrer son résumé ; la carte fixe des
  garanties le place sur la première rangée de son corps, et son en-tête ne
  nomme pas le thème. « Les deux » ne se choisit que dans le Réglage global,
  le Color shift et l’Interface de test n’ont que Soft et Vivid ;
- la carte d’aperçu est fixe et titrée comme les autres : glyphe, titre
  « Aperçu » et sous-titre, puis la pastille du fond, à droite, qui ouvre le
  sélecteur de couleur. La bascule Light/Dark est dans la ligne du titre de la
  palette. L’aperçu est une
  surface peinte du fond du thème choisi, à l’intérieur de sa carte. Il peut
  occuper la plus grande part du panneau. La ligne « ◆ Référence » se lit sous
  lui ;
- la génération appartient à l’onglet Gestion : sa progression et son
  résultat s’y lisent, et un nouveau résultat remplace le précédent au même
  endroit. Sous le titre de l’onglet Création ne se lisent que le refus d’un
  enregistrement et le conflit ; un enregistrement réussi ne s’annonce pas ;
- tous les choix d’affichage, thème, profil et vue, donnent au segment
  actif le même fond, distinct de la carte. Un
  segment qui choisit une valeur, modèle, référence exacte ou préréglage,
  garde le fond des blocs ;
- un geste destructif prend la variante `danger` du bouton du socle : fond et
  survol de danger, jamais la couleur de marque ;
- un message qui n’est pas une garantie de contraste n’a pas de carte : il
  se compte dans le pied de l’onglet Création, dont « Vérifier » ouvre
  l’onglet Vérification, où il se lit sous le verdict. Un message qui
  peut paraître pendant un geste tient dans une ligne fixe de 24 px, présente
  même sans message : aucun contrôle ne se déplace sous le pointeur ;
- un résultat nomme toujours la palette ouverte. Un résultat d’une autre
  palette, ou d’une demande plus ancienne, ne la remplace pas ;
- à la taille minimale, aucun élément fixe ne recouvre l’aperçu ou un champ,
  hors du pied de l’onglet Création : il couvre une bande de 32 px au bas de
  la fenêtre, et la page défile jusqu’à dégager ce qu’il cache ;
- les Réglages communs reprennent les mêmes cartes : l’aperçu compact de la
  palette ouverte en tête, puis Couleurs de fond, Intensités, Luminosité des
  nuances, puis trois cartes repliées : les deux cartes de seuils et Contenu
  des planches. Le réglage « Fonds du thème Dark » vit dans la carte
  Intensités, sous Soft et Vivid, parce qu’il agit sur la part de chroma de
  toutes les palettes. Une carte fixe porte son compte de palettes et
  « Rétablir » à droite de son titre ;
- dans l’onglet Gestion, une fiche porte sur sa première ligne le nom de la
  palette et l’état de son cadre en pastille, puis l’aperçu, puis la
  référence et les garanties sur une ligne, puis ses gestes. Les gestes prennent la taille compacte
  du bouton du socle, 24 px : le premier geste, quand le cadre en demande un,
  est le bouton principal, puis « Afficher » et « Modifier ». Une palette
  supprimée dont le cadre reste dans Figma a sa carte, de même facture que
  les fiches, avec des gestes de même taille, et un fond et une bordure
  dérivés de la couleur d’avertissement du socle, mêlée au fond de la page.
  La couleur de danger ne s’y applique pas : aucun geste n’y a échoué.

Le bleu de marque signale une action ou une sélection, jamais une section.

### Regarder avant de conclure

`packages/plugin-exporter/galerie/` rend chaque état de l’interface atteignable hors de
Figma : `etats.cjs` déclare, pour chacun, la suite exacte de messages qui le
produit, et la galerie rejoue cette suite dans l’interface réelle que le build
vient de produire. Rien n’y est redessiné. Le banc qui la construit et la
capture, et le décalque du thème, sont dans `packages/plugin-socle/galerie/` :
chaque plugin n’écrit que ses états et la taille de sa fenêtre.

```sh
npm run galerie --workspace ucm-exporter-plugin           # dist/galerie/index.html
npm run galerie:captures --workspace ucm-exporter-plugin  # les planches, en PNG
```

UCM Palettes construit deux galeries, `dist/galerie/` à la taille par défaut de
sa fenêtre et `dist/galerie-minimale/` à sa taille minimale, par les mêmes
commandes sur `--workspace ucm-palettes-plugin`. Une capture par état
(`--etats`) plus étroite que 500 px est rognée par Chrome headless, qui
impose cette largeur minimale à sa fenêtre : la planche, où chaque état vit
dans une iframe à la bonne taille, fait foi.

Les couleurs viennent d’un décalque des variables `--figma-color-*`, pas de
l’hôte : la galerie sert à juger une hiérarchie, une densité et une place, et
jamais à conclure sur un contraste. Un état ajouté sans entrée dans `etats.cjs`
fait échouer `tests/galerie.test.ts`, qui refuse qu’un message déclaré dans
`messages.ts` n’ait aucun écran où être regardé.

### Le protocole de relecture

Cinq points, passés sur les captures. Une vérification qui coûte cher ne se fait
qu’une fois : celle-ci est courte pour être répétée à chaque phase qui ajoute un
état.

**(a)** Côte à côte avec un panneau natif de Figma. Densité, taille de texte,
épaisseur des bordures : l’écart doit être invisible. **(b)** Le contraste du texte de sévérité sur son fond, à 11 px. Dans
Figma, pas sur le décalque. **(c)** À la plus petite taille de fenêtre admise.
**(d)** Avec le pire contenu réel : l’avertissement le plus long que le moteur
produise, et vingt avertissements d’un coup. **(e)** Un compte des objets à
l’écran : au-delà d’une douzaine, la hiérarchie ci-dessus ne tient plus, quelle
que soit la finesse du style. Ce compte a fait retirer le journal replié, le
dépôt visé et ses deux chemins, la ligne d’emplacement et le titre « Publication
» de l’écran de travail : chacun coûtait un objet permanent et ne servait aucune
décision qui se prenne là, ou redisait ce que la ligne d’à côté disait déjà.

## Écrire du code prudent

Tout accès Figma susceptible d’échouer doit être protégé. Les chaînes d’alias
doivent détecter les cycles. Une collision ou une perte d’information ne doit
jamais rester silencieuse.

Une donnée facultative, illisible ou non tokenisée produit un avertissement et
reste absente de l’export ; elle n’est jamais remplacée par une valeur brute ou
une supposition. Ce que le produit bloque et ce dont il se contente d’avertir
est une règle du format, pas un choix d’implémentation :
[les invariants des diagnostics](./packages/plugin-exporter/invariants/diagnostics.md)
en tiennent la liste.

## Tests

Tout bug corrigé doit être reproduit par un test. La logique pure se teste avec
des objets Figma minimaux et des dépendances injectées.

Chaque paquet découvre ses tests par son `scripts/run-tests.cjs` ; le socle des
plugins range le sien sous `build/`. Le script lance les fichiers
`tests/*.test.ts` et `tests/*.test.mjs` de son dossier.

Une loi de forme d’un contrat s’écrit dans `packages/plugin-exporter/tests/lois.ts` et
nulle part ailleurs : elle s’applique alors du même geste à tous les scénarios
existants. La raison de ce point unique, et celle qui interdit de commiter un
`.contract.json` ici, sont dans
[les invariants des tests du moteur](./packages/plugin-exporter/invariants/tests-du-moteur.md).

Pour construire, ouvrir en galerie ou tester un seul paquet, passez par les
commandes racine, qui reconstruisent le kit d'abord : un plugin construit seul
refuse un kit compilé périmé. Le pourquoi est dans
[AGENTS.md](./AGENTS.md#vérification).

```sh
npm run build:plugin -- palettes
npm run galerie:plugin -- palettes
npm run test:paquet -- socle
```

Avant une pull request :

```sh
npm test
npm run typecheck
npm run build
```

Les interactions du plugin se vérifient dans Chromium :

```sh
npm run test:ui --workspace ucm-exporter-plugin
npm run test:ui --workspace ucm-palettes-plugin
npm run test:ui --workspace ucm-architect-plugin
```

Chaque commande reconstruit l'interface de son plugin. Celle d'UCM Palettes
reconstruit aussi ses galeries, dont elle rejoue des pages pour éprouver les
étapes du banc. Elles demandent le navigateur installé par
`npx playwright install chromium` ; le job `cascade` de la CI les exécute après
les vérifications de la feuille de tokens.

## Travailler avec des agents

Ces règles valent pour Claude Code, pour Codex et pour chaque sous-agent.

**Avant de commencer.** L'implémenteur lance `git status`. Si un fichier du lot
porte déjà des modifications qu'aucune case du plan ne décrit, il s'arrête et
rend la question. Les fichiers hors du lot, modifiés par d'autres sessions, ne
l'arrêtent pas. Un
lot ne commence pas tant que le précédent du même plan n'est pas commité, ou
rendu comme non commencé.

**Ce que reçoit un implémenteur.** L'orchestrateur lance
`npm run agents:lire -- <chemins du lot>` et colle la liste dans le prompt, avec
la note de conception du lot, la nature de la tâche, les fichiers que le lot
écrit et ses critères de fin. Le plan d'ensemble reste au mainteneur et à
l'orchestrateur.

**Marquer un lot lancé.** L'orchestrateur écrit « (en cours : <qui>) » dans la
parenthèse de tête de la case quand il lance un lot (`- [ ] 1.6 (en cours : implementeur-exigeant) …`),
et la remplace par le hash quand il coche la case ; `tests/plansDeRecherche.test.ts`
refuse une case cochée qui porte encore la marque. L'inventaire et `npm run piste`
montrent le lot comme en cours, avec son porteur.

**Vérifier.** L'implémenteur lance `npm run test:paquet -- <nom>` sur les
paquets qu'il touche, et jamais `npm test` à la racine. Les tests racine
(`node scripts/run-tests.cjs`) se lancent quand la tâche touche
`packages/kit/src/`, Palettes, Nomenclature ou le nommage du kit. Un changement
du kit demande aussi `versionSuitLeContenu` et une montée de version.
`npm run agents:diff` donne ces commandes. Un vérificateur lance la
vérification complète une fois, sur un arbre stable, avant le commit.

Aucun agent ne lance `test:ui` sans demande explicite du mainteneur : il vérifie
l'interface lui-même. Le compte rendu nomme les écrans que le lot change.

Les exigences suivent la nature de la tâche, que le prompt nomme :

| Nature de la tâche | Exigences |
|---|---|
| Déplacement de code à sortie identique | les tests existants passent sans changement d'attente ; pas de preuve d'un test rouge |
| Correction d'un défaut | un test qui échoue sans la correction |
| Texte ou écran nouveau | le texte vient de la note ; un état de galerie ; les deux langues si le plugin a un catalogue |

**Textes d'écran.** Un texte absent de la note de conception s'écrit avec le
marqueur `TODO(texte)` dans le catalogue, et le compte rendu le signale.
L'orchestrateur écrit le texte et le fait valider par le mainteneur.
`tests/textesEcrits.test.mjs` refuse le marqueur : le commit ne passe pas tant
que le texte manque.

**Avant de rendre.** `npm run agents:diff` liste les domiciles et les documents
liés que le diff touche. L'implémenteur met à jour ceux-là, et seulement
ceux-là. Il ne crée aucun document : `tests/registreDesDocuments.test.ts`
refuse un fichier Markdown hors du registre de `.agents/domiciles.json`, et le
hook `scripts/hook-documents.mjs` refuse sa création dans Claude Code.

**Commit.** L'orchestrateur relit le diff, fait relancer les vérifications et
commite par chemins explicites.

## Documentation

Chaque document a une autorité limitée, et
[docs/README.md](./docs/README.md#quel-document-porte-quelle-règle) en tient la
table. Trois concernent qui contribue :

| Document | Rôle |
|---|---|
| `AGENTS.md` | L'index des agents : où lire, où écrire, commandes ; il renvoie aux guides et aux cartes des paquets |
| `packages/*/invariants/*.md` | Ce que le produit garantit : les invariants, leur borne et leur fichier autorité |
| `CONTRIBUTING.md` | Comment travailler : code, message, test, document, vérification |

Une modification se termine par une revue des documents concernés. Décrire
l’état actuel, supprimer les formulations périmées et préférer un lien à une
répétition. L’historique appartient à Git.

### Rédiger un document

Ces règles portent sur les documents du dépôt. Les textes du produit, lus par un
designer dans le plugin ou dans une pull request, relèvent de [Messages destinés
au designer](#messages-destinés-au-designer), qui reste leur autorité.

Les fichiers lus par les agents suivent en plus la skill
[`rediger-pour-agents`](./.agents/skills/rediger-pour-agents/SKILL.md) :
`AGENTS.md`, `CLAUDE.md`, les `CARTE.md`, les guides et les invariants des
paquets, les définitions d'agents et les skills. Elle admet les fragments et
quelques symboles, et elle garde chaque nom en code, nombre, négation et borne.
Les autres documents gardent les règles de cette section.

Les règles d’écriture de tout texte sont dans le bloc « Écrire » d’[`AGENTS.md`](./AGENTS.md#écrire) ; [`.agents/skills/relire-le-style/`](./.agents/skills/relire-le-style/SKILL.md) sert à relire un texte écrit.

Les contrôles ci-dessous existent parce que la documentation avait pris les tics d’écriture des
modèles de langage, mesurables et reconnaissables : la densité de tiret cadratin
atteignait cinquante fois celle d’un texte humain.

`tests/styleDocumentaire.test.ts` joue les contrôles sur les documents, les commentaires de code, le texte des maquettes `.html` et les chaînes des `fr.ts`. Il refuse onze tournures : tiret cadratin en incise, capitales d’emphase, opposition en deux temps, qualificatif que rien n’établit, date posée sur une décision, « afin de », mot de liaison sans fait, formule d’ouverture ou de clôture, interjection en tête de phrase, emoji de statut, puce collée à la phrase précédente. Un onzième contrôle refuse qu’un document d’autorité recopie d’un autre un passage de vingt-cinq mots. La flèche dans une phrase est un refus dans les fichiers d’agents, hors `AGENTS_A_CONVERTIR`, et un signal ailleurs. Quatre autres motifs sont des signaux, que le test laisse passer : « permet de », l’opposition à deux-points, deux deux-points dans une phrase, plus d’un passage en gras dans une section. `REGLES_ECRIRE` rattache chaque puce du bloc « Écrire » d’`AGENTS.md` à son motif ou à la relecture. `scripts/controle-style.mjs` porte ces règles.

Trois moments les appliquent. Le test est la barrière que rien ne franchit. Le hook `PostToolUse` de `.claude/settings.json` rejoue le contrôle sur le fichier qu’un agent écrit : un refus sort en code 2, un signal revient à l’agent, qui revoit la phrase et la garde si le fait l’exige. Les hooks `Stop` et `SubagentStop` (`scripts/hook-reponse.mjs`) appliquent aux réponses et aux rapports les motifs refusés partout, le tiret cadratin en incise, la datation, les intensificateurs, l’opposition et l’offre de suite, et demandent une réécriture. Un mot en capitales qui est un sigle, un type de l’API Figma ou un nom de document s’ajoute à `ACRONYMES`, dans le même commit. Un fichier que le contrôle ne peut pas juger encore s’inscrit dans `EXCLUS_DU_CONTROLE`, avec sa raison.

**Histoire.** Un document décrit l’état actuel. Il ne raconte pas ce qui s’est
passé, ne date pas une décision et ne cite aucun identifiant de tâche.
L’historique appartient à Git, message de commit compris : c’est le seul endroit
qui ne périme pas, parce qu’il est daté par construction. Cette règle vaut aussi
pour les commentaires de code. Une justification est admise quand elle change
une décision du lecteur ; elle tient en une ou deux phrases.

**Structure.** Une page ne mélange pas les quatre genres de
[Diátaxis](https://diataxis.fr/) : le tutoriel enseigne, le guide pratique
résout un problème, la référence énonce, l’explication justifie. Un exemple concret vaut mieux qu’une
définition abstraite.

**Volume.** Une passe de réduction menée sur tout le dépôt a rendu 20 710
caractères, soit 2,4 % de sa prose, et le gain vient d’un seul geste : rendre à
`types.ts` ou à une spécification ce qu’elle portait déjà. Ce qui reste porte
une règle, sa borne ou son pourquoi, et en retirer une phrase retire une clause.
Une nouvelle passe visant un volume plutôt qu’une redite coûterait donc de
l’information. `scripts/mesurer-prose.mjs` mesure l’état courant et
`docs/notes/baseline-prose.json` en garde un relevé de départ.

### Une règle, un domicile

Une même règle écrite à deux endroits finit par diverger. Chaque endroit en
porte donc une altitude différente, et une seule fait autorité :

| Endroit | Ce qu’il porte |
|---|---|
| `docs/format/FORMAT.md` | L’autorité sur la règle et son pourquoi, quand elle porte sur ce qui est publié |
| `packages/plugin-exporter/SPEC.md` | L’autorité sur la règle et son pourquoi, quand elle porte sur ce que le plugin lit |
| `packages/*/invariants/*.md` | La règle, sa borne, le fichier qui la porte, un lien vers la spécification |
| Commentaire de code | Ce qui ne vaut qu’à cet endroit du code |
| Nom de test | La clause vérifiable, une par test |

**Les deux autorités et leur frontière.** Une règle qui décrit un champ, sa
forme, ce que son absence signifie et ce qu’un consommateur peut en conclure,
appartient à `FORMAT.md`. Une règle qui décrit une lecture, ce que le plugin
élit dans l’arbre Figma, ce qu’il refuse de deviner et ce dont il avertit le
designer, appartient à `SPEC.md`. Une règle qui fait les deux se range du côté
de ce qu’un consommateur doit savoir pour lire l’artefact, et l’autre document y
renvoie : c’est le consommateur qui n’a pas accès au code.

La table donne l’endroit où chaque règle est écrite.

Ailleurs, un lien. Une mention d’une phrase à une autre altitude, comme le
`README` qui résume ou les validations du MVP qui datent une étape, n’est pas une
répétition.

Écrire dans une spécification demande une ancre : ses titres sont les cibles des
liens des fichiers d'invariants, et `npm test` échoue sur un lien mort.

**Déplacer une information entre deux altitudes.** Le message de commit nomme
l’altitude d’arrivée et l’emplacement exact ; sans cette phrase, le retrait ne
se fait pas. Et deux altitudes ne se touchent jamais dans le même commit : un
document et le code qu’il décrit se raccourcissent à des moments séparés, sans
quoi chacun se vide en supposant que l’autre garde. Une borne ne se retire
jamais au motif qu’elle serait écrite ailleurs, sauf à l’avoir lue à cet
endroit.

### Sujets de recherche et plans

| Règle | Gardée par |
|---|---|
| Un sujet de recherche a son dossier dans `docs/notes/Recherches/`, créé par `npm run sujet -- "<Nom>" <Pn> "<utilité>"`, jamais dans `_local/`. | `tests/dossiersDeRecherche.test.ts`, `scripts/hook-documents.mjs` |
| Une case de plan porte ses marques entre parenthèses après son numéro : `(hash)`, `(depot@hash)` pour un autre repository, `(mainteneur)` quand elle attend le mainteneur, `(attend Pn)` quand elle attend une autre piste. Un hash écrit en fin de case après « Commit », entre accents graves, vaut aussi, comme une parenthèse qui ne contient que des hash, où qu'elle soit dans la case. | `tests/plansDeRecherche.test.ts` |
| Un plan livré cite au moins un commit de ce dépôt dans une case cochée : sa date est celle du dernier. Sans elle, `npm run vues` et `npm run sujet:archiver` s'arrêtent. | `tests/plansDeRecherche.test.ts`, `tests/archiverSujet.test.ts`, `docs/inventaire/releves.ts` (`roadmap`) |
| Le sujet d’une piste dit où vit la pièce. Une piste dont le titre ou le résumé nomme UCM Palettes, UCM Exporter ou UCM Architect a pour sujet « Plugin Palettes », « Plugin Exporter » ou « Plugin Architect », celui que le titre nomme d’abord. | `docs/inventaire/releves.ts` (`sujetDuPlugin`), `tests/inventaire.test.ts` |
| Un agent ne change ni ne retire un `prioDuMainteneur` sans demande du mainteneur. | `tests/inventaire.test.ts` |
| Une case à sous-cases est cochée exactement quand toutes ses sous-cases le sont. | `tests/plansDeRecherche.test.ts` |
| L'état d'une piste se lit par `npm run piste -- <Pn>`, qui range les cases ouvertes comme la page : prêtes, au mainteneur, en attente d'une piste ou d'une case. Un agent ne le décrit jamais de mémoire. | `scripts/etat-de-piste.mjs` |
| Un sujet livré s’archive par la skill `archiver-un-sujet`. | `tests/archiverSujet.test.ts` |
| Le résumé d’une piste peut se découper par les étiquettes « Ce qu'il fait », « Où », « Quand », « Pourquoi » et « Ne voit pas », en tête de phrase et suivies de « : » ; la Roadmap les affiche en blocs. | `docs/inventaire/page.js` `ETIQUETTES_DU_RESUME` |

Une note de travail `.md` peut vivre dans `_local/`, que Git ignore. Un sujet de recherche n'y vit jamais.

`_local/client/` garde les fichiers reçus d'un client, que plusieurs pistes relisent. Un agent y range tout fichier client, jamais dans le dossier `_local/` d'une piste. Ni l'archivage d'une piste ni un nettoyage de `_local/` ne le suppriment.

## API Figma et build

- Préférer les variantes asynchrones de l’API, compatibles avec
  `documentAccess: dynamic-page`.
- Garder les commandes Figma isolées et testables.
- `src/ui/` porte les sources de l’interface ; le build produit
  `dist/ui.html`.
- Si un changement dépend d’une évolution récente de l’API Figma, vérifier sa
  documentation officielle avant de modifier les types ou l’architecture.

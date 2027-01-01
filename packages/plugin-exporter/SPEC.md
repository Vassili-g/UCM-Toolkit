# UCM Exporter — spécification

Ce document décrit le **moteur** : ce que le plugin lit dans Figma, ce qu'il
élit, ce dont il avertit, et ce qu'il dépose sur une forge. La forme de ce qu'il
produit est décrite dans [docs/format/FORMAT.md](../../docs/format/FORMAT.md).

## Objet

[CONCEPT.md](../../CONCEPT.md) porte le pourquoi et la répartition des
responsabilités. Le plugin produit :

- un contrat JSON décrivant la partie visuelle d’un composant ;
- un export DTCG des variables locales, avec leurs alias et leurs modes.

Ce que ces deux artefacts contiennent, et ce que leur silence dit, appartient à
[docs/format/FORMAT.md](../../docs/format/FORMAT.md) : ce document-ci ne parle que de la
lecture de Figma.

## Contexte technique

- Plugin Figma (Plugin API) : pas d'API Variables REST ni de Code Connect.
  `api.github.com` et `gitlab.com` sont autorisés pour le dépôt optionnel des
  artefacts ;
- Tourne dans l'éditeur, produit des fichiers en téléchargement sans config
  valide, ou les dépose sur une branche dédiée de la forge avec une config valide.
- Deux commandes indépendantes qui partagent le même code Figma :
  **Export composant** (Partie 1) et **Export tokens** (Partie 2). Le réglage
  de gestion des tokens, dans les Réglages, retire la
  seconde. Il est activé par défaut et rangé sur le poste.
- Stack : TypeScript, `@figma/plugin-typings`, build esbuild. L'UI expose le
  statut de la connexion, les commandes, la configuration, un compte rendu, un retour
  en direct sur la sélection, et dans les Réglages la version de schéma que le
  bundle chargé produit. Figma peut servir un bundle plus ancien que celui du
  disque, et rien d'autre ne le dirait.
- Pour la sélection et les libraries, l'Exporter lit les cibles d'alias que les
  variables locales et leurs surcharges citent, par
  `figma.variables.getVariableByIdAsync` : une variable de library n'est jamais
  importée par `importVariableByKeyAsync`, qui ajouterait un élément au fichier.
  Une cible rendue avec `remote` vrai est une variable de library ; la lecture
  suit ses propres alias, une fois par identifiant. Sa collection vient de
  `getVariableCollectionByIdAsync`. Une cible que Figma ne rend pas, ou dont la
  collection manque, reste illisible, avec sa seule `key`.
  `figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync` donne le nom de
  chaque library activée dans le fichier, par `key` de collection (permission
  `teamlibrary`) ; une erreur de l'API ne bloque rien, et la carte garde le nom
  de la collection distante.

- **Les deux commandes projettent un nom de la même façon**, et citent un token
  sous la même forme. La règle est celle du format,
  [Nommer et citer un token](../../docs/format/FORMAT.md#nommer-et-citer-un-token), et
  `normalizeName()` en est l'implémentation partagée. Ce qui appartient à ce
  document est le fait qu'une seule implémentation serve les deux commandes :
  deux projections du même nom divergeraient, et un contrat citerait alors un
  token que `tokens.json` n'écrit pas sous ce nom.

### Analyses et publication

Le routeur exécute une seule analyse ou publication à la fois. Chaque commande
conserve son résultat et la demande de publication indique lequel envoyer.
L'annulation se vérifie aussi après le dernier appel asynchrone du moteur.

Le plugin a deux modes, Tokens et Composant, et la bascule de la barre passe
de l'un à l'autre. `modeDOuverture` ouvre en Composant quand la sélection
porte un composant, un component set ou un variant, en Tokens sinon. Sans
gestion des tokens, le plugin reste en Composant et la bascule disparaît.
Changer de mode annule l'analyse ou la lecture en cours, jamais une
publication. En mode Composant, la sélection d'un composant lance son analyse,
et le dernier composant analysé reste le sujet. Chaque mode a un pied de
publication fixe, hors de la zone qui défile. Le pied porte la destination,
l'état et l'action principale. La destination ouvre le tiroir des dépôts et du
poste. Un blocage désactive l'action et donne sa raison dans le pied.
Après publication, une ligne en ton tenu remplace le bouton principal.

Le jugement du composant appartient à UCM Architect. Le mode Composant montre une carte résumé (variants, références de tokens distinctes hors échantillons, pièces internes), puis un constat et les contrôles effectivement faits. Le sandbox donne le nom du fichier analysé et son chemin au dépôt. Le sceau ne donne une bande que dans un fichier déclaré UCM. La présence des variables et la fusion des tokens ne donnent une bande que si la lecture du dépôt les a contrôlées. Une bande en échec s'ouvre sur son alerte. Après publication, le corps montre le résultat et le lien de la demande, ou la cause de l'échec, le geste, la réponse repliée de la forge et la reprise du téléchargement de secours. La publication en cours garde les étapes reçues par les messages `phase`. Un contrat identique au dépôt donne une information dans le corps. Les pertes du contrat et les constats sur le dessin restent
dans `meta.diagnostics` et dans le corps de la demande de fusion.
Le verdict compte seulement les constats montrés, donc aucun pour un composant.
Le mode Tokens n'analyse rien : il construit le contenu du choix affiché à son ouverture, à Actualiser et à chaque case changée. Les points bloquants de l'export partent un à un (`diagnostic`) quand Publier ou Télécharger les refuse.

Dans un fichier que sa déclaration pose en structure UCM, la publication d'un
composant et son téléchargement local exigent le sceau de validation
qu'UCM Architect a posé sur le composant. À l'analyse, l'Exporter relit le sceau
et les constats ignorés, projette le composant Figma par le socle et hache
la projection par le kit. Au départ, il relit la signature entière du dessin,
variante par variante, avec le sceau et les clés d'Ignorer. Quand la signature
est inchangée, il reprend le jugement gardé par l'analyse. Quand elle a changé
ou reste illisible, il refuse le départ. Il relance alors l'analyse. Il refuse
quand le sceau est absent, périmé ou invalide. Sans déclaration ou en
structure libre, il ne lit rien et ne refuse rien. Une déclaration illisible
ou d'une version future refuse, sans parler du sceau. L'Exporter n'écrit jamais
le sceau. Le téléchargement de repli applique la même garde.
À la fin de l'analyse, il transmet à l'interface le jugement qu'il garde
(message `sceau`), seulement en structure UCM. Le message conserve chaque cause
du verdict. Quand ce jugement n'est pas valide, l'action principale du pied du
mode Composant est désactivée. `src/ui/textes.ts` porte pour chaque cause une ligne courte pour le
pied et un texte complet pour la bande de contrôle et le refus au départ de
Publier ou du téléchargement local. Chaque texte nomme le fait et le geste.
Une validation issue d'une version future demande de mettre à jour UCM Exporter.
Les autres causes demandent une validation dans UCM Architect. Seule l'absence
de validation parle des constats à traiter. Le refus au départ de Publier reste
la garde.

Le moteur partage son budget coopératif avec la matrice, la recherche des
combinaisons manquantes, l'index des variables, les liaisons natives et les
échantillons. La compaction, les signatures, l'élision et la sérialisation
cèdent aussi dans leurs blocs JSON. Leurs API synchrones épuisent les mêmes
parcours. Une annulation ne produit aucun artefact. Le budget se vérifie entre
étapes : les appels Figma, l'énumération et le tri natifs des clés, les opérations
sur une chaîne et l'assemblage final des fragments restent indivisibles.

Le moteur analyse l'hôte, puis les pièces, chacune après les propriétaires qui la posent ; le contrat les range dans l'ordre de première rencontre.
Le propriétaire d'une pièce est son component set ou son composant seul.
L'analyse comprend les variants que l'hôte ne pose pas.
Deux occurrences du même propriétaire partagent une analyse. Les propriétaires
partagent l'index des règles, l'index des variables et la mémoire des maîtres.
Le chargement garde le chemin des pages de maîtres rencontrés.

Le budget de layers couvre l'hôte et les pièces ensemble. Seule la référence
de l'hôte est admise sans borne. Une pièce coupée rend l'analyse partielle, qui se lit sans publication : publier une analyse partielle lève `PublicationPartielleRefusee`.
Les résultats des pièces alimentent l'assemblage du contrat.
L'hôte qui pose une pièce a, par variant, un seul arbre, arrêté à la pièce.
Le moteur juge les couleurs d'une pièce par emplacement avant de décider leurs clés : une couleur d'aperçu ne se publie nulle part
([FORMAT.md, 2. Tokens de variantes](../../docs/format/FORMAT.md#2-tokens-de-variantes)).

En mode Composant, sélectionner un autre composant montre aussitôt sa carte, avec
son nom, son type et son nombre de variants, et lance son analyse après 200 ms.
La carte ignore dès lors les résultats de l’analyse précédente, qui s’arrête.
Revenir au composant précédent avant ce délai relance son analyse.
L’analyse remplace le contrat conservé. Un variant désigne son component set.
Une sélection vide, un calque, une page, le même composant ou plusieurs de ses
variants conservent le sujet affiché. Pendant une publication, la dernière
sélection de composant attend sa fin. Le mode Tokens ignore la sélection.
Passer en Composant analyse la sélection courante si son sujet diffère du sujet
affiché. Actualiser et Publier transmettent l’identifiant du sujet affiché.
L’offre de création des règles internes lit le résultat de cette même analyse.
Une retouche du composant analysé sur la page courante relance cette analyse
après 800 ms sans nouveau `nodechange`. Le jeu, ses variantes et leurs calques
appartiennent au sujet. Un changement hors du sujet ne relance rien.
Pendant une analyse, une publication ou une création des règles, les retouches
ne relancent rien. Dans la recette 6.7, Figma n’a émis aucun `nodechange`, même
à une écoute posée après `loadAsync`. L’Exporter relit donc une seule variante
sélectionnée toutes les 1,5 s quand rien ne court. Plusieurs variantes
sélectionnées alternent. Un calque intérieur désigne sa variante, un jeu
sélectionné désigne sa variante par défaut. Une pièce interne sélectionnée
(`.Ring`) garde le composant affiché et se relit de même. Un composant que le
sujet utilise (Icon dans Button) lance sa propre analyse. Une sélection hors de ces parties
ne déclenche aucun export.

La signature entière se lit au début de chaque analyse, puis avant Publier
ou Télécharger. Elle compare le sceau, les clés d’Ignorer et les champs propres
des jeux avec les exports JSON de Figma (`JSON_REST_V1`) des variantes et des
maîtres autonomes. Huit exports au plus sont en vol, et chacun part dans sa propre
tâche. La signature se lit avant le moteur : lue après, elle couvrirait un dessin
que le contrat ne décrit pas.
Le jeu ne s’exporte jamais. Les champs propres retenus sont l’identité, la clé,
le nom, la description, les définitions de propriétés, la variante par défaut
et l’ordre des enfants. La position du jeu sur sa page n’entre pas dans la
signature, comme dans la projection du sceau.

L’Exporter retient les variantes et maîtres sélectionnés depuis l’analyse.
Au retour sur le plugin, le survol du document ou le focus de la fenêtre
envoie `regard`, au plus une fois par seconde. Ces parties se relisent une
par tâche. Une signature différente relance l’analyse après 800 ms.
L’analyse relancée recalcule l’empreinte du sceau. Avant l’envoi, un dessin
changé refuse la sortie et relance l’analyse. Le refus du sceau garde sa
priorité quand il bloque déjà la sortie. Sinon, le refus demande de publier
après la nouvelle analyse. Revenir sur un composant déjà analysé relance
l'analyse, sans reprendre le résultat précédent. Seuls ses derniers chiffres se
montrent, en gris, jusqu'aux nouveaux.
Le dépôt se lit pendant le jugement du sceau. L'interface reçoit les chiffres dès
que le contrat est terminé, puis chaque contrôle dès qu'il est jugé.
Une panne de configuration laisse téléchargeable le fichier déjà produit.

L'analyse d'un composant compare chaque référence du contrat au `tokens.json`
de la base, puis à celui des demandes de tokens ouvertes (`lireAvantEcriture`,
option `avecTokens`), avec les fonctions de lecture de la CI. Quand une
référence manque sur la base mais se trouve dans une demande ouverte, ou quand
le dépôt n'a aucun `tokens.json`, le verdict garde l'action de publier et
demande de faire fusionner les tokens d'abord. Une référence absente de la base
et de toutes les demandes ouvertes devient un refus et retire le bouton Publier.
Le refus regroupe les variables absentes des styles de texte et d'effet du contrat
sous leur nom Figma. Il donne le nombre de styles et nomme les trois premiers
puis « et N autres ».
Il demande d'ouvrir UCM Architect sur le fichier du composant en mode Tokens,
catégorie Textes ou Ombres. Architect propose de relier les styles aux variables
actuelles. Le designer relance ensuite l'analyse.
Une variable citée par un style et un calque compte avec le style.
Une variable d'une collection exclue garde la cause et le geste de sa collection, même citée par un style.
Les variables hors style gardent leur consigne de publication ou de remplacement
dans Figma. Le refus les nomme après les styles, avec dix chemins au plus.
Quand une collection que `com.ucm.selection` exclut porte la variable absente, le refus la nomme (« collection non exportée ») et donne le geste du mode Tokens, comme `ucm check` ; la lecture de la sélection est celle du kit (`catalogueDepuisTokens`), et un dossier exclu ne donne pas cette cause. Un fichier illisible ne se compare pas et ne
donne aucun refus. La publication ne refait pas cette lecture.

Gestion des tokens désactivée, le plugin ne lit ni les collections du fichier
à l'ouverture, ni l'état des tokens du repository : le verdict d'un composant
ne porte aucune consigne sur les tokens. Le sandbox refuse la
publication et le téléchargement des tokens, même si l'interface les demande. Les lectures de
variables qui servent au contrat restent actives. Basculer le réglage annule
une analyse en cours et laisse finir une publication.

Chaque résultat d'analyse ou de publication porte sa clé de destination : le
dépôt visé, le téléchargement ou l'export local, et le réglage des tokens. La publication
refuse une analyse dont la clé diffère de celle qu'elle relit, en nommant le
changement. Celle des tokens refuse de même le contenu affiché, et le choix du
nouveau dépôt se charge. Quand la clé change, l'interface écarte les résultats d'une autre
destination. En mode Tokens, elle garde la vue affichée, cases et Publier grisés, et le pied
porte « Lecture en cours » avec l'anneau de chargement jusqu'au contenu construit de la
nouvelle destination. En mode Composant, le composant analysé reste affiché, figé, et son analyse
se relance : le pied porte « Vérification en cours » avec l'anneau jusqu'au nouveau verdict. La
carte du composant se vide seulement quand le mode Tokens est affiché.

## Hypothèses sur le design system

Ce que le contrat suppose d'un design system (clé de base, allongement,
déclaration d'un rôle) est décrit par [Hypothèses sur le design
system](../../docs/format/FORMAT.md#hypothèses-sur-le-design-system).

Les noms de collections et le nombre de niveaux d’alias sont libres. Le moteur
gère les chaînes profondes et les alias de tous types.

Le fichier Figma de référence utilise plusieurs niveaux (primitives, marques,
tokens sémantiques, composants et dimensions) uniquement pour éprouver cette
généricité. Sa structure n’est pas imposée aux autres design systems.

---

## Partie 1 — Export composant (moteur générique)

Décrit **n'importe quel** composant ou component set en lisant sa vraie
structure Figma. **Rien n'est codé en dur sur un composant précis** : les règles
« intelligentes » sont auto-détectées (nom d'axe, valeurs, rôle de calque) et
centralisées dans `semantics.ts`. Button sert d'exemple de référence.

**Entrée** : exactement un `COMPONENT` ou un `COMPONENT_SET` sélectionné. Les
règles de `.componentRules` enrichissent l'intention mais ne conditionnent pas
la fidélité de l'export. Ce qu'un set clairsemé produit dans `variants`, et ce
qu'un consommateur a le droit d'en composer, est décrit par [Partie
1](../../docs/format/FORMAT.md#ce-que-le-contrat-publie-champ-par-champ).

### Algorithme

#### La règle commune

Le silence commun à ces champs (une variable se publie, un nombre brut avertit,
une valeur neutre reste absente sans un mot) est décrit par [La règle
commune](../../docs/format/FORMAT.md#la-règle-commune).

Le geste demandé au designer est toujours de **nommer** la valeur, jamais de la
retirer du design.

#### 1. Props

Ce que `props` contient est décrit par [1. Props](../../docs/format/FORMAT.md#1-props).
Ce document garde la lecture des component properties de Figma et l'élection de
la surface publique.

Les props du contrat tiennent dans un espace de noms plat, là où deux component
properties parfaitement légales peuvent prétendre à la même clé : la
normalisation efface leur différence d'écriture (`Icon Left`, `icon-left` et
`iconLeft` donnent tous `iconLeft`). Deux règles tranchent, et la seconde est
une **précondition d'export**.

- **Les axes réservent leur clé avant les autres propriétés.** Sans cette
  priorité, une `BOOLEAN` déclarée plus haut dans le fichier prenait la clé de
  l'axe : `structure.variantAxes` citait alors un nom que `props` décrivait
  comme un booléen, et les valeurs des variants n'avaient plus d'enum où se
  lire. Le résultat cessait aussi de dépendre du seul fichier Figma pour
  dépendre de l'ordre de ses déclarations. L'axe d'états réserve sa clé comme
  les autres, sans devenir une prop.
- **Deux axes qui se confondent refusent l'export.** Ailleurs, le premier arrivé
  garde la clé et le second produit un avertissement ; ici, aucune des deux
  propriétés ne peut être servie sans l'autre, puisque leurs valeurs sont les
  coordonnées des variants. `structure.variantAxes` citerait deux fois le même
  nom et chaque variant ne publierait qu'une des deux coordonnées, ce que les
  lecteurs refusent. `collidingVariantAxes` (`parsers.ts`) nomme la paire,
  `handleExportComponent` lève avant toute extraction, et **aucun artefact ne
  sort**. Le geste appartient au designer : renommer l'une des deux dans Figma.

Deux valeurs d'un même axe que la normalisation réduit à une seule (`Large` et `large`, `Hover/Focus` et `Hover Focus`) ne refusent pas l'export : l'enum de `props` publie la valeur une fois, et un point bloquant (`severite: 'danger'`, famille `proprietes`) nomme la propriété, les valeurs et la valeur du contrat. Les variants restent publiés avec la même valeur, car Figma les admet ; le designer renomme l'une des valeurs. `lesValeursDeVariantConfondues` (`proprietesEtEtats.ts`) les relève, et `joindreLesCanaux` range le point en tête, avec les points des imbriqués.

Une lecture illisible de `componentPropertyDefinitions` sur l'hôte ou une pièce refuse l'export avant la lecture de ses règles. Le refus nomme le composant et demande de corriger les variantes que Figma signale dans le panneau de droite.

Le `defaultValue` d'une `INSTANCE_SWAP` est l'identifiant d'un composant. L'export publie son nom, résolu par `getNodeByIdAsync`, et ne publie aucun défaut s'il ne se résout pas.

#### 2. Tokens de variantes

Ce que `tokens` et `strokes` contiennent (la clé d'une couleur, son allongement,
les rôles, les emplacements de peinture) est décrit par [2. Tokens de
variantes](../../docs/format/FORMAT.md#2-tokens-de-variantes). Ce document garde la
façon dont le moteur lit les peintures d'un calque et ce qu'il en dit.

La couleur publiée et l'avertissement sortent de la même lecture, peinture par
peinture : la variable d'un paint est celle qu'il porte lui-même. Une peinture
sans effet ne publie donc pas plus sa couleur qu'elle ne réclame la sienne, et
un fill masqué relié ne couvre pas le fill visible posé à la main. Quand cette
lecture ne peut pas conclure, la liste du node reprend la main sans avertir :
perdre une couleur coûterait plus qu'un diagnostic manquant.

#### 3. Layout

Ce que `layout` et les bornes contiennent est décrit par [3.
Layout](../../docs/format/FORMAT.md#3-layout). Ce document garde l'élection du node de
layout et ce que cette élection écarte.

Le **node de layout** d'un variant est le calque dont les enfants directs
deviennent ses slots. Il s'élit au score : le calque qui porte le plus de
dimensions complètes liées, la racine à défaut. Ce score dépend de la racine
d'où part la recherche, si bien que l'élection a lieu **une seule fois par
variant**, depuis la racine du variant. Les slots, les slots
d'icônes et les chemins de `variantViews[variants[].view].typography` décrivent
donc toujours le même arbre.

Ce que l'élection écarte n'est pas oublié : un calque posé **à côté** du node
élu (un badge, un liseré, un second bloc) ne figure pas dans la projection de
référence, mais la vue exacte de son variant, qui part de la racine, le publie
avec son slot, sa typographie et sa visibilité, et ses couleurs entrent dans
`variants[].tokens`, relevé sur le variant entier. L'élection ne produit donc
aucun avertissement.

La liste s'arrête là, délibérément : `RECTANGLE`, `ELLIPSE` et `LINE` en sont
exclus. Ce sont les formes dont le type ne dit rien de l'usage (une surface, un
liseré, un séparateur dont la hauteur est une vraie décision) et la règle « le
type du node ne tranche pas » les vise nommément.

**Cadre sans auto layout.** Ses enfants sont placés par leurs contraintes,
comme un calque absolu. Le moteur garde pourtant ses trois avertissements :
« il n'utilise pas d'auto layout » sur le node de layout, « il range N layers »
ou « il enveloppe » sur un conteneur publié, et « ni gap ni padding ». Leur
impact dit que la place publiée ne suit pas le contenu ; le designer décide si
elle doit le suivre. Sur les racines de variants, l'absence d'auto layout et
« ni gap ni padding » s'écrivent une fois. Une contrainte `STRETCH` ou `SCALE`
donne au parent la dimension de l'axe : `fixedDimensions` ne le compte pas comme
figé, et l'axe ne réclame aucune variable.

**Applicabilité avant liaison.** Un gap et des paddings n'existent que sous un
auto-layout, et une liaison de variable survit à sa désactivation. L'exporteur
tranche donc l'applicabilité **avant** de regarder les liaisons, sans quoi un
`itemSpacing` resté lié exporterait un écart que le rendu n'a pas. Deux cas
produisent chacun leur propre diagnostic, distinct de « aucune variable reliée »
:

#### 4. Modèle d'interaction

Ce que `stateModel` contient est décrit par [4. Modèle
d'interaction](../../docs/format/FORMAT.md#4-modèle-dinteraction).

#### 5. Typographie

Ce que `textStyles` et `variantViews.*.typography` contiennent est décrit par
[5. Typographie](../../docs/format/FORMAT.md#5-typographie).

Chaque calque texte de chaque variant doit porter un text style Figma unique. Le
moteur lit l'objet `TextStyle`, conserve son nom exact dans
`textStyles.<clé>.figmaName`, puis résout ses `boundVariables` : `fontFamily`,
`fontSize`, `fontWeight` (fallback `fontStyle`), `lineHeight`,
`letterSpacing`, `paragraphSpacing` et `paragraphIndent`. La clé du catalogue
est le nom normalisé du style ; aucun lien vers les tokens n'est déduit de ce
nom. Chaque propriété non liée produit un warning et n'est jamais remplacée par
une valeur brute. Un champ à zéro (espacement des lettres, des paragraphes, retrait) ou un interligne Auto ne réclame
aucune variable : le socle suit `champsEnDurDuStyle` du kit (D6). Un texte dont `hasMissingFont` vaut `true` ne produit aucun constat tant que son style se lit : la police absente du poste empêche seulement de la charger dans Figma, et rien ne manque au développeur, qui reçoit le même style.

`textRendering.ts` lit sur le même `TextStyle` les propriétés qu'aucune
variable ne peut porter, et les publie dans `literals`. Un style sans variable
reliée est publié s'il porte des `literals`, et absent du catalogue sinon. Les
champs d'usage (`textAlign`, `alignContent`, `lineClamp`, `textOverflow`) sont
lus sur le calque texte.

Un calque peut modifier une propriété de son style. Quand `textCase`,
`textDecoration`, `textWrapStyle` ou `leadingTrim` diffère entre le calque et
son style, ou vaut « mixed » sur le calque, un warning nomme le layer et le
style. Le contrat publie la valeur du style. Le contrôle porte sur chaque
calque, y compris quand le style vient du cache de `loadTextStyle`.

Figma garde aussi le `textStyleId` quand une plage reçoit du gras ou de
l'italique par-dessus le style (`textStyleOverrides`, types `SEMANTIC_WEIGHT` et
`SEMANTIC_ITALIC`). Le moteur lit ces surcharges plage par plage et avertit. Il
ne compare pas le `fontName` du calque à celui du style : sous un mode de
variable, les deux diffèrent sans qu'aucune surcharge existe.

Le texte d'une dépendance se compare au même calque du maître du composant
placé (`retouchesDuTexte`, sur `correspondancesDeLaDependance`). Un warning
nomme le layer quand l'hôte lui a retiré son style de texte (Figma le détache
dès qu'une taille, une police, un interligne ou un espacement change), quand il
lui a appliqué un autre style de texte, ou quand il a changé un des réglages
ci-dessus sous le même style. Le contrat ne publie pas ce rendu : le développeur
garde celui du composant posé. Un texte déjà sans style dans le maître se dit
chez son propriétaire.

Une troncature sans `maxLines` avertit quand elle agit : sous `textAutoResize`
`NONE` ou `TRUNCATE`, ou sous un `maxHeight`. Sous `HEIGHT` ou
`WIDTH_AND_HEIGHT` sans `maxHeight`, la boîte suit le texte et rien n'est coupé.

Les cinq réglages du soulignement (`textDecorationStyle`,
`textDecorationOffset`, `textDecorationThickness`, `textDecorationColor`,
`textDecorationSkipInk`) et `openTypeFeatures` n'ont aucun champ. Figma ne
documente pas leurs valeurs par défaut : la valeur neutre, qui n'avertit pas,
est celle que CSS rend sans déclaration. Les cinq réglages du soulignement
donnent un seul message, leur geste étant le même.

#### Effets

Ce que `effectStyles` et `variantViews.*.effects` contiennent est décrit par
[Effets](../../docs/format/FORMAT.md#effets).

`extractLayout` relève, dans chaque vue exacte, les calques publiés qui portent
un effect style ou un effet visible, avec leur chemin. Une dépendance n'est pas
relevée. `effectStyles.ts` charge chaque style une fois par identifiant, par
un chargeur injectable, et lit les liaisons de `style.effects[i]`, jamais celles
du calque. Un style chargé dont le `type` n'est pas `EFFECT` compte comme
introuvable. Deux styles dont les noms donnent la même clé se départagent par un
suffixe numéroté.

Après la modification d'un effet dans le panneau, Figma garde le style appliqué
et le marque modifié (mesuré) : le moteur compare donc les effets du calque à
ceux de son style, calque par calque, et avertit d'un écart. Le contrat publie
le style.

L'ordre de CSS se déduit de celui de Figma en retournant la liste. Supposé :
Figma range ses effets comme ses fills, le dernier peint au-dessus. La recette
le vérifie sur un style à deux ombres de couleurs opposées.

Figma ne dessine pas toute ombre qu'il range (mesuré dans Figma) :

| Cadre | Ce que Figma dessine |
|---|---|
| avec fill, « Clip content » activé | l'ombre et son spread |
| avec fill, « Clip content » désactivé | l'ombre portée sans son spread |
| sans fill, avec un enfant | l'ombre autour de l'enfant, sans spread |
| sans fill, sans enfant | rien, ombre portée ou intérieure |

CSS dessine l'ombre et son spread autour de la boîte dans tous les cas.
`ombresNonDessinees.ts` avertit donc sur les trois derniers cadres. Le contrat
publie quand même l'effect style, que d'autres calques partagent. Un cadre sans
fill qui porte un stroke n'a pas été mesuré et reste muet.

Un effet sans style avertit sur les racines de variants en une seule ligne,
comme la borne sans variable. L'effect style introuvable et l'écart au style
gardent une ligne par calque : le mainteneur n'a pas retenu leur texte de
groupe.

#### 6. Structure

Ce que `structure` et `children` contiennent (descente, bornes, flux,
dimensions, place hors du flux) est décrit par [6.
Structure](../../docs/format/FORMAT.md#6-structure). Ce document ne garde que ce que le
moteur tranche en lisant Figma : ce dont il avertit, ce qu'il arrondit, et où il
relève.

##### Un dessin que rien ne déclare

**Un dessin qu'aucune règle ne désigne avertit.** Le contrat n'exporte aucun
tracé : le seul moyen de dire « dessine ceci » est une règle `@icons`, qui nomme
l'icône à rendre. Un calque dont le sous-arbre ne porte ni texte, ni dépendance,
ni icône déclarée, mais bien un tracé, est donc publié avec sa place et ses
couleurs, et son dessin manque. C'est presque toujours l'icône qu'on a oublié de
déclarer, et le geste est le même dans les autres cas : la déclarer.

Le déclencheur est le **tracé**, jamais l'absence de texte : un cadre vide ou
une surface colorée se décrivent entièrement par leurs tokens. Le message part
une seule fois par dessin, et nomme le calque le plus profond qui contienne
encore tout le dessin, celui que le designer déclarerait : « skull », jamais le
« Vector » que Figma a nommé pour lui ni le cadre qui l'enveloppe. Un composant
qui est un dessin de bout en bout ne dit rien : une icône exportée pour
elle-même n'a aucune règle à se donner.

##### Position absolue : pourquoi des pixels

**Pourquoi un nombre, ici.** Un offset Figma ne se relie à aucune variable :
Figma ne le permet pas. Le geste que réclamait l'ancien avertissement n'existait
donc pas, et son seul effet était de laisser le développeur coller le layer dans
un coin. C'est la même exception que pour les pistes d'une grille, et elle a la
même forme : la valeur est publiée en pixels sous une **notice**, sans devenir
un token et sans rendre la couverture portable partielle.

Les valeurs sont arrondies à deux décimales, comme celles d'une grille : les
dix-sept chiffres d'un flottant Figma feraient bouger l'artefact d'un export à
l'autre. Un runtime qui n'expose ni la géométrie du layer, ni celle de son
parent, ne publie rien et n'avertit de rien, mieux vaut une absence qu'un
`NaNpx`.

##### Rotation : le seuil de neutralité

Sous le centième de degré, rien n'est publié : Figma stocke des flottants, et
une transformation successive y laisse des résidus qu'aucun écran ne rend et
qu'aucun designer ne peut remettre à zéro.

La mesure est arrondie à deux décimales. Elle vient d'un calcul de Figma, dont
les dix-sept chiffres feraient bouger l'artefact d'un export à l'autre sans
qu'aucun design ait changé.

##### Propriétés non portables : la portée du relevé

Ce relevé appartient à l'extraction, jamais à un balayage à part : le moteur
n'avertit que sur ce qu'il publie, et les entrailles d'une icône ou les calques
d'une dépendance restent décrits par leur propre contrat. Aucune valeur au défaut de
Figma, ni aucune valeur sans effet sur le rendu, ne produit de message. Un cadre
sans découpage rend comme le CSS par défaut, et un découpage ne manque que s'il
coupe un enfant visible : l'enfant sort du rectangle du cadre, un calque peint, ou un groupe dont un enfant est peint, en sort à travers un cadre
intérieur sans découpage (l'enfant d'une opération booléenne se place dans le repère du cadre), ou un enfant est peint et
l'arc d'un coin arrondi lui retire plus d'un demi-pixel. Un texte ou un tracé laisse
ses coins vides et ne compte pas pour les arcs. Un rapport que le designer cesse de lire ne protège plus rien. C'est la seule
réserve, et elle se lit sur la valeur, jamais sur l'usage supposé du calque. Les
tracés internes d’une icône restent hors de la portée du relevé, sauf les peintures que l'hôte y ajoute ou change. Un dégradé, une image, une vidéo, un motif ou un shader visible posé sur un tracé de dépendance reçoit la perte de `unsupportedProperties.ts`, la même que sur un calque publié. Le moteur transmet ce point au canal que lit Architect. Une peinture masquée ou identique à celle du maître, orientation du dégradé comprise (`gradientTransform`), ne reçoit aucune perte de repeint. Le seuil de
neutralité de la rotation est un centième de degré, très en dessous du premier
pixel visible et très au-dessus du bruit de flottant.

L'opacité ne figure pas dans ce relevé : elle a son champ, et `resolveOpacity`
en réclame la variable comme pour une dimension. Sur une dépendance, elle se lit
contre l'opacité du composant principal, obtenue par `getMainComponentAsync`.
Une instance orpheline compte pour un principal opaque.

##### Racine de variant : une phrase pour tous les variants

La vue exacte de chaque variant part de sa racine, donc les messages qui visent
une racine se répètent une fois par variant. Sur un set de plusieurs variants,
`extractStructure` déclare ces racines à `estUneRacineDeVariant`, et trois
messages s'écrivent une fois, sans nom de calque : une borne sans variable, un
effet sans effect style et un champ sans variable. Leur carte garde chaque
racine pour cible. `extractVariantTokens` relève les couleurs de chaque variant
dans un canal à part, qui reprend les racines déclarées : un stroke weight sans
variable sur les racines s'écrit donc lui aussi une fois. L'opacité sans
variable a son propre texte, sur un calque comme sur les racines
(`TEXTES_SANS_VARIABLE`, `nodeBindings.ts`). Un fill ou un stroke non uni, un
blend mode, un mask et un pointillé ont leur texte de groupe
(`pourLesVariants`, `unsupportedProperties.ts`) ; un réglage « mixed » et un
réglage de texte n'en ont pas, une racine n'étant jamais un texte. Dans
`resolveGroup`, le vertical gap « Auto », des côtés reliés à des variables
différentes, deux réglages qui se contredisent et des côtés sans variable d'un
groupe latéral ont aussi le leur. Des côtés sans variable d'un groupe qui ne
publie rien gardent une ligne par racine : le texte retenu dit que les côtés
reliés sont transmis. Dans `flexLayout.ts`, l'alignement d'auto layout
illisible et la piste de grille illisible d'une racine ont leur texte de
groupe. L'alignement illisible et le `layout grow` hors menu d'un enfant de
racine gardent le nom de l'enfant et perdent celui de la racine : les enfants
de tous les variants partagent une phrase. Dans `extractSlotTokens.ts`, une
couleur sans variable, un alignement de stroke illisible et deux fills
superposés ont le leur ; la couleur sans variable ne compte pas ses peintures,
leur nombre changeant d'un variant à l'autre. Une couleur qui change de rôle et
une variable introuvable gardent leur phrase : la première nomme deux calques,
la seconde ne s'écrit déjà qu'une fois. Les
représentants de tailles d'un wrapper ne sont pas des racines du set exporté et
gardent le nom de leur variant.

##### Passage à la ligne : les mots du message

Sous le wrap, Figma scinde son champ gap en deux. Les messages emploient donc «
horizontal gap » et « vertical gap », les intitulés que le panneau affiche.

#### 9. Échantillon de maquette

Ce qu'un échantillon contient, ce qu'il n'a pas le droit de porter et comment
ses adresses se résolvent est décrit par [9. Échantillon de
maquette](../../docs/format/FORMAT.md#9-échantillon-de-maquette). Ce document garde ce
que le moteur relève dans Figma, et ce qu'il omet plutôt que de deviner.

**Une notice, jamais un avertissement.** Deux échantillons là où le design en
attendait un révèlent un libellé retouché dans un seul variant. Le constat suit
ses jumeaux sur la structure et la composition, et emprunte le même canal : rien
ne manque, rien n'est à corriger.

#### 7. Intention et documentation des props

**[7. Intention et documentation des
props](../../docs/format/FORMAT.md#7-intention-et-documentation-des-props) porte toute
cette section, et ce cas limite demande d'être nommé.**

La grammaire des règles décrit ce que le moteur lit dans Figma, donc ce
document. Une instance de `.componentRules` sur la même page, dont le calque
`component-name` écrit le nom du composant documenté ; une instance de
`.ruleItem` par règle, dont un calque nomme le tag. Un calque lu qui contient
le marqueur `[À compléter]` rend sa règle, ou son conteneur, non rédigé. Les noms se
comparent sans casse, espaces, tirets ni soulignés ; seule l'instance la plus proche
du calque `component-name` compte, et deux composants de la page au même nom ainsi
compacté ne lisent aucun conteneur (point `nom-compacte-double`).
Chaque règle n'a de sens qu'à côté du champ qu'elle remplit : `@icons` et sa
politique, son slot, sa prop runtime, ses variants forment une seule
explication, et la couper en deux la rendrait illisible des deux côtés.

La lecture des règles porte sur la page courante. Le relevé des dépendances
porte sur la page du maître de chaque dépendance : un conteneur ne déclare une
dépendance que posé sur la page du maître qu'il documente. L'analyse ne charge
que ces pages, une à une, et en garde le relevé jusqu'au prochain `nodechange`
de chacune. Deux conséquences en découlent :

- une dépendance venue d'une bibliothèque n'est jamais reconnue. Son maître n'a
  aucune page dans le fichier, et ses règles vivent dans le fichier de la
  bibliothèque. Le contrat du parent la décrit par ses calques, et l'analyse la
  signale comme un composant imbriqué sans règles ;
- un fichier qui range ses règles sur une page de documentation ne déclare pas
  les dépendances documentées là. Le geste de création pose le conteneur à côté
  du composant, donc sur la page de son maître. Si le composant a changé de page seul, le diagnostic demande de déplacer ses règles à côté de lui.

Le relevé ne descend pas dans les calques masqués d'une instance : un calque
`component-name` masqué dans une instance ne déclare aucune dépendance.

La frontière entre les deux documents tranche ce cas : une règle à cheval va du
côté du consommateur, et le moteur y renvoie, puisque le moteur a le code sous
la main et non le repository qui lit l'artefact. Cette section est donc un
renvoi voulu, et non un oubli du dédoublonnage.

#### 8. Rendu sémantique et garde-fous

Toute propriété pertinente sans variable liée → warning précis (calque +
propriété), non exportée, **export non bloqué**. C'est la seule décision de ce
document dans cette section : le rendu d'un rôle et sa participation à la mise
en page appartiennent au format, [8.
Rendu sémantique et
garde-fous](../../docs/format/FORMAT.md#8-rendu-sémantique-et-garde-fous).

### Ce que l'export écrit

#### Le nom du fichier, et ce qu'il unifie

Le moteur ne choisit pas librement le nom de ce qu'il dépose : il projette le
nom Figma par `codeIdentifier`, l'unique autorité du kit sur cette question, et
n'écrit nulle part une seconde règle de nommage. La forme obtenue et les
exemples qui l'illustrent sont [du
format](../../docs/format/FORMAT.md#fichier-et-exemple) ; ce qui appartient au moteur
est qu'il conserve le nom Figma **intact** dans `name` à côté de l'identifiant
projeté. Aucune des deux valeurs ne se déduit de l'autre en sécurité, et publier
les deux évite au consommateur d'avoir à inverser une normalisation qui perd de
l'information.

**La surface publique du composant.** Le moteur lit l'API propre du Component ou du Component Set sélectionné.
Une instance est exposée quand elle porte `isExposedInstance` sans passer par une autre instance. Un Component n'a pas de champ `exposedInstances` dans l'API de Figma, et la capture d'un vrai document n'en rend aucun sur ses variants.
Il y ajoute les props de chaque instance exposée des variants, avec les clés et
les pertes que décrit [FORMAT.md, 1. Props](../../docs/format/FORMAT.md#1-props).
Une pièce exposée apporte aussi les props de ses propres instances exposées, sur autant de niveaux que Figma en montre.
Pour une dépendance posée dont le variant expose une instance, le moteur lit aussi tous les variants et les règles de la dépendance. Il en tire les clés que les `args` de l'échantillon portent ([FORMAT.md, 9. Échantillon de maquette](../../docs/format/FORMAT.md#9-échantillon-de-maquette)).
Le contrat 15.0 publie la `source` de chaque prop exposée, relative à son propriétaire, comme le décrit
[FORMAT.md](../../docs/format/FORMAT.md#pièces-internes-150).
Le moteur lit toute la liste des valeurs préférées d'un échange ou d'un slot, et ne publie, à la fin de l'assemblage, que celles dont il
résout le nom. `preferredValuesOmitted` compte les autres, chez le propriétaire et chez la prop exposée qui copie la sienne.
Le `default` d'un échange nomme le composant ; `defaultArgs` (15.2) porte le réglage de l'instance que le variant de référence pose à sa place. Le moteur le lit sur le calque lié par `mainComponent`, avec la lecture d'`args` d'une dépendance, et le publie quand cette instance pose le composant du `default` et que son contrat publie au moins une prop réglée. Quand le variant de référence ne pose pas l'instance, le moteur lit les autres variants, et publie leur réglage s'il est le même partout.

Les dimensions géométriques ne figurent que dans la vue exacte de chaque variant :
le contrat n'a pas de `structure.sizes`, et le moteur ne relève aucune
dimension par taille à part. Un axe de tailles ne sert plus qu'à élire le calque
de layout (`findSizeRepresentatives`). Toute la typographie appartient au catalogue `textStyles` et aux usages exacts de chaque
`variantViews`.

#### Composition et dépendances

Ce que `composes` et le cadre de dépendance contiennent est décrit par
[Composition et dépendances](../../docs/format/FORMAT.md#composition-et-dépendances).
Ce document garde la façon dont le moteur reconnaît une dépendance dans l'arbre
Figma, et ce qu'il en dit.

#### Métadonnées

Le moteur écrit dans `meta.diagnostics` tout ce qu’il a eu à signaler en lisant
Figma, et rien de plus : **un diagnostic parle de l’export, jamais du
composant.** La forme d’une entrée et la règle qui la relie à
`coverage.portable` appartiennent au format et sont décrites
[là-bas](../../docs/format/FORMAT.md#métadonnées) ; ce qui relève du moteur est ce
qu’il décide d’émettre.

**Ce qui entre dans ce catalogue est borné :** un constat n’y est écrit que s’il
bloque l’export, s’il rend le contrat partiel, ou s’il demande une vérification
ou une correction dans Figma. Une transformation entièrement prise en charge :
une piste `FIXED` publiée en pixels, la distance aux bords d’un calque hors du
flux, une rotation, la structure propre à un variant que sa vue exacte conserve,
ne produit aucun diagnostic. Elle est décrite ici et dans le format ; l’écrire à
chaque export ferait relire au designer le fonctionnement interne de l’exporteur
pour lui dire qu’il n’a rien à faire.

Le classement se fait au moment d’écrire, dans `analyse/resultat.ts` et `exportComponent.ts` : une perte
de projection portable l’emporte sur le reste, de sorte qu’un même texte relevé
des deux côtés dégrade bien `coverage.portable`. Les messages sont dédoublonnés
par leur texte : deux extracteurs qui concluent la même chose ne le disent
qu’une fois.

**`meta.figma.url` est absent des contrats produits aujourd’hui, ce qui est un
état normal du format.** L’URL se construit depuis `figma.fileKey`, que l’API ne
donne qu’aux plugins déclarant `enablePrivatePluginApi`, un drapeau réservé aux
plugins privés d’une organisation. Le plugin se distribue par la Figma
Community, le drapeau est donc retiré du manifest et la clé n’arrive jamais. `url` reste optionnel dans le schéma,
sans changement de version : un contrat produit avant cette décision le porte
encore, et un lecteur doit accepter les deux.

La traçabilité repose donc sur `nodeId` et `fileName`, que le contrat porte
toujours, et que le corps de la demande de fusion annonce sur sa page de couverture.
Une revue y constate si cette traçabilité suffit. **L’absence de lien ne produit
aucun diagnostic** : elle n’est plus l’exception mais la règle, et un constat
que le designer ne peut pas corriger, répété à chaque export, apprendrait à
survoler la liste qui porte les gestes à faire.

---

## Partie 2 — Export tokens

La forme de `tokens.json` est décrite par [Partie 2 : Export
tokens](../../docs/format/FORMAT.md#partie-2--export-tokens). Ce document garde la
lecture des variables et des styles Figma, leurs collisions et leurs alias.

L'export reconnaît une opacité par son scope `OPACITY` (ou `COLOR_OPACITY` rendu par l'API), sinon par le repli du segment `opacity` sans scope précis contraire. Une variable citée comme opacité par une couleur composée porte aussi cette unité. Ses maillons d'alias FLOAT gardent cette unité dans chaque mode et surcharge. Une variable FLOAT dont la valeur par défaut cite une opacité prend aussi cette unité. Un scope précis contraire sur une variable publiée produit un point bloquant qui la nomme. La [forme publiée](../../docs/format/FORMAT.md#partie-2--export-tokens) fixe les fractions et la lecture des fichiers précédents.

La vue Tokens regroupe les collections locales puis les libraries sous Variables.
Le titre du groupe ne porte aucune case. Chaque collection a sa carte cochable
dès l'ouverture. Chaque carte porte le signe de sa sorte, le compte de ses
variables et celui de ses changements. Le compte des changements disparaît à
zéro. Une collection écartée indique son exclusion et porte le compte rouge des
variables retirées. Un dossier exclu réduit le compte exporté. Les cartes de
styles se rangent sous Styles dans l'ordre Textes, Ombres, Dégradés, avec les
signes `text-style`, `usage-effet` et `degrade`. Une sorte sans style n'a pas de
carte. Chaque carte reprend les dossiers cochables des collections. Les styles
sans `/` se rangent sous Sans dossier. Le moteur construit les seuls styles
choisis. Textes arrive ouvert. Une sorte nouvelle arrive cochée. Le poste conserve les exclusions.
Un fichier local sans collection se retrouve par les key de ses styles.
Un fichier avec collections conserve sa clé de rangement précédente.
Une collection décochée se dit dans la tête des seules sortes dont un style
choisi utilise ses variables.

Un point bloquant nommé se lit dans la collection ou la sorte de styles concernée. La carte porte
son compte bloquant et s'ouvre sur le constat. Les points sans collection,
les avertissements non bloquants et les alertes du choix précèdent la bande
des changements, puis la liste. Avec des styles, le pied compte les variables
et les styles choisis. Sans style, il compte les variables et les collections.
Il refuse un choix non lu ou sans collection ni style choisi. Son rappel de
blocage ouvre la première carte bloquante, la marque et la fait défiler dans
la vue.

Une case de dossier de styles met les cartes à jour par les fonctions pures
du choix. Le Worker construit ensuite le contenu. Publier reste grisé jusqu'à
sa réponse. Le choix rangé et la clé de calcul comptent les dossiers de styles.

La tête d'une collection déplie ses dossiers comptés, ses modes et ses
collections étendues. Le dépliage survit à un nouveau choix. Le mode par défaut
reste verrouillé. Écarter une collection étendue écarte et verrouille ses
descendantes. La recocher les libère. Un dossier écarté cité par d'autres
variables porte une alerte d'information qui les compte.

Le message du dépôt porte ses axes déclarés sous `modes`. La vue verrouille
la collection correspondante, ses modes et son dernier dossier coché, avec
leur raison au survol. Un choix non lu rend toutes les rangées inactives.

Le choix publié vient de la lecture de la dernière publication, même quand le
poste fournit le choix courant. Un écart entre les deux choix s'affiche en tête.
Un choix local tout coché face à une exclusion locale publiée avertit aussi dans
le pied. Les libraries décochées et les entrées sans paire ne déclenchent pas
cet avertissement. L'interface ne change aucune case pour résoudre cet écart.

**1. Lister**,
```ts
const collections = await figma.variables.getLocalVariableCollectionsAsync();
const variables   = await figma.variables.getLocalVariablesAsync();
const profil      = figma.root.documentColorProfile;
```

`lireLesVariables` lit une fois les styles locaux de texte, d'effet et de
peinture, sans charger de police. La lecture copie leurs champs de valeur et
leurs liaisons en objets simples. `liaisonsDesTextStyles` se déduit des copies
de texte. Une erreur de lecture d'une sorte conserve les variables et les
autres sortes de styles.

`demanderLesLocales` demande les cinq listes locales ensemble. Chaque variable et chaque
collection se copie une seule fois, et ses alias se cherchent dans la copie. La copie rend la
main à Figma toutes les 100 ms à l'ouverture. À Publier, elle ne s'interrompt pas : une retouche
du fichier ne tombe pas au milieu. Les variables de library se demandent 8 à la fois
(`REQUETES_EN_VOL` du socle), par vagues, et se rangent dans l'ordre des demandes.
`avancement-de-la-lecture` donne l'étape et son compte à l'écran de chargement.

`instantaneDeLaLecture` détache ces copies avec les variables. Le transfert
JSON conserve les styles jusqu'au Worker de l'écran. Les calculs ne relisent
aucun style de Figma. La trace `[ucm:mesure-tokens]` mesure la lecture et la
copie des styles dans `lireLesStyles`, à part de la copie de l'instantané.

La lecture transporte aussi la structure du fichier, lue par
`architectureDuDocument` du kit. Le Worker et le repli du sandbox appliquent
la même construction, dans `tokens/stylesComposes.ts`, appelée par
`construireLesTokens`. Un fichier qui porte seulement des styles peut produire
`tokens.json`.

Les textes deviennent des typographies. Les effets deviennent des tableaux
d'ombres dans leur ordre Figma. Les peintures de dégradé deviennent des tableaux
d'arrêts. Le chemin du style passe par `joinTokenPath`, sous la branche réservée
de sa sorte. La description non vide devient `$description`. La
[forme publiée](../../docs/format/FORMAT.md#partie-2--export-tokens) fixe les
conversions et les réglages conservés dans `com.ucm.figmaStyle`.

Un champ lié cite la première variable publiée de sa chaîne (D2). Une library
cochée publie aussi les variables que seuls les styles atteignent. Une couleur
liée peut citer une variable de couleur composée. La référence conserve alors
les modes et l'opacité de cette variable. Une graisse cite son token seulement
s'il est publié en `number`. Sinon, le style écrit le poids reconnu et conserve
la référence texte dans `com.ucm.figmaStyle.fontStyle`. Un champ de longueur (taille,
interligne et espacement en pixels, mesures d'une ombre) ne cite qu'un token publié en
`dimension` : une variable publiée en `number` bloque le style.

Une conversion d'interligne en pixels conserve la référence de hauteur dans
l'extension et écrit le rapport. L'espacement en pourcentage conserve sa mesure
Figma dans l'extension et écrit la dimension calculée. La construction compare
les valeurs finales dans les modes et les extensions des variables atteintes.
Une différence que la valeur publiée perd bloque le style.

Le référentiel du kit définit les champs liables et leurs règles de valeur en
dur (`CHAMPS_DES_STYLES`, `champsEnDurDuStyle`), que C95 d'Architect emploie aussi.
Une valeur en dur reçoit un constat « à vérifier » en structure libre. Elle
bloque en structure UCM. Les [champs des styles du kit](../kit/invariants/referentiel.md#champs-des-styles)
appliquent D6 aux valeurs neutres avant leur conversion en CSS. Un champ requis
absent ou illisible bloque le style sans compter comme en dur.
Un interligne Auto, une graisse inconnue, un flou,
un type d'effet ou de peinture inconnu et une collision de chemins bloquent
aussi. Chaque constat nomme le style, le champ et la correction dans Figma.
Un style de peinture sans dégradé reste hors de l'export. Plusieurs peintures
ne peuvent pas former un seul token de dégradé.

Une erreur de lecture des styles d'effet ou de peinture reçoit le même constat
non bloquant que celle des styles de texte. Les autres sortes restent lues.

**Le profil colorimétrique se lit sur le document, une fois par export.**
`documentColorProfile` vaut `SRGB`, `DISPLAY_P3` ou `LEGACY`. Les deux premiers
donnent `srgb` et `display-p3`. Figma range les canaux d'une variable dans le
profil du document : l'export les recopie sans conversion ni arrondi.

`LEGACY` désigne un fichier créé avant la gestion des couleurs de Figma. Figma
le rend dans le profil préféré de la personne qui le regarde, ou en sRGB faute
de préférence : aucun profil n'est déclaré dans le fichier, et un réexport n'en
trouve pas. L'export écrit alors `srgb` et avertit une fois par export, jamais
une fois par couleur (`avertissementDeProfil`). Le message dit qu'aucun profil
de couleur n'est choisi, que les couleurs sont publiées en sRGB, et demande de
choisir sRGB ou Display P3 dans le menu **File color profile** de Figma. Le
plugin ne le choisit pas à sa place : un export ne modifie pas le document.

**Le type d'une graisse `STRING` se décide sur tout le graphe, avant d'écrire.**
L'index des variables est construit d'abord, puis chaque `STRING` reçoit un type
une seule fois, sur l'ensemble de ses modes :

1. chaque valeur littérale est classée par `poidsDeGraisse()`, la table
   partagée du kit, que le plugin ne recopie pas ; un nom italique (« Bold
   Italic ») ou de chasse (« Condensed Bold ») reste une chaîne, car le poids
   perdrait l'italique ou la chasse ;
2. chaque alias est suivi jusqu'à une variable dont le type est décidé ;
3. une variable dont le chemin contient le segment `fontweight` ou
   `font-weight` devient `number` si tous ses littéraux sont reconnus et si
   tous ses alias aboutissent à `number` ;
4. une variable faite uniquement d'alias devient `number` si toutes ses cibles
   aboutissent à `number`, même quand son propre nom ne contient pas ce
   segment ;
5. toute autre combinaison reste `string`, un mode sans valeur compris ;
6. une cible absente de l'index garde son avertissement et force `string` ;
7. une boucle, que Figma refuse de créer, est détectée par l'état de visite et
   force `string`, sans récursion infinie.

`graissesNumeriques` (`tokens/graisses.ts`) applique ces règles. La décision
est mémorisée par variable : elle ne dépend ni de l'ordre des
variables, ni de celui des collections, ni de celui des modes. La sérialisation
vient ensuite et publie chaque littéral reconnu en poids. Un alias reste une
référence et ne devient jamais le nombre qu'il résout. La table ne s'élargit
pas pour cette commande : la chaîne `"700"` n'y figure pas et reste `string`.

**Le type d'une famille `STRING` se décide sur une composante, pas sur une
feuille.** `figma.getLocalTextStylesAsync()` est appelé une fois par export, et
ses liaisons entrent dans la décision. Le graphe est celui des alias entre
variables `STRING`, arêtes de tous les modes confondues, restreint à celles que
`graissesNumeriques` n'a pas retenues. Chaque composante connexe reçoit un seul
type :

1. une liaison `TextStyle.boundVariables.fontFamily` vers un membre est une
   preuve positive ;
2. un membre dont les scopes portent `FONT_FAMILY` sans `ALL_SCOPES`,
   `FONT_STYLE` ni `TEXT_CONTENT` est une seconde preuve positive ;
3. une liaison vers un membre par un autre champ de chaîne du text style,
   `fontStyle` ou `fontWeight`, est un conflit ;
4. un membre dont les scopes portent `FONT_FAMILY` à côté de l'un des trois
   scopes ci-dessus est un conflit : le scope déclare une intention, il ne
   prouve pas l'exclusivité ;
5. un alias qui quitte l'ensemble des candidates est un conflit, la composante
   ne pouvant plus recevoir un type commun ;
6. une preuve sans conflit publie toute la composante en `fontFamily` ; une
   preuve avec conflit la laisse en `string` sous un constat ; une composante
   sans preuve reste `string`.

`famillesDeTokens` (`tokens/familles.ts`) applique ces règles. La décision
porte sur la composante et non sur la feuille courante : `resolveRoot` ne suit
que le mode par défaut, et une variable dont un autre mode alias une famille
recevrait sans cela un type différent de sa cible. Un nom de token n'entre
jamais dans la décision ; un segment `fontfamily` sur une composante sans
preuve produit un constat, et rien d'autre.

Une preuve porte sur les text styles **locaux**. Un style publié par une
bibliothèque relie les variables de cette bibliothèque, absentes de cet export.
Une erreur de lecture des text styles ne type aucune variable, et le constat
nomme le geste.

**Une `TIMING` est une durée, une `EASING` est une courbe ou rien.** Figma
compte une `TIMING` en secondes, et l'export recopie ce nombre sous l'unité
`s`, sans conversion ni arrondi. Une `EASING` se convertit dès que l'API joint
ses quatre points à la valeur, quel que soit son `type`. `CUSTOM_CUBIC_BEZIER`
les porte, et Figma joint aussi ceux de certains préréglages, dont « Ease in
and out back ». `LINEAR` a une courbe par définition. Un ressort n'en a jamais,
même accompagné de points. La validation exige quatre nombres
finis, et ne borne que les abscisses, à `[0, 1]` : DTCG laisse les ordonnées
libres, et une courbe à dépassement est valide.

`easingsSansCourbe` (`tokens/mouvement.ts`) relève, avant la construction de
l'arbre, chaque variable `EASING` qu'un seul de ses modes empêche de publier,
mode d'une collection étendue compris (« Extension / Mode »).
Ces variables quittent l'index : elles n'ont pas de feuille, un constat nomme
chacune et son mode, et un alias qui les vise suit la politique des cibles
absentes en nommant la variable à corriger.

Le constat dit ce que l'API rend, et non la section du sélecteur de Figma. Un
préréglage dont l'API ne joint pas les points porte pourtant une courbe dans
Figma : écrire qu'il n'est pas une courbe de Bézier serait faux. Cinq
causes s'écrivent donc séparément : les points absents d'un préréglage, un
ressort, reconnu à son `type` ou au champ `easingFunctionSpring`, un `HOLD`,
une courbe personnalisée sans ses quatre points, et une abscisse hors de
`[0, 1]`. Les trois premières demandent de changer d'easing, les deux
dernières de corriger la courbe en place. Publier le nom d'un préréglage sous
un type qui promet une courbe, ou une courbe choisie à sa place, tromperait le
développeur ; refuser l'export entier priverait le fichier de toutes ses
couleurs pour une animation.

**Les six types de variables sont traités sans branche par défaut.** `dtcgType`
et `formatValue` énumèrent les membres de `VariableResolvedDataType`, et un
septième membre des typings produit une erreur de compilation. Sans cette
borne, un nouveau type de Figma entrerait dans `tokens.json` sous
`$type: "string"` avec la valeur brute que l'API rend, ce que l'invariant de
portabilité interdit.

**La marque de version vient de la constante du kit.** Le moteur écrit
`TOKENS_FORMAT_VERSION` sous `$extensions["com.ucm.formatVersion"]`, à la racine
et avant les groupes. Les Réglages annoncent le module et la version lus dans
le fichier produit.

**Un axe se décide par collection, avant l'arbre.** `axesDesCollections` examine
une fois par export chaque collection à plusieurs modes, et chaque collection à
un seul mode que des collections étendues surchargent. La clé de son axe vient
de `prefixeDeCollection`, la fonction que `joinTokenPath` emploie pour le chemin
de ses variables : les deux ne peuvent pas diverger. L'axe est écarté sous un
constat quand son préfixe est vide, quand une autre collection à modes porte le
même préfixe, quand un mode n'a pas de nom ou quand le mode par défaut est
introuvable. Deux modes au même nom normalisé l'écartent sous le constat de
`modeCollisionWarnings`, un par nom en collision, dont l'impact dit que les modes
de la collection ne se généreront pas. `buildLeaf` écrit `com.ucm.axis`
sur la feuille d'un axe retenu, et la racine déclare les axes qui portent au
moins une feuille exportée, dans l'ordre des collections. `buildLeaf` recopie
`Variable.description` dans `$description`, entre `$type` et `$extensions`,
quand le texte contient autre chose que des espaces.

**Les collections étendues se lisent à titre expérimental.** Une collection dont
`isExtension` vaut `true` n'est pas un axe : ses variables et ses modes sont
ceux de sa collection racine, si bien que le résumé des tokens et
`modeCollisionWarnings` l'écartent. Chaque axe retenu reçoit les extensions dont
`rootVariableCollectionId` désigne sa collection. Le nom d'une extension est son
nom normalisé en un segment, `/` devenant `-` ; sa parente est `base` quand
`parentVariableCollectionId` désigne la racine. Chaque mode d'extension remonte
`parentModeId` jusqu'au mode de la racine, dont il prend le nom.
`variableOverrides` donne les surcharges, écrites creuses sous
`com.ucm.extensions` par la même mise en forme que les modes. Une extension dont
le nom CSS (`tokenCssVariable`) est vide ou vaut `base`, deux extensions de même
nom CSS ou une parente absente du fichier écartent toutes les extensions de
l'axe sous un constat. `ucm tokens css` déclare les extensions d'un axe sous
`axeDesExtensions` : une collection dont le préfixe donne ce nom CSS écarte
aussi ces extensions, sous un constat qui la nomme. Un axe à plusieurs modes
reste publié ; une collection à un seul mode dont toutes les extensions sont
écartées ne devient pas un axe.
Une extension locale dont la racine est dans une bibliothèque surcharge des
variables absentes du fichier : un constat par collection distante nomme ses
extensions.

Ce qui reste à mesurer sur un fichier Enterprise réel : la collection que
`variableCollectionId` désigne pour une variable héritée, les clés que rend
`valuesByModeForCollectionAsync`, ce que l'API rend pour une extension de
bibliothèque, et si Figma accepte une surcharge qui ferme un cycle d'alias.
Le plugin ne détecte pas ce cycle ; `ucm tokens css` le refuse. La décision de type d'une graisse et d'une famille ne lit pas les
surcharges : un nom de graisse que seule une surcharge porte reste la chaîne de
Figma, sous un constat qui nomme la collection étendue et le mode.

**Une couleur composée se lit comme un alias, et s'écrit en couleur.**
Figma rend dans `valuesByMode` la forme `{ color, opacity }`
(`VariableComposedColor`, absente de `@figma/plugin-typings` 1.138.0), dont
[FORMAT.md](../../docs/format/FORMAT.md#partie-2--export-tokens) décrit les
formes. Au moins un membre est un alias. `couleurComposee`
(`plugin-socle/src/composant/variables.ts`) est la seule porte qui lit la forme.
Elle rend la couleur (`alias` ou `rgba`) et l'opacité (`alias` ou `fraction`,
ramenée dans `[0, 1]`), ou null quand un membre est invalide ou qu'aucun n'est un
alias. `maillonDAlias` (`tokens/exportTokens.ts`) réunit cette forme et l'alias
simple, et chaque lecteur de chaîne d'alias de ce fichier (`resolveRoot`,
`buildLeaf`, `constaterLesAliasesManquants`) passe par lui. Les lecteurs de
`graisses.ts`, `familles.ts` et `mouvement.ts` gardent `firstVariableAlias` : ils
ne lisent que des variables `STRING` et `EASING`, qui ne portent jamais d'opacité.

`couleurFinale` suit la chaîne par `variableById` et `collectionById`. À chaque
maillon, la cible se lit dans le mode de sa collection qui porte le même nom
normalisé que le mode que l'export décrit (celui de la feuille ou de la valeur
de `com.ucm.modes`, gardé d'un bout à l'autre de la chaîne), sinon dans le mode
par défaut de cette collection. Un maillon peut être un alias simple ou une
couleur composée. La chaîne s'arrête sur une couleur littérale ou sur une couleur
brute composée, dont l'alpha se multiplie par l'opacité de chaque couleur
composée rencontrée. `sourceDOpacite` résout une opacité liée par la même
règle de mode : elle suit les alias simples de variables FLOAT jusqu'à un
nombre, qu'elle divise par 100 et borne à `[0, 1]`. Une cible illisible, un
cycle ou une valeur qui n'est pas une couleur (ou, côté opacité, pas un nombre
fini) donnent `null`. Le constat des alias manquants voit la couleur et
l'opacité : un catalogue ne porte qu'un alias par mode et par entrée, donc le
second alias d'un mode entre dans une entrée de plus, sous une clé propre, et le
constat reste unique par variable. Une surcharge d'extension qui est une couleur
composée s'écrit en couleur finale, sans entrée d'extension.

**Un alias vers une variable exclue ou de library suit sa chaîne (D2).**
`suivre` traverse une variable exclue par le choix ou une variable de library
non publiée comme une variable exportée. La chaîne s'arrête sur la première
variable exportée citable, que la feuille cite, sinon sur la valeur finale, que
la feuille écrit. Chaque maillon prend le mode du même nom normalisé que celui de
la feuille, sinon son mode par défaut. La chaîne garde le nom du mode de la
feuille d'un bout à l'autre. Elle ne cite pas une variable exportée dont ce mode
est écarté : la feuille porte alors la valeur finale.

**Une library cochée publie les variables que les valeurs exportées atteignent.**
`bibliothequesAPublier` suit les chaînes des valeurs exportées par
`parcourirLesChaines`, le parcours que le relevé des collections emploie aussi.
Les variables atteintes et celles que leurs chaînes traversent sortent sous le
préfixe de leur collection, avec tous leurs modes. Une library à plusieurs modes
devient un axe. Les versions d'une collection de même `key` publient sous le
préfixe de la version principale, celle qui porte le plus de variables
(`versionPrincipale`). Elles prennent son axe quand leurs modes se concilient, et `$value` de leurs
feuilles porte alors le mode que `default` nomme dans cet axe, même quand le mode
par défaut de leur version diffère.
Une library décochée ne publie rien et donne ses valeurs (D2).
`conflitsDePublication` rend deux conflits bloquants. Le premier vient d'une
library publiée au même préfixe qu'une autre collection publiée. Le second vient
de versions de library aux modes inconciliables : l'une a plusieurs modes, et
leurs modes diffèrent. Deux collections locales de même préfixe gardent les
constats des axes et des collisions de chemin.

**Un fichier peut tenir deux copies d'une même variable de library.** Figma
garde pour chaque lien la version de la variable que ce lien a reçue. L'API rend
alors deux variables de même `key`, dont les identifiants finissent autrement
(`VariableID:<key>/726:179` et `VariableID:<key>/551:2`), parfois dans la même
collection et avec des valeurs différentes. Une variable supprimée puis recréée
dans la library donne deux `key` pour un même nom, que Figma refuse à deux
variables vivantes d'une collection. Le designer ne peut renommer aucune des
deux : le fichier publie une copie, et un lien vers l'autre s'écrit par sa
valeur, comme un lien vers une library décochée (D2). L'API ne dit pas quelle
copie est la plus récente ; la plus citée se publie, pour garder le plus de
liens. Une valeur qui change selon le mode ne tient pas dans un littéral, donc
l'export reste bloqué.

**La liste montre une carte par library.** `lireLesVariables` relève le nom de
chaque library citée par `figma.teamLibrary` (permission `teamlibrary`), rapproché
par `key` de collection ; sans entrée, ou sur erreur de l'API, la carte porte le
nom de la collection distante. Une library arrive décochée (M13). Le nombre de
variables qu'elle affiche, ses conflits de publication et les cibles de library
illisibles que les valeurs exportées atteignent suivent le choix : le Worker les
recalcule dans `vueDuChoix` et l'écran les rend par le message `vue-du-choix`. Une cible
illisible atteinte depuis une valeur exportée désactive Publier (M15) et la publication
la refuse sur sa lecture neuve ; une cible que seule une collection exclue atteint ne
bloque rien.

`buildLeaf` écrit `com.ucm.aliasOpacity` (`EXTENSION_ALIAS_OPACITE_TOKENS`) en
dernier dans `$extensions`, par nom de mode normalisé, et pour les seuls modes
dont la valeur est une couleur composée. `reference` cite la première couleur
exportée de la chaîne. `opacity` porte le produit des opacités traversées avant
elle, ou de toute la chaîne sans couleur exportée citée. `opacityReference`
existe seulement quand l'opacité est la valeur d'une seule variable exportée,
sans autre opacité traversée. Une référence sans cible exportée est omise, jamais
`null`. `null` reste réservé à l'échec d'une chaîne. Une collection à un seul
mode écrit aussi l'extension.

**Un export filtré ne perd aucune valeur sans le dire.** `modesPerdus` compare
les feuilles produites à l'export complet, où chaque library lue est cochée, par le lecteur du kit
qui choisit les modes et les surcharges. Chaque variable exportée qui perd une
valeur est nommée dans un constat bloquant, relais exportés compris. Son élément
nomme chaque mode concerné et chaque variable citée de la collection aux modes
perdus, avec leurs noms Figma. Une surcharge nomme l'extension puis le mode.
La garde reçoit les clés de ces variables depuis le résultat de l'export.
Deux formes
qui donnent la même valeur finale ne produisent aucun constat.

**Un alias d'un autre type dans un mode se constate après l'arbre.** Le type
d'une feuille se décide sur la chaîne du mode par défaut. Une fois les feuilles
insérées, chaque valeur de mode ou de surcharge qui cite une feuille d'un autre
`$type` produit un constat : il nomme la variable, le mode, la collection étendue
pour une surcharge, et la cible, et dit le type de chacune
en mots de designer, « une longueur » ou « un nombre sans unité ». L'axe reste
publié, puisque la faute porte sur une liaison que le designer corrige dans
Figma.

**Un nom que la feuille CSS refuse se constate aussi après l'arbre.** Un token
dont `tokenCssVariable` ne rend aucun nom, deux tokens dont elle rend la même
propriété, et un token dont la propriété commence par
`PREFIXE_DES_INTERMEDIAIRES` restent dans le fichier. `ucm tokens css` refuse
pourtant d'en écrire la feuille. Le constat nomme les variables Figma.
Il montre leur nom commun dans le code en cas de collision. Si deux noms d'une
même collection ne diffèrent que par un signe moins devant un nombre final,
le constat explique sa disparition.
Il propose d'écrire ce signe avec le mot `negative` (`sizing/-4` devient
`sizing/negative-4`), par `segmentDeToken` du kit, si ce nom évite les
collisions dans l'export. Les deux lisent les mêmes refus, par `refusDesNomsCss` du kit.

**Un token d'un seul mot se constate, car un contrat ne peut pas le citer.** Une
variable `Brand` de la collection `Brand` donne le token `brand`, sans point. Le
token reste dans `tokens.json` sous ce nom. Le contrat d'un composant qui
l'utilise omet la valeur. Les deux exports demandent au designer d'ajouter un mot
au nom de la variable, par `constatDuTokenDUnSeulMot` du socle.

**Un texte écrit entre accolades se constate, car un lecteur y voit un alias.**
Une variable `STRING` dont un mode exporté vaut `{a.b}` garde ce texte dans
`$value`. Une surcharge d'extension qui vaut `{a.b}` se constate de même. Le DTCG n'a pas d'échappement pour cette forme. L'export demande au
designer de retirer les accolades.

---

## Partie 3 — Configuration et dépôt sur une forge

La destination se choisit dans le pied de chaque mode. Le tiroir superposé au
corps propose les dépôts enregistrés et le téléchargement sur le poste. Chaque
option de dépôt donne son nom, sa branche et sa forge. Le tiroir donne aussi
accès à l'ajout et à la gestion des dépôts. Sans dépôt, il ouvre directement
le formulaire d'ajout. La gestion conserve une carte par dépôt dans l'ordre
d'ajout. Le formulaire demande l'adresse, la branche de base et le jeton.
Chaque ouverture crée un formulaire neuf, sans reprendre le jeton saisi.
Une liste de dépôts illisible ouvre la gestion avec le constat et la
réinitialisation de la liste.

Le tiroir ne déplace pas le corps et n'est pas modal. Choisir une destination le referme,
et l'écran ne défile pas. Échap ou un clic dehors
le referment. Échap et le bouton de fermeture rendent le focus à la destination. Le pied ferme le
tiroir et désactive la destination pendant un envoi ou l'ouverture des Réglages.

La configuration est optionnelle et locale à la machine via
`figma.clientStorage`. Elle contient des dépôts, chacun avec son URL, sa branche
de base et son jeton, et le dépôt actif. Le jeton n'est jamais écrit dans le document Figma, renvoyé à l'UI après
sauvegarde, ni logué.

**Le poste range le choix de l'export de tokens et le dernier envoi.** Deux tables de `clientStorage`, `choixDesTokens` et `derniersEnvoisDesTokens`, vont de l'identité du dépôt, ou de `local:` et du nom du fichier Figma, vers le choix et vers l'aplati du dernier contenu publié ou téléchargé, avec son choix et sa date (celle de création de la demande que la forge rend). En export local, une entrée porte aussi les `key` des collections du fichier : le plugin n'a pas d'identité stable du document, et une entrée dont aucune `key` ne se retrouve est ignorée. Un aplati de plus de 1 Mo ne se range pas ; le total des aplatis reste sous 2 Mo, le plus ancien sortant d'abord. À l'ouverture, le choix vient du poste, sinon de `com.ucm.selection` de la dernière publication, sinon de l'état par défaut ; il est « non lu » quand le poste n'a pas de choix et que le dépôt n'est pas lu, ou que rien ne dit ce qui a été publié (ni fichier sur la base, ni demande ouverte, ni historique lu). Un choix « non lu » ne se range pas et désactive Publier. Un téléchargement de secours ne range aucun aplati.

**La forge se déduit de l'hôte de l'URL.** `github.com` désigne GitHub,
`gitlab.com` désigne GitLab, et toute autre adresse est refusée avec un message
qui nomme les deux hôtes. La carte d'un dépôt n'a pas de sélecteur de forge. Une
instance GitLab auto-hébergée reste hors périmètre : son domaine devrait figurer
dans le manifest au moment du build.

**L'adresse d'une page du dépôt est acceptée.** Sur GitLab, tout ce qui suit
`/-/` est retiré, puis la requête et le fragment ; le reste est le chemin du
projet, sous-groupes compris. Sur GitHub, les deux premiers segments forment le
repository. La branche et le dossier d'une adresse sont ignorés, parce qu'un nom
de branche peut contenir `/`. Sous le champ, la carte affiche le dépôt
retenu et, quand un chemin a été retiré, dit que `ucm.config.json` décide où vont
les exports. `lireAdresseDuDepot()` (`src/config.ts`) est l'unique lecture ;
l'interface l'importe.

| Forge | Jeton | Droits |
|---|---|---|
| GitHub | Personal Access Token fine-grained | **Contents: read/write** et **Pull requests: read/write** sur le repository |
| GitLab | jeton personnel fine-grained limité au projet, ou jeton de scope **api** | **Project: Read**, **Repository: Read**, **Branch: Read + Delete**, **Commit: Create**, **Merge Request: Read + Create**. En scopes : **api** seul, car `read_repository` et `write_repository` ne couvrent ni les merge requests ni l'API de commits |

**Un jeton ne part que vers le dépôt qui l'a reçu.** Le stockage range les
dépôts dans la clé `depots`, un tableau d'entrées `{ repoUrl, baseBranch, jeton }`,
et l'identité du dépôt actif dans `depotActif`. L'identité d'un dépôt est sa
forge et son projet, le projet en minuscules. Le jeton et l'adresse voyagent
dans la même entrée, écrite en une seule écriture : aucune étape ne les sépare.
L'adresse d'une entrée enregistrée ne change plus, et le sandbox refuse une
modification qui la changerait ; pour un autre projet, le designer ajoute un
dépôt. Un projet ne s'enregistre qu'une fois. `validateSettings()` valide
chaque entrée avec son propre jeton : l'ouverture, le pré-vol, la publication et
l'enregistrement passent tous par elle. À la saisie, un jeton dont le préfixe
désigne l'autre forge est refusé : `ghp_` et `github_pat_` pour GitHub, `glpat-`
pour GitLab. Un jeton qui contient un caractère hors de l'ASCII visible (espace,
retour à la ligne, caractère typographique) est refusé aussi, qu'il soit saisi
ou enregistré : `fetch` ne peut pas l'envoyer. Un jeton enregistré refusé
donne « Jeton refusé » sur le dépôt actif, avec la raison du refus. L'interface ne reçoit que la
présence d'un jeton, par dépôt.

| Geste | Écritures | Interruption entre deux écritures |
|---|---|---|
| Enregistrer un premier dépôt | `depots`, puis `depotActif` hors export local | Dépôt enregistré, aucun dépôt actif |
| Modifier la branche ou le jeton | `depots` | Aucune étape intermédiaire |
| Supprimer | `depots` sans l'entrée, puis retrait de `depotActif` si elle était active | `depotActif` désigne une entrée absente, lue comme « aucun dépôt actif » |
| Choisir un dépôt | `depotActif`, puis `exportLocal` à `false` | Dépôt actif changé, export local encore activé |

Une file du sandbox ordonne les écritures de la configuration et les lectures
qui préparent une analyse, une publication ou `settings` : une modification ne
peut pas relire la liste avant une suppression et l'écrire après elle. Deux
fenêtres du plugin ne partagent pas cette file. Une suppression et une
modification faites au même instant dans deux fenêtres peuvent encore faire
revenir une entrée.

**L'export local est une destination du pied.** Choisir le poste écrit la clé
`exportLocal`, absente par défaut. Ce choix retire la configuration de publication :
`loadConfiguration()` n'en rend aucune, et `depotActif` reste écrit pour le
rebranchement. Aucun test ne part à l'ouverture, et les exports sont
téléchargés. Le pied de publication montre le poste comme destination. Seul l'enregistrement d'un dépôt lance
encore un test, dont le résultat ne met à jour que la carte de ce dépôt. Le
premier dépôt d'une liste vide ne devient pas actif tant que l'export local
est activé. Choisir un dépôt dans le tiroir ou le connecter depuis sa carte
désactive l'export local et teste ce dépôt. Chaque destination retrouve son
propre choix de tokens. Une publication déjà lancée va à son terme vers le
dépôt lu à son départ.

La première ouverture reprend la configuration du plugin à un seul dépôt : les
clés `repoUrl`, `baseBranch`, `github_pat` et `forge_du_jeton`, où un jeton sans
`forge_du_jeton` appartient à GitHub. Une configuration valide devient la
première entrée, active ; une configuration invalide n'est pas reprise. Les
quatre clés sont ensuite effacées. L'écriture de `depots`, même vide, marque la
reprise faite : une ouverture suivante ne réimporte ni n'écrase rien. Une liste
`depots` illisible produit une erreur, et la reprise ne l'écrase pas.

La configuration ne contient aucun chemin. **L'endroit où un export atterrit
appartient au dépôt visé**, qui le déclare dans son `ucm.config.json` ou laisse
s'appliquer les défauts du kit ; la grammaire de ce fichier et ses valeurs par
défaut sont dans `packages/kit/src/format/configuration.ts`,
`CONFIGURATION_PAR_DEFAUT`. Un chemin rangé sur le poste du designer ne
servirait que face à un dépôt sans `ucm.config.json`, au moment précis où
`ucm check` applique ces mêmes défauts. L'export atterrirait alors hors de vue
du contrôle. Le plugin lit ce fichier au test de connexion, avant la
publication, pour que le designer découvre un fichier fautif avant de
travailler.

L'engrenage de la barre ouvre les Réglages par le bouton à icône du socle,
avec le signe `reglages` du kit. Les Réglages forment une page sans onglets,
fermée par le bouton à icône de sa tête. Ils portent la gestion des tokens,
la version du schéma, la mesure de la dernière analyse et le format de tokens
lu. La destination et les dépôts restent dans le tiroir du pied.
Le pied nomme le dépôt et sa branche. Une connexion refusée y donne accès à
la carte du dépôt actif. Le test lit le
dépôt (`GET /repos/{owner}/{repo}` sur GitHub, `GET /projects/:id` sur GitLab), puis sa
branche de base (`GET /repos/{owner}/{repo}/branches/{branche}`,
`GET /projects/:id/repository/branches/:branche`), automatiquement à l'ouverture, hors export local, et après chaque sauvegarde. Un 401, un 403 et un
404 donnent chacun leur cause et leur geste ; sur GitLab, le 404 dit que le
projet peut être privé et que le jeton doit y avoir accès. Un 404 sur la branche, le
dépôt étant trouvé, donne la cause `branche-introuvable` ; la publication la
reprend quand la référence de la base répond 404. Chaque appel de forge échoue
après `DELAI_D_APPEL_MS` (30 s, `src/forges/forge.ts`), comme un échec réseau. Le manifest n'autorise
que `https://api.github.com` et `https://gitlab.com`.

**Les mots d'une forge se lisent à un seul endroit.** `src/forges/termes.ts`
porte, pour chacune, le nom de la demande (« pull request », « merge request »),
son abréviation, le nom du dépôt, le nom et l'aide du jeton, les droits qu'un 403
réclame, les statuts de refus et de conflit, et ses limites. Tout texte du plugin
qui nomme une forge les lit ; aucun message ne teste la forge.

Chaque commande conserve son périmètre :

- **Exporter le composant** → demande contenant uniquement
  `{components}/{IdentifiantCode}/{IdentifiantCode}.contract.json` ;
- **Exporter les tokens** → demande contenant `{tokens}`, qui est un chemin de
  fichier et jamais un dossier, et les fichiers des sorties réglées (écrits ou
  retirés).

`{components}` et `{tokens}` sont les deux champs de `ucm.config.json`.

Pour un artefact modifié, le plugin écrit sur la branche
`ucm-exporter/export-{component|tokens}-{YYYYMMDD-HHmmss}` (le type d'artefact
et les secondes évitent toute collision quand on exporte le contrat puis les
tokens dans la même minute), ouvre une demande vers la branche de base, puis
l'ouvre dans le navigateur par défaut (`figma.openExternal` : l'iframe de l'UI
est isolée et ne peut pas naviguer elle-même). Le lien reste dans le compte rendu pour y revenir. Si le contenu
est identique (la comparaison ignore `meta.exportedAt`, régénéré à chaque
export) aucune branche ni demande n'est créée. Config absente ou invalide,
export local activé, ou erreur de la forge : repli automatique vers le téléchargement local avec message
explicite.

La séquence d'écriture appartient à l'adaptateur de la forge (`src/forges/`),
derrière le port `Forge` ; `src/depot.ts` porte tout ce qui n'en dépend pas.

`lireAvantEcriture` compose `lireLeDepot` (lecture du dépôt par le réseau) et
`jugerLeDepot` (jugement pur). Le jumeau se mesure à la seule dernière
publication connue. Pour les tokens, la lecture retrouve aussi la dernière version
du fichier dans l'historique de la branche de base, même après sa suppression.
Elle la date par la création de la plus ancienne demande fusionnée vers cette
base qui a apporté le commit, sinon par la date d'auteur de ce commit.
Le sandbox lit le dépôt et les variables à l'ouverture du mode Tokens et à chaque
Actualiser. Il copie les variables et transmet un instantané sérialisé par génération
à l'interface (`lecture-tokens`).
À l'ouverture du plugin, les lectures partent avant que l'interface soit prête
(`lecturesDOuverture`, `src/code.ts`) : la gestion des tokens, puis le dépôt et les listes
locales. `ui-ready` les prend une seule fois. La copie des variables, qui occupe Figma,
attend l'interface. Le parcours des sources des règles attend que les variables soient montrées.
La première lecture n'attend pas le dépôt. Les variables partent alors avec `provisoire`, et le
dépôt suit dans `depot-des-tokens`, sans renvoyer les variables. Entre les deux, le sandbox
tient le choix pour « non lu » : ni case ni publication ne partent. Une lecture suivante attend
le dépôt, car un choix sans dépôt remplacerait la vue déjà lue. Le Worker relève les collections, rapproche le choix
résolu du poste et du dépôt, puis calcule la vue et le contenu du choix affiché.
Une collection ou une library absente de ce choix porte sur sa carte la ligne
« Nouvelle depuis la dernière publication » ou « Nouvelle depuis votre dernier choix ».
Un choix dont aucune entrée ne se rapproche décrit un autre fichier, et aucune carte
ne porte alors cette ligne.
Une entrée sans paire garde sa place dans le choix publié, sauf quand une carte affichée
porte déjà son préfixe : elle est alors retirée, pour qu'un préfixe n'ait qu'un avis.
Une carte que le designer replie le reste à chaque rendu et à chaque changement de
destination, tant que le plugin reste ouvert, même quand elle porte un constat. Sa tête compte
les bloquants en rouge et les constats à vérifier en orange.
En export local, la lecture du dépôt ne fait aucun appel réseau.
Chaque case changée met l'écran à jour sans attendre. Le sandbox range seulement
le choix. Le Worker calcule la vue puis le contenu (`construireLeContenu`), sur sa lecture
gardée. Une lecture provisoire calcule la vue seule. L'interface montre les cartes à la première
vue, cases et Publier grisés jusqu'à `contenu-construit`. Une demande remplace celle de même sorte qui attend. Aucun délai de construction
ne retient la dernière case. Le message `contenu-construit` porte le contenu, son empreinte, le verdict de
`jugerLeDepot` rejoué (`null` sans dépôt lu) et l'état du dépôt ; l'interface garde
l'empreinte pour le pied. Un choix « non lu » se construit une fois à l'ouverture,
pour l'empreinte de son téléchargement, et une case ne le reconstruit pas. Une bascule
de mode ou une lecture remplacée écartent les réponses attendues. Publier et Télécharger
restent grisés pendant la vérification, jusqu'au contenu du choix affiché.
Le sandbox relit Figma à Publier et Télécharger, copie les variables et compare
le texte sérialisé à celui de la dernière génération envoyée. Un texte identique
conserve la génération et les verdicts calculés par `verifierLExport`.
Toute différence renouvelle la génération, même dans une collection exclue ou
une description. L'écran reçoit alors le relevé, le choix, la vue et le contenu neufs.
L'étape de publication et le bouton occupé restent affichés pendant ce calcul.
Le pied conserve l'empreinte annoncée avant Publier. Actualiser ou changer une
case annonce l'empreinte suivante.
L'écran demande `verifier` au Worker avec le choix rapproché et l'empreinte du pied.
Le message `tokens-verifies` rend au sandbox le verdict et le choix pour ranger
l'envoi. La réponse porte le numéro de l'opération et la génération.
Le sandbox ignore un verdict d'une autre opération ou d'une génération périmée.
Quand le Worker rend `non-calcule`, l'écran demande le calcul au sandbox, sur sa copie
gardée, par le même atelier (`calculDesTokensAtelier.ts`).

Après chaque `contenu-construit`, le circuit de l'écran rend `changements` (`changementsDuContenu`,
`src/tokens/baseDesChangements.ts`) : les entrées de `comparerLesTokens` contre la base,
et sa source. La base est la dernière publication retenue par M1 (`demande`, `historique`
ou `base`), sinon l'aplati du poste (`poste`, M3), sinon `aucune`. Un aplati daté passe devant la publication
datée de la forge seulement s'il est strictement plus récent ; le fichier de la base, sans date, n'est pas dépassé.
Quand l'aplati l'emporte, `rienAPublier` vaut faux même avec un jumeau. Quand ni fichier, ni
demande, ni historique lu ne disent ce qui a été publié (ou que le dépôt ne se lit pas),
`historiqueNonLu` vaut vrai : la comparaison se fait à l'aplati du poste s'il existe,
sinon la source est `historique-non-lu` et aucune entrée ne se compte. « Rien à publier »
(`rienAPublier`) est le verdict `jumeau` de 5.1, jamais un calcul de ce module ; un
contenu identique à l'aplati du poste ou à la dernière version de l'historique donne
`identique` sans `rienAPublier`, et Publier reste actif (M16).

L'interface résume `changements` dans la bande de `BandeDesChangements.ts`, sous les alertes
du fichier. La bande ouvre une feuille du socle ancrée en haut, de hauteur fixe.
Les filtres et la tête du tableau restent fixes pendant le défilement de la liste.
Les cinq filtres montrent tout, les modifications, les renommages, les ajouts ou
les retraits. Le tableau sépare le nom, la valeur publiée et celle qui sera publiée.
Chaque ligne porte le signe de son type. Une valeur retirée est rouge et barrée,
une valeur ajoutée est verte. Les lignes se rangent par collection dans l'ordre
des cartes, puis par chemin. Les styles suivent les collections sous Textes,
Ombres et Dégradés. Un champ composé modifié donne une ligne qui nomme ce champ
et montre ses deux valeurs. Un interligne ou un espacement des lettres dont la valeur
publiée reste la même montre le réglage Figma qui change, par exemple de 24 px à 30 px.
Une référence montre le nom du token cité.
Une variable citée ne donne aucune ligne de style tant que la valeur publiée
du style reste identique. Un style absent de la base apparaît en nouveau,
même avant le premier envoi des styles. La feuille montre toutes les lignes du filtre.
Une collection décochée donne une seule ligne qui compte ses variables retirées.
Un mode ajouté, retiré ou renommé donne une ligne par mode changé pour chaque variable.
La valeur d'une collection à un seul mode vaut celle du mode par défaut de l'autre côté.
Une variable renommée montre ses deux valeurs quand sa lecture change, et « Même valeur » sinon.
Une lecture garde toute sa longueur.
Une collection dont le mode par défaut change donne une ligne « Mode par défaut »
avec l'ancien mode et le nouveau (`m` de l'aplati, absent des aplatis rangés avant).
Une surcharge de collection étendue qui change donne une ligne par collection et par mode,
avec la valeur que la collection étendue rendait et celle qu'elle rendra, héritée comprise
(`x` de l'aplati). Un alias hérité se résout dans la collection étendue, chaque collection dans le mode de la ligne
(`y` de l'aplati, absent des aplatis rangés avant). Une collection étendue rattachée à une autre parente donne une ligne
« Collection parente de » suivie de son nom (`n` de l'aplati).
Le pied de la feuille indique la base comparée, avec le dépôt et la branche
quand ils sont connus. Sans changement, la bande passe en ton tenu.

La source `aucune` ne donne aucune bande. Pour `historique-non-lu` sans aplati,
l'interface indique seulement que la dernière publication du dépôt n'a pas pu
être lue et propose une actualisation. Avec un aplati du poste, cette mention
précède la bande. `posteTropGrand` ajoute la mention qu'aucune comparaison ne
part du dernier envoi du poste. Une couleur se lit par l'hexadécimal `h` de l'aplati,
une valeur simple ou un alias par sa lecture `a` (`@chemin` pour un alias) ; un aplati rangé
avant 6.2 n'a pas `a`, et la ligne n'écrit alors que la couleur. Les champs composés
se rangent dans `c`, par mode, avec leur empreinte et leur lecture.
Un aplati sans `c` conserve sa comparaison par empreinte de feuille.
L'ajout de `c` ne crée aucun changement sur un document identique.
Le message `contenu-construit`
porte aussi `warnings`, les avertissements non bloquants de l'export. La carte des tokens les
affiche à vérifier dans la carte du style ou de la collection qu'ils nomment. En structure libre,
les champs en dur d'une sorte de styles tiennent en une mention qui compte leurs styles. Les points `danger` en sont absents. Ils partent dans `bloquants`, filtrés par la même
fonction que `verifierLExport`. La garde de l'export filtré ne tourne qu'au clic, car elle
construit l'export complet : 3,3 s sur 3 000 variables dans Node. La carte des tokens
les rattache aux collections nommées, par la carte commune des constats.
Un point sans collection reste dans les alertes du fichier. La collection
porte son compte bloquant et s'ouvre sur le constat. Le pied désactive la
publication, sans bouton de téléchargement. Son rappel ouvre et marque la
première carte bloquante, puis l'amène dans la vue. Le refus au clic reste en place.

À l'ouverture du mode Tokens et à Actualiser, le sandbox relève les références des
`*.contract.json` du dossier `layout.components` sur la branche de base. Le lecteur du kit
exclut `samples` et `meta`. Le poste garde seulement les ensembles de chemins de tokens par
empreinte de blob et par dépôt, au plus 1 Mo pour tous les dépôts. Une empreinte inchangée
évite la lecture du contrat. Une empreinte disparue sort du cache. Les entrées les plus
anciennes sortent quand le plafond est dépassé. Un échec du stockage conserve le résultat
de la recherche. La recherche part après l'affichage du mode, et sa fin renvoie seulement
`changements`, sans reconstruire le contenu.

Le message `changements` porte aussi ce relevé. Le tableau de la feuille pose
l'icône de vérification sur les lignes retirées ou renommées qu'un contrat cite. Le survol nomme les chemins des
contrats concernés et le nouveau chemin du token renommé. Au-delà de 200 contrats, sur
liste tronquée ou lecture refusée, la recherche s'arrête et une mention précède la bande. Un résultat
partiel ne produit aucune icône. Publier reste indépendant de cette recherche. Sans dépôt
lu, en export local ou sans dossier, la recherche ne produit aucune mention.

Publier renvoie l'empreinte du pied. Le sandbox relit les variables et le Worker
vérifie le contenu avec le choix affiché. Il le refuse dans cet ordre : empreinte différente (le
fichier ou le choix a changé), cible de library illisible (M15), point bloquant de
l'export (modes perdus, collisions de chemin, refus des fichiers pour le code), écart que la garde de l'export filtré
trouve avec l'export complet du même fichier (`verifierLExport`). Il relit ensuite le
dépôt et compare à l'affichage la dernière publication retenue (M1), par son contenu et
son chemin. Il refuse quand l'historique lu à l'affichage ne se lit plus, ou quand la
dernière publication a changé, par exemple parce qu'un autre designer a publié un autre
choix : il recalcule alors les changements et les montre. Un fichier fusionné puis
supprimé par le job, au même contenu, ne refuse pas. Une destination changée refuse
aussi. La demande de fusion nomme les collections exclues et, quand la publication
précédente n'avait aucun `com.ucm.id`, dit que chaque feuille change.

Un téléchargement ne relit pas le dépôt et passe par la même vérification que Publier.
L'export local range son aplati (M3). Le téléchargement de secours (échec de
publication, configuration invalide) et celui que le pied demande quand le choix ou le
dépôt est « non lu » (`telecharger-tokens`) ne rangent rien. Le secours applique le choix
rangé sous la clé du dépôt.

**Les fichiers pour le code (P52, 4.2) partent dans la demande de `tokens.json`.** Le kit les écrit
(`fichiersDeSortie`, lecteurs navigateur) ; le plugin choisit le réglage, lit ce que la base garde, juge
l'état de chaque fichier et les dépose.

- **Le réglage effectif d'un dépôt.** Une clé `sorties` non vide de son `ucm.config.json` l'emporte, avec la
  provenance `depot` ; une liste vide ne déclare rien. Sinon le plugin applique son propre réglage, rangé dans la
  table `sortiesDesTokens` de `clientStorage` par identité de dépôt, avec la provenance `plugin` : un interrupteur
  (éteint par défaut), un format, un découpage et un dossier. Le kit valide ce réglage comme un
  `ucm.config.json` (`champsInvalidesDeLaConfiguration`, chemin de `tokens.json` du dépôt compris) ; un réglage
  refusé ne s'écrit pas, et un réglage devenu invalide face à un dépôt bloque la publication. Interrupteur éteint
  et clé absente : aucune sortie, aucun fichier retiré. Un réglage que `clientStorage` ne rend pas au clic sur
  Publier refuse la publication comme un dépôt non lu, et les fichiers que l'écran montrait restent dans le dépôt. La CLI ne lit que `ucm.config.json` : elle ne connaît pas
  un réglage du plugin, et le corps de la demande le dit. `regler-sorties` écrit le réglage du dépôt actif et
  relit le dépôt ; `sorties-du-plugin` le rend à l'écran, à chaque annonce des réglages (après `settings`, dans
  tous les modes) quand un dépôt valide est actif et que la gestion des tokens est allumée. Le réglage effectif et sa provenance arrivent
  avec `contenu-construit` (`sorties`).
- **La lecture du dépôt** liste le dossier de chaque sortie sans ses sous-dossiers (`listerLeDossier` : GitHub
  descend l'arbre segment par segment, GitLab lit `repository/tree` page par page), puis lit chaque `.ts` et
  chaque `.json` du dossier : le kit nomme un fichier d'après son `$type`, sans liste fermée. Le chemin de
  `tokens.json` du dépôt n'est jamais candidat. Une forge qui refuse une liste rend le dépôt « non lu ».
- **L'état de chaque fichier** est `nouveau`, `modifie`, `inchange` ou `retrait`, avec un nombre de lignes
  (le plus grand des lignes ajoutées et retirées, comptées en multiensemble). Un fichier candidat que la sortie ne
  produit plus est en `retrait` seulement s'il porte la marque d'UCM : l'en-tête du kit en première ligne d'un
  `.ts`, ou, pour un `.json`, son chemin dans `sortis` du dernier envoi rangé (`derniersEnvoisDesTokens`), seule
  mémoire des `.json` sortis. Tout autre fichier reste en place.
- **Un refus du kit** (`reference-nulle`, `cycle`, `deux-axes`, `collection-etendue`, `espace-de-couleur`,
  `modes-illisibles`, `type-absent`, `type-illisible`) devient un constat à vérifier, sans `severite`, un par couple (collection du
  token, sorte de refus) : la collection est le préfixe le plus long du chemin, et le titre la nomme comme les autres
  points de la carte des collections. La sorte est « à corriger » pour `reference-nulle` et `cycle` : le designer
  corrige chaque token signalé dans Figma, puis actualise dans le plugin. Pour les autres, la sorte est « limite
  des fichiers » : le token est correct dans Figma ; le designer désactive les fichiers pour le code dans les
  Réglages pour ne plus voir le constat. `construireLeContenu` le range dans `aVerifier`, jamais dans `bloquants` ;
  `verifierLExport` ne le refuse pas. `tokens.json` se publie seul : `sortiesAPublier` rend `null`, la demande
  n'écrit ni ne retire aucun fichier du dépôt, et `sortis` reste celui de la publication précédente. Seul le
  réglage du plugin que le kit refuse (`champsInvalides`) bloque Publier.
- **L'écran (4.3).** Sous les cartes des collections, la section « Fichiers envoyés » montre une carte repliée :
  `tokens.json`, puis un fichier par rangée, avec son nombre de tokens (`sortiesAffichees` lit le `nombre` et le `type` que `fichiersDeSortie` rend pour chaque fichier : un fichier par
  type porte le nombre de son type, un fichier unique tous les tokens ; `tokens.json` compte ses feuilles à l'index du kit) et son nombre de changements. Un fichier nouveau le dit, un retrait dit « à retirer du
  dépôt ». Sans sortie réglée, ou quand un refus du kit empêche tout fichier, la section n'existe pas. Le pied
  compte `tokens.json` et les fichiers écrits. Le réglage des Réglages n'existe qu'avec un dépôt actif : il
  montre, grisé, le premier réglage de `ucm.config.json` quand le dépôt règle ses fichiers, sinon celui du plugin,
  et chaque geste envoie `regler-sorties` (le dossier à la fin de la saisie). Le sélecteur de destination du pied
  porte un point dont la couleur suit le dernier `connection` du dépôt actif.
- **Publier** écrit dans une seule demande `tokens.json`, les fichiers nouveaux ou modifiés et les retraits.
  Rien n'est à publier quand `tokens.json` est identique et que chaque fichier est inchangé. Quand seuls des
  fichiers de sortie changent, `tokens.json` n'est écrit que si la base en diffère. Sans sortie réglée, la publication
  garde son comportement. Le corps de la demande liste les fichiers touchés et d'où vient le réglage.
  Cette liste est bornée comme les avertissements, et compte les fichiers qu'elle omet.
  Une demande d'export ouverte qui porte déjà `tokens.json` et les mêmes fichiers de sortie rend « aucun changement ».
  Avec un réglage du plugin, le corps demande au développeur d'écrire la clé `sorties` dans `ucm.config.json`
  pour reproduire les fichiers avec `ucm tokens sorties`. Avec un réglage du dépôt, il indique que cette commande produit les mêmes fichiers.
  Le plugin range `sortis` avec le dernier envoi ; sans sortie réglée, il garde celui de la publication précédente.

- **GitHub** lit la ref de base. Pour un fichier, il crée la branche, écrit par
  l'API Contents, puis ouvre la pull request. Pour plusieurs fichiers, il lit le
  commit et l'arbre de base. Chaque version fournie doit correspondre au blob
  de ce chemin. Un chemin sans version doit être absent de la base. Un écart
  refuse la publication en nommant le chemin, avant toute création de branche.
  Un arbre que GitHub dit incomplet (`truncated`) refuse aussi la publication.
  Un fichier du dépôt qui n'est pas en UTF-8 se range comme un fichier mal
  écrit (`ErreurDeDescription`), sur les deux forges.
  L'API Git Data crée un arbre depuis `base_tree`, puis un commit dont le parent
  est la tête lue. La branche est créée sur ce commit, puis la pull request est
  ouverte. Un fichier à supprimer porte la version lue et sort de l'arbre par une entrée `sha: null` ;
  une suppression passe toujours par l'arbre. L'API Contents omet le contenu des
  fichiers supérieurs à 1 Mo : le plugin lit alors le blob Git correspondant
  avant de comparer. Si l'écriture ou l'ouverture échoue, la branche est
  supprimée avant le repli local.
- **GitLab** crée la branche et les fichiers par un seul commit
  (`POST /projects/:id/repository/commits`). Une action par fichier vaut `update`
  avec son `last_commit_id` quand il existe sur la base, sinon `create` ; un fichier à supprimer
  est une action `delete` avec son `last_commit_id`.
  Le commit part du premier `commit_id` fourni par les versions lues, sinon de
  la tête de la base.
  `force` n'est jamais posé. GitLab refuse en 400 une branche qui existe déjà et
  ne crée alors rien : l'adaptateur ne vérifie pas son absence avant. Le même
  statut sert aux règles de push du projet, si bien que le plugin affiche la
  réponse de GitLab et adresse le geste à un mainteneur du projet. La merge
  request s'ouvre avec `remove_source_branch`, et son échec supprime la branche. Après une réponse perdue (hors ligne),
  l'adaptateur cherche d'abord la merge request de la branche : trouvée, elle est rendue et la branche reste ; la recherche
  elle-même échouée, la branche reste aussi. GitHub applique la même règle à la pull request.
  Le projet, le chemin d'un fichier et le nom d'une branche forment chacun un
  seul segment d'URL, et le jeton part dans l'en-tête `PRIVATE-TOKEN`.

La forge écrit tous les fichiers reçus et supprime ceux qu'on lui désigne, en un seul commit. L'appelant écarte les fichiers inchangés ; une demande sans fichier à écrire ni à supprimer est refusée.

GitLab ne vérifie pas `last_commit_id` quand le commit donne son point de
départ. Le commit part de la version lue : un changement de la base entre la
lecture et l'écriture apparaît donc en conflit dans la merge request.

| Forge | Au-delà de cette taille, le fichier reste téléchargé | Au-delà, le corps de la demande est refusé |
|---|---|---|
| GitHub | 100 Mo | 65 536 caractères |
| GitLab | 20 Mo, où l'API de commits commence à ralentir | 1 048 576 caractères |

**« Identique » se juge à deux endroits : la branche de base, et les demandes
d'export encore ouvertes.** Un artefact déposé et pas encore fusionné n'est pas
sur la branche de base, et ne regarder qu'elle rouvrait une seconde demande en
tout point pareille à la première. Le compte rendu du plugin dit lequel des deux
endroits a répondu, et donne le lien de la demande quand c'est elle : « aucun
changement » sans l'endroit enverrait le designer chercher sur la branche de
base un fichier qui n'y est pas encore. Un contenu différent pendant qu'une
demande d'export est ouverte n'est pas bloqué pour autant, réexporter après
correction étant le geste normal. Git signale le reste : deux branches qui
modifient le même fichier depuis la même base entrent en conflit à la seconde
fusion. Une demande venue d'une fourche n'est pas lue : sa branche appartient à
un autre projet.

La demande d'un autre composant porte les contrats que la base avait à sa création.
Elle ne compte pas comme une publication de ce composant : le titre d'une demande
d'export nomme le fichier qu'elle écrit. Le titre d'avant le renommage, « UCM Contract Exporter: export », se lit aussi, ainsi que la marque de brouillon que GitLab pose devant (« Draft: », « [Draft] », « (Draft) »). Quand ce titre a été réécrit à la main, un
contrat égal à celui de la base passe pour hérité.

**Le corps de la demande a deux zones, et la frontière compte.** L'en-tête dit
l'identité de ce qui est déposé : le chemin du fichier, puis le numéro de forme
qu'il porte, le schéma pour un contrat et la version du format de tokens pour
`tokens.json`. La section « Points à vérifier » liste les gestes restants dans Figma.

À la publication, l'Exporter relit les marques « gardé » d'Architect à la racine du fichier.
La clé du point vient du socle, comme celle qu'Architect range.
Un point gardé passe dans « Validé par le designer », avec son titre et son impact, sans son action.
Le nombre de points et la section « Action » portent seulement sur les points restants.
Sans point restant, ces deux sections disparaissent.
Un point ignoré sans marque « gardé » conserve son traitement.
Le contrat conserve ses diagnostics dans `meta.diagnostics`.

C'est la page que le plugin ouvre juste après l'export : le designer y lit ce
qui n'a pas pu être décrit sans ouvrir le JSON ni le journal du plugin. Les deux
artefacts sont couverts par le même mécanisme, `tokens.json` n'a aucun champ où
transporter les siens, là où un contrat les garde aussi dans `meta.diagnostics`.
Un avertissement ne bloque jamais : seules les préconditions arrêtent un export
(cf. [CONCEPT.md](../../CONCEPT.md)).

**Le corps s'arrête avant la limite de la forge.** Au-delà, la forge refuse la
demande et l'export entier échouait. La liste garde les premiers avertissements
qui tiennent dans les deux sections, et chaque section compte les points qu'elle omet.

**Le schéma annoncé est lu dans le fichier déposé, jamais dans la constante du
plugin.** `Schéma de contrat : <version>` est le seul champ qui décide si le fichier
entier est lisible par le dépôt, hors de la fenêtre que ses lecteurs
supportent le contrat étant refusé en bloc, et il est enfoui au milieu d'un diff
de plusieurs milliers de lignes. Sur la couverture, celui qui décide de
fusionner le voit sans ouvrir le JSON. Annoncer la constante du plugin ferait de
cette ligne un énoncé sur le plugin déguisé en énoncé sur le fichier : deux
autorités pour la même chose, dont le désaccord serait muet. Un contrat dont la
version est illisible la voit annoncée telle quelle, et un contrat qui n'en
porte aucune le dit.

`tokens.json` suit la même règle : `Version du format de tokens : 1` est lu à
la racine du fichier déposé, par `etatDuFormatDeTokens()`, jamais dans
`TOKENS_FORMAT_VERSION`. Une marque absente, future ou invalide est annoncée
telle quelle, dans les mots que le rapport du kit emploie pour elle.

Chaque avertissement nomme l'élément Figma concerné avec l'intitulé que Figma
affiche, dit ce qui manquera au développeur, puis le geste à faire dans Figma.
Les trois sont exigés, un constat qui ne nomme aucun geste n'étant pas émis :
une liste dont la conclusion est toujours « rien à faire » apprend à son lecteur
qu'elle se survole, et il survolera ensuite celles qui demandent un geste.
[CONTRIBUTING.md](../../CONTRIBUTING.md) porte la règle et le vocabulaire.

**Les trois parties voyagent séparées jusqu'à `localisation.ts`.** Un site d'émission écrit un `Constat` (ce qui manque, ce que ça coûte, quel geste le corrige) et
`localisation.ts` en compose le titre puis la phrase compacte. La phrase est ce
que publient `meta.diagnostics` et la demande de fusion.
Un point bloquant ajoute la liste que son titre annonce. La phrase l'écrit après
le titre, séparée par des virgules.

**Un avertissement arrive inerte dans la page de la forge.** Le message cite les
intitulés de Figma tels quels, et la forge lit dans certains d'entre eux autre
chose que le designer : `@icons`, nom d'une variante de règle, y devenait le
profil d'un inconnu, notifié à chaque export, au lieu du mot à taper dans le
composant, et un calque nommé `#12` renverrait de même à une issue. Ces formes
sont donc publiées en `code`, seule zone que l'autoliaison épargne. Le message
garde le nom Figma exact. Chaque forge neutralise ses propres formes :

- GitHub : `@nom` et `#123` ;
- GitLab : en plus, `!123`, `~label`, `%jalon`, `$123`, `&123`, la référence
  croisée `groupe/projet#123` ou `groupe/projet!123`, et une ligne qui commence
  par `/`. GitLab exécute cette ligne comme action rapide dans la description
  d'une merge request créée par l'API, et une ligne `/close` fermerait la
  demande à son ouverture. Un SHA de commit et `:emoji:` restent tels quels :
  leur lien ne notifie personne et ne modifie rien.

Tous les champs de configuration sont validés et les chemins restent relatifs.
Aucune branche ne survit à un export qui n'a pas ouvert de demande.

---

### Les variables d'environnement, et pourquoi elles ne sont pas une interface

Deux sortes de variables se distinguent : une entrée du diagnostic change le
verdict que le rapport rend, un secret n'y change rien.

**Une entrée du diagnostic ne passe par l'environnement qu'en dernier
recours.** `ucm check` calcule lui-même ce dont il a besoin, à partir de
`--base <sha>` et du dépôt Git : une commande qui dépend de variables posées
ailleurs ne se reproduit pas à la main, et le diagnostic qu'elle rend cesse
d'être explicable. Une seule entre par l'environnement : `ucm.mjs` lit
`UCM_ECHECS_DE_TESTS` avant de lancer `check`, parce qu'aucun argument ne sait
porter les échecs de tests d'un orchestrateur.

Les autres entrées du tableau appartiennent au consommateur de référence, dont
le script de contrôle est plus ancien que cette commande. Elles sont
documentées ici parce qu'un repository qui écrit son propre script rencontrera
les mêmes questions, **pas parce qu'elles sont une surface publique.**

| Variable | Qui l'écrit | Qui la lit | Ce qu'elle porte |
|---|---|---|---|
| `UCM_CONTRATS_MODIFIES` | le workflow, depuis `git diff` | le script de contrôle du consommateur | les contrats que la pull request touche, un par ligne ; borne les états informatifs du rapport |
| `UCM_TOKENS_MODIFIES` | le workflow, depuis `git diff` | idem | `"true"` si `tokens.json` change dans cette pull request |
| `UCM_ECHECS_DE_TESTS` | l'orchestrateur local, en JSON | idem | les échecs de tests que le rapport doit porter, parce qu'un test rouge doit atteindre le designer |

**Aucune de ces trois interfaces n'est figée, délibérément.** Geler une
interface publique avant qu'une CI tierce ne la lise fabriquerait une contrainte
à tenir sans savoir pour qui. Les trois peuvent changer de nom, de forme ou
disparaître le jour où `ucm check` reçoit un adaptateur : ce qui est stable est
ce que la commande accepte, ses options, pas ce que l'environnement d'un dépôt
contient.

**Un secret est une interface publique, et il ne s'écrit jamais en argument.**
`ucm rapport-gitlab` lit son jeton dans `UCM_GITLAB_TOKEN`, que le fichier
écrit par `ucm init --forge gitlab` attend, et `ucm rapport-github` dans
`GITHUB_TOKEN`, que le workflow d'`ucm init` lui passe : un argument apparaîtrait dans le
journal du job, que tout membre du projet lit. Son nom est figé comme une
option. Sans elle, la commande le dit et sort en 0 ; le rapport reste dans les
artefacts du job, et le verdict du contrôle ne change pas.

`CI`, `GITHUB_STEP_SUMMARY` et les variables `CI_*` de GitLab ne sont pas de ce
projet : la première est posée par tout runner, les autres par GitHub Actions et
GitLab CI, et toutes sont lues telles que leurs propriétaires les définissent.

## Hors périmètre MVP

Pas d'auto-merge, pas de multi-composant en une commande, pas de scoring. Aucun
domaine réseau autre que l'API de GitHub et gitlab.com déclaré dans le manifest.

L'analyse et la publication ne modifient jamais le document Figma. Un seul
geste y écrit : la création des règles d'usage, décrite ci-dessous.

### La création des règles d'usage

Le plugin pose une instance de `.componentRules` à côté du composant
sélectionné, ou remplit une instance vierge que le designer a collée, et y
range une règle par valeur de propriété publiée. Il pose dans le même geste,
sur la page de son maître et à côté de lui, le bloc de chaque composant interne
qui laisse un choix et n'en a pas : un axe à une seule valeur n'en demande pas.
Quand le composant sélectionné a déjà son instance, le bouton « Créer les règles
des composants internes » pose seulement ces blocs manquants.
Le texte d'une règle `@prop` de l'hôte y est repris quand sa clé vise
exactement la propriété exposée par l'hôte, sinon la règle garde le texte
d'aide du maître et son marqueur. Supprimer le conteneur défait la création ;
une erreur en cours tente de retirer tous les conteneurs du geste ; le plugin n'appelle
pas `commitUndo`. Que le Ctrl+Z de Figma défasse plusieurs conteneurs d'un
appui reste à voir dans Figma.

Une création interrompue garde le nombre de conteneurs créés restés en place
et le nombre d’instances collées que le geste a touchées. Son message demande
de supprimer seulement les conteneurs que le nettoyage n’a pas retirés, ou les
règles ajoutées aux instances collées.

Ce que la création n'écrit pas est une décision : les calques `content` et
`icon` gardent le texte d'aide du maître et son marqueur `[À compléter]`, si
bien qu'une règle fraîchement posée ne documente rien tant que le designer ne
l'a pas rédigée, et que l'analyse le dit. Un maître antérieur écrit
`icon-name` sans marqueur dans le calque `icon` de sa variante `@icons` : la
création pose alors le marqueur devant ce texte, dans chaque règle `@icons`
qu'elle crée.

**Quelles propriétés publiées reçoivent une règle.** La création rend une propriété au
composant publié le plus proche sur son chemin. Le préfixe `.` ou `_`
désigne une pièce interne, même avec des règles ou des dimensions liées.

L'obligation de règles compte les propriétés qui offrent un choix. Un axe
`VARIANT` compte à partir de deux valeurs distinctes, axe d'états compris.
`BOOLEAN`, `TEXT`, `INSTANCE_SWAP` et `SLOT` comptent toujours. Les axes à
une seule valeur restent dans les propriétés publiées.

| Origine de la propriété | Règle posée | Pourquoi |
|---|---|---|
| Le composant sélectionné la déclare | oui | c'est son API |
| Une pièce interne la déclare, sans composant publié entre les deux | oui, si le contrat la publie | le parent porte cette propriété |
| Un composant publié la déclare, ou une de ses pièces la déclare | non, son point rouge nomme les propriétés offrant un choix | le contrat décrit ce composant à plat faute de règles |
| Aucun imbriqué ne la revendique, ou le chemin ne se lit pas | non, un point rouge la nomme sans nommer son porteur | le template ne peut pas la rattacher |

Le contrat attribue les règles de chaque pièce à son bloc ou au bloc de
l'hôte pour ses propriétés exposées
([FORMAT.md](../../docs/format/FORMAT.md#pièces-internes-150)).

**La profondeur tranche, pas le nom.** La même pièce interne se rencontre aux
deux endroits : posée dans le composant sélectionné, elle est à lui ; posée dans
un composant publié que le parcours a traversé, elle est à celui-là. Le plus
proche, et non le plus extérieur, pour qu'un Button rangé dans un Alert reste un
Button et garde son propre geste.

Le nom sert à reconnaître un composant publié parce qu'aucune lecture ne fait
mieux : `getPublishStatusAsync` dit tout le monde non publié sur une
bibliothèque qui ne l'a jamais été, et le vrai défaut passerait alors sous
silence.

### Comment l'écriture range une règle

Trois contraintes de l'API Figma, mesurées dans Figma sur un fichier de tests,
fixent l'ordre de `plugin-socle/src/composant/template/ecriture.ts`.

**L'id d'un sous-calque d'instance est un chemin** (`I<instance>;<…>`). Ranger
un node dans un slot change ce chemin. Un handle pris avant ne résout plus, et
une écriture reçue par un handle périmé est perdue sans lever : `characters`
relu rend l'ancien texte, et le texte d'aide du maître partirait dans le
contrat. L'écriture retrouve donc chaque calque juste avant d'écrire, relit ce
qu'elle a écrit, et recommence une fois sur un calque retrouvé.

**Un ajout dans un slot déjà imbriqué laisse une coquille.** Une règle rangée
dans le slot d'une section, elle-même rangée dans le slot du conteneur, laisse
un calque mort à son ancien chemin. Tout parcours du conteneur qui lit le nom
de ce calque lève « The node … does not exist », jusqu'à la fin de la session du
plugin. Le relevé de sélection parcourt la page juste après la création, dans
cette session. L'écriture remplit donc chaque section hors de l'arbre, puis la
range d'un seul geste dans le slot du conteneur. Ce geste laisse une coquille
par section, qui répond `removed` sans lever.

**Une règle rangée garde la largeur de son variant.** Les slots de
`.componentRules` et de `.rulesSection` ont un `slotSettings` nul : sans
`layoutSizingHorizontal = 'FILL'`, la règle reste en largeur fixe et déborde du
slot. L'écriture pose `FILL` sur chaque règle rangée.

Le conteneur se pose à 80 px à droite du component set, dans la section ancêtre
la plus proche quand elle n'est pas en auto layout, et glisse vers la droite
tant qu'un voisin occupe la place.
Une création interrompue supprime le conteneur qu'elle a posé, et le message
d'échec dit si la suppression a réussi. Une instance vierge que le designer a
collée n'est jamais supprimée.

### Les points rouges de la création

La création rend un point à corriger par **composant publié imbriqué qui n'a pas
ses règles et offre un choix**. Le relevé visite chaque composant, même quand
l'hôte ne publie aucune de ses propriétés.

Le point liste les propriétés offrant un choix, déclarées par ce composant ou
par ses pièces internes. Il porte la sévérité `danger`, parce que le contrat décrit déjà le
composant de travers.

Le relevé part de `getAllNodes`, comme le contrat : un composant rangé sous un
calque statiquement masqué n'entre dans aucun contrat et ne demande aucun geste.

**Ce que le relevé écarte.**

| Cas | Écarté | Pourquoi |
|---|---|---|
| Un composant **contracté** et tout ce qu'il abrite | oui | le contrat s'arrête à cette dépendance. Contracté veut dire : un `.componentRules` écrit son nom, le même index que celui de la composition |
| Une **icône** : aucune propriété publique déclarée **et** un sous-arbre qui n'est qu'un dessin (`estUnDessinNonDeclare`) | oui | voir ci-dessous |
| Une **pièce interne** du composant sélectionné | oui | ses propriétés sont documentées par le parent |

**Pourquoi une icône n'est pas un composant à documenter.** Lui réclamer ses
règles n'est pas seulement un geste inutile : le conteneur posé la ferait entrer
dans les contractés, son entrée `icons` quitterait le contrat au profit d'une
dépendance, et l'avertissement qui demande une règle `@icons`
(`extractLayout.ts`, `warnUndeclaredDrawing`) **se tairait**. Le designer
fabriquerait un contrat faux en croyant corriger celui-ci. Son geste est une
règle `@icons` dans le conteneur du composant qui l'affiche.

Les deux conditions sont exigées ensemble. La première seule tairait un
séparateur fait de rectangles, qui mérite ses règles ; la seconde seule tairait
un `TileLink`, qui n'a pas de texte mais déclare ses propriétés. Un porteur dont
la lecture des propriétés lève n'est jamais écarté : ne rien savoir n'est pas
savoir qu'il n'y a rien.

**Un composant venu d'une bibliothèque** garde son point, mais change de geste :
l'index ne lit que le document courant, et ses règles vivent dans le fichier de
sa bibliothèque. Lui demander un conteneur ici serait demander l'impossible.

Un dernier point, sans nom de composant, rassemble ce que le contrat publie sans
qu'aucun imbriqué lisible le revendique.

**Un point par composant, contre la forme agrégée.**
[`CONTRIBUTING.md`](../../CONTRIBUTING.md#messages-destinés-au-designer) prescrit
pour un diagnostic agrégé un seul titre suivi de la liste des composants
concernés. Le point de la création y déroge, et c'est délibéré : le geste vise un
composant à la fois, et un point agrégé perdrait le bouton « Sélectionner les
calques », seul moyen d'aller voir celui qui est en cause. Aucun plafond
n'agrège la pile ; l'état de galerie `creation-imbriques-nombreux` montre ce que
six donnent, et sert à rouvrir la question si un fichier passe la dizaine.

**Deux angles morts, assumés.**

- Une instance **détachée** est un `FRAME` : le relevé ne la voit pas, et le
  contrat en décrira les internes sans qu'un mot soit dit.
- Les gestes **en cascade** ne sont pas ordonnés. Un composé qui abrite un
  `Alert` sans règles, lui-même abritant un `Button` sans règles, rend deux
  points, alors que créer les règles de l'`Alert` change ce que le second
  devient.

Le point d'un `Button` dont l'axe d'états porte la valeur `Disable` liste
encore `disabled` parmi ses propriétés non documentées, alors que le template
ne lui posera aucune règle `@boolean`. Le corriger demande d'exporter la
projection de `plugin-socle/src/composant/template/modele.ts` au lieu de la recopier dans `code.ts`.

**Ce que la création ne pose pas.** Aucune règle pour une propriété `TEXT`,
`SLOT` ou `INSTANCE_SWAP` : la grammaire de FORMAT.md, section 7, n'a pas de tag
qui les documente. La règle `@icons` est posée vide, sans les noms de dessins
que l'analyse signale comme non déclarés. Un conteneur existant n'est jamais
complété : une propriété ajoutée au composant après la création attend une
règle écrite à la main.

L'écriture vit dans un seul fichier, `plugin-socle/src/composant/template/ecriture.ts`, atteint par
deux portes : la demande `creer-regles`, et `plugin-architect/src/ecriture/regles.ts`, qui pose
l'instance de règles d'un composant pour une correction d'Architect. `loiDuDocumentIntact.test.ts`
l'exclut nommément de son balayage et refuse à tout autre fichier d'importer
l'écriture, ou au moteur de poser un appel qui écrirait.

### Sélectionner et cadrer ne sont pas modifier

**Tranché, et la question se reposera.** Rendre un avertissement cliquable
demande de poser une sélection (`figma.currentPage.selection = […]`) et de
déplacer la vue (`figma.viewport.scrollAndZoomIntoView(…)`). Une relecture
rapide y voit une violation de « l'analyse ne modifie jamais le document » ; ce
n'en est pas une, et voici sur quoi la décision s'appuie plutôt que sur une
intuition. Elle vaut pour tout ce que le plugin fait hors de la création des
règles.

- **Aucun contenu de document n'est écrit.** Une sélection et un cadrage sont un
  état de l'éditeur, propre à la personne qui regarde. Rien n'entre dans le
  fichier, donc rien n'est transmis à un collaborateur ni à l'historique de
  versions.
- **Aucune entrée d'annulation n'est créée.** C'est écrit dans les typings que
  ce dépôt installe : « By default, plugin actions are **not committed to undo
  history**. Call `figma.commitUndo()` so that triggered undos can revert a
  subset of plugin actions » (`@figma/plugin-typings`, `commitUndo`). Le plugin
  n'appelle jamais `commitUndo()`, et un test de source le refuse.
- **Le cadrage a un équivalent au clavier.** Les mêmes typings décrivent
  `scrollAndZoomIntoView` comme « the equivalent of pressing Shift-1 » : un
  geste que le designer fait lui-même dix fois par heure.

**Ce qui reste à vérifier, et qui n'est pas vérifiable depuis ce dépôt :** que
sur un fichier réel, après un clic, Figma ne marque pas le document comme
modifié. Les trois points ci-dessus disent que ce ne devrait pas arriver ; seul
un fichier ouvert le prouve. Tant que cette observation n'est pas faite, la
décision tient sur la documentation de l'API, ce qui est écrit ici plutôt que
sous-entendu.

**La frontière que cette décision ne déplace pas.** Créer, renommer, déplacer,
supprimer un node, écrire une variable ou un style : tout cela reste interdit
partout ailleurs que dans `plugin-socle/src/composant/template/ecriture.ts`, et
`loiDuDocumentIntact.test.ts` le refuse en lisant la source. La différence est
celle entre regarder et écrire, non une affaire de degré, et la création des
règles est la seule exception, nommée dans la loi.

---

## Versions

Ce qu'un numéro de version engage est décrit par
[Versions](../../docs/format/FORMAT.md#versions).

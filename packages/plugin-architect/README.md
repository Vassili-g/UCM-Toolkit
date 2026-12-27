# UCM Architect

UCM Architect est le plugin de [UCM Toolkit](../../README.md) qui
explique les variables d'un fichier Figma : collections, groupes, alias,
modes et tokens d'un composant. Il fonctionne sur toute architecture de tokens,
avec ou sans UCM. Dans un fichier déclaré UCM, ses corrections peuvent écrire
des noms, des scopes, des alias et des liaisons dans le document.

## Ouvrir le plugin

Depuis la racine du dépôt, avec Node 22 :

```sh
npm install
npm run build --workspace ucm-architect-plugin
```

Dans Figma Desktop, ouvrez `Plugins > Development > Import plugin from manifest`
et choisissez `packages/plugin-architect/dist/manifest.json`.

Le manifeste porte l'`id` que Figma a attribué au plugin de développement,
sans publication. Figma reconnaît un plugin par cet `id` : n'y recopiez jamais
celui d'un autre plugin du dépôt, ce que `tests/manifestsDesPlugins.test.ts`
refuse.

## Choisir un mode

La bascule de la barre passe de **Tokens**, l'explorateur des collections, à
**Composant**, la lecture du composant sélectionné. La fenêtre prend la taille
rangée pour chaque mode : 1360 × 800 pour le premier, 500 × 760 pour le second
(1144 × 760 avec le panneau des constats ouvert).
La fenêtre du mode Composant ne descend pas sous 500 px. Quand la sélection a un
composant pour sujet, elle s'ouvre sur **Composant** ; sinon sur **Tokens**.

## Explorer les variables

À l'ouverture, le plugin lit les variables locales et les cibles de leurs
alias. **Actualiser** relit le fichier : l'onglet Constats montre « Lecture des
variables… » à la place des constats, puis une ligne grise donne la durée de
l'analyse. Le pied de la fenêtre donne l'heure et le numéro du relevé.

- **Arbre.** Une collection montre toutes ses variables ; un groupe montre les
  siennes et celles de ses descendants. Le chevron replie l'arbre sans
  changer la table. Le bouton à droite de Collections replie toutes les
  sections, sauf celle qui est choisie. La recherche, sous le titre de
  l'arbre, porte sur toutes les collections : l'arbre ne liste alors que celles
  qui ont un résultat, avec leur nombre. `terme:background` cherche un terme
  et ses formes, `vise:Card/bg/default` les variables qui visent ce nom. Deux
  liens écrivent leur recherche dans le champ : « Filtrer le tableau des
  tokens » dans la feuille d'un terme, « Afficher ces N variables » dans la
  fiche d'une variable.
- **Table.** Une colonne par mode de la collection, avec l'alias direct ou la
  valeur rangée, puis le résultat. La vue compacte garde la seule colonne du
  contexte actif. Sous le titre, « Modes affichés » tient sur une ligne : un
  menu par collection à plusieurs modes.
- **Voir la variable.** Ce bouton, en tête d'une carte de Constats, montre dans
  la table les variables de la carte. La puce « Constat montré » les nomme.
  Une variable à créer a une ligne en pointillés dans son dossier. Un second
  clic, la croix de la puce ou Échap rend la table et la recherche d'avant.
- **Contexte.** Chaque collection prend son mode par défaut. Les onglets
  Comparer, Dépendants, Diagnostics, Intégrations et Relevés sont retirés ;
  leurs calculs purs restent dans le code.
- **Chaîne.** Survoler un nom ou lui donner le focus montre la chaîne
  complète après 250 ms ; Échap la ferme. Cliquer sur le nom ouvre la fiche
  de la variable, cliquer sur un alias suit sa cible.
- **Fiche d'une variable.** Une feuille sur le panneau latéral : la chaîne
  d'alias dans les modes affichés, le renommage que Constats propose, et
  les variables qui la visent (« Utilisée par »). La croix ou Échap la ferme.

Le nom d'une variable est un chemin : les groupes en gris, le dernier segment en gris clair. Quand un renommage coché de Constats change un terme, la table montre le nom entier après l'application et ce terme en vert ; un clic sur lui ouvre sa carte dans Constats.

Le centre ne montre plus que la table. Le panneau latéral de 640 px porte Nomenclature ; la fiche d'une variable s'ouvre sur lui.
Le panneau latéral indique Structure libre ou Structure UCM, avec Changer vers la Configuration. Constats reste accessible sans constat. Règles reste accessible en structure libre pour choisir l’écriture des groupes, des variables et des collections, le vocabulaire du designer et le signalement des noms publiés. Constats range ses cartes par catégorie, dans un sommaire (Tout, une puce par catégorie, Questions) et des sections repliables. La collection choisie dans l'arbre filtre les renommages de la section Noms : une puce « collection » sous les onglets la nomme, et sa croix enlève le filtre. Sous le filtre, Appliquer n'écrit que les noms de cette collection. Les autres sections ne suivent pas ce filtre : leurs constats (variables manquantes, crans, alias, modes, valeurs, couches, types, rangement) disent chacun où le régler dans la fenêtre Variables, et le bouton en haut à droite de la carte (« Voir la variable ») montre ses variables dans le tableau, sans ouvrir de fiche. Les sections Variables manquantes, Crans, Modes et Scopes portent aussi les corrections à appliquer : variables à créer dans theme, brands et utility, crans à corriger, modes et scopes, avec les cases de l'onglet Scope de Figma avant et après (Show in all, Frame fill, Shape fill…). Les nouveaux groupes de renommages arrivent cochés en structure libre. Une correction d'alias arrive cochée quand le rendu reste identique dans chaque mode. En structure libre, une correction d'alias qui change l'écran devient une question : la carte montre les valeurs et les textes illisibles, avant et après, et Valider écrit la réponse. Les autres cases arrivent décochées. Au-delà de 50 cartes dans un conteneur, la liste défile sur 480 px ; au-delà de 20 cartes, Noms arrive repliée.

La [maquette de la navigation](https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Explorateur%20Tokens/Recette%201/MAQUETTE-RECETTE-1.html)
montre la bascule des deux modes et la recherche dans l'arbre.

## Lire les tokens d'un composant

Choisissez **Composant** dans la barre, puis sélectionnez un composant, une instance ou un jeu de variants dans Figma. La
vue composant affiche ses tokens, une ligne par token, groupés par nature :
couleur, forme, espacement, taille, texte.

- **Ligne.** Le signe de sa sorte (padding, radius, usage d'une couleur…),
  gris, rempli de la couleur pour un token de couleur ; le nom du token sans le préfixe commun au
  composant, un point par étape de sa chaîne, la valeur, puis `×N` quand
  plusieurs calques le portent. Un clic déplie la chaîne : chaque alias avec
  sa collection et son mode, puis la valeur, qu'un clic copie.
- **Style de texte.** Un style tient sur une ligne ; dépliée, elle liste ses
  variables.
- **Composant imbriqué.** La vue le nomme sous l'aperçu sans lire ses calques.
  Un clic l'ouvre, et le fil d'Ariane ramène au parent.
- **Calque.** Sélectionner un calque du composant restreint la vue à ce calque
  et à ses descendants.
- **Aperçu.** Survoler une ligne entoure ses calques dans l'image.
- **Variants.** Après une analyse, un jeu de variants montre sous l'aperçu une
  ligne par propriété : une puce pour la valeur affichée et pour chaque valeur
  qui porte un constat, « +N » pour les autres. Une puce relit le variant qui
  garde le plus de valeurs affichées. Les cartes citent une variante par une
  mention du kit. Plusieurs variantes montrent leurs valeurs communes puis
  leur nombre. Un clic déplie leur liste. La paire exacte de Figma s'affiche au survol.
- **Barre.** Elle n'a ni logo ni nom. Analyser est grisé tant que Figma ne
  sélectionne aucun composant, et sa bulle le dit. Configuration s'ouvre dans
  le mode actif : à la place de la vue, ou du panneau quand il est ouvert. Le
  bouton est une bascule, et un second clic ferme la Configuration.
- **Constats.** Le bouton ouvre le panneau des constats, à droite de la vue ; la
  première analyse d'un composant l'ouvre aussi. La
  fenêtre passe à 1144 × 760 sans ranger cette taille : la vue garde ses
  500 px, le panneau en prend 640. Sa pastille compte
  les constats de la dernière analyse, dans la couleur du plus grave. La
  frontière entre la vue et le panneau se tire à la souris ou aux flèches.
  Le panneau range l'analyse par élément du composant : Couleurs, Tailles et
  forme, Texte, Tokens du composant, Variables d'une ancienne library, Variants
  et layers, Règles d'utilisation, Accessibilité. Un sommaire de puces donne le nombre de points de « Tout » et
  de chaque élément qui en a ; une puce choisie ne montre que son élément.
  Sous « Tout », les points Bloquant viennent en tête, puis une section par
  élément, puis les éléments tenus, réduits à leur coche ; les variables d'une
  ancienne library n'ont jamais de section tenue. Une section s'ouvre
  jusqu'à cinq points. Elle range ses cartes de corrections, décochées sauf
  celle des liaisons sans effet (C93), puis ses questions, puis ses constats à faire dans Figma. Appliquer, sur une
  carte, écrit les lignes cochées de cette carte ; Appliquer tout, dans le
  pied, écrit toutes les lignes cochées, un seul lot que Ctrl+Z défait dans
  Figma. Le bouton
  Sélectionner d'une carte qui vise des layers les sélectionne dans Figma, centre
  la vue sur eux et les entoure dans l'aperçu ; quand le constat porte un calque
  peint par une surcharge, il vise ce calque et non l'instance. Il dit ensuite
  Sélectionnés, jusqu'à ce que la sélection de Figma change. Ouvrir une carte ne
  sélectionne rien. Une question à choix du moteur utilise la carte commune.
  Son encart coche le premier candidat, et Lier envoie la réponse choisie. Sur
  « modifiable ou toujours le même » (C104, C105), cocher une réponse répond.
  Plus tard retire les choix et laisse Répondre maintenant. Le menu range
  Ne plus proposer et Ignorer. Les questions à saisie libre ont un encart. Le nom reste après un redessin ou un refus. Renommer attend un nom non vide. Entrée envoie la réponse.
  La carte répondue reste à sa place. Elle montre sous ses réponses l'avant et
  l'après de ce qui sera écrit, cochés, avec Appliquer et Annuler la réponse.
  La réponse qui garde le contrat propose Garder tel quel à la place. Une carte
  qui écrit une règle dit dans quel bloc de règles elle ira, et Montrer le bloc
  de règles le sélectionne avant comme après l'écriture.
  Un constat à faire dans Figma porte le type de son alerte : il garde
  son chevron en haut à droite et ses boutons dans une ligne d'actions en bas.
  Les constats de rôle (C17, C24) sans correction ni question qui visent le
  même calque du même rôle forment une seule carte, qui compte leurs variants,
  nomme le calque par son chemin (`arrow-left-long › Vector`) et que Ignorer
  écarte d'un coup.
  Quand un variant lie des layers que d'autres variants gardent en dur, une
  carte de modèle le nomme dans Couleurs ou Tailles et forme ; **Proposer les
  liaisons** la remplace par les cartes de corrections de chaque layer. Sous
  Contraste et accessibilité, une carte de contraste ouverte donne le rapport
  mesuré sans arrondi, son seuil (AA ou AAA, lu dans la Configuration) et le
  mode ; la zone cliquable, l'anneau de focus et le texte sous 12 px sont des
  recommandations. Un layer sans fond se mesure sur la page et sur la carte du
  thème, dans chaque mode, ou sur la page Figma sans thème ; l'échec est À
  corriger quand UCM Palettes garantit ce fond pour la variable, À vérifier
  sinon. La section Informations, en dernier et repliée, range ce que
  l'analyse n'a pas mesuré : les variants désactivés, un fond ou une peinture
  illisible. Ses lignes ne comptent dans aucun nombre. Ignorer écarte un
  constat avec la justification que le designer écrit, et une justification vide
  est refusée. Les constats ignorés restent sous Ignorés, avec Ne plus ignorer. Après
  l'écriture, ou un changement du composant, le panneau garde ses constats et
  attend Actualiser ou Analyser. Une analyse partielle, annulée ou arrêtée ne
  conclut jamais « aucun constat ».
  En structure libre, Analyser et le panneau restent accessibles. Le panneau
  nomme les unités des tokens sous le résumé. Choisir les tokens de {nom}
  ouvre Composants dans la Configuration. Le choix porte sur les collections et
  leurs groupes de premier niveau, pour le composant analysé. Sans token du composant,
  il affiche une alerte puis les constats ; sans constat, l'alerte reste
  seule. Le sceau, Ignorer
  et Ne plus proposer sont masqués. Le mode Tokens montre Structure libre avec
  Changer vers la Configuration.
  Dans Variantes du composant, choisissez le mot des tokens de chaque valeur de
  propriété. Aucun token déclare une valeur sans token propre.
  C22 propose le token frère quand une variante lie celui d'une autre valeur.
  Sa correction arrive décochée et cite le mot choisi.
- **Sans token.** Le pied compte les valeurs qu'aucune variable ne lie, et les
  liste au clic.

## Préparer les tokens d'un composant

Dans un fichier déclaré UCM, un composant sans tokens de `components` montre **Préparer les tokens** dans
le panneau des constats. Les composants et les tokens vivent souvent dans
deux fichiers ; la préparation passe de l'un à l'autre.

1. Dans le fichier des composants, cliquez **Préparer les tokens**. Chaque
   choix porte son terme UCM, sa description et les tokens qu'il viserait.
   **Préparer** reste inactif tant qu'une question reste ouverte. Un fichier
   qui a deux collections de thème, ou deux de mise en page, reçoit une
   information : Architect prépare avec la première et ignore l'autre. Une
   instance que la lecture n'a pas lue en entier est nommée avec sa cause :
   Architect relie les couleurs lues et n'écrit rien dans cette instance.
2. La préparation se range sur ce poste. Pour un autre poste, copiez-la en
   texte ; l'autre designer clique **Coller une préparation** dans la Configuration.
3. Dans le fichier des tokens, une alerte annonce les variables à créer.
   **Voir les N variables** ouvre la liste ; **Créer N variables** ne crée que les
   variables qui manquent dans `components`.
4. Publiez la library : Assets, Libraries, Publish.
5. Dans le fichier des composants, cliquez **Actualiser** : le panneau des constats
   propose de lier les nouvelles variables.

L'Historique de la Configuration annule la dernière création, tant que le
plugin reste ouvert. Une variable créée qu'un alias ou un layer du fichier
emploie déjà n'est pas supprimée. Le plugin ne voit pas les usages dans
d'autres fichiers.

## Intégrité de la structure

Le mode Tokens signale les variables manquantes du thème et les liens de
brands et de utility vers primitives. Une branche sans palette ou une couleur
de charte absente demande votre choix. Les réponses montrent les corrections
à cocher dans Constats. Un cran ou une palette absent renvoie vers UCM Palettes. **Appliquer** crée les variables dont les cibles sont certaines ;
l'Historique de la Configuration annule le lot. La
[spécification](./SPEC.md#intégrité-de-la-structure-ucm) décrit les contrôles et
leurs limites.

## Limites

- Les changements de variables ne sont pas signalés par Figma sans charger
  toutes les pages : actualisez après une modification.
- Une variable de bibliothèque non utilisée dans le fichier n'est pas lue ;
  une cible non lue s'affiche « inaccessible », jamais « supprimée ».
- La résolution des collections étendues, des modes hérités et des
  bibliothèques distantes reste à confirmer dans Figma ; la vue composant
  marque l'écart entre sa chaîne et `resolveForConsumer` sur chaque calque lu.
- La vue composant ne lit ni les réactions de prototype, ni les valeurs par
  défaut des propriétés de composant, ni les calques masqués des instances.
- La vue composant lit un composant à la fois et 2 000 calques au plus ; le
  pied compte les calques non lus. Elle ne se relit pas seule après une
  modification : désélectionnez le composant, puis sélectionnez-le de nouveau.
- La vue composant n'a pas été essayée dans Figma. Sa
  [recette](https://github.com/Vassili-g/UCM-Toolkit/blob/202f46e/docs/notes/Recherches/Plugin%20Explorateur%20Tokens/Vue%20composant/RECETTE-VUE-COMPOSANT.md)
  liste ce qui reste à y vérifier.

## Vérifier

```sh
npm run test --workspace ucm-architect-plugin
npm run typecheck --workspace ucm-architect-plugin
npm run build --workspace ucm-architect-plugin
npm run test:ui --workspace ucm-architect-plugin
npm run galerie:captures --workspace ucm-architect-plugin
npm run mesure --workspace ucm-architect-plugin
```

`test:ui` reconstruit l'interface et la galerie, puis demande le Chromium de
`npx playwright install chromium`. La galerie s'écrit dans `dist/galerie/` à
1200 × 800, dans `dist/galerie-minimale/` à 560 × 480, et dans
`dist/galerie-etroite/` à 364 × 724 pour la vue composant. Les mentions des cartes ont leurs galeries, `dist/galerie-panneau-520/` à 1027 × 760 et `dist/galerie-panneau-340/` à 847 × 760, où le panneau des constats garde 520 et 340 px. `mesure`
imprime les durées du noyau et du premier rendu sur 10 000 variables.

Pour mesurer une analyse de composant dans Figma, exécutez
`globalThis.UCM_ARCHITECT_MESURER = true` dans la console de l'interface, puis
cliquez Analyser. Les traces de console portent le numéro de demande et
l'identité d'analyse. Copiez les objets dans un tableau JSON, puis lancez
`npm run mesure --workspace ucm-architect-plugin -- --traces <fichier.json>`
pour afficher leurs phases et compteurs sans navigateur. Affecter `false`
désactive la mesure. Les durées du sandbox et de l'interface utilisent chacune
leur horloge ; les acquittements mesurent les allers-retours. Le rendu est
acquitté après deux frames, sans mesure du compositeur.

Pour relever un composant et chronométrer les lectures de Figma, construisez le plugin
avec le drapeau de capture, puis cliquez Analyser. L'analyse finit, puis le plugin
capture le jeu, ses variants, leurs descendants, les maîtres d'instance, les variables,
les styles, les libraries, les règles de la page et celles des pages des propriétaires rencontrés, et lit 10 000 fois chaque propriété
d'un nœud de chaque sorte pour en rendre la durée moyenne. Il compare aussi, sur le jeu entier, le parcours natif
(`findAll`) et un parcours explicite qui lit `children` nœud par nœud et passe la main
toutes les 25 ms ; le champ `parcours` du banc donne leurs durées de calcul et vérifie
qu'ils rendent les mêmes nœuds dans le même ordre. L'interface télécharge
`capture-architect-<date>.json` et écrit un résumé en console. Le fichier contient des
données du document : rangez-le dans `_local/`, hors de git.

```sh
npm run build:plugin -- architect
cd packages/plugin-architect
node scripts/build-ui-js.cjs "--banner:js=globalThis.UCM_ARCHITECT_MESURER=true;globalThis.UCM_ARCHITECT_CAPTURER=true;"
node scripts/build-ui.cjs
```

Le build normal embarque le code de capture sans le lancer : sans
`UCM_ARCHITECT_CAPTURER`, l'interface n'envoie pas `capturer` et ignore le message de
capture. `tests/outils/capture.ts` rebâtit un double de nœuds depuis le fichier, pour
rejouer le relevé et le moteur hors de Figma. Le rejeu compte chaque lecture par étape, par
champ et par fonction appelante, et la pondère par le banc de la même capture :

```sh
npx tsx scripts/rejouer-la-capture.ts <capture.json> [--json <sortie.json>]
```

Le banc de recette rejoue une capture par la même analyse complète et compare les constats finaux à
`<capture>.attendus.json`, posé à côté d'elle dans `_local/recettes/`. Le mainteneur le lance avant une
publication. Il rend 0 quand chaque constat a son attente, et 1 avec la liste des écarts sinon :

```sh
npm run recette:architect -- _local/recettes/button-2026-11-25.json
npm run recette:architect -- <capture.json> --lister    # les groupes de constats rendus, pour écrire les attentes
npm run recette:architect -- <capture.json> --detail    # chaque constat, avec ses variants et ses layers
```

Le fichier d'attentes porte `attentes` : pour chaque groupe, le code, le type, la famille de constats, le nombre, une `cible`
facultative (nom d'un layer ou d'un variant, ou valeur d'un fait) et une `raison` en une ligne. Un constat qu'aucune attente
ne couvre est un écart. `reportees` liste les constats justes que la capture ne peut pas rendre, faute d'un champ qu'elle ne
porte pas : le banc les rappelle sans les compter. Une capture dont le plugin précède un lot de lecture est à refaire. Le
premier filet de D15, `tests/composantsDeReference.test.ts`, joue la même comparaison sur Button et Alert fabriqués.

Le générateur de composants (lot L17 du plan de la recette du Button) cherche les faux constats que les composants écrits à la main
ne montrent pas. Il fabrique de faux documents Figma depuis une graine, lance l'analyse complète d'Architect et compare les constats à
une carte écrite avant l'analyse : couleur résolue de chaque variable par mode, scopes, chemin et rang de chaque calque, propriétaire
et origine de chaque liaison, constats attendus avec leur code et leur cible. Un garde refuse un document dont la carte et les nœuds
divergent. Un tirage compose l'anatomie (texte, icône, indicateur, piste, curseur, anneau, image, composant imbriqué), la construction
(imbrications, wrapper de taille exposé ou non, visibilité par propriété, échange d'instance, styles, mode forcé, fond d'un frère) et le
dialecte d'un design system (`packages/kit/fixtures/dialectes/dialectes.json` : noms de propriétés et valeurs publiés, avec leur source,
sans texte recopié). Chaque composant suit ensuite l'une des quatre familles d'attentes : juste (zéro constat, ou les informations que
la carte prévoit), défaut injecté (le constat attendu sur la cible attendue, et la restauration rend le résultat de départ),
transformation neutre (renommer, permuter, changer les identifiants, ajouter un cadre) et abstention (variable, collection ou
lecture refusée). Les modules vivent dans `tests/generateur/`. `tests/generateurEchantillon.test.ts` tire 52 cas d'une graine fixe dans
`npm test`, en 2 s environ, et échoue avec le composant réduit au plus petit dans son message. Le grand tirage reste hors de `npm test` :

```sh
npm run stress:composant -- --graine 1729 --nombre 500              # le tirage et la réduction de chaque écart
npm run stress:composant -- --graine 7 --nombre 500 --ecarts-connus  # rétablit les constructions que le tirage évite
npm run stress:composant -- --rejouer _local/stress/generateur/reduits/G1.json
```

Sans argument, `npm run stress:composant` lance aussi la chaîne et les opérateurs de F3, puis le générateur (graine 1729, 500 cas). Le
rapport est dans `_local/stress/generateur/` (hors de git) : `rapport.txt` donne les comptes par famille d'attentes, la couverture et
chaque écart, `rapport.json` le détail de chaque cas, `reduits/G<n>.json` le plus petit composant qui reproduit chaque écart, et `refus/`
les documents que le garde a refusés. Un document refusé est un défaut du générateur, jamais une preuve contre Architect. Un écart que
le produit ne corrige pas encore reste hors de l'échantillon fixe, avec sa raison en commentaire dans `tests/generateur/generateur.ts` ;
`--ecarts-connus` le retrouve.

`npm run fidelite --workspace ucm-architect-plugin -- [<cadre>…]` compare
chaque cadre de `galerie/cadres.json` à l'état de galerie du même identifiant,
dans la maquette d'UCM Architect : il range les captures côte à côte dans
`dist/fidelite/` et imprime chaque écart de taille, de police, de couleur ou
de texte. Deux champs facultatifs d'un cadre bornent ce que la maquette
contredit elle-même : `zonesDeDonnees` (sélecteurs dont les descendants ne se
comparent que sur leurs styles) et `ecartsDeclares` (textes dont la présence
d'un seul côté n'est pas un écart, chacun avec sa raison). Le comparateur
imprime à la fin ce que chacun couvre. Un cadre `sorte: "seul"` se compare sur la
barre latérale seule, à la taille du cadre : la galerie lui ajoute une feuille
qui cache le reste (`galerie/build-galerie.cjs`), dont les éléments listés par
`masque` et, par `extrait`, la ligne que la maquette écrit à leur place.

Après un échec de `test:ui` sur `dist/galerie-fixtures.cjs` introuvable,
relancez `npm run galerie --workspace ucm-architect-plugin` : il compile les
fixtures que les tests d'interface lisent.

## Prélecture à la sélection

Sélectionnez un composant et ne touchez plus à rien : au bout d'une seconde, le sandbox lit le composant sans rien afficher. Un clic sur Analyser pendant cette lecture la prend au premier plan. Avec `globalThis.UCM_ARCHITECT_MESURER = true`, les compteurs `prelecturesLancees`, `prelecturesAnnulees`, `prelecturesPromues` et `clicApresPrelecture:repris` ou `clicApresPrelecture:premierPlan` rejoignent la trace de la première analyse mesurée qui suit (bannière décrite dans « Vérifier »).

## Licence

[MIT](../../LICENSE).

# P36 — Fiabilisation d’Architect

Le rejeu de StressTest passe de 236 à 68 constats bruts. Le panneau présente 25 points et 4 informations. Les quatre C24 forment une carte.

## Preuve de départ

Le rapport du 29 novembre à 17 h 27 contient la capture Figma utilisée pour rejouer l’analyse complète. La capture de 13 h 47 date d’avant les corrections de bibliothèque et ne reproduit pas C19, C20 ni C59. J’ai utilisé le rapport de 17 h 27 comme référence pour les comparaisons. `npm run recette:architect -- _local/recettes/stresstest-2026-11-29.json` compare ce rejeu aux sept attentes de `stresstest-2026-11-29.attendus.json`, sans écart.

| Code | Avant | Après | Lecture |
| --- | ---: | ---: | --- |
| C19 | 24 | 0 | Un token de la dépendance était traité comme un token étranger. |
| C59 | 20 | 0 | La règle sur le texte jugeait des icônes vectorielles. |
| C20 | 73 | 21 | Deux cartes présentent les 21 alias à modifier. |
| C24 | 4 | 4 | Le mainteneur confirme que le calque Divider attend le rôle divider. |
| C32 | 66 | 10 | Les dix tokens restants sont signalés comme inutilisés. |
| C49 | 18 | 6 | Quatre tailles de texte et deux variables qui bloquent la mesure. |
| C50 | 6 | 3 | Trois contours sans fond mesurable dans le rejeu, faute d’imports dans la capture. |
| C86 | 25 | 24 | Le doublon sur le texte « ou » disparaît. La carte porte aussi une mesure bloquée. |

Les nombres viennent du rejeu complet. Le rapport affiché à 17 h 27 contient 217 lignes, mais ses catégories de contraste diffèrent du rejeu. Le total avant du tableau additionne les groupes du rejeu.

## C19 — Tokens d’une dépendance

Le relevé compare une liaison à celle du calque homologue dans le composant principal. Certaines instances de la capture ont un sous-composant remplacé. L’identifiant de son calque n’a plus d’homologue dans le maître. Le relevé classait cette absence comme une surcharge de l’hôte et C19 comparait alors le token au seul nom de l’hôte.

Le relevé distingue maintenant une liaison modifiée d’un calque sans homologue. Dans ce dernier cas, C19 accepte le token du composant qui possède la dépendance. Un token d’un tiers continue de déclencher C19. Une liaison dont le relevé prouve la modification reste soumise à la règle existante. Les tests couvrent aussi le cas d’un calque interne à un composant qui n’est pas déclaré comme dépendance. La même règle, `tenueParLaDependance` dans `packages/kit/src/controles/nommage.ts`, retire aussi cette liaison de C20 et de C59 : l’alias et la surface d’un token de la dépendance se jugent quand on analyse la dépendance.

## C59 — Type du calque peint

Le contrôle suivait l’alias de couleur et cherchait un fond de surface, quel que soit le type du calque. Les 20 constats de la capture visaient des vecteurs. C59 lit désormais le type du calque effectivement peint, y compris le calque ciblé par une surcharge. Le test garde un texte sous une instance qui déclenche le contrôle. Un texte de la dépendance sans homologue, lié au token de cette dépendance, sort de C59 : sa surface est dans le maître de la dépendance.

## C20 — Alias à modifier par collection

Les 73 lignes de la capture portent sur 21 tokens. Pour chaque token de la capture, les lignes répétaient la même cible interdite et les mêmes collections admises. La correction à effectuer dans Figma est de changer l’alias du token.

Le kit regroupe les usages qui ont le même token, la même cible et la même règle de collection. Il conserve les variantes et les calques concernés. Deux cibles interdites distinctes gardent chacune leur carte. L’identifiant du constat porte le token, sa cible et la règle : un alias ignoré le reste quel que soit le premier layer lu. Les liaisons directes hors de la collection du composant restent jugées par C80. Architect réunit les alias qui visent la même collection et admettent les mêmes collections de remplacement. La carte dépliée liste chaque token, sa cible actuelle et le nombre de layers quand il est connu. Une liaison directe garde sa propre carte.

## C32 — Groupes et valeur de variant

La variable `StressTest/Info/Divider/Size/height` appartient à la collection Figma `Components`. `Info` est une valeur de l’axe `Variant`. `Size` regroupe les variables de taille de `Divider`. Le kit rejetait ce chemin et le réordonnancement essayé au premier passage.

Le mainteneur valide la conservation du chemin. C32 reconnaît les chemins qui placent une valeur de variant déclarée avant le groupe et la famille du token. Il conserve le contrôle des liaisons et signale une valeur ambiguë ou inconnue.

Le rejeu passe de 66 noms illisibles à dix constats de token inutilisé. Les clés de ces dix variables figurent dans l’inventaire de la capture. Aucune ne figure dans les liaisons des 246 nœuds capturés sous le composant ni dans les valeurs d’alias capturées. Les noms restent identiques.

## C49 et C50 — Origine des mesures bloquées

La résolution de couleur garde la variable qui bloque la mesure. Un alias transmet le blocage de sa cible. Le calcul groupe les mesures qui bloquent sur la même variable pour la même raison. Il garde les modes et le nombre de mesures concernées.

Sur StressTest, `Elevation/raised` empêche 23 mesures en Light et Dark. La couleur du tag « ou » empêche une autre mesure. La clé de cette variable est aussi celle du C86 correspondant. Architect affiche cette mesure sur la carte C86 quand elle est visible. Si le designer ignore la carte C86, la limite réapparaît dans Informations.

Ces limites viennent du rejeu. La capture ne contient aucun import de variable de library, donc les fonds `page` et `raised` du thème, qu’aucun layer ne lie, ne se lisent pas. Les contours des trois variants n’ont alors pas de fond de mesure. Dans Figma, Architect importe ces deux variables et mesure chaque contour sur la page et sur raised. Les quatre recommandations de taille de texte restent à 10 px pour un minimum UCM de 12 px.

## C86 — Remplacement d’une variable

La carte distingue trois motifs qui empêchent une correction automatique. L’inventaire des bibliothèques peut être incomplet. Plusieurs variables de même nom et de même type peuvent aussi convenir, ou aucune. Le rejeu trouve 24 liaisons sans candidat. Le calque « ou » et sa seule plage de texte portaient la même liaison. C86 la compte une fois. Le plugin ne change aucune liaison dans la capture.

## Lecture des points restants

Les 25 points comprennent deux cartes C20. Une liste dépliable rassemble les vingt alias vers Primitives. La carte Components montre son alias directement. Le panneau affiche aussi une carte C24 pour les quatre liaisons Divider, dix tokens sans usage trouvé et huit cartes C86. Les quatre points restants sont des recommandations de taille de texte.

Dans le rejeu, les informations signalent trois contours sans fond de mesure et une variable inaccessible qui bloque plusieurs mesures. Les deux viennent de la capture sans imports. Une information de contraste donne la limite de la mesure. Elle ne conclut pas sur la conformité du contraste.

## Avancement

- [x] 1 Reproduire les faux constats sur la capture.
- [x] 2 Rejouer les corrections et contrôler les constats restants.
- [x] 3 (mainteneur) Relire les messages à l’écran : fait le 3 décembre sur StressTest. Les trois contours ne demandent pas de vérification : leur limite vient du rejeu sans imports, et Palettes garantit le contraste d’un contour lié au thème sur page et raised.

Le kit se compile et le contrôle des types passe. Les suites ciblées couvrent les règles du kit, les mesures de contraste, C86, le panneau et le rafraîchissement des résultats. La prise des modules garde les mêmes entrées.

## Second passage : rapport du 2 décembre

Le rapport de StressTest du 2 décembre porte 129 constats. Les 65 C42 sont faux, et les corrections des autres ne se proposent pas assez souvent.

Figma rend maintenant sur chaque layer `transform3d: {type: "NONE"}`, une timeline de la frame racine sans piste (`duration: 2`, `animations` et `manualKeyframeTracks` vides) et `variableWidthStrokeProperties: {widthProfile: "UNIFORM", variableWidthPoints: []}`. `unsupportedProperties.ts` du socle lit ces valeurs comme des réglages actifs. L'Exporter publie donc les mêmes pertes dans chaque contrat.

C20 ne nomme aucun remplaçant. Les tokens de StressTest sont des variables de la library : le fichier du composant ne peut pas changer leur alias. Le remplaçant d'un alias vers une primitive est le token de layout de même valeur, dans la famille de layout que donne la propriété du token : `gap` et `padding` vont vers `sizing`, `radius` vers `radius`, `border-width` et `border` vers `stroke`. Le 3 décembre, le mainteneur précise la règle de `width` et `height`. Une valeur de l'échelle prend le cran de `sizing`. Une valeur hors de l'échelle (640 px) s'écrit en dur dans le token, car un token de `components` ne vise jamais une primitive.

C86 compare les noms avec deux équivalences seulement, `colors` et `sizes`. Le vocabulaire du kit en écrit d'autres : `radius` accepte `border-radius`, `danger` accepte `error`. Avec elles, 4 des 6 variables orphelines trouvent leur remplaçant. Les deux autres ont un seul token inutilisé du même groupe et du même type.

Dans le variant Success, `ScaleWrap` et `Step` sont liés aux tokens `Info/ScaleWrap/Size/*`. Le mainteneur confirme un oubli : les tokens `Success/ScaleWrap/Size/*` existent et ne servent nulle part. Une taille commune à toutes les variantes se range à la racine du composant, sans segment de variant.

- [x] 4 C42 : `transform3d` de type `NONE`, une timeline sans piste sur le layer et un stroke `UNIFORM` sans point sont neutres. Le double de `donneesTemporelles.test.ts` prend la forme réelle de Figma. (32ad7866)
- [x] 5 C86 : la comparaison des noms lit les `toleres` du vocabulaire, segment par segment et sur le premier terme d'un segment composé. Sans candidat par le nom, le seul token inutilisé du même groupe et du même type, de la valeur que le layer rend, devient une question à un candidat, sans case cochée. (738bffe4)
- [x] 6 C20 : le constat nomme le remplaçant quand il est unique. En mode Tokens, dans le fichier de la library, une règle du catalogue relève les tokens de `components` qui visent `primitives` et propose la correction `alias-de-mode`, cochée quand le remplaçant est unique. (10be2f18)
- [x] 7 C15 et C22 lisent la valeur de variant d'un chemin groupé (`StressTest/Info/ScaleWrap/Size/gap`), que la grammaire ne lit pas : le layer de Success lié au token d'Info reçoit C22, dont la correction vise `StressTest/Success/ScaleWrap/Size/gap`. Elle arrive décochée, comme toute correction du mode composant : aucun nouveau code, et aucune question à part. C15 juge ce chemin seulement quand le token de la valeur du variant existe : Success et Warning partagent les autres tailles d'Info. Le token de Success, que la library inventorie sans valeurs lues, reste le candidat. (19bf30e3)
- [x] 9 Textes d'Architect : un nom de layer s'écrit entre guillemets partout (« ou »), comme dans les messages du socle. Le titre garde sa couleur olive. Une seule aide de texte forme le nom, et un test refuse un nom de layer sans guillemets dans les textes. (95dfe530)
- [x] 10 C24 : un layer `Divider` ou `Ring` accepte un token d'un autre nom de rôle quand ce token vise, dans chaque mode, la variable du thème de ce rôle (`Page/divider`). Sur StressTest, `Info/Divider/Color/background` vise `Neutral/Page/divider` : le mainteneur veut que C24 se taise. (10be2f18)
- [x] 8 Rejouer le rapport du 2 décembre sur le banc (`_local/recettes/stresstest-2026-12-02.json`), monter les versions, cocher ce plan. Le banc rend 90 constats sans écart aux 8 attentes : 21 C42 réels au lieu de 65, 5 C22 corrigés vers Success/ScaleWrap, aucun C24. La capture précède le lot 6 : elle n'a pas chargé Layout, donc le rejeu ne nomme pas les remplaçants de C20.
- [x] 11 La carte d'alias C20 du mode Tokens montre la valeur en pixels de l'avant et de l'après, à droite de chaque chemin. (159287e4)
- [x] 12 Un chemin de variable ou de token s'affiche avec le même élément partout dans une phrase. « Viser `Layout/Sizing/5` pour `…/Size/gap` » montrait le premier chemin en texte brut. Un test refuse un chemin inséré dans un gabarit sans son balisage.
- [x] 13 C20 : `width` et `height` prennent le cran de `sizing` de même valeur. Hors de l'échelle, la correction du mode Tokens écrit la valeur en dur dans le token (journal `valeur-de-mode`, annulable), et la carte du fichier du composant nomme cette valeur. (180fe0dc)
- [x] 14 Décision du mainteneur du 3 décembre (question L2 de P22 10.4l) : Architect signale en information, sans correction automatique, une propriété de variante à une seule valeur, ou qui garde le nom par défaut de Figma « Property 1 ». Le cas réel est `Ring.property1`, un enum à une seule valeur. La tolérance d'`ucm check` pour cette propriété reste à P22.
- [x] 15 Revue de Codex des lots 1 à 13, de bout en bout jusqu'à l'écriture. C24 se taisait quand le premier mode d'un alias intermédiaire visait le rôle, même si un autre mode visait `background`. Le contrôle suit désormais chaque mode. C63 proposait sur un token distant une correction que l'écriture sautait (« le composant a changé »). Sa carte À faire renvoie désormais au fichier de sa library, sans correction ni question. Les parcours C20, C22, C63 et C86 ont chacun un test qui va jusqu'à l'écriture.
- [x] 16 Retour du mainteneur du 3 décembre sur StressTest. La carte C22 montrait seulement le renommage « Info → Success ». Elle dit désormais « Le variant `Success` utilise les tokens du variant `Info` », et pour C16 « L’état `hover` utilise les tokens de l’état `default` ». Le token qu'une correction visible relie ne reçoit plus la carte « n’est lié à aucun layer ». « Ne plus proposer » sur la correction rend cette carte.
- [x] 17 Le token inutilisé d’une library (C32 `distant`) a une carte qui renvoie au fichier de cette library : « Liez-le, ou supprimez-le dans le fichier de la library … ». Le mode Tokens ne peut pas relever ce token, parce que depuis le fichier de la library l’API de Figma ne voit pas les layers des autres fichiers.
- [x] 18 (6c9244c8) Couleurs composées, signalées par P23 le 3 décembre. Figma range une couleur composée sous la forme `{ color, opacity }`. `color` est un alias ou une couleur brute, et `opacity` un alias vers une variable FLOAT ou un nombre de 0 à 100. Au moins l'un des deux est un alias. Architect lit une opacité de 0 à 1 et une couleur toujours aliasée. Une opacité de 70 devient donc une valeur `non-prise-en-charge`, et les contrôles du kit ne voient plus l'alias. Le socle porte la lecture de la forme (`couleurComposee`, `plugin-socle/src/composant/variables.ts`), et chaque lot l'emploie. Les lots attendent que P23 commite cette fonction.
  - [x] 18.0 (6c9244c8) Synchronisation. P23 commite `couleurComposee` (socle) et l'extension `com.ucm.aliasOpacity` de FORMAT.md. P22 garde `kit/src/format` et le socle pour 10.4q. Les lots 18.1 à 18.4 touchent `kit/src/controles`, Architect et Palettes. Le seul fichier qu'ils partagent avec P22 est `kit/src/format/tokens.ts` (une constante), et P22 est prévenue avant ce changement. Les tests nomment des fichiers inventés, jamais le fichier client.
  - [x] 18.1 (6c9244c8) Lecture d'Architect. Ce lot touche plusieurs fichiers.
    - `src/lecture.ts` `convertirValeur` lit les trois formes par `couleurComposee`.
    - `src/modele.ts` `ValeurSource` : l'alias porte `opacite` (fraction de 0 à 1) ou `opaciteAlias` (identifiant de la variable FLOAT). Une couleur brute peut porter `opaciteAlias`.
    - `src/resolution.ts` suit `opaciteAlias`, divise sa valeur par 100 et multiplie l'alpha. Une cible d'opacité qui ne se lit pas rend la chaîne `non-pris-en-charge`, sans valeur inventée.
    - `src/copie.ts`, `src/ui/chaine.ts`, `src/ui/valeurs.ts` et `src/ui/textes/arbre.ts` montrent l'opacité liée par le nom de sa variable, à côté du pourcentage.
    - `SPEC.md` §Résolution : trois formes, opacité de 0 à 100.
    - Tests : les trois formes, l'opacité 70, l'alias d'opacité, une cible illisible.
  - [x] 18.2 (6c9244c8) Catalogue et contrôles du kit. Ce lot touche plusieurs fichiers.
    - `kit/src/controles/catalogue.ts` : une valeur de mode porte `opacite?: { fraction } | { alias }`, à côté de `alias` ou de `valeur`.
    - `src/catalogue.ts` (Architect) `valeurDuCatalogue` la transmet, et `resoudre` (fonds d'élévation) l'applique.
    - `kit/src/controles/accessibilite.ts` `resoudreLaCouleur` applique l'opacité le long de la chaîne, pour la mesure de contraste.
    - `kit/src/controles/projection-dtcg.ts` lit `com.ucm.aliasOpacity` de `tokens.json`. `reference` donne l'alias, et `opacity` ou `opacityReference` donne l'opacité. `ucm check` voit ainsi l'alias que l'Exporter publie. La constante `EXTENSION_ALIAS_OPACITE_TOKENS` passe de `plugin-exporter/src/tokens/exportTokens.ts` à `kit/src/format/tokens.ts`, l'Exporter l'importe, et l'exception D-29 de `tests/reglesUniques.test.ts` disparaît.
    - `src/sandbox/projectionsDesControles.ts` : les gabarits couvrent `valeurs.*.opacite`.
    - Tests : C24 et C17 voient l'alias d'une couleur composée, et le contraste d'une couleur à 70 % diffère de la couleur pleine.
    - Fait aussi : `variablesQuiVisent` compte l'opacité aliasée, donc une FLOAT citée seulement par une opacité est visée. Une opacité illisible bloque la mesure avec la raison `opacite-illisible`, que la section Informations dit en clair.
  - [x] 18.3 (6c9244c8) Écriture d'Architect. Ce lot touche plusieurs fichiers.
    - `src/ecriture/structure.ts` : `aliasExact` et `contientUnAlias` reconnaissent la couleur composée. Une correction `alias-de-mode` réécrit `color` et garde `opacity`. L'annulation (lignes 625 et 634) restaure la valeur d'avant entière, opacité comprise.
    - `src/ecriture/variables.ts` `aliasVise`, `src/nomenclature/lectureFigma.ts` `cibleAlias` : la cible de `color`.
    - Tests : un C63 sur une couleur composée rejoue Appliquer jusqu'à `src/ecriture/` et garde l'opacité, et l'annulation rend la valeur d'avant.
    - Décisions : la fusion retargete la couleur et l'opacité aliasée d'une couleur composée, et refuse une variable retirée dont la valeur est composée. Une préparation qui remplace une couleur composée pose un alias simple, et l'annulation remet la couleur composée. Le journal gagne `opacite` sur les lignes d'alias et la ligne `opacite-de-mode` ; une ligne ancienne se défait comme avant.
  - [x] 18.4 (6c9244c8) Palettes. `src/lectureDesVariables.ts` lit la cible de `color` par `couleurComposee`. `src/ecriture/restaurationDesVariables.ts` garde une copie profonde de la couleur composée. Tests de lecture et de restauration.
  - [x] 18.5 (6c9244c8, 046cd6c3, a3dbd25e) Versions, `npm run vues` et inventaire. La publication part avec le kit 0.19.15 de P22 (11.2), qui contient la case 18. 046cd6c3 corrige le test Y2 de `packages/couleur`, qui bloquait `publish.yml` depuis le 29 novembre.

## Vérifications de livraison

Les 42 tests ciblés du panneau passent. Le test du regroupement C20 vérifie que chaque alias du groupe reste visible et que les corrections différentes gardent leur carte. Le rejeu confirme 25 points et 4 informations. Les 68 constats bruts restent présents dans le rapport.

La compilation du plugin et le contrôle des types passent. Les 406 tests ciblés passent. Les tests du vocabulaire, les cas générés d’Architect et les messages de C32 passent après la mise à jour de leurs attentes.

Le kit passe en 0.19.14, la CLI en 0.4.44 et l’adaptateur en 0.3.46. Rien n’est publié.

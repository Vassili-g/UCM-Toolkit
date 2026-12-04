# Nommage des calques

UCM Architect rendra trois constats sur les noms de calques. C89 signale un calque qui garde le nom par défaut de Figma. C90 signale un texte lié à une propriété `TEXT` dont le nom suit le contenu. C91 signale un même calque nommé autrement d'un variant à l'autre. Architect propose un nom seulement quand une donnée du fichier en donne un seul. Sinon il pose une question et le designer écrit le nom. Les autres règles de « bon nom » étudiées sont rejetées : elles signaleraient des noms justes.

Piste P37. Le document s'appuie sur le code du dépôt, deux recherches web (marché, API de Figma) et deux captures réelles de `_local/p22/`.

## 1. Ce que le nom d'un calque fait aujourd'hui

Le nom d'un enfant direct du calque de layout devient une clé de slot du contrat. `baseSlotName` le passe dans `normalizeName` (minuscules, espaces en `-`, `/` en `.` puis en `-`), et rend `unnamed` pour un nom vide ([slotNames.ts:67-70](../../../../packages/plugin-socle/src/composant/contract/slotNames.ts)). Un calque `Frame 12` publie donc le slot `frame-12`.

Deux exceptions retirent le nom du contrat. Un enfant qui contient un texte s'appelle `label`, et une icône visée par une règle `@icons` s'appelle `icon` ([semantics.ts:35-38](../../../../packages/plugin-socle/src/composant/contract/semantics.ts)). Les calques plus profonds n'ont pas de slot.

Le nom part aussi ailleurs dans le contrat. Une liaison de propriété porte `figmaPath`, le chemin des noms jusqu'au calque : `["Suivant"]` pour un texte nommé par son contenu ([FORMAT.md:1547](../../../format/FORMAT.md)). Deux frères de même nom reçoivent `-2`, `-3`, et un écart de pièce qui les traverse rend la perte `UCM_PIECE_APPARIEMENT_AMBIGU` ([FORMAT.md:185](../../../format/FORMAT.md)).

Le kit reconnaît plusieurs calques par leur nom. `layers.ts` lit `Ring`, `Divider` et les mots d'icône, que C17, C49, C50, C66 et C67 utilisent. `tokenVautPourLeLayer` exige que le segment d'élément d'un token de composant égale le nom du calque ([nommage.ts:437](../../../../packages/kit/src/controles/nommage.ts)), ce que C25 et C66 lisent. C64 compare les calques de même nom entre variants.

Un seul endroit reconnaît un nom par défaut. La Préparation des tokens pose la question « Le layer Frame 12 : quel nom ? » pour un calque qui va recevoir un token ([preparation.ts:91](../../../../packages/kit/src/controles/preparation.ts)). Sa regex exige un numéro et ignore le type du calque. Architect n'écrit aujourd'hui le nom d'aucun calque ; il renomme seulement des variables, des collections et des variants, avec un journal et un point d'annulation ([noms.ts](../../../../packages/plugin-architect/src/ecriture/noms.ts)).

## 2. Ce que Figma garantit

- Figma ne publie aucune liste des noms par défaut. Les outils tiers les relèvent en créant des nœuds : `Frame`, `Group`, `Rectangle`, `Ellipse`, `Line`, `Arrow`, `Polygon`, `Star`, `Vector`, les opérations booléennes et `Section`, avec ou sans numéro ([gaspanik/figma-layer-rename-skill](https://github.com/gaspanik/figma-layer-rename-skill)). Un outil a dû comparer le nom au type du nœud, parce qu'une frame nommée `Component` était signalée à tort.
- L'interface de Figma existe en français, japonais, coréen, allemand, espagnol et portugais ([aide Figma, langue](https://help.figma.com/hc/en-us/articles/6956360971415-Change-your-language-preference)). Aucune source ne dit si les noms par défaut suivent la langue.
- Un texte suit son contenu tant que `TextNode.autoRename` vaut `true`. Un renommage, à la main ou par un plugin, le repasse à `false` ([TextNode.autoRename](https://developers.figma.com/docs/plugins/api/properties/TextNode-autorename/)). Le plugin lit donc un fait exact.
- Figma garde les surcharges d'une instance au changement de variant seulement si les noms de calques correspondent ([aide Figma, overrides](https://help.figma.com/hc/en-us/articles/360039150733-Apply-overrides-to-instances)). Renommer un calque surchargé par des utilisateurs est un changement cassant ([aide Figma, composants](https://help.figma.com/hc/en-us/articles/39747637290263-Components-collection-Tips-for-component-management)).
- Code Connect cible un calque par son nom (`figma.children("Icon")`, `figma.textContent`), sensible à la casse, et demande le même nom dans tous les variants ([Code Connect React](https://developers.figma.com/docs/code-connect/react/)). Dev Mode affiche le nom du calque imbriqué.
- « Rename layers » de Figma AI renomme les frames, groupes, textes et rectangles d'image qui gardent un nom par défaut. Il laisse les formes vectorielles, les calques masqués et le contenu des instances ([aide Figma, Rename layers with AI](https://help.figma.com/hc/en-us/articles/24004711129879-Rename-layers-with-AI)). La Plugin API ne l'expose pas.
- Le réseau d'un plugin UCM est limité à `api.github.com` et `gitlab.com` ([AGENTS.md](../../../../AGENTS.md)). Architect ne peut donc pas appeler un modèle de langue pour nommer.

## 3. Le marché

- Les linters signalent le nom par défaut, sans le corriger ([Flaex/figma-design-linter](https://github.com/Flaex/figma-design-linter), règle `naming/default-name`). [handover-rules](https://github.com/ishanjalan/handover-rules) ne signale jamais `LINE`, `VECTOR` ni `BOOLEAN_OPERATION`, et met en `info` ce qui est dans une définition de composant.
- [FigmaLint](https://github.com/southleft/figmalint) propose des noms par règles locales, avec une fenêtre où le designer décoche avant « Fix All ». Il exclut les calques préfixés `.` ou `_`. Aucun outil ne publie de taux de précision, et aucun article n'évalue un renommage automatique de calques Figma.
- Seul [GitHub Primer](https://primer.style/product/contribute/contributing-to-figma/) écrit une règle : « All layers are named and don't use defaults (e.g. no `Frame 23`) ». Il demande le même nom pour un texte d'un variant à l'autre, pour garder les surcharges.
- Aucune casse ni langue commune. Primer écrit en PascalCase, Atlas en minuscules, Southleft en kebab-case. Material 3 nomme son anatomie `Container`, `Leading icon`, `Label text`.

## 4. Mesure sur deux captures réelles

Deux captures du mainteneur ont été relues : Button (90 variants, `_local/p22/button-capture-2026-11-26.json`) et StressTest (3 variants, `_local/p22/rapports-bibliotheque/capture-architect-2026-11-29-13-47-19.json`).

| Mesure | Button | StressTest |
|---|---|---|
| Calques propres des variants | 108 | 130 |
| Noms par défaut parmi eux | 0 | 0 |
| `Vector` dans des instances d'icône | 180 | 282 dans le fichier |
| Frères homonymes hors instances | 0 | 60 (41 `Tile` d'une grille) |
| Positions appariées entre variants | 12 | 31 |
| Noms différents à la même position | 1 (`.sizeWrapperButton` face à `.Ring`) | 8 |
| Textes dont le nom égale le contenu, sur le fichier | 239 sur 661 | 203 sur 603 |

Ces mesures fixent quatre décisions. Les composants soignés n'ont aucun nom par défaut : une règle fermée ne fera pas de faux constat chez eux, et son utilité vise les composants neufs ou repris (P28, P30). Le contenu des icônes doit sortir du contrôle. Les frères homonymes sont surtout des répétitions voulues. L'appariement par position se trompe dès qu'un variant ajoute un calque (le Ring du focus) : il n'est sûr que sur des arbres identiques.

La capture ne relève ni `autoRename` ni, sur ces nœuds, la liaison d'un texte à une propriété. Le lot 0 ajoute ces champs avant de mesurer C90.

## 5. Règles retenues

Les trois règles valent en mode agnostique comme en Full UCM, car le nom part dans le contrat dans les deux cas. Chacune repose sur une donnée exacte, sans deviner le sens d'un calque.

### C89. Le calque garde le nom par défaut de Figma

Un nom est par défaut quand il est vide, ou quand il égale le mot de Figma pour son type, suivi ou non d'un espace et d'un nombre. La casse et les espaces de bord ne comptent pas.

| Type | Mots |
|---|---|
| `FRAME` | Frame |
| `GROUP` | Group |
| `SECTION` | Section |
| `SLOT` | Slot |
| `RECTANGLE` | Rectangle, Image |
| `ELLIPSE` | Ellipse |
| `LINE` | Line, Arrow |
| `POLYGON` | Polygon |
| `STAR` | Star |
| `VECTOR` | Vector, Arrow |
| `BOOLEAN_OPERATION` | Union, Subtract, Intersect, Exclude, Boolean |

Le type décide. Une frame nommée `Text` ou `Image` garde son nom (28 frames `Text` dans la capture de Button). Une instance n'est jamais jugée : son nom suit celui de son composant. Un texte relève de C90.

La règle juge les calques propres de chaque variant, masqués compris, et ceux des pièces internes que le composant pose, car leurs noms partent dans le contrat de l'hôte. Elle s'arrête à l'instance d'une dépendance, que son propre composant juge. Une forme (`RECTANGLE`, `ELLIPSE`, `LINE`, `POLYGON`, `STAR`, `VECTOR`, `BOOLEAN_OPERATION`) n'est jugée que si elle est un enfant direct du layout ou si elle porte une liaison de variable. Le `Vector` d'un dessin n'a ni slot ni token.

Type `corriger`. Un seul constat par composant liste les calques, chacun avec ses variants.

### C90. Le nom d'un texte lié à une propriété suit son contenu

Un texte dont `autoRename` vaut `true` et que pilote une propriété `TEXT` du composant reçoit C90. Son nom change avec le texte d'exemple, et `figmaPath`, Code Connect et la conservation des surcharges en dépendent.

Un texte sans propriété n'est pas signalé. Un tiers des textes des deux fichiers suit son contenu ; les signaler tous noierait les autres constats.

Type `verifier`.

### C91. Le même calque porte deux noms selon le variant

Architect compare les variants dont les arbres sont identiques : mêmes types et même nombre d'enfants à chaque position, une instance comptant pour une feuille. À la même position, deux noms différents donnent C91. Des variants d'arbres différents ne se comparent pas : la mesure montre que la position ne suffit plus à apparier.

Type `corriger`, car Figma perd les surcharges de ce calque au changement de variant.

### Règles rejetées

| Règle | Raison |
|---|---|
| Frères homonymes | 60 des 130 calques de StressTest sont des répétitions voulues, et le contrat les numérote déjà. |
| Deux noms qui donnent le même slot après normalisation (`Label` et `label`) | Même effet que des homonymes, que le contrat numérote. |
| Casse ou langue imposée | Le marché n'a aucune convention commune, et `normalizeName` met déjà le slot en minuscules. |
| Liste de mots trop vagues (`Container`, `Wrapper`, `Content`) | Material 3 et Southleft les emploient comme noms justes. |
| Nom court ou « peu informatif » | Aucune règle écrite ne départage ; le constat serait un avis. |
| Nom d'un tracé dans un dessin | Il n'atteint aucune clé du contrat. |
| Nom qui contredit le kit (`Icon` sur une frame) | Une frame `Icon` qui contient l'icône est une pratique courante ; C17 juge déjà le rôle d'un token face au calque. |

## 6. Proposer un nom

Architect propose un nom seulement quand une règle écrite donne un candidat unique, comme pour les autres corrections du kit.

- C89 : en Full UCM, si tous les tokens de composant liés au calque portent le même segment d'élément, ce segment est le nom. C'est le nom que `tokenVautPourLeLayer` attend déjà.
- C90 : le nom de la propriété `TEXT`, sans son suffixe `#…` (`Label#234:0` donne `Label`).
- C91 : aucun candidat n'est exact. La question liste les noms présents qui ne sont pas des noms par défaut, sans en cocher aucun.

Sans candidat, Architect pose une question avec un champ libre, et sélectionne le calque dans le canevas. Il ne devine rien d'après le contenu, la position ou le type : le marché ne publie aucune précision pour ces méthodes, et Architect ne peut pas appeler de modèle.

Le renommage écrit `node.name` sur le calque du variant, et sur le calque de même position des autres variants quand leurs arbres sont identiques. Il passe par le journal et le point d'annulation des renommages existants. Il n'écrit rien dans une instance.

Un composant jamais publié reçoit les propositions exactes cochées. Un composant publié les reçoit décochées, avec une phrase qui dit que les instances perdent leurs surcharges sur ce calque. Le statut se lit par `getPublishStatusAsync`, à vérifier au lot 0. Un renommage change aussi la clé du contrat ; la demande de fusion du prochain export le montre.

La Préparation lira la même définition du nom par défaut. Sa réponse doit renommer le calque. Sinon le token créé porte l'élément `container` sur un calque resté `Frame 12`, et `tokenVautPourLeLayer` le refuse. Le lot 0 vérifie ce défaut par un test.

## 7. Robustesse

- Une seule définition. `nomParDefautDeFigma(nom, type)` vit dans [layers.ts](../../../../packages/kit/src/referentiel/layers.ts) ; la Préparation et C89 la lisent. La regex de `preparation.ts` disparaît.
- Précision. C89 et C90 lisent des faits fermés (type, mot, `autoRename`, liaison de propriété). C91 ne compare que des arbres identiques. Le critère de fin exige zéro constat sur les captures de Button et de StressTest, plus des cas fabriqués par le générateur de composants pour chaque règle.
- Rappel. C89 manque un nom par défaut traduit, si Figma en produit. C91 manque les variants d'arbres différents. Ces manques sont acceptés : un constat manqué coûte moins qu'un constat faux.
- Agnostique. Les trois règles valent sans architecture UCM. Seule la proposition par segment d'élément demande les tokens de composant.
- Exporter. Il ne change pas : P33 lui retire le jugement, et `unnamed` reste le repli du contrat.

## 8. Lots envisagés

1. Lot 0, vérifications : test du défaut de la Préparation, lecture de `getPublishStatusAsync`, `autoRename` et liaison de propriété ajoutés à la capture d'Architect, mesure de C90 sur les deux captures.
2. Lot 1, kit : `nomParDefautDeFigma` dans `layers.ts`, lu par la Préparation.
3. Lot 2, kit : C89, C90 et C91 au catalogue `codes.ts` et dans les contrôles, avec les cas du générateur et les deux captures.
4. Lot 3, Architect : textes des constats (skill `rediger-diagnostics-ucm`) et questions de nom.
5. Lot 4, Architect : écriture des renommages, cochés selon le statut de publication, testée jusqu'à `src/ecriture`.
6. Lot 5, recette Figma par le mainteneur : noms par défaut dans une interface en français, renommage d'un calque surchargé sur un composant publié, analyse d'un composant construit avec des noms par défaut.

## Questions au mainteneur

**Q1. Les noms par défaut dans une interface Figma traduite.**
(a) Le kit liste les mots anglais, et la recette du lot 5 vérifie l'interface française. (b) Ajouter dès maintenant des mots français (`Cadre`, `Groupe`) sans preuve que Figma les produit.
Recommandation : (a). Les deux captures, faites par un designer francophone, portent `Section 1` et `Frame`, et un mot ajouté sans preuve peut signaler un nom choisi.

**Q2. La prio de P37.**
(a) Prio 2, après P22, P30 et P31. (b) Plus tôt, avant la recréation des composants de P30.
Recommandation : (b) si P30 recrée des composants depuis des fichiers tiers, car ce sont eux qui portent des noms par défaut ; sinon (a).

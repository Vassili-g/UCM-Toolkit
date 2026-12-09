# Nommage des calques

UCM Architect rendra trois constats sur les noms de calques. C89 signale un calque qui garde le nom par défaut de Figma. C90 signale un texte lié à une propriété `TEXT` dont le nom suit le contenu. C91 signale un même calque, piloté par une même propriété, nommé autrement d'un variant à l'autre. Architect propose un nom seulement quand une donnée du fichier en donne un seul. Sinon il pose une question et le designer écrit le nom. Toute proposition arrive décochée. Les autres règles de « bon nom » étudiées sont rejetées : elles signaleraient des noms justes.

Piste P37. Le document s'appuie sur le code du dépôt, deux recherches web (marché, API de Figma) et deux captures réelles de `_local/p22/`.

## 1. Ce que le nom d'un calque fait aujourd'hui

Le nom d'un calque publié devient une clé de slot du contrat, à chaque niveau (`extractLayout.ts:630`). `baseSlotName` le passe dans `normalizeName` (minuscules, espaces en `-`, `/` en `.` puis en `-`), et rend `unnamed` pour un nom vide ([slotNames.ts:67-70](../../../../packages/plugin-socle/src/composant/contract/slotNames.ts)). Un calque `Frame 12` publie donc le slot `frame-12`.

Deux exceptions retirent le nom de la clé de slot, sans le retirer du contrat (`figmaLayer` le garde). Un calque qui contient un texte s'appelle `label`, et une icône visée par une règle `@icons` s'appelle `icon` ([semantics.ts:35-38](../../../../packages/plugin-socle/src/composant/contract/semantics.ts)). Une règle `@icons` retrouve son calque par son nom exact (`slotNames.ts:32`).

Le nom part aussi ailleurs dans le contrat. Une liaison de propriété porte `figmaPath`, le chemin des noms jusqu'au calque : `["Suivant"]` pour un texte nommé par son contenu ([FORMAT.md:1547](../../../format/FORMAT.md)). Deux frères de même nom reçoivent `-2`, `-3`, et un écart de pièce qui les traverse rend la perte `UCM_PIECE_APPARIEMENT_AMBIGU` ([FORMAT.md:185](../../../format/FORMAT.md)).

Le kit reconnaît plusieurs calques par leur nom. `layers.ts` lit `Ring`, `Divider` et les mots d'icône, que C17, C49, C50, C66 et C67 utilisent. `tokenVautPourLeLayer` exige que le segment d'élément d'un token de composant égale le nom du calque ([nommage.ts:437](../../../../packages/kit/src/controles/nommage.ts)), ce que C25 et C66 lisent. C64 compare les calques de même nom entre variants.

Un seul endroit reconnaît un nom par défaut. La Préparation des tokens pose la question « Le layer Frame 12 : quel nom ? » pour un calque qui va recevoir un token ([preparation.ts:91](../../../../packages/kit/src/controles/preparation.ts)). Sa regex exige un numéro et ignore le type du calque. Architect n'écrit aujourd'hui le nom d'aucun calque ; il renomme des variables et des collections avec un journal ([noms.ts](../../../../packages/plugin-architect/src/ecriture/noms.ts)), et des valeurs de variant avec un point d'annulation défait par Ctrl+Z ([noms-de-valeurs.ts](../../../../packages/plugin-architect/src/ecriture/noms-de-valeurs.ts)).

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

La capture ne relève pas `autoRename`, et aucune de ses références de propriété ne porte `characters` sur ces textes. C90 se mesure donc sur une nouvelle capture, prise après le lot qui ajoute ces champs.

La nouvelle capture du 4 décembre (`_local/p37/captures/`) donne trois faits. La library ne déclare aucune propriété `TEXT` : ses composants n'ont que des propriétés `VARIANT`, `BOOLEAN` et `SLOT`, et aucun calque ne porte de référence `characters`. Les 16 textes d'Alert suivent leur contenu, mais ce contenu (`Titre`, `Description`) est un nom juste, le même dans les 8 variants. Les 30 composants d'icône sont chacun un seul tracé `Vector` sous la racine. C91, apparié par les 279 et 360 références `visible`, ne trouve aucun écart.

C90 reste donc muet sur cette library et vise les fichiers tiers de P30, qui pilotent souvent leurs textes par une propriété. Un texte qui suit son contenu sans propriété n'est pas un défaut : Alert le montre.

## 5. Règles retenues

Les trois règles valent en mode structure libre comme en structure UCM, car le nom part dans le contrat dans les deux cas. Chacune repose sur une donnée exacte, sans deviner le sens d'un calque. La critique de Codex (`_local/p37/codex/CRITIQUE-P37.md`) a retiré l'appariement par position et précisé la portée.

### Portée commune

Chaque règle juge les calques propres d'un propriétaire : l'hôte, ou le maître local d'une pièce interne que l'hôte pose. Les variants se comparent à l'intérieur d'un seul propriétaire, et un maître atteint par plusieurs occurrences se juge une fois. Un maître distant se juge sans écriture.

Les calques masqués comptent. Le contenu par défaut d'un `SLOT` de l'hôte compte, et le contenu qu'un hôte met dans le `SLOT` d'une pièce sort, comme dans `exportableNodes.ts`. Les racines de variant et les descendants d'une dépendance sortent : la dépendance se juge dans son propre composant. Les calques propres se lisent à part de `dansInstances`, que le relevé réunit pour d'autres usages.

### C89. Le calque garde le nom par défaut de Figma

Un nom est par défaut quand il est vide, ou quand il égale le mot de Figma pour son type, suivi ou non d'un espace et d'un nombre. La casse et les espaces de bord ne comptent pas. Le kit liste les mots anglais seulement (décision Q1).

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

Le moteur publie aussi les calques profonds comme slots imbriqués (`extractLayout.ts:630`). C89 juge donc tous les calques de la portée, à une exception : un tracé dans un dessin. Un dessin est un groupe, une opération booléenne ou un cadre sans auto layout dont les descendants visibles sont tous des tracés (`VECTOR`, `BOOLEAN_OPERATION`, `STAR`, `POLYGON`, `LINE`, `ELLIPSE`). Un propriétaire dont tous les descendants visibles sont des tracés est lui-même un dessin, comme un composant d'icône : C89 ne juge pas ses tracés. Cette définition vit dans `layers.ts`.

Type `corriger`. Un seul constat par propriétaire liste les calques, chacun avec ses variants. Un nom par défaut choisi exprès reste un nom sans sens pour le code ; il reçoit le même constat.

### C90. Le nom d'un texte lié à une propriété suit son contenu

Un texte dont `autoRename` vaut `true` et que pilote une propriété `TEXT` du propriétaire reçoit C90. Son nom change avec le texte d'exemple, et `figmaPath`, Code Connect et la conservation des surcharges en dépendent. Un texte sans propriété n'est pas signalé : un tiers des textes des deux fichiers suit son contenu.

Le relevé du kit ne porte aujourd'hui ni `autoRename` ni la propriété qui pilote `characters` (`releve.ts:102`). Le lot 1 les ajoute. Une donnée absente laisse C90 sans verdict, et `autoRename` ne se déduit jamais de l'égalité entre nom et contenu.

Type `verifier`.

### C91. Le même calque porte deux noms selon le variant

Deux calques de deux variants d'un même propriétaire sont le même calque quand une même propriété du composant les pilote : la même référence `characters`, `visible` ou d'échange d'instance. Ils reçoivent C91 quand leurs noms diffèrent. La propriété doit piloter exactement un calque dans chaque variant comparé ; si elle en pilote deux, comme un titre et un sous-titre, ses calques ne se comparent pas. La position dans l'arbre ne prouve rien : deux textes intervertis gardent la même forme, et une icône qui change selon le variant est un usage prévu (`semantics.ts:28`). Les instances ne sont pas jugées.

Type `verifier`. Figma perd les surcharges de ce calque au changement de variant, mais un même booléen peut piloter exprès `Icon left` dans un variant et `Icon right` dans un autre : le designer juge. Un calque qu'aucune propriété ne pilote ne se compare pas.

### Règles rejetées

| Règle | Raison |
|---|---|
| Frères homonymes | 60 des 130 calques de StressTest sont des répétitions voulues, et le contrat les numérote déjà. |
| Deux noms qui donnent le même slot après normalisation (`Label` et `label`) | Même effet que des homonymes, que le contrat numérote. |
| Casse ou langue imposée | Le marché n'a aucune convention commune, et `normalizeName` met déjà le slot en minuscules. |
| Liste de mots trop vagues (`Container`, `Wrapper`, `Content`) | Material 3 et Southleft les emploient comme noms justes. |
| Nom court ou « peu informatif » | Aucune règle écrite ne départage ; le constat serait un avis. |
| Nom d'un tracé dans un dessin | Le dessin se lit comme un tout ; ses tracés ne nomment rien pour le code. |
| Nom qui contredit le kit (`Icon` sur une frame) | Une frame `Icon` qui contient l'icône est une pratique courante ; C17 juge déjà le rôle d'un token face au calque. |
| Appariement des calques par position entre variants | Deux textes intervertis gardent la même forme ; le constat accuserait un composant juste. |

## 6. Proposer un nom

Architect propose un nom seulement quand une règle écrite donne un candidat unique pour chaque cible.

- C89 : en structure UCM, si tous les tokens de composant liés au calque portent le même segment d'élément, ce segment est le nom. C'est le nom que `tokenVautPourLeLayer` attend déjà.
- C90 : le nom de la propriété `TEXT`, sans son suffixe `#…` (`Label#234:0` donne `Label`). Si la même propriété pilote plusieurs textes, ou si un frère porte déjà ce nom, la question montre toutes les cibles et n'en coche aucune.
- C91 : aucun candidat n'est exact. La question liste les noms présents qui ne sont pas des noms par défaut, sans en cocher aucun.

La proposition se calcule pour chaque cible, sur ses propres données. Un nom ne s'étend aux autres variants que sur les calques que la même propriété pilote et dont les données donnent le même nom. Architect relit ces données avant d'écrire.

Sans candidat, Architect pose une question avec un champ libre, et sélectionne le calque dans le canevas. La réponse porte l'identifiant de chaque cible. Le kit ajoute une sorte de correction `nom-de-calque` et valide la saisie. Architect ne devine rien d'après le contenu, la position ou le type : le marché ne publie aucune précision pour ces méthodes, et Architect ne peut pas appeler de modèle.

Toutes les propositions arrivent décochées. Le statut de publication de Figma ne dit rien d'un contrat déjà diffusé ni d'un branchement Code Connect, et les copies de travail paraissent non publiées (`imbriques.ts:53`). Le texte du constat dit qu'un renommage change la clé du contrat et que les instances perdent leurs surcharges sur ce calque.

Un calque dont une règle `@icons` du composant cite le nom ne reçoit aucune proposition. Le constat dit de renommer le calque et la règle ensemble. Une règle qui ne retrouverait plus son calque perdrait l'icône au prochain export (`extractIconLayers.ts:99`).

Le renommage écrit `node.name` dans le fichier du composant, sur le calque local de chaque cible, jamais dans une instance. Il suit le modèle des écritures sur le composant de `packages/plugin-architect/SPEC.md` : un seul point d'annulation par lot, défait par Ctrl+Z. Le renommage d'un texte met `autoRename` à `false` ; la recette vérifie que Ctrl+Z le rétablit. Le renommage vaut aussi dans un fichier en structure libre, car il n'écrit aucun token.

La Préparation lira la même définition du nom par défaut. Sa réponse renomme aussi le calque, dans le fichier des composants, avant de ranger la préparation. Sinon le token créé porte l'élément `container` sur un calque resté `Frame 12`, et `tokenVautPourLeLayer` écarte ce candidat de C25 et C66. La preuve de Codex (`_local/p37/codex/preuves.ts`) confirme ce défaut.

## 7. Robustesse

- Une seule définition. `nomParDefautDeFigma(nom, type)` et la définition du dessin vivent dans [layers.ts](../../../../packages/kit/src/referentiel/layers.ts) ; la Préparation et C89 les lisent. La regex de `preparation.ts` disparaît.
- Précision. C89 et C90 lisent des faits fermés (type, mot, `autoRename`, référence de propriété). C91 apparie par une propriété commune, jamais par la position. Le critère de fin exige zéro constat sur les captures de Button et de StressTest, et des cas fabriqués qui doivent rester silencieux : textes intervertis, icônes qui changent, frame `Text`, tracés d'un dessin.
- Rappel. C89 manque un nom par défaut traduit, si Figma en produit. C91 manque les calques qu'aucune propriété ne pilote. Ces manques sont acceptés : un constat manqué coûte moins qu'un constat faux.
- Structure libre. Les trois règles et le renommage valent sans architecture UCM. Seule la proposition par segment d'élément demande les tokens de composant.
- Exporter. Il ne change pas : P33 lui retire le jugement, et `unnamed` reste le repli du contrat.

## 8. Lots

Le plan [PLAN-P37.md](https://github.com/Vassili-g/UCM-Toolkit/blob/2606aab4/docs/notes/Recherches/Nommage%20des%20calques/PLAN-P37.md) découpe le travail en sous-lots.

## Décisions du mainteneur

| Question | Décision |
|---|---|
| Noms par défaut traduits (Q1) | Le kit liste les mots anglais seulement. Aucun mot français n'est ajouté. |
| Prio de P37 (Q2) | P37 passe avant la recréation des composants de P30, qui reprend des fichiers tiers aux noms par défaut. |
| Identité d'un calque pour C91 (Q1 de la critique, tranché par l'agent) | C91 apparie deux calques par une propriété commune, jamais par la position. |
| Nom choisi exprès qui égale le mot de Figma (Q2 de la critique, tranché par l'agent) | Il reçoit C89 en `corriger`, car il reste sans sens pour le code. |
| Renommage dans un fichier en structure libre (Q3 de la critique, tranché par l'agent) | Il est permis, car il n'écrit aucun token. |
| Propositions cochées (Q4 de la critique, tranché par l'agent) | Toutes arrivent décochées, et Architect ne lit pas le statut de publication. |
| Portée de C90 et C91 (Q5 de la critique, tranché par l'agent) | La portée commune de la section 5 vaut pour les trois règles. |

## Questions au mainteneur

# Défauts des reconstructions à froid

Piste P57, ouverte le 18/12/2026 après les reconstructions à froid de P22 (case 12.11).

## Constat

Le 18/12, quatre agents Sonnet sans contexte ont reconstruit Icon, Button, Alert et TileLink dans une copie du Playground, branche `recette/froid-2026-12-18`. Chaque agent ne lisait que le contrat du composant, le guide de `ucm guide`, la skill `consommer-contrat` et la skill `ucm-implementer` du Playground. Les 4 builds passent et `ucm check` juge les 4 codes conformes. Le mainteneur juge le rendu presque identique à la maquette, au pixel près. Le 19/12, un cinquième agent a reconstruit StressTest sur la même branche, depuis le contrat de la demande de fusion #197 (UCM-Playground@10167d2). Son build passe. `ucm check` juge son code conforme, sauf les pièces `Puce` et `Pastille`, non comparées.

Les comptes rendus des agents relèvent pourtant des données absentes, des jointures ambiguës et des choix devinés. Un choix deviné passe `ucm check` : le code peut s'écarter du design sans qu'aucun contrôle le voie.

Les comptes rendus et le relevé de P22 sont locaux : `_local/p22/froid/12.11/<Composant>.jsonl` (dernier message), `<Composant>.audit.txt` (outils appelés) et `_local/p22/froid/12.11/RELEVES.md`.

## Les causes possibles

Chaque défaut se range chez un seul propriétaire, celui qui le corrige.

| Lettre | Propriétaire | Ce qu'il corrige |
|---|---|---|
| F | le fichier Figma, et le constat d'Architect qui devait le signaler | le designer corrige le composant ; le moteur des constats gagne le constat manquant |
| X | la forme du contrat (Exporter, `docs/format/FORMAT.md`) | ce que le contrat publie |
| G | le guide de la CLI (`ucm guide`, ses aides, `ucm check`) | ce que le développeur lit à côté du contrat |
| S | les skills de développement (`consommer-contrat`, `ucm-implementer`) | la consigne de l'agent qui écrit le code |
| C | les conventions du repository consommateur (`.ucm/conventions.md` du Playground) | les réponses propres à ce repository |
| E | l'environnement de la reconstruction | rien dans le produit |

## Les défauts

« Contrat » dit ce que le contrat publie réellement, vérifié dans les contrats du Playground (commit `781156f`, et `82214e5` pour StressTest). Une cause marquée « ? » reste à vérifier.

| N° | Composants | Ce que l'agent a relevé | Contrat | Cause | Traitement proposé |
|---|---|---|---|---|---|
| D1 | Button, Alert, TileLink | `foreground` peint le slot de l'icône, mais Icon pose sa couleur lui-même en style inline et n'a pas de prop de couleur. Button force `color: inherit !important` ; Alert et TileLink posent `color` et `fill` sur une enveloppe, sans effet vérifié. | Juste : l'hôte publie la couleur qu'il donne à la dépendance, au slot qui porte `composes` (FORMAT.md, « Le composant qui pose une dépendance »). | G, S | Une règle d'écriture du code : une peinture de dépendance se lit d'une propriété CSS de l'hôte, avec repli sur son token. Le guide la dit à la dépendance et à l'hôte. Q1. |
| D2 | Button, Alert, TileLink, StressTest | Aucun défaut pour `color`, `variant`, `size`, `iconLeftSize`, `iconRightSize` (Button), `variant`, `size`, `glyph` (TileLink), `size`, `glyph` (Alert), `variant`, `color`, `buttonAExposerVariant`, `pastilleSize` (StressTest). Les agents prennent la première valeur, l'échantillon ou une description qui dit « valeur par défaut ». | Voulu : sans règle `@default`, un axe ne publie aucun défaut (FORMAT.md, défauts des props). | G | Un axe sans règle `@default` donne une prop obligatoire dans le code : l'écran choisit la valeur d'après la spec du designer. Le guide le dit (Q2). |
| D3 | Button | Les tailles `large` et `small` n'ont aucune vue qui porte une peinture ; l'agent recopie celles de `medium`. | Juste : le renvoi cite la variante `medium` de SizeWrapperButton, et la vue d'une autre taille se résout par le kit (`resoudreOccurrence`, `tailleQuiSuitLaVariante`). | G | Le guide donne la vue résolue de chaque combinaison que l'hôte atteint, calculée par le résolveur du kit. |
| D4 | Button | `glyph` et `iconRightGlyph` sans défaut. La pièce porte `iconLeftName` et `iconRightName` (type `icon`) que l'hôte n'expose pas. | `glyph` a une `source` vers la pièce, sans `default`. | X | `mergeIconRules` publie `iconLeftName` et `iconRightName` sur la pièce, à côté de `glyph` et `iconRightGlyph` : même défaut que D9. La valeur posée au renvoi se lit déjà par l'aide `composant`. |
| D5 | Button, StressTest | SizeWrapperButton et Ring (Button), Puce et Pastille (StressTest) ne sont pas comparées par `ucm check`, faute d'interface `…Props`. Cellule l'est, car l'agent de StressTest lui a écrit une interface. L'agent n'en invente pas. | Les pièces ont leur entrée `pieces`. | G ? | Décider si une pièce a son interface dans le code ; sinon `ucm check` compare la pièce par l'interface de l'hôte. Q5. |
| D6 | Button | Ring sans auto layout : hauteur et espacements non transmis. | Deux diagnostics publiés sur `pieces.Ring.variants[0]`. Pourtant la structure de l'hôte place `ring` en `absolute`, contraintes `stretch` dans les deux axes, avec un `inset`, et le rôle `ring` s'écrit en `outline`. La taille de Ring se déduit donc de l'hôte (mainteneur, 21/12). | X | Faux positif : l'Exporter ne pose pas ces deux diagnostics sur une pièce que chaque renvoi étire dans les deux axes. Rien à corriger dans Figma. |
| D7 | Alert | `glyph` est publié en `instance-swap`, alors que les trois icônes sont `strict`. L'agent ignore la prop. | Les deux sont publiés : la prop vient de l'instance Icon exposée, la politique `strict` de la règle `@icons`. | X, F | Même cause que la taille d'icône (section suivante) : l'exposition remonte toutes les props d'Icon. Q3. |
| D8 | Alert | Aucune prop de texte pour le titre, la description et le libellé de l'action. L'agent ajoute `titre`, `libelleAction` et `children`. | Les textes n'apparaissent que dans `samples`. | F | Architect signale chaque texte sans propriété TEXT, avec deux réponses : « Rendre modifiable » crée la propriété et la relie au calque ; « Garder tel quel » laisse le texte fixe, écrit tel quel par le code (Q4). |
| D9 | TileLink | `glyph` (source de `Icon.glyph`) et `iconName` (`runtimeProp` de l'icône modifiable) désignent la même icône. L'agent tranche `iconName ?? glyph`. | Les deux sont publiés. | X | Une seule prop : la règle `@icons` d'une icône de dépendance exposée reprend la prop exposée, comme pour une pièce (FORMAT.md, « Les icônes suivent leur propriétaire »). |
| D10 | TileLink | `rendering.roles` déclare `icon`, mais aucune clé de `variants[].tokens` n'y mène. | Les 4 contrats déclarent les mêmes rôles. | G ? | Vérifier si `rendering.roles` est un catalogue fixe. Si oui, le guide le dit ; sinon l'Exporter ne publie que les rôles employés. |
| D11 | les 5 | Le guide pose jusqu'à 8 questions « Non tranché » (`icone-composant`, `identifiants`, `attributs-natifs`, `controles`, `focus-clavier`, `comptage-dependances`, `chargement-feuilles`, `portee-mode`) que les conventions ne règlent pas. Il dit mal formée la ligne « Contrôle : » posée avant toute section, que le commentaire des conventions autorise. | Hors contrat. | C, G | Répondre aux 8 questions dans `.ucm/conventions.md` du Playground. Accorder le guide et le commentaire d'`ucm init` sur la place de la ligne « Contrôle : ». |
| D12 | TileLink | `ucm tokens references` écrit `"var(--…)"` entre guillemets dans un `.css`. | Hors contrat. | G | Corrigé par `29cdfc93` (CLI 0.4.161). Reste la publication. |
| D13 | Alert | L'agent lit Button.tsx au-delà de son API, pour imiter l'écriture des tokens. | Hors contrat. | S | La skill dit où lire la forme d'écriture d'un token (l'aide du guide), et rappelle que le code d'un autre composant ne se lit que pour son API. |
| D14 | Button | `ucm check` signale `disabled` déclaré et non lu : la prop ne venait que des attributs natifs. | `disabled` est une prop du contrat. | G | Le guide dit qu'une prop du contrat se déclare dans l'interface, même quand un attribut natif porte le même nom. |
| D15 | Button | La galerie ne montre pas `hover`, `focus` et `pressed` côte à côte : l'axe d'état n'est pas une prop. | Voulu : l'axe d'état n'est pas une prop. | C | Aucun : le Playground montre les composants réels (Q6). |
| D16 | Alert, TileLink | `ucm check` annonce « 3 points signalés par l'export » sans nommer leur contrat. | Hors contrat. | G ? | Vérifier le rapport d'`ucm check` ; chaque point nomme son contrat. |
| D17 | les 5 | Les icônes Font Awesome et le mode sombre ne sont pas vérifiés à l'écran par l'agent. | Hors contrat. | E | Aucun : le mainteneur compare la galerie à la maquette. |
| D18 | StressTest | `.Cellule` n'a aucune variante pour `size=large` et `selected=true`. L'agent ne rend pas la cellule dans ce cas. | Deux diagnostics `UCM_PIECE_SELECTION_NON_UNIQUE` publiés. | F ? | Construction voulue du guide de StressTest. Vérifier qu'Architect pose un constat avant l'export : la demande de fusion #197 ne la cite pas dans « Validé par le designer ». |
| D19 | StressTest | Le slot `Contenu` de `.Cellule` reçoit du contenu dans Figma, que le contrat ne publie pas. L'agent rend le slot toujours, vide quand l'appelant ne passe rien. | Un diagnostic publié : « Le développeur ne rendra pas ce contenu ». | F, X ? | Décider si le contrat publie ce contenu comme échantillon, ou si Architect le signale avant l'export. |
| D20 | StressTest | `.Pastille` change un calque dont un frère porte le même nom. Les peintures de l'hôte valent seulement dans la vue que son renvoi décrit, et l'agent garde les peintures de la pièce dans l'autre état. | Deux diagnostics `UCM_PIECE_APPARIEMENT_AMBIGU` publiés. | F | Voulu : cas `A13c-appariement-ambigu` du banc. L'agent applique la perte comme le diagnostic la décrit. Aucun traitement. |
| D21 | StressTest | `.Pastille` force un mode de variables que le contrat ne dit pas. L'agent rend la pièce dans le mode du contexte. | Un diagnostic publié sur le mode forcé. | F | Le contrat ne publie pas le mode forcé : un composant suit le thème de l'écran. Architect signale le calque forcé avant l'export (Q7, 21/12). Le doute de P22 10.1 s'y rattache : le moteur ignore les variables liées par style sous un mode forcé. |
| D22 | StressTest | La valeur préférée `.Pastille` de `badge` est une pièce, et le contrat ne dit pas ce qu'elle rend. L'agent ne l'offre pas. | `preferredValues` cite `.Pastille`, avec un diagnostic. | F, X ? | Architect signale une pièce en valeur préférée d'un échange, ou le contrat relie cette valeur à l'entrée `pieces`. |
| D23 | StressTest | `avecPuce` publie `default: true`, alors que le renvoi de la première cellule pose `false`. L'agent suit le renvoi. | Les deux sont publiés. Le défaut vient de la propriété de `.Cellule`, la valeur vient de l'instance posée dans l'hôte. | aucune | Aucun : l'aide `composant` dit d'employer la valeur du renvoi, jamais le `default` de l'hôte, et l'agent l'a suivie. P22 14.1 ne traitait pas ce cas. |
| D24 | StressTest | L'icône par défaut du slot `badge` (Icon, `square-dashed`, `extra-large`) se lit seulement dans l'échantillon. L'agent la fige, sans prop pour la changer. | `badge` publie `default: "Icon"`, sans glyphe ni taille. | X | Le défaut d'un échange publie le réglage de son instance : glyphe et taille de l'Icon par défaut (Q8, 21/12). |
| D25 | StressTest | La largeur de `.Puce` est liée à `Puce/Size/height`, sa hauteur à `Puce/Size/width`. | Fidèle à Figma : dans la capture du 18/12, `width` est liée à la variable `height`. Les deux variables renvoient à la même primitive. | F | Le designer relie chaque dimension à sa variable. Architect gagne un constat : une dimension liée à une variable dont le dernier segment nomme l'autre dimension. |
| D26 | StressTest | `ucm check` signale des écarts de cardinalité (Button attendu 3, rendu 4 ; Icon attendu 4, rendu 8 ; TileLink attendu 7, rendu 1), sans dire quelle écriture il compte. L'agent lit `parite.mjs` dans `node_modules/@ucm-kit/adapter-typescript`, car l'aide `comptage-dependances` renvoie cette forme à l'adaptateur. | Hors contrat. | G | Le message de cardinalité, ou une aide de l'adaptateur TypeScript, dit la forme comptée : balise JSX directe, fonction locale dépliée. Lié à la question `comptage-dependances` de D11. |
| D27 | StressTest | Le composant retire les attributs natifs `color` et `children` de son interface, car `color` est aussi une prop du contrat. | `color` est la prop exposée de `Button.color`. | G | Le guide dit qu'une prop du contrat homonyme d'un attribut natif retire cet attribut de l'interface. Lié à D14. |
| D28 | StressTest | `ucm check` rend « 100 valeurs calculées par le code, non jugées ». | Hors contrat. | G ? | Vérifier lesquelles : les `var(--…)` que compose la transcription statique, ou des valeurs propres au code. Le guide dit comment les rendre jugeables. |
| D29 | StressTest | Pour un séparateur qui remplit sa ligne avec une borne, centré, l'agent combine `width: 100%`, `max-width` et `margin-inline: auto`. L'écriture par défaut du guide ne le précise pas. | À vérifier. | G ? | L'aide de mise en page donne l'écriture d'un enfant qui remplit avec une borne maximale. |
| D30 | StressTest | `Button-a-exposer`, `.Cellule` et `.Pastille` manquent dans certains variants. Leurs props exposées n'y ont aucun effet. | Trois diagnostics publiés, gardés par le designer (« Validé par le designer », #197). | F | Voulu. Aucun traitement. |

## Vérifications du 21/12

Deux agents ont lu le code le 21/12. Chemins relatifs à `packages/`.

- D1 : aucune aide ne parle d'une variable CSS posée par l'hôte. `cli/aides/peinture.md` donne `color` et `fill` au slot, `icone.md` et `icone-composant.md` lisent la couleur du token.
- D2 : le guide ne dit rien d'un axe sans défaut. `comparerLesProps` (`adapter-typescript/src/parite.mjs`) ne lit pas le `?` d'une prop.
- D3 : le guide cite `resoudreOccurrence`, mais `ucm guide` n'imprime pas la vue résolue d'une combinaison (`cli/src/guide.mjs`, fonction `extraction`).
- D4, D9 : `mergeIconRules` (`plugin-socle/src/composant/contract/mergeIconRules.ts`) fabrique une prop d'icône quand le calque n'a pas de prop d'échange native. Le calque d'une dépendance exposée n'en a pas côté hôte, donc la prop s'ajoute à la prop exposée.
- D5 : une pièce sans interface `<Clé>Props` part dans `piecesNonComparees` (`parite.mjs`), et `ucm check` le dit comme limite.
- D6 : `warnUntokenizedFreeSize` (`extractLayout.ts`) et `resolveGroup` (`nodeBindings.ts`) lisent la pièce seule, sans l'hôte. `releverLesConstats` (`pertesDesPieces.ts`) a le contrat assemblé et filtre déjà des constats d'après l'hôte.
- D7 et la taille d'icône : Architect n'écrit rien dans `.componentRules`. Le socle sait écrire une ligne de règle (`poserUnElement`, `ajouterLesRegles`, `plugin-socle/src/composant/template/ecriture.ts`). Aucun tag existant ne dit qu'une prop exposée est fixe.
- D8 : aucun constat ne signale un texte sans propriété TEXT. Aucun code n'appelle `addComponentProperty` ; `plugin-architect/tests/loiDEcriture.test.ts` l'interdit aujourd'hui.
- D10 : `rendering.roles` est un catalogue fixe, identique dans tous les contrats (`kit/src/format/types.ts`, `tableDesRolesDeRendu`). Le guide doit le dire.
- D11 : `cli/src/aides.mjs` avertit quand la ligne « Contrôle : » est en tête sans section `## controles`, alors que `cli/src/conventions.mjs` lit cette ligne en tête.
- D13 : aucune des deux skills ne renvoie à l'aide `resolution-token`. La skill `ucm-implementer` du Playground lance seulement `ucm guide`.
- D14, D27 : l'aide `attributs-natifs` renvoie aux conventions, qui n'ont pas de section `## attributs-natifs`.
- D16 : `resumeTerminalAvertissements` (`kit/src/lecteurs/avertissements-export.mjs`) additionne les points de tous les contrats sans les nommer.
- D19 : `pertesDesSlotsRemplis` (`renvoisDesPieces.ts`) publie une perte, jamais le contenu.
- D21 : `modesForces.ts` publie une perte ; le format n'a aucun champ de mode par calque.
- D24 : le défaut d'un échange est le seul nom du composant (`plugin-socle/src/composant/analyse/proprietesEtEtats.ts`). Le format n'a aucune place pour les props de l'instance par défaut.
- D26 : le message (`kit/src/lecteurs/diagnostic-parite.mjs`) ne dit pas la forme comptée, qui se lit dans `composantsRendus` (`parite.mjs`).
- D28 : le compteur `nonAnalyses` (`cli/src/controle-repository.mjs`) compte les constats de niveau `non-analyse`. Leur origine reste à lire.
- D29 : l'aide `dimensions` décrit en prose le slot qui remplit avec une borne, sans écriture par défaut.

## La taille d'icône

Dans la galerie, Button laisse choisir `iconLeftSize` et `iconRightSize`, Alert et TileLink laissent choisir `size`. Le designer a conçu ces composants avec une taille d'icône fixe.

Les contrats confirment cette intention. Alert pose `medium` dans ses 4 renvois, TileLink pose `large`, Button pose une taille par taille de bouton. Ils publient pourtant la taille comme une prop, avec une `source` vers Icon ou vers SizeWrapperButton.

La cause est dans Figma. Le designer expose l'instance Icon pour laisser changer le glyphe, et l'exposition remonte toutes les props d'Icon, taille comprise. Le contrat publie fidèlement ce que Figma montre sur l'hôte (P22, décision D1). D7 a la même cause : Alert expose `glyph`, alors que la règle `@icons` fixe le glyphe de chaque type.

Le contrat ne peut pas déduire l'intention. Une taille égale dans toutes les variantes ne prouve pas qu'elle est fixe : une correction automatique demande une règle écrite. Il faut que le designer le dise, une fois, dans un endroit que l'Exporter lit.

Options :

| Option | Ce que fait le designer | Ce que publie le contrat | Limite |
|---|---|---|---|
| A. Ne rien changer | rien | une prop `size` libre | le développeur offre un choix que le design refuse |
| B. Une règle de `.componentRules` | une règle dit que la prop exposée est fixe | aucune prop ; la taille de chaque variante reste dans les vues | un tag de règle nouveau ou une valeur réservée de `@prop` |
| C. Un constat d'Architect qui écrit la règle de B | répond « La taille de l'icône est fixe » ou « Le code peut la changer » | comme B, ou comme A | demande B |
| D. Ne plus exposer Icon dans Figma | pose sur l'instance Icon une propriété d'échange de l'hôte | une prop d'échange qui remplace tout le composant Icon, pas son seul glyphe | demande un composant d'icône par taille ; geste manuel dans Figma |

Ce que Figma permet, d'après la recherche du 18/12/2026 :

- L'exposition se choisit par instance, jamais par propriété : toutes les props de l'instance cochée remontent sur l'hôte ([aide Figma, propriétés de composant](https://help.figma.com/hc/en-us/articles/5579474826519-Explore-component-properties)). La demande d'une exposition propriété par propriété est ouverte depuis le 22/09/2022, sans calendrier ([forum Figma](https://forum.figma.com/suggest-a-feature-11/expose-hide-nested-instances-at-component-property-level-24776)).
- Une propriété d'échange de l'hôte s'applique seulement à une instance directement imbriquée, donc à l'instance Icon entière, pas au glyphe qu'Icon contient ([forum Figma, réponse d'une employée, 18/03/2024](https://forum.figma.com/t/how-to-expose-embedded-component-instances-within-the-settings-of-another-component/66892)).
- « Simplify instances » est déprécié depuis le 23/03/2026, et les valeurs préférées d'un échange guident le choix sans l'interdire.
- Côté design systems : Carbon fixe l'icône d'un bouton à 16 px (20 px pour les grands boutons expressifs), Material 3 lie la taille de l'icône à celle du bouton, Polaris ne donne aucune taille d'icône au bouton.

Aucune technique de Figma ne fixe la taille et laisse le glyphe libre sur un même Icon exposé. D reste possible seulement avec un composant d'icône par taille, ce qui change la bibliothèque. Le designer ne peut donc dire son intention qu'en dehors des propriétés de Figma.

Recommandation : C, qui s'appuie sur B. Architect pose la question au designer pour chaque axe de variante qu'une instance exposée remonte. La réponse s'écrit dans les règles du composant, que l'Exporter lit déjà. Le même geste règle D7 : une prop exposée que la règle `@icons` contredit reçoit la même question.

## Les recherches à mener

1. Figma, faite le 18/12 (section précédente). Reste à lire par un plugin, sur une instance d'Alert, si `componentProperties` porte la taille exposée, pour que l'analyse d'Architect trouve chaque axe qu'une exposition remonte.
2. D4, D9 : les chemins de l'Exporter qui publient une prop d'icône deux fois, dans `packages/plugin-socle/src/composant/contract/`.
3. D10 : si `rendering.roles` est un catalogue fixe (FORMAT.md, `packages/kit/src/format/types.ts`).
4. D16 : le rapport d'`ucm check` sur les points d'export (`packages/cli/src/`).
5. D2, D8 : les constats d'Architect qui existent pour un axe sans `@default` et pour un texte sans propriété TEXT (`packages/kit/src/controles/codes.ts`) ; aucun n'est trouvé à ce jour.
6. Rejouer les 5 reconstructions une seconde fois, pour séparer un défaut reproductible d'un choix propre à un tirage.

## Questions au mainteneur

| N° | Question | Recommandation | Décision du mainteneur (21/12) |
|---|---|---|---|
| Q1 | D1 : comment le code d'une dépendance laisse-t-il son hôte la repeindre ? | Une propriété CSS par peinture repeinte (`--ucm-icon-color`), lue avec repli sur le token de la dépendance. L'hôte la pose sur son slot. | Retenue. |
| Q2 | D2 : que fait le code d'un axe sans défaut ? | La prop est obligatoire. Architect propose `@default` quand une description dit « par défaut ». | La prop est obligatoire : l'écran choisit la taille d'après la spec du designer. Pas de proposition de `@default` par Architect. |
| Q3 | Taille d'icône et D7 : quelle option ? | C, appuyée sur B. | C retenue. La règle n'a qu'un endroit, le bloc `.componentRules` : Architect y écrit la ligne, le designer peut la modifier ou la supprimer à la main, et Architect relit le bloc avant de reposer la question. |
| Q4 | D8 : un texte de contenu sans propriété TEXT est-il un défaut du composant ? | Oui : Architect le signale, car le code ne peut pas changer ce texte sans inventer une prop. | Oui. La propriété TEXT de Figma reste la seule source : Architect signale le texte, « Rendre modifiable » crée la propriété, « Garder tel quel » le laisse fixe. |
| Q5 | D5 : une pièce a-t-elle son interface dans le code ? | Non : la pièce est interne, `ucm check` la juge par l'hôte. | Retenue. |
| Q6 | D15 : la galerie du Playground montre-t-elle les états forcés ? | Non : les états se jouent au pointeur et au clavier, et le contrat les décrit. | Non : le Playground montre les composants réels. D15 n'a pas de traitement. |

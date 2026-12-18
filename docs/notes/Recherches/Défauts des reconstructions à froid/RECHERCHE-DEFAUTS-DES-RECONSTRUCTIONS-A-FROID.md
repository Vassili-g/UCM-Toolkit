# Défauts des reconstructions à froid

Piste P57, ouverte le 18/12/2026 après les reconstructions à froid de P22 (case 12.11).

## Constat

Le 18/12, quatre agents Sonnet sans contexte ont reconstruit Icon, Button, Alert et TileLink dans une copie du Playground, branche `recette/froid-2026-12-18`. Chaque agent ne lisait que le contrat du composant, le guide de `ucm guide`, la skill `consommer-contrat` et la skill `ucm-implementer` du Playground. Les 4 builds passent et `ucm check` juge les 4 codes conformes. Le mainteneur juge le rendu presque identique à la maquette, au pixel près.

Les comptes rendus des agents relèvent pourtant des données absentes, des jointures ambiguës et des choix devinés. Un choix deviné passe `ucm check` : le code peut s'écarter du design sans qu'aucun contrôle le voie. StressTest attend un contrat valide (P22, n° 25) pour sa reconstruction, qui complétera la liste.

Les comptes rendus et le relevé de P22 sont locaux : `_local/p22/froid/12.11/<Composant>.jsonl` (dernier message) et `_local/p22/froid/12.11/RELEVES.md`.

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

« Contrat » dit ce que le contrat publie réellement, vérifié dans les contrats du Playground (commit `781156f`). Une cause marquée « ? » reste à vérifier.

| N° | Composants | Ce que l'agent a relevé | Contrat | Cause | Traitement proposé |
|---|---|---|---|---|---|
| D1 | Button, Alert, TileLink | `foreground` peint le slot de l'icône, mais Icon pose sa couleur lui-même en style inline et n'a pas de prop de couleur. Button force `color: inherit !important` ; Alert et TileLink posent `color` et `fill` sur une enveloppe, sans effet vérifié. | Juste : l'hôte publie la couleur qu'il donne à la dépendance, au slot qui porte `composes` (FORMAT.md, « Le composant qui pose une dépendance »). | G, S | Une règle d'écriture du code : une peinture de dépendance se lit d'une propriété CSS de l'hôte, avec repli sur son token. Le guide la dit à la dépendance et à l'hôte. Q1. |
| D2 | Button, Alert, TileLink | Aucun défaut pour `color`, `variant`, `size`, `iconLeftSize`, `iconRightSize` (Button), `variant`, `size`, `glyph` (TileLink), `size`, `glyph` (Alert). Les agents prennent la première valeur, l'échantillon ou une description qui dit « valeur par défaut ». | Voulu : sans règle `@default`, un axe ne publie aucun défaut (FORMAT.md, défauts des props). | F, G | Q2 : un axe sans défaut rend la prop obligatoire dans le code, et le guide le dit. Architect propose la règle `@default` quand la description d'une valeur dit « par défaut ». |
| D3 | Button | Les tailles `large` et `small` n'ont aucune vue qui porte une peinture ; l'agent recopie celles de `medium`. | Juste : le renvoi cite la variante `medium` de SizeWrapperButton, et la vue d'une autre taille se résout par le kit (`resoudreOccurrence`, `tailleQuiSuitLaVariante`). | G | Le guide donne la vue résolue de chaque combinaison que l'hôte atteint, calculée par le résolveur du kit. |
| D4 | Button | `glyph` et `iconRightGlyph` sans défaut. La pièce porte `iconLeftName` et `iconRightName` (type `icon`) que l'hôte n'expose pas. | `glyph` a une `source` vers la pièce, sans `default`. | X ? | Vérifier pourquoi une source d'échange ne reprend pas le défaut de la pièce, et si les props d'icône de la pièce doublent `glyph` (même défaut que D9). |
| D5 | Button | SizeWrapperButton et Ring ne sont pas comparées par `ucm check`, faute d'interface `…Props`. L'agent n'en invente pas. | Les pièces ont leur entrée `pieces`. | G ? | Décider si une pièce a son interface dans le code ; sinon `ucm check` compare la pièce par l'interface de l'hôte. Q5. |
| D6 | Button | Ring sans auto layout : hauteur et espacements non transmis. | Deux diagnostics publiés. | F | Corriger Ring dans Figma. Vérifier qu'Architect le signale avant l'export. |
| D7 | Alert | `glyph` est publié en `instance-swap`, alors que les trois icônes sont `strict`. L'agent ignore la prop. | Les deux sont publiés : la prop vient de l'instance Icon exposée, la politique `strict` de la règle `@icons`. | X, F | Même cause que la taille d'icône (section suivante) : l'exposition remonte toutes les props d'Icon. Q3. |
| D8 | Alert | Aucune prop de texte pour le titre, la description et le libellé de l'action. L'agent ajoute `titre`, `libelleAction` et `children`. | Les textes n'apparaissent que dans `samples`. | F ? | Q4 : un texte de contenu sans propriété TEXT reçoit un constat d'Architect, ou le guide en fait une prop avec la valeur de l'échantillon. |
| D9 | TileLink | `glyph` (source de `Icon.glyph`) et `iconName` (`runtimeProp` de l'icône modifiable) désignent la même icône. L'agent tranche `iconName ?? glyph`. | Les deux sont publiés. | X | Une seule prop : la règle `@icons` d'une icône de dépendance exposée reprend la prop exposée, comme pour une pièce (FORMAT.md, « Les icônes suivent leur propriétaire »). |
| D10 | TileLink | `rendering.roles` déclare `icon`, mais aucune clé de `variants[].tokens` n'y mène. | Les 4 contrats déclarent les mêmes rôles. | G ? | Vérifier si `rendering.roles` est un catalogue fixe. Si oui, le guide le dit ; sinon l'Exporter ne publie que les rôles employés. |
| D11 | les 4 | Le guide pose jusqu'à 8 questions « Non tranché » (`icone-composant`, `identifiants`, `attributs-natifs`, `controles`, `focus-clavier`, `comptage-dependances`, `chargement-feuilles`, `portee-mode`) que les conventions ne règlent pas. Il dit mal formée la ligne « Contrôle : » posée avant toute section, que le commentaire des conventions autorise. | Hors contrat. | C, G | Répondre aux 8 questions dans `.ucm/conventions.md` du Playground. Accorder le guide et le commentaire d'`ucm init` sur la place de la ligne « Contrôle : ». |
| D12 | TileLink | `ucm tokens references` écrit `"var(--…)"` entre guillemets dans un `.css`. | Hors contrat. | G | Corrigé par `29cdfc93` (CLI 0.4.161). Reste la publication. |
| D13 | Alert | L'agent lit Button.tsx au-delà de son API, pour imiter l'écriture des tokens. | Hors contrat. | S | La skill dit où lire la forme d'écriture d'un token (l'aide du guide), et rappelle que le code d'un autre composant ne se lit que pour son API. |
| D14 | Button | `ucm check` signale `disabled` déclaré et non lu : la prop ne venait que des attributs natifs. | `disabled` est une prop du contrat. | G | Le guide dit qu'une prop du contrat se déclare dans l'interface, même quand un attribut natif porte le même nom. |
| D15 | Button | La galerie ne montre pas `hover`, `focus` et `pressed` côte à côte : l'axe d'état n'est pas une prop. | Voulu : l'axe d'état n'est pas une prop. | C | Q6 : la galerie du Playground montre-t-elle les états forcés ? |
| D16 | Alert, TileLink | `ucm check` annonce « 3 points signalés par l'export » sans nommer leur contrat. | Hors contrat. | G ? | Vérifier le rapport d'`ucm check` ; chaque point nomme son contrat. |
| D17 | les 4 | Les icônes Font Awesome et le mode sombre ne sont pas vérifiés à l'écran par l'agent. | Hors contrat. | E | Aucun : le mainteneur compare la galerie à la maquette. |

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
6. Rejouer les 4 reconstructions une seconde fois, pour séparer un défaut reproductible d'un choix propre à un tirage.

## Questions au mainteneur

| N° | Question | Recommandation |
|---|---|---|
| Q1 | D1 : comment le code d'une dépendance laisse-t-il son hôte la repeindre ? | Une propriété CSS par peinture repeinte (`--ucm-icon-color`), lue avec repli sur le token de la dépendance. L'hôte la pose sur son slot. |
| Q2 | D2 : que fait le code d'un axe sans défaut ? | La prop est obligatoire. Architect propose `@default` quand une description dit « par défaut ». |
| Q3 | Taille d'icône et D7 : quelle option ? | C, appuyée sur B. |
| Q4 | D8 : un texte de contenu sans propriété TEXT est-il un défaut du composant ? | Oui : Architect le signale, car le code ne peut pas changer ce texte sans inventer une prop. |
| Q5 | D5 : une pièce a-t-elle son interface dans le code ? | Non : la pièce est interne, `ucm check` la juge par l'hôte. |
| Q6 | D15 : la galerie du Playground montre-t-elle les états forcés ? | Non : les états se jouent au pointeur et au clavier, et le contrat les décrit. |

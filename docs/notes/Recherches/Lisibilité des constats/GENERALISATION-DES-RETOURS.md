# Généralisation des retours sur les constats

Le mainteneur a jugé 130 formes du catalogue des constats d'UCM Architect, sur 368. Ce document tire de ses retours 27 règles, cherche chacune dans les 368 formes, et étend le jugement aux 34 codes qu'il n'a pas relus, puis aux constats de l'Exporter et de Palettes. Il prépare les archétypes de la carte commune.

## Corpus et méthode

Le catalogue a été reconstruit sur le code du commit qui ajoute ce document. Il compte 54 codes, 291 cas et 368 formes. Une forme est la carte dans son panneau, dans l'onglet des ignorés, dans la liste « À faire » ou dans l'en-tête des bloquants. Les 291 cas ont les mêmes identifiants que dans la page relue par le mainteneur.

Chaque règle part d'un retour, cité dans les tableaux. Un détecteur la cherche dans le texte rendu de chaque forme, mentions et boutons compris. Les détecteurs deviendront des tests de la carte commune.

Les formes que le mainteneur juge « ok » servent d'étalon. Elles contiennent souvent un chemin de token, un nom de collection ou la consigne « fenêtre Variables ». Ces trois traits ne gênent donc pas la compréhension quand la phrase est claire. Ils relèvent de l'harmonisation que le mainteneur demande en C20 (« harmoniser, factoriser, systématiser ») : la carte commune les traite partout, sans jugement au cas par cas.

## Les règles tirées des retours

### Contexte

Le contexte dit où se trouve le problème. Le mainteneur le juge illisible dans 40 retours et le qualifie de « très important » en C24.

| Règle | Retour d'origine | Formes (non relues) | Codes |
|---|---|---|---|
| K1 contexte en fin de carte, après la phrase | C24 cas-152 « si c'est le contexte il faudrait que ça soit matérialisé plus clairement » | 175 (117) | 36 codes, de C13 à C93 |
| K2 composant répété entre le contexte et la phrase | C22 cas-150 « redondant d'avoir le nom du composant alors qu'on parle de la variante » | 17 (10) | C17, C22, C24, C49, C59, C86 |
| K3 contexte absent | « ok sauf contexte » sur des cartes qui ne disent pas où se trouve le problème | 67 (54) | 33 codes, dont C8 à C13, C32 à C35, C41 à C45, C49 à C52 |
| K4 contexte et consigne collés sur une ligne | C25 cas-1 « ok sauf le contexte », où « Pastille · Default » précède « Liez-le à un token du composant » | 93 (61) | 30 codes |
| K5 libellé à la place du contexte ou de la consigne | C63 cas-117 « pourquoi on a “Tokens du composant” ici ? » | 29 (19) | C7 à C10, C31 à C33, C49, C51, C52, C60, C63, C84 |
| K6 mesure à la place du contexte | extension de K1, C50 cas-136 « , 1,41:1 au lieu de 3:1 » | 2 (2) | C50 |

Le contexte de C82 est une variable du thème, sans layer. Il s'écrit aujourd'hui en chemin brut, que la règle L1 relève.

### Langage visuel

| Règle | Retour d'origine | Formes (non relues) | Codes |
|---|---|---|---|
| L1 chemin de token ou de variable en texte brut | C82 cas-259 « pourquoi y a un chemin, il veut dire quoi theme/primary/surface/subtle ? » | 152 (69) | 25 codes |
| L2 collection nommée en texte | C20 cas-46 « un token de la collection [theme] », les crochets pour un langage visuel ; C63 cas-113 | 65 (41) | C20, C29, C49, C63, C65, C80, C82 |
| L3 scope en texte | C18 cas-42 « un tag et une icône spécifiques aux scopes » ; C82 cas-248 | 63 (47) | 15 codes |
| L4 mode en texte | C20 cas-83 « “En Light” ça ne va pas, juste Light mode ou Dark mode avec le langage visuel » ; C82 cas-243 | 20 (15) | C49, C63, C82 |
| L5 layer cité entre guillemets | C30 cas-10 « pourquoi « Contour » alors qu'avant c'est dans des tags ? » | 34 (19) | C30, C34, C35, C42, C44, C87, C88, C92 |
| L6 valeur en dur en texte | C24 cas-84 « valeur en dur, JaugeMedium, Size/md, c'est mal géré, pas clair » | 25 (16) | C24, C25, C29, C43, C60, C63 |
| L8 lignes de texte sans rôle visuel | C82 cas-263 « c'est des boutons de choix ? c'est vraiment affiché comme ça ? » | 44 (35) | C22, C25, C29, C49, C63, C80, C81, C82 |

### Rédaction

Codex réécrit ces phrases. Le mainteneur précise en C82 que « pas compréhensible » veut dire mal rédigé, ou une hiérarchie de l'information mauvaise, ou les deux.

| Règle | Retour d'origine | Formes (non relues) | Codes |
|---|---|---|---|
| R1 « Cette variante est X » | C16 cas-48 « complètement hors contexte » ; C15 cas-75 | 15 (1) | C15, C16, C22 |
| R2 « attend » | C17 cas-43, cas-153 « “attend” n'est pas le bon mot » | 8 (0) | C17, C24, C82 |
| R3 vocabulaire étranger à Figma | C92 cas-29 « personne ne peint à la main, c'est grave » | 11 (3) | C25, C80, C88, C92 |
| R4 terme UCM non expliqué | C59 cas-102 « c'est quoi une surface ? » ; C82 cas-241 « ses voisines » ; C63 cas-113 « sans alias » | 29 (5) | C49, C59, C63, C82 |
| R5 tournure alambiquée | C59 cas-102 « n'est posée dessous » ; C82 cas-242 « n'a la forme de » ; C24 cas-162 « convient aussi » | 25 (10) | C24, C25, C29, C59, C60, C63, C80, C82 |
| R6 consigne vers la fenêtre Variables | C63 cas-117 et C82 cas-263 « Choisissez la cible dans la fenêtre Variables » | 32 (7) | C18, C20, C60, C63, C82 |
| R7 nom d'API ou mot anglais dans la phrase | extension de C92 cas-29 : « fontStyle », « paragraphSpacing », « token de color », « Component Set » | 10 (10) | C33, C34, C65 |

### Bugs et données

| Règle | Retour d'origine | Formes (non relues) | Codes |
|---|---|---|---|
| B1 segment de mention vide | C22 cas-151 « le “|” sans rien à sa droite » ; la variante s'appelle « Severity= » | 3 (0) | C22 |
| B3 virgule en tête du contexte, quand le composant manque | extension de K1 | 31 (17) | 15 codes, dont C49, C50, C64, C66, C67 |
| B4 valeur interne affichée au designer | extension de « pas compréhensible » : « creer » en C43 cas-8, « v0 » en C33 cas-61, « state » en C45 cas-9 | 3 (3) | C33, C43, C45 |
| B5 avant identique à après | C90 cas-166 « Renommer Pastille en Pastille » | 1 (1) | C90 |
| B6 contexte qui contredit la phrase | C42 cas-17 « Layer « Contour » » avec le contexte ⟦Fond⟧ | 9 (6) | C30, C35, C42 |
| D1 variantes irréalistes dans la fixture | C18 cas-42, variantes nommées « a », « b », « c » | 62 (52) | 17 codes |

B6 se lit sur des cas que le catalogue fabrique pour les codes du moteur de l'exporteur. Le plan vérifiera s'il vient de la fabrication ou du produit.

## Ce que la lecture des codes sans retour ajoute

Les règles B3 à B6, K5, K6 et R7 viennent de cette lecture. Plusieurs phrases relèvent en plus de R5, sans qu'un détecteur les trouve :

- C29 cas-160, cas-226, cas-235 et C86 cas-283 à cas-288 : « layer container sans variable. size/container/border-width convient aussi. » reprend la forme de C24 cas-162, que le mainteneur juge incompréhensible.
- C86 : « Aucune autre variable inutilisée de ce groupe ne donne la même valeur. »
- C49 cas-137 : « 8122 paires de couleurs non mesurées sur 13122. », sans contexte.
- C49 cas-142 et C50 cas-141 : « Fond lu sur la page Figma : elevation/raised est introuvable. »
- C49 et C50 : « Sur la page, elevation/page, le texte a un contraste de 1,20:1 en Dark » place le fond en chemin brut au milieu de la phrase.
- C31 cas-78 : « Et 3896 autres variantes absentes » est un fragment.
- C53 cas-5 : « Pastille · Disabled est désactivée. Le contraste et la taille de leur cible… » fait accorder « leur » avec un singulier.

Quinze formes ne déclenchent aucune règle. Ce sont des informations courtes (C31, C42 cas-34, C53, C85), des questions de nommage (C89, C90, C91) et deux questions de taille (C29 cas-229, cas-234). Personne ne les a jugées, et les maquettes les montrent.

## Par code

Le tableau compte, pour chaque code, les formes que touche chaque règle. Une forme peut porter plusieurs cartes.

| Code | Formes | Relues | Règles touchées |
|---|---|---|---|
| C7 | 3 | 0 | D1 (2), K5 (2) |
| C8 | 5 | 0 | D1 (2), K3 (5), K5 (2), L1 (2) |
| C9 | 2 | 0 | K3 (2), K5 (1), L1 (2) |
| C10 | 4 | 0 | K3 (4), K5 (2), L1 (3) |
| C12 | 3 | 0 | D1 (3), K3 (3) |
| C13 | 3 | 0 | K1 (2), K3 (1) |
| C15 | 8 | 8 | B3 (3), D1 (3), K1 (6), K4 (6), L1 (8), L3 (1), R1 (8) |
| C16 | 3 | 3 | B3 (1), K1 (2), K4 (1), L1 (2), R1 (2) |
| C17 | 4 | 4 | B3 (2), D1 (2), K1 (3), K2 (1), K3 (1), K4 (3), L1 (3), L3 (1), R2 (4) |
| C18 | 3 | 3 | B3 (2), D1 (2), K1 (2), K3 (1), K4 (2), L1 (3), L3 (3), R6 (2) |
| C19 | 2 | 2 | B3 (1), K1 (1), K3 (1), K4 (1), L1 (2) |
| C20 | 4 | 4 | B3 (2), K1 (2), K3 (1), K4 (2), L1 (4), L2 (3), R6 (1) |
| C21 | 3 | 3 | B3 (2), D1 (3), K1 (2), K3 (1), K4 (2), L1 (1) |
| C22 | 11 | 10 | B1 (3), B3 (1), K1 (8), K2 (3), K4 (2), L1 (5), L8 (2), R1 (5) |
| C24 | 12 | 8 | K1 (10), K2 (3), K3 (1), K4 (4), L1 (3), L6 (3), R2 (2), R5 (5) |
| C25 | 11 | 11 | K1 (10), K4 (5), L1 (6), L3 (1), L6 (4), L8 (1), R3 (1), R5 (3) |
| C29 | 28 | 0 | B3 (1), K1 (22), K4 (6), L1 (3), L2 (13), L3 (3), L6 (13), L8 (13), R5 (3) |
| C30 | 4 | 4 | B6 (3), K1 (3), K3 (1), K4 (3), L3 (4), L5 (4) |
| C31 | 5 | 0 | K5 (2) |
| C32 | 3 | 0 | K3 (3), K5 (2), L1 (3) |
| C33 | 3 | 0 | B4 (1), D1 (1), K3 (3), K5 (2), R7 (3) |
| C34 | 4 | 0 | K1 (3), K3 (1), K4 (3), L5 (4), R7 (4) |
| C35 | 4 | 0 | B6 (3), K1 (3), K3 (1), K4 (3), L5 (4) |
| C41 | 3 | 0 | K1 (2), K3 (1), K4 (2) |
| C42 | 6 | 0 | B6 (3), K1 (3), K3 (1), K4 (3), L3 (4), L5 (5) |
| C43 | 3 | 0 | B4 (1), K3 (3), L6 (1) |
| C44 | 4 | 0 | K1 (3), K3 (1), K4 (3), L5 (4) |
| C45 | 3 | 0 | B4 (1), K3 (3) |
| C49 | 26 | 0 | B3 (5), D1 (15), K1 (14), K2 (1), K3 (2), K4 (14), K5 (1), L1 (3), L2 (10), L4 (10), L8 (13), R4 (2) |
| C50 | 9 | 0 | B3 (6), D1 (9), K1 (4), K3 (4), K4 (4), K6 (2), L1 (4), L3 (5) |
| C51 | 2 | 0 | B3 (1), D1 (2), K1 (1), K3 (1), K4 (1), K5 (1), L3 (2) |
| C52 | 3 | 0 | D1 (3), K3 (3), K5 (1) |
| C53 | 1 | 0 | aucune |
| C59 | 6 | 6 | K1 (5), K2 (1), K4 (2), L1 (5), R4 (5), R5 (4) |
| C60 | 5 | 5 | K1 (1), K5 (2), L1 (5), L6 (1), R5 (1), R6 (2) |
| C63 | 19 | 14 | K1 (4), K3 (9), K5 (10), L1 (16), L2 (4), L3 (1), L4 (3), L6 (3), L8 (1), R4 (6), R5 (3), R6 (9) |
| C64 | 4 | 0 | B3 (2), D1 (2), K1 (2), K4 (2) |
| C65 | 8 | 0 | D1 (8), L2 (8), R7 (3) |
| C66 | 3 | 0 | B3 (1), D1 (1), K1 (2), K3 (1), K4 (2) |
| C67 | 4 | 0 | B3 (1), D1 (2), K1 (2), K3 (1), K4 (2) |
| C80 | 23 | 3 | K1 (16), K4 (7), L1 (16), L2 (10), L3 (17), L8 (5), R3 (2), R5 (4) |
| C81 | 4 | 2 | K1 (1), K3 (2), L8 (2) |
| C82 | 38 | 27 | L1 (32), L2 (17), L3 (4), L4 (7), L8 (7), R2 (2), R4 (16), R5 (2), R6 (18) |
| C83 | 2 | 0 | K1 (1), K3 (1), K4 (1) |
| C84 | 2 | 0 | D1 (2), K3 (2), K5 (1) |
| C85 | 1 | 0 | aucune |
| C86 | 24 | 0 | K1 (23), K2 (8), K3 (1), K4 (4), L1 (16), L3 (15) |
| C87 | 4 | 4 | L5 (4) |
| C88 | 6 | 6 | L3 (1), L5 (6), R3 (6) |
| C89 | 4 | 0 | K1 (1) |
| C90 | 4 | 0 | B5 (1), K1 (2), K4 (1) |
| C91 | 3 | 0 | K1 (2), K4 (1) |
| C92 | 8 | 3 | K1 (4), L1 (3), L5 (3), R3 (2) |
| C93 | 4 | 0 | K1 (3), K3 (1), K4 (1), L1 (2), L3 (1) |

## L'Exporter et Palettes

L'Exporter écrit environ 190 points dans `packages/plugin-socle/src/composant/` et `packages/plugin-exporter/src/tokens/exportTokens.ts`. Chaque point a un titre, des éléments, un impact et une action (`packages/plugin-exporter/src/messages.ts`). Le titre suit la forme « propriété : problème » (« stroke : la largeur variable n'est pas prise en charge. »). Quatre règles s'y appliquent :

- L5, car le titre cite un layer entre guillemets (« Layer « Border » »).
- K3, car le point ne cite ni le composant ni la variante, seulement le nom du calque.
- R7, car le titre commence par un champ de Figma en anglais et en minuscules (stroke, effect, mask, blend mode).
- La règle de P42, car le titre écrit « variants » où les phrases écrivent « variante ».

Les codes C30, C34, C35, C41, C42 et C44 viennent de ce moteur. Architect les affiche avec la phrase de l'Exporter, ce qui explique L5 et B6 dans ses cartes.

Palettes écrit ses constats en trois champs, `ou`, `quoi` et `geste` (`packages/plugin-palettes/src/i18n/fr.ts`). C'est déjà l'ordre que demande le mainteneur : le contexte d'abord. Le champ `ou` est du texte (« Theme, nuance 600 (solid/default), intensité vivid »), donc L1 et L4 s'y appliquent.

## Conséquences pour les archétypes

- La carte commune a cinq places, dans cet ordre : le contexte (où), le constat (quoi), les valeurs (actuel puis proposé), la consigne (geste) et les actions. Palettes fournit le modèle des trois premiers mots.
- Les règles K et L disparaissent par construction. Le contexte a sa place et ses mentions, et chaque objet cité a sa forme visuelle. Les tests de la carte les tiennent.
- Les règles R vont dans le tableau des phrases que Codex réécrit, une ligne par code et genre.
- Les règles B se corrigent au premier lot du plan.
- La règle D se corrige par le module de fixtures par code, qui donne au catalogue des composants et des variantes réalistes.

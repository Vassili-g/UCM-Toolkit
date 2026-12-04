# Constats du rapport de Button

Le rapport d'UCM Architect `ucm-architect-rapport-Button-2026-12-04-15-01-23.json` sur Button (fichier « UCM Tests - Composants », jeu `3:122`, 90 variants) rend 509 constats de 6 codes, soit environ 246 cartes. 384 constats accusent des liaisons qui ne dessinent rien. Deux constats contredisent une règle du kit ou décrivent mal leur cause. Le rapport et sa capture restent hors du dépôt, dans `_local/` du mainteneur.

## 1. Diagnostic par code

| Code | Constats | Cartes | Fait | Verdict |
|---|---|---|---|---|
| C80 | 192 | 192 | 4 coins de la racine de 48 variants liés à `Radius/md` de Layout | juste à la lettre, non pertinent |
| C86 | 192 | 48 | épaisseur de contour de la même racine liée à `Stroke/Ring`, library désactivée | juste à la lettre, non pertinent |
| C86 | 120 | 1 | épaisseur de contour de `.sizeWrapperButton` liée à `Stroke/Outline`, dans les 30 variants Outlined | juste et pertinent, correction manquée |
| C49 | 2 | 2 | texte et icône de Text/Pressed entre 3,82 et 4,00 en Light | faux au regard du kit |
| C42 | 1 | 1 | interaction du variant Hover vers un calque supprimé | juste, cause mal dite |
| C43 | 1 | 1 | `.sizeWrapperButton` sans instance de règles | juste |
| C53 | 1 | 1 | 18 variants Disabled exclus | juste, phrase au singulier |

### 1.1 Les liaisons sans effet (C80 et C86 sur la racine)

Les 48 variants Focus, Pressed, et Disabled d'Outlined et de Text portent sur leur racine un rayon de 6 lié à `Radius/md` et une épaisseur de 4 liée à `Stroke/Ring`. Leur racine a un remplissage masqué, aucun contour, aucun effet et ne découpe pas son contenu. Les 42 autres variants ont un rayon de 0 et aucune liaison. Ces liaisons sont le reste d'un variant Focus dupliqué. Le geste juste est de les retirer, pas de les relier à un token du composant.

Le relevé ignore déjà une épaisseur sans contour visible pour C29 (`packages/plugin-architect/src/releveDuComposant.ts`, `valeursEnDur`). Aucune règle de ce genre n'existe pour un rayon, ni pour une liaison jugée par C80 ou C86. C80 n'a pas de clé de groupe dans `cleDeGroupe` (`packages/plugin-architect/src/ui/ignores/modele.ts`) : une carte par coin et par variant. C86 groupe par nom de calque, et le calque racine porte le nom de son variant : une carte par variant.

### 1.2 La correction manquée de C86

La library active nomme `Stroke/outline-weight` (1 px) et `Stroke/ring-weight` (2 px), les chemins de la référence UCM (`packages/kit/src/referentiel/reference.ts`, `LAYOUT`). L'ancienne library nommait `Stroke/Outline` (1 px) et `Stroke/Ring` (4 px). Le nom ne correspond pas, et le kit a écarté `outline` comme synonyme (`packages/kit/src/referentiel/vocabulaire.ts`, `SYNONYMES_COURANTS`).

La question de repli, un candidat du même groupe à la même valeur, n'est pas posée. Figma lie les quatre côtés un par un (`strokeTopWeight`, `strokeRightWeight`, `strokeBottomWeight`, `strokeLeftWeight`), et `longueurDuLayer` (`packages/kit/src/controles/ancienneLibrary.ts`) ne lit que `strokeWeight`. Sa réponse `undefined` rend le verdict `illisible`, et `candidatDeRepli` abandonne.

### 1.3 Le seuil du texte à l'appui (C49)

| Variant Text/Pressed | Texte | Fond | Contraste Light |
|---|---|---|---|
| Primary | `#994545` | `#EABFBF` | 3,86 |
| Secondary | `#504EBF` | `#C1C8EA` | 4,00 |
| Info | `#004DA8` | `#98C9FF` | 4,62 |
| Success | `#457007` | `#AFE061` | 3,82 |
| Warning | `#8B5502` | `#F7C70A` | 3,86 |
| Danger | `#AD3020` | `#F7B9B3` | 3,90 |

Le texte lie `surface/foreground` (cran 700) sur `surface/pressed` (cran 300). La garantie 8 du kit juge cette paire à 3:1 (`packages/kit/src/emplois/garanties.ts`), décision archivée dans `docs/notes/Archives/SUJETS IMPORTANTS à trancher/README.md`, section « L'appui jugé à 3:1 ». Palettes tient donc sa garantie.

Trois lecteurs du kit jugent la paire à 4,5 sans lire `GARANTIES` pour un fond lié au thème :

- `estGaranti` (`packages/kit/src/controles/accessibilite.ts`) ne teste que les fonds page et carte, et sa comparaison `g.seuil === 'texte'` exclut la garantie 8 de tout texte ;
- `seuilDuCalque` (`packages/kit/src/controles/gardeDuDessin.ts`) rend le seuil d'après le type de calque, et une proposition C59 juste peut devenir une question ;
- `packages/kit/src/lecteurs/diagnostic-contrastes.mjs` prend `SEUILS[couleur.role]`, et `ucm check` rend la paire en information sous 4,5.

Un audit des autres sources du kit (crans, seuils, échelles, vocabulaire) n'a trouvé aucune autre divergence certaine. Deux points restent à vérifier : la liste `VARIABLES_GARANTIES` de `packages/couleur/src/garantie.ts`, qui juge les courbes sur 5 variables, et la plage de 500 à 800 du texte des boutons dans `packages/plugin-palettes/src/ui/configuration.ts`, alors que `solid/pressed` vaut 900.

### 1.4 L'interaction cassée (C42)

Le variant Primary/Contained/Hover porte une interaction « On click, Change to » vers `3:231`, qui n'est pas un variant de Button. Le variant Pressed est `34:468`. Les 18 interactions de Default vers Hover visent des variants de Button, et `changeSeulementDeVariante` (`packages/plugin-socle/src/composant/contract/unsupportedProperties.ts`) les exempte à raison. Le texte du constat dit une limite de l'export et demande d'écrire au mainteneur du plugin, alors que le contrat ne perd rien.

## 2. Décisions du mainteneur

| Question | Décision |
|---|---|
| Liaisons sans effet | Une correction automatique les retire, cochée, rendu inchangé ; le rayon revient à 0 ; C80, C86 et C29 ne les jugent plus |
| C86 sans nom identique | Lecture côté par côté de l'épaisseur ; correction automatique quand le nom ancien est un chemin de la référence UCM sans son suffixe `-weight`, au même groupe, même type, même valeur, candidat unique |
| Seuil d'une paire du thème | Le kit seul le donne, par `GARANTIES` ; les trois lecteurs l'appellent ; aucune information WCAG en plus |
| Interaction vers un calque supprimé | L'export ne la signale pas ; Architect ne montre aucune carte |
| C53 | La phrase dit le nombre de variants exclus, au pluriel |
| Recopies sans divergence de l'audit | Hors de cette piste |
| Taille d'une icône exposée (rapport du 4 décembre à 17:09) | C45 ne réclame plus de règle pour la propriété publiée depuis l'axe `Size` d'une instance d'Icon exposée. Dans `.sizeWrapperButton`, `Icon-Left` et `Icon-Right` sont exposées ; leur axe devient `iconLeftSize` et `iconRightSize` (`cleDUneProprieteExposee`, `packages/plugin-socle/src/composant/contract/propertySurface.ts`), des noms que le designer n'a jamais écrits. La taille de l'icône suit déjà celle du composant (P39) |

# Sorties de l'Exporter

Recherche de P52, ouverte après la séance du 16 décembre avec le développeur d'un consommateur. Elle suit P23 ([recherche](../Plugin%20Exporter/RECHERCHE-SELECTION-ET-STYLE-DICTIONARY.md)) et P47 ([recherche](../Styles%20en%20tokens/RECHERCHE-STYLES-EN-TOKENS.md)). Les fichiers du consommateur restent dans `_local/client/`, hors du dépôt.

## 1. La demande

Le développeur veut des valeurs finales, sans aucun alias, rangées dans un fichier par type de donnée, pour les employer directement. Il attend des fichiers TypeScript poussés sur son repository GitLab, et n'a pas besoin de `tokens.json`.

Le mainteneur propose une option du mode Tokens qui exporte des fichiers séparés, puis le choix du format de sortie : TypeScript, CSS, JSON pour Style Dictionary.

`tokens.json` reste la source. Les contrats citent ses chemins, `ucm check` le lit, et le diff de la demande de fusion y montre les alias. Les fichiers de cette piste sont tirés de lui.

## 2. Ce que montrent les fichiers du consommateur

Deux jeux de fichiers servent de référence.

- La sortie brute de Supernova : 7 fichiers JSON, un par type (`color`, `dimension`, `gradient`, `shadow`, `string`, `typography`, `z-index`). Chaque token porte une clé par thème Supernova, `base` puis chaque mode de chaque collection mis à plat. Les valeurs sont des chaînes : couleur en hexadécimal, typographie en raccourci CSS (`600 20px/28px Famille`).
- Les thèmes finaux du code : 10 fichiers TypeScript, un par marque et par schéma clair ou sombre (5 marques × 2). Chacun exporte un objet de thème MUI (`export const <marque>LightTheme = {…}`).

Les thèmes finaux rangent les modes de deux façons.

| Axe | Rangement | Exemple |
|---|---|---|
| Marque, clair ou sombre | un fichier par combinaison | `<marque>DarkTheme.ts` |
| Breakpoint des espacements | une clé par breakpoint dans la valeur | `"gap": { "petit": "12px", "grand": "16px" }` (noms et valeurs inventés) |
| Breakpoint des typographies | une clé de media query dans la valeur | `"@media (width >= <largeur>px)": { "fontSize": "<taille>rem", "lineHeight": "<hauteur>px" }` |

Les valeurs y sont toutes finales et en chaînes CSS :

- couleur en hexadécimal, `#rrggbb`, ou `#rrggbbaa` avec alpha ;
- espacement en px, `"12px"` ;
- taille de police en rem, interligne en px ;
- ombre en chaîne CSS, `"0px 1px 3px 0px #00000033"` (valeur inventée) ;
- dégradé en chaîne CSS, `"linear-gradient(135deg, #…, #…)"`.

Les espacements sont identiques d'une marque à l'autre. Les typographies ont 3 breakpoints, les espacements 4.

Ces thèmes sont des objets MUI complets. Ils mêlent les valeurs des tokens (`palette`, `typography`, `spacings`, `shadows`, `gradients`) aux défauts de MUI et à des fonctions. La forme de l'objet MUI est propre au consommateur.

## 3. La règle D7 de P23

D7 partage le travail entre UCM et le consommateur. Ce qui sert à tout repository va chez UCM : choix des collections, résolution des alias écartés, valeurs justes. Ce qui est propre à une chaîne va chez le consommateur : son passage au thème MUI, la recomposition des typographies, ombres et dégradés, ses noms. L'Exporter et la CLI ne reproduisent pas le format intermédiaire d'un consommateur. Cette règle a retiré de P23 le lot 8, la commande `ucm tokens style-dictionary`.

P52 respecte D7 tant que ses sorties restent génériques. Des valeurs finales, un découpage par type et un fichier TypeScript servent à n'importe quel repository. L'objet de thème MUI ne sert qu'à ce consommateur, et il reste chez lui.

## 4. Les trois choix d'une sortie

| Choix | Valeurs |
|---|---|
| Résolution | références `{a.b}`, ou valeurs finales |
| Découpage | un fichier, un par collection, ou un par type (`color`, `dimension`, `typography`, `shadow`…) |
| Format | JSON DTCG, CSS, TypeScript |

`ucm tokens css` est déjà un cas de ce tableau : références, un fichier, CSS.

### 4.1 Les valeurs finales

La résolution D2 de P23 suit déjà une chaîne d'alias jusqu'à sa valeur finale, mode par mode, pour une collection écartée. Les valeurs finales appliquent cette résolution à toutes les chaînes.

Une chaîne qui traverse deux axes demande une valeur par combinaison de modes, par exemple une marque et un breakpoint (D5 et Q11 de P23). Le fichier mesuré dans P23 n'en a aucune. La sortie doit la détecter et bloquer, sans choisir un mode.

### 4.2 Les modes dans une sortie

Les thèmes du consommateur combinent deux rangements : un fichier par mode d'un axe, et une clé par mode de l'autre axe dans la valeur. La sortie peut offrir ce même réglage par axe : « un fichier par mode » ou « une clé par mode ».

### 4.3 TypeScript

Une sortie TypeScript est une génération de texte : un module par fichier, un objet `export const … = { … } as const`. Elle ne demande aucune dépendance. Les valeurs y prennent leur forme CSS, que le kit sait déjà écrire pour `ucm tokens css` : hexadécimal, `px`, chaîne d'ombre et de dégradé.

### 4.4 Style Dictionary

Style Dictionary est un outil qui lit du JSON DTCG, pas un format de sortie. `tokens.json` se lit déjà avec Style Dictionary 5.3 et suivantes, sauf ses modes, qu'il ignore. La section 4.4 de la recherche de P23 décrit la sortie qui lui manque : un fichier de base, puis un fichier par mode de chaque axe.

Le développeur demande Style Dictionary pour une raison précise : son transform `color/hex8` écrit une couleur en hexadécimal à 8 chiffres, alpha compris, qu'il colle directement dans son code. Le kit écrit déjà cette forme : `hexaDeFigma` (`packages/kit/src/emplois/couleur.ts`), avec l'option `alpha`, rend `#RRGGBBAA` pour une couleur translucide et `#RRGGBB` pour une couleur opaque. Une sortie de P52 peut donc écrire ses couleurs en `#RRGGBBAA`, quel que soit son format.

Avec des fichiers TypeScript en valeurs finales, la chaîne du consommateur n'a plus besoin de Style Dictionary. Faire tourner Style Dictionary dans le plugin n'apporterait rien de plus.

### 4.5 Le dépôt de plusieurs fichiers

GitLab écrit plusieurs fichiers en un commit : `src/forges/gitlab.ts` publie par `POST /repository/commits` avec une liste `actions`. GitHub écrit un fichier par appel à l'API Contents, et plusieurs fichiers demandent l'API Git Data (blobs, arbre, commit).

## 5. Où vivent les sorties

Une fonction pure du kit produit les fichiers. Le mode Tokens de l'Exporter l'appelle et dépose ses fichiers dans la demande de fusion, à côté de `tokens.json`. Une commande de la CLI l'appelle aussi, pour un repository qui reçoit seulement `tokens.json`.

## Questions au mainteneur

| Question | Réponse ou recommandation |
|---|---|
| Q1. Le découpage se fait-il par type ou par collection ? | Répondue : par type, comme la sortie de Supernova actuelle |
| Q2. Comment ranger les modes ? | Répondue : un fichier par type, et dans chaque token une clé par mode de sa seule collection ; un token sans mode porte sa valeur seule. La sortie de Supernova répète tous les modes de toutes les collections sur chaque token, avec une clé `base` en plus. Elle perd les combinaisons de deux axes et duplique les valeurs constantes |
| Q3. Quelle forme TypeScript ? | Répondue : la forme la plus standard d’abord, un `export const` nommé par fichier, `as const`, clés reprenant les chemins de `tokens.json` ; un réglage plus tard si un consommateur le demande |
| Q4. `tokens.json` reste-t-il dans la demande de fusion ? | Répondue provisoirement : `tokens.json` se pousse dans un dossier à part (`.ucm/`), chemin réglable, à confirmer avec le consommateur à la fin du plan. Le plugin y relit la dernière publication pour ses changements, le choix publié et le refus d’une publication concurrente (SPEC.md de l’Exporter) ; les contrats le citent et `ucm check` le lit |
| Q5. Les sorties se règlent-elles dans le plugin ou dans `ucm.config.json` ? | Répondue : dans `ucm.config.json` du repository, pour que le plugin et la CLI produisent les mêmes fichiers |
| Q6. Écriture d’une couleur | Répondue : `#rrggbb` quand la couleur est opaque, `#rrggbbaa` sinon, en minuscules comme les fichiers actuels du consommateur. CSS lit les deux formes et ignore la casse |
| Q7. Unités et styles composés | Répondue : la forme de `tokens.json` est gardée pour l’instant |

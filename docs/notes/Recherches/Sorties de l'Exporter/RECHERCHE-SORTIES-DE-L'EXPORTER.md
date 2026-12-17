# Sorties de l'Exporter

Recherche de P52, ouverte après la séance du 16 décembre avec le développeur d'un consommateur. Elle suit P23 ([recherche](../Plugin%20Exporter/RECHERCHE-SELECTION-ET-STYLE-DICTIONARY.md)) et P47 ([recherche](../Styles%20en%20tokens/RECHERCHE-STYLES-EN-TOKENS.md)). Les fichiers du consommateur restent dans `_local/client/`, hors du dépôt.

## 1. La demande

Le développeur veut des valeurs finales, sans aucun alias, rangées dans un fichier par type de donnée, pour les employer directement. Il attend des fichiers TypeScript poussés sur son repository GitLab, et n'a pas besoin de `tokens.json`. Il a relu les fichiers TypeScript tirés d’un export réel et valide leur forme (section 6.2).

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

Une chaîne qui traverse deux axes demande une valeur par combinaison de modes, par exemple une marque et un breakpoint (D5 et Q11 de P23). Le fichier mesuré dans P23 n'en a aucune. La sortie doit la détecter et la refuser, sans choisir un mode. UCM-Playground en a : P54 cherche leur forme.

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

## 6. Sorties

Cette section fixe la forme des fichiers avant tout code (case 1.1 du plan). Les exemples emploient des noms inventés.

### 6.1 Le réglage

Le designer règle les sorties dans les réglages de l'Exporter, pour chaque dépôt. La clé `sorties` de `ucm.config.json` les impose quand le dépôt la déclare : le plugin montre alors ce réglage, grisé, et la CLI le lit. Sans réglage ni clé, l'Exporter et la CLI ne produisent que `tokens.json`, comme aujourd'hui. La CLI ne lit que `ucm.config.json` : un réglage fait dans le plugin seul ne lui parvient pas.

```json
{
  "tokens": ".ucm/tokens.json",
  "sorties": [
    { "format": "typescript", "decoupage": "type", "resolution": "valeurs", "dossier": "src/tokens" }
  ]
}
```

| Champ | Valeurs admises au premier livrable | Plus tard |
|---|---|---|
| `format` | `typescript`, `json` | `css` |
| `decoupage` | `type`, `fichier-unique` | `collection` |
| `resolution` | `valeurs` | `references` |
| `dossier` | chemin relatif du repository, qui n'en sort pas | aucun |

Une valeur hors de la colonne du premier livrable est refusée par `champsInvalidesDeLaConfiguration`, avec le champ nommé. Le plugin ne montre que ces valeurs, et masque le choix de `resolution` tant qu'il n'en a qu'une. Le chemin de `tokens.json` reste réglé par la clé `tokens` existante : Q4 ne demande aucun code.

### 6.2 Les fichiers

Avec `decoupage: "type"`, un fichier par `$type` présent dans l'export, nommé d'après lui : `color.ts`, `dimension.ts`, `number.ts`, `fontFamily.ts`, `string.ts`, `boolean.ts`, `duration.ts`, `cubicBezier.ts`, `typography.ts`, `shadow.ts`, `gradient.ts`. Un type sans token ne produit pas de fichier. Un fichier de sortie d'un type disparu se supprime dans la même demande de fusion.

Chaque fichier contient un seul export nommé, du nom du type :

```ts
// Fichier généré par UCM depuis tokens.json. Ne pas le modifier à la main.
export const color = {
  theme: {
    accent: {
      marqueA: { clair: "#b15152", sombre: "#e0868b" },
      marqueB: { clair: "#f5d9a3", sombre: "#8c6a2f" },
    },
    texte: { clair: "#202939", sombre: "#eef2f6b3" },
  },
  primitives: {
    noir: "#000000",
  },
} as const;
```

- Clés. L'arbre suit les chemins de `tokens.json`, segments inchangés, groupe compris : `styles.typography.<dossier>.<nom>` reste sous `styles.typography` dans `typography.ts`. Une clé qui n'est pas un identifiant TypeScript s'écrit entre guillemets (`"50"`, `"xs-s"`).
- Modes. Un token porte un objet avec une clé par mode de son axe, dans l'ordre de `com.ucm.axes` (`theme.texte.clair`). L'axe d'un token est celui de sa feuille, sinon l'axe unique que sa chaîne d'alias atteint. Un token sans axe porte sa valeur seule.
- Écriture. Indentation de deux espaces, guillemets doubles, virgule finale, fin de ligne LF, une ligne vide à la fin. L'ordre des clés est celui de `tokens.json`. Deux exécutions sur la même entrée rendent les mêmes octets. L'en-tête ne porte ni date ni version, pour qu'un diff ne montre que les valeurs.

Avec `decoupage: "fichier-unique"`, un seul fichier, `tokens.ts` ou `tokens.json`, porte tous les types. En TypeScript, il contient un export nommé par type, dans l'ordre de première apparition, chacun de la forme ci-dessus. Un chemin de sortie égal au chemin de `tokens.json` (clé `tokens`) est refusé par la configuration.

Avec `format: "json"`, chaque fichier porte le même arbre, sans en-tête : `color.json` contient l'objet de `export const color`, et `tokens.json` de sortie un objet dont chaque clé est un type. L'écriture suit JSON : clés entre guillemets, sans virgule finale, deux espaces, LF, une ligne vide à la fin.

### 6.3 Les valeurs

| `$type` | Sortie | Exemple |
|---|---|---|
| `color` | chaîne hexadécimale minuscule, `#rrggbb` opaque, `#rrggbbaa` sinon (Q6) | `"#eef2f6b3"` |
| `dimension` | objet de `tokens.json` (Q7) | `{ value: 8, unit: "px" }` |
| `number`, `fontFamily`, `string`, `boolean` | valeur de `tokens.json` | `600`, `"Famille"`, `true` |
| `duration` | objet de `tokens.json` | `{ value: 0.2, unit: "s" }` |
| `cubicBezier` | tableau de `tokens.json` | `[0, 0, 0.58, 1]` |
| `typography` | objet de `tokens.json`, chaque champ en valeur finale | `{ fontFamily: "Famille", fontSize: { value: 18, unit: "px" }, fontWeight: 600, lineHeight: 1.5, letterSpacing: { value: 0, unit: "px" } }` |
| `shadow` | tableau de `tokens.json`, couleur en chaîne hexadécimale | `[{ color: "#00000033", offsetX: { value: 0, unit: "px" }, … , inset: false }]` |
| `gradient` | tableau d'arrêts, couleur en chaîne hexadécimale | `[{ color: "#b15152", position: 0 }]` |

Une couleur passe par `hexaDeFigma` avec l'alpha, puis en minuscules. Une couleur composée (`com.ucm.aliasOpacity`) sort en sa couleur finale, déjà écrite dans `$value`. `$description` et `$extensions` ne sortent pas : `tokens.json` les garde.

### 6.4 Les refus

La sortie entière est refusée, et chaque refus nomme le chemin du token :

| Raison | Cas |
|---|---|
| `reference-nulle` | `$value` ou la valeur d'un mode vaut `null` |
| `cycle` | une chaîne d'alias revient sur elle-même |
| `deux-axes` | la chaîne d'un token atteint deux axes différents (D5) |
| `collection-etendue` | le token vient d'une collection étendue (`com.ucm.extensions`), encore expérimentale |
| `espace-de-couleur` | une couleur `display-p3`, qu'un hexadécimal n'écrit pas sans perte |
| `modes-illisibles` | `axesDeTokens` classe le fichier `incoherent`, `anterieur` ou `axe-ecarte`, refusés aussi par `ucm tokens css` |
| `type-absent` | la feuille n'a pas de `$type`, ni le sien ni celui d'un groupe, donc pas de fichier |

Dans le plugin, un refus devient un constat à vérifier, rangé par collection : `tokens.json` se publie seul, et les fichiers pour le code du dépôt ne changent pas (case 7.2 du plan, après la recette sur UCM-Playground). Dans la CLI, il fait sortir la commande en 1.

### 6.5 Les interfaces entre les lots du kit

Les lots 3.1, 3.2 et 3.3 avancent en même temps sur ces types. Le lot 3.1 les crée dans un fichier du kit que rend `npm run agents:domicile`, et les deux autres les importent.

```ts
type RaisonDeRefus = 'reference-nulle' | 'cycle' | 'deux-axes' | 'collection-etendue' | 'espace-de-couleur' | 'modes-illisibles' | 'type-absent';
type RefusDeSortie = { readonly chemin: string; readonly raison: RaisonDeRefus; readonly detail: string };

/** 3.1 : un token et sa valeur DTCG finale, sans référence, par mode de son axe. */
type TokenFinal = {
  readonly chemin: readonly string[];
  readonly type: string;
  readonly axe: string | null;
  /** Mode → valeur, dans l'ordre de `com.ucm.axes` ; une seule entrée de clé `null` pour un token sans axe. */
  readonly valeurs: ReadonlyMap<string | null, unknown>;
};
declare function tokensFinaux(document: unknown): { readonly tokens: readonly TokenFinal[] } | { readonly refus: readonly RefusDeSortie[] };

/** 3.2 : la valeur écrite dans un fichier de sortie. */
type ValeurDeSortie = string | number | boolean | readonly ValeurDeSortie[] | { readonly [cle: string]: ValeurDeSortie };
declare function valeurDeSortie(type: string, valeur: unknown, chemin: string): { readonly valeur: ValeurDeSortie } | { readonly refus: RefusDeSortie };

/** 3.3 : les fichiers d'une sortie. */
type ReglageDeSortie = { readonly format: 'typescript'; readonly decoupage: 'type'; readonly resolution: 'valeurs'; readonly dossier: string };
type FichierDeSortie = { readonly chemin: string; readonly contenu: string };
declare function fichiersDeSortie(document: unknown, reglage: ReglageDeSortie): { readonly fichiers: readonly FichierDeSortie[] } | { readonly refus: readonly RefusDeSortie[] };
```

## 7. L'interface des outils du marché

Relevé de la case 2.1, d'après la documentation publique, sans écran vu. Il sert aux maquettes de 2.2.

| Outil | Format | Découpage | Destination | Avant l'envoi |
|---|---|---|---|---|
| [Tokens Studio](https://docs.tokens.studio/token-storage/remote-multi-file-sync) | « Token Format » : legacy (défaut) ou W3C DTCG, dans Settings et dans la barre de synchro | un seul champ : un nom en `.json` donne un fichier, un nom sans extension un dossier avec un fichier par set | « Branch » et « Token storage location » du fournisseur | modale Push à trois onglets, Commit, Diff et JSON ; message de commit obligatoire |
| [Tokens Brücke](https://github.com/thomasmattheussen/tokens-bruecke) | « DTCG 2025.10 format », et « Color mode » (`HEX` par défaut, sept autres) | deux interrupteurs : « Split collections into separate files », « Split modes into separate files » | « File name », qui devient un dossier quand on découpe ; branche et titre de PR ont un défaut | volet « Show output » avec numéros de ligne, sans diff |
| [Design Tokens](https://github.com/lukasoppermann/design-tokens) | « Token format » : W3C ou Original ; « Name Conversion » | un seul fichier | URL du serveur et en-tête d'authentification | rien de documenté |
| [Supernova](https://developers.supernova.io/latest/exporters/delivery-pipelines-BlKUaNI9) | choix d'un exporteur à la création de la pipeline | celui de l'exporteur | « Repository », « Branch », « Relative path » | rien de documenté ; un exporteur ajoute ou modifie des fichiers, sans en supprimer |

Cinq constats en sortent :

- Le découpage est un interrupteur ou un choix entre fichier et dossier, jamais un menu de plusieurs découpages.
- Aucun de ces outils ne découpe par type de token.
- La destination est un champ texte libre, dont le sens change avec l'extension ou le découpage.
- Seul Tokens Studio montre le diff avant l'envoi ; Tokens Brücke montre le contenu sans diff.
- Les outils qui ouvrent une demande de fusion proposent un nom de branche par défaut et un champ pour le message de commit.

## Questions au mainteneur

| Question | Réponse ou recommandation |
|---|---|
| Q1. Le découpage se fait-il par type ou par collection ? | Répondue : par type, comme la sortie de Supernova actuelle |
| Q2. Comment ranger les modes ? | Répondue : un fichier par type, et dans chaque token une clé par mode de sa seule collection ; un token sans mode porte sa valeur seule. La sortie de Supernova répète tous les modes de toutes les collections sur chaque token, avec une clé `base` en plus. Elle perd les combinaisons de deux axes et duplique les valeurs constantes |
| Q3. Quelle forme TypeScript ? | Répondue : la forme la plus standard d’abord, un `export const` nommé par fichier, `as const`, clés reprenant les chemins de `tokens.json` ; un réglage plus tard si un consommateur le demande |
| Q4. `tokens.json` reste-t-il dans la demande de fusion ? | Répondue provisoirement : `tokens.json` se pousse dans un dossier à part (`.ucm/`), chemin réglable, à confirmer avec le consommateur à la fin du plan. Le plugin y relit la dernière publication pour ses changements, le choix publié et le refus d’une publication concurrente (SPEC.md de l’Exporter) ; les contrats le citent et `ucm check` le lit |
| Q5. Les sorties se règlent-elles dans le plugin ou dans `ucm.config.json` ? | Répondue : dans les deux. Le plugin garde un réglage par dépôt ; la clé `sorties` de `ucm.config.json` l'emporte quand le dépôt la déclare, et le plugin grise alors ses choix. La CLI ne lit que `ucm.config.json` |
| Q6. Écriture d’une couleur | Répondue : `#rrggbb` quand la couleur est opaque, `#rrggbbaa` sinon, en minuscules comme les fichiers actuels du consommateur. CSS lit les deux formes et ignore la casse |
| Q7. Unités et styles composés | Répondue : la forme de `tokens.json` est gardée pour l’instant |

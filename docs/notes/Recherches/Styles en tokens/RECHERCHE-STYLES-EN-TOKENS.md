# Publier les styles Figma en tokens

Recherche de P47, suite de P23. Elle répond à la question du mainteneur : faut-il lire les styles locaux du fichier (texte, ombres, dégradés) et les publier dans `tokens.json`, et comment le designer les choisit dans le mode Tokens.

Sources : deux recherches documentaires (formats DTCG 2025.10, Style Dictionary 5, Tokens Studio, MUI ; API des styles de Figma), puis une analyse profonde de Codex sur le code de l'Exporter, du kit et de la CLI. Ces trois documents restent sur le poste du mainteneur, avec les relevés du fichier client.

## 1. La réponse

Oui, l'Exporter peut publier les styles locaux de texte, d'ombre et de dégradé. Chaque style devient une feuille composée DTCG (`typography`, `shadow`, `gradient`). Un champ lié à une variable cite le token de cette variable, donc la valeur suit ses modes. Un champ en dur s'écrit en valeur.

L'intuition du mainteneur se vérifie sur les styles de texte. Ils sont rangés en dossiers, et la famille de police et le style de police sont liés à des variables. La taille, l'interligne et l'espacement des lettres sont en dur : le relevé d'identité ne trouve aucune liaison pour ces trois champs. Pour les ombres et le dégradé, le relevé actuel ne dit rien. Un nouveau relevé est prêt (section 5).

Le travail est gros, comparable à la moitié de P23. Le kit, la garde de 1.17, la liste des changements, `ucm check` et la génération CSS ne connaissent aujourd'hui que des valeurs simples. Sans eux, un style publié passerait sans contrôle, ou la CLI le refuserait.

## 2. Ce que l'API de Figma permet

- Elle rend les styles locaux de chaque sorte : texte, effet, peinture, grille. Elle ne rend pas la liste des styles d'une library : un style distant se lit seulement par sa clé, déjà connue.
- Un style n'a pas de modes. Seule une variable liée en a. Un style de texte dont la taille est en dur a donc une seule taille dans tous les modes.
- Les champs liables d'un style de texte sont la famille de police, le style de police, la graisse, la taille, l'interligne, l'espacement des lettres, l'espacement et le retrait des paragraphes. Une ombre lie sa couleur, son décalage, son flou et son étalement. Un dégradé lie la couleur de chaque arrêt.
- Les dossiers d'un style viennent de son nom découpé par `/`. Un dossier n'a pas d'identifiant : un dossier renommé apparaît comme un dossier nouveau.

## 3. La forme publiée

Les styles vont sous un groupe réservé `styles`, une branche par sorte. Une collection publiée qui commencerait par `styles` bloque la publication. Exemples, aux valeurs inventées :

```json
"styles": {
  "typography": {
    "desktop": {
      "body": {
        "$type": "typography",
        "$value": {
          "fontFamily": "{layout.font-family.body}",
          "fontWeight": 600,
          "fontSize": { "value": 18, "unit": "px" },
          "lineHeight": 1.5,
          "letterSpacing": { "value": 0, "unit": "px" }
        }
      }
    }
  },
  "shadow": {
    "card": {
      "$type": "shadow",
      "$value": [{ "color": "{theme.shadow.color}", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 4, "unit": "px" }, "blur": { "value": 12, "unit": "px" }, "spread": { "value": 0, "unit": "px" }, "inset": false }]
    }
  }
}
```

Les conversions suivent DTCG 2025.10 :

| Champ Figma | Publié |
|---|---|
| Taille | dimension en px, ou référence au token lié |
| Interligne en px | nombre, hauteur divisée par la taille ; la valeur en px reste dans une extension |
| Interligne en % | nombre, divisé par 100 |
| Interligne « Auto » | aucune valeur DTCG ne le représente : le style bloque (question Q4) |
| Espacement des lettres en % | dimension en px, taille × pourcentage ; le pourcentage reste dans l'extension |
| Style de police (« Bold ») | graisse numérique par la table du kit (`poidsDeGraisse`) ; un nom inconnu bloque |
| Ombre portée, ombre interne | `inset` faux, `inset` vrai ; plusieurs ombres gardent leur ordre |
| Flou de calque ou d'arrière-plan | aucune forme DTCG : le style bloque |
| Dégradé | tableau d'arrêts (couleur, position) ; le type et la géométrie restent dans l'extension |

DTCG n'a pas de champ pour la casse, la décoration, l'espacement et le retrait des paragraphes, ni pour la géométrie d'un dégradé. Une extension `com.ucm.figmaStyle` les porte, pour ne perdre aucune donnée. Elle n'écrit que les valeurs différentes du défaut de Figma.

Les modes suivent la règle déjà livrée par D2. Un champ lié à une variable d'une collection exclue reçoit la variable publiée la plus proche, ou sa valeur finale. Si cette valeur change d'un mode à l'autre, le style bloque, comme une variable aujourd'hui (règle zéro perte de 1.7).

## 4. L'écran du mode Tokens

Les styles prennent la forme des collections, déjà validée : une carte par sorte, avec sa case, son compte et ses dossiers en rangées cochables. Une section « Styles » se place entre les collections et les libraries.

```text
┌ UCM Exporter        [Tokens]  Composant      Actualiser ┐
│ ▸ Changements depuis la dernière publication        3   │
│                                                          │
│ Collections                                              │
│ [x] Layout        80 variables · 4 modes             ▸   │
│ [ ] Primitives   120 variables                       ▸   │
│                                                          │
│ Styles                                                   │
│ [-] Textes        10 styles sur 12                   ▾   │
│     [x] Desktop                                     5    │
│     [x] Mobile                                      5    │
│     [ ] Print                                       2    │
│ [x] Ombres        4 styles                           ▸   │
│ [ ] Dégradés      1 style                            ▸   │
│                                                          │
│ Libraries                                                │
│ [ ] Foundation    3 variables citées                 ▸   │
├──────────────────────────────────────────────────────────┤
│ 240 variables et 14 styles → dépôt                       │
│                                             [Publier]    │
└──────────────────────────────────────────────────────────┘
```

- Le dossier est l'unité de choix, comme pour une collection. Un style sans dossier a sa rangée « Sans dossier ».
- Un style qui bloque (interligne « Auto », flou, police inconnue, valeur perdue entre deux modes) s'affiche dans les alertes du fichier, avec le style, le champ et le geste. Par exemple : « Le style “Desktop / Body” perd sa taille quand la collection “Layout” est exclue. Gardez cette collection ou décochez le dossier “Desktop”. »
- La bande des changements groupe les styles par sorte, comme les collections. Une ligne modifiée nomme le champ : « Desktop / Body, taille 18 px → 20 px ».
- Un style de couleur n'a pas de carte : une couleur passe déjà par les variables (question Q2).

## 5. Le relevé à lancer dans Figma

Le plugin de relevé est prêt dans `_local/p23/styles/releve-styles/`. Il lit les styles des quatre sortes, leurs dossiers, leurs liaisons et les valeurs des variables liées dans chaque mode. Il n'écrit rien dans le fichier.

1. Dans Figma, ouvrir le fichier du client.
2. Menu Plugins, Développement, « Importer un plugin depuis un manifeste », puis choisir `_local/p23/styles/releve-styles/manifest.json`.
3. Lancer le plugin, puis télécharger le JSON dans `_local/p23/styles/releve-styles/resultats/`.

Le relevé tranche ce que la section 1 laisse ouvert : comptes réels, unités des interlignes, liaisons des ombres et du dégradé, présence d'un interligne « Auto » ou d'un flou.

### Ce que montre le relevé du 11 décembre

Le fichier du client a 108 styles de texte, 4 styles d'effet, aucun style de peinture et aucune grille. La lecture a pris 0,35 s, sans erreur ni variable illisible.

| Cas rencontré | Compte | Règle |
|---|---|---|
| Style de texte rangé dans un dossier de point de rupture | 3 dossiers de 36 styles, 2 à 4 niveaux | les dossiers deviennent des groupes, comme au tableau de la section 3 |
| Famille de police liée à une variable `fontFamily` publiée | 108 | référence au token |
| Style de police lié à une variable texte (« Regular », « Medium », « Bold ») | 108 | voir le paragraphe qui suit ce tableau |
| Taille en dur | 108 | dimension en px |
| Interligne en px, en dur | 108 | nombre, hauteur divisée par la taille (de 1,176 à 1,467) ; les px restent dans l'extension |
| Interligne « Auto » ou en % | 0 | règle de la section 3, sans cas réel |
| Espacement des lettres en % | 96 à 0 %, 12 à -2 % | dimension en px, taille × pourcentage |
| Casse, décoration, paragraphes, rognage de l'interligne | tous au défaut de Figma | aucune extension écrite |
| Description non vide | 46 | `$description` |
| Ombre portée unique, visible, mode de fusion normal | 4 | une ombre, `inset` faux |
| Décalage, flou et étalement d'ombre liés à une variable `dimension` publiée | 4 × 4 champs | référence au token ; ces variables ont la même valeur dans les 4 modes |
| Couleur d'ombre en dur, noir transparent | 4 | couleur en valeur |
| Ombre interne, flou de calque ou d'arrière-plan | 0 | règle de la section 3, sans cas réel |
| Dégradé | 0 | règle de la section 3, sans cas réel ; les dégradés du développeur viennent de trois variables (Q6) |

Le style de police est lié à une variable texte. L'export actuel publie cette variable en `string` (« Regular »), car aucun segment de son chemin n'est `font-weight` (`cheminDeGraisse`, `packages/plugin-exporter/src/tokens/graisses.ts`). Une typographie qui la citerait porterait un texte dans `fontWeight`, que DTCG refuse. Règle : la typographie cite la variable seulement si l'export publie son token en `number`, la forme d'une graisse reconnue. Sinon, elle écrit le poids que `poidsDeGraisse` donne à la valeur finale, et la référence reste dans l'extension. Si cette valeur change d'un mode à l'autre, ou si la table ne la connaît pas, le style bloque, comme le prévoit la section 3. Une valeur porte un espace final (« Bold ») ; la table l'ignore et rend 700.

Les polices de 36 styles ne sont pas installées sur le poste du relevé. La lecture des styles n'en a pas besoin. L'Exporter ne doit donc pas charger les polices.

La taille et l'interligne en dur de chacun des 108 styles existent déjà en variables de la collection Layout, dans le mode qui porte le nom du dossier. Les trois dossiers recopient donc, en dur, trois des quatre modes de Layout. Lier ces deux champs aux variables donnerait 36 styles qui suivent les modes, dont le quatrième. Ce choix revient au designer : la section 8 en tient compte.

## 6. Les étapes de réalisation

1. Relevé du fichier et réponses aux questions.
2. Forme dans `FORMAT.md` et les types du kit, avec une version 4 du format de tokens : une CLI de format 3 refuse les valeurs composées.
3. Lecture et contrôle des composés dans le kit : références imbriquées, modes, garde.
4. Lecture des styles par l'Exporter, dans la passe qui lit déjà les styles de texte pour reconnaître les familles de tokens (`liaisonsDesTextStyles`).
5. Choix du designer : cartes, dossiers, rangement sur le poste.
6. Construction des typographies, puis des ombres et dégradés, avec un test de chaque conversion.
7. Garde de 1.17 étendue aux champs des composés.
8. CSS et `ucm check` pour les composés.
9. Bande des changements et textes.
10. Vérification et publication des trois paquets ensemble.

### Ce que P48 impose aux étapes 4 à 9

P48 a sorti le calcul du mode Tokens du sandbox ([plan de P48](../Vitesse%20de%20l'Exporter/PLAN-VITESSE-DE-L'EXPORTER.md), étapes 1 et 2). Les styles suivent le même circuit, sans voie à part. Une case cochée répond en moins de 100 ms et ne fige jamais l'écran plus de 500 ms ; au repos, le plugin n'appelle pas Figma.

- Le sandbox lit les styles une fois, dans `lireEtCopierLesVariables` (`src/code.ts`), à l'ouverture, à Actualiser et à Publier. Il copie chaque champ lu en objet simple dans `LectureDesVariables`, puis ne lit plus aucun objet de Figma. Une propriété lue sur l'hôte coûte environ 50 fois plus qu'une propriété de l'instantané (case 0.2 de P48).
- L'instantané porte les styles. `instantaneDeLaLecture`, `serialiserLInstantane` et `rehydraterLInstantane` (`src/tokens/instantane.ts`) les copient, et un champ nouveau de la lecture déclare sa règle de transfert.
- Le Worker de l'écran (`src/ui/calculDesTokens*.ts`) construit les composés, rend la vue, l'aplati, les changements et le verdict de la garde. Le repli du sandbox exécute le même code. Le test d'équivalence entre le Worker et le sandbox couvre une lecture avec styles.
- Les mémoires indexées par lecture (`exportTokens.ts`, `contenuConstruit.ts`) se gardent par objet de lecture, donc un style changé arrive avec une lecture neuve. La clé d'un choix compte les dossiers de styles cochés.
- La garde compare les champs d'un composé dans les contextes de ses seuls axes : l'union des axes des tokens qu'il cite (`contexteDeLaFeuille`, case 1.3 de P48). La table de référence paresseuse (case 1.2) calcule un composé seulement quand la garde le compare.
- Publier reprend le verdict quand l'instantané neuf égale le précédent à l'octet (case 2.4 de P48). Un style changé, même dans un dossier décoché, change l'instantané et relance la garde entière.
- Une case de dossier de styles met l'écran à jour par les fonctions pures de `tokens/choix.ts`, puis demande le contenu au Worker. Publier reste grisé jusqu'à sa réponse.
- La trace `[ucm:mesure-tokens]` mesure la lecture des styles à part. Chaque lot ajoute un test qui compte des lectures ou des constructions, jamais une durée.

Le relevé du 11 décembre a lu les 113 styles du fichier du client en 0,35 s, sur les objets de Figma. Le surcoût attendu à la lecture reste donc faible devant celle des 3 211 variables.

## 7. Décisions du mainteneur

| # | Question | Décision |
|---|---|---|
| Q1 | Les styles entrent-ils dans P23 ou dans une suite ? | Une piste à part, P47, en prio 0. P23 se publie sans les styles. |
| Q2 | Quelles sortes publier ? | Textes, ombres et dégradés. Pas les styles de couleur, déjà couverts par les variables. Pas les grilles. |
| Q3 | Quand le plugin est mis à jour, les nouvelles cartes de styles arrivent-elles cochées ? | Cochées. La bande des changements montre les styles en « nouvelles » avant le premier envoi. |
| Q4 | Une valeur en dur dans un style bloque-t-elle la publication ? | Selon la structure. En structure libre, non : le style se publie, sa carte compte les valeurs en dur en mention non bloquante, et UCM Architect les relève. En structure UCM, oui : le style bloque. Une recherche dit si Architect peut proposer une correction automatique en structure UCM (section 8). |
| Q5 | Un dossier mêle un style publiable et un style bloquant : faut-il une case par style ? | Non. Le designer corrige le style dans Figma ou décoche le dossier. |
| Q6 | Qui fournit la correspondance vers les variantes et les ombres de MUI ? | Personne : les dix thèmes MUI du développeur, reçus pendant P23, la montrent déjà. Les typographies y sont rangées par breakpoint, sur trois breakpoints. Deux niveaux d'ombre seulement viennent des tokens, les autres sont le défaut de MUI. Les dégradés y sont recomposés depuis trois variables (deux couleurs et un angle), pas depuis le style de dégradé. |

L'écran de la section 4 est une esquisse. Le mainteneur demande une recherche d'interface et une maquette validée avant tout lot d'écran, car les styles changent l'expérience du mode Tokens.

## 8. Les valeurs en dur (Q4)

Le mainteneur demandait pourquoi seul l'interligne « Auto » bloquerait, et si toute valeur non liée à une variable doit bloquer aussi.

L'interligne « Auto » bloque parce qu'aucune valeur DTCG ne le représente. Le publier oblige à inventer un nombre, donc à perdre la donnée. Une taille en dur, elle, s'écrit telle quelle : le développeur reçoit exactement la valeur de Figma, sans perte. Bloquer les valeurs en dur relève d'une autre règle, la qualité du design system, que juge UCM Architect et non la publication.

Le fichier du client a sa taille, son interligne et son espacement des lettres en dur sur chaque style de texte. Bloquer les valeurs en dur bloquerait donc tous ses styles de texte, alors que Supernova les publie aujourd'hui.

Le relevé du 11 décembre ajoute un fait : chaque taille et chaque interligne en dur existe déjà en variable de Layout, dans le mode du dossier (section 5). Le développeur reçoit donc deux fois les mêmes valeurs, une fois par mode de Layout et une fois par dossier de styles.

Décision du 11 décembre, selon la structure choisie dans l'Exporter :

- En structure libre, une valeur en dur se publie. La carte compte les styles qui en portent, en mention non bloquante dont la recherche d'écran fixe la forme.
- En structure UCM, un style qui porte une valeur en dur bloque.
- Dans les deux structures, UCM Architect lit les styles et relève chaque champ en dur, avec les variables de même valeur. C'est un constat « à corriger », comme le point C30 d'un composant.

Question restante : en structure UCM, Architect peut-il proposer une correction automatique ? Une correction automatique demande une règle écrite et un seul candidat. La valeur seule ne suffit pas : dans le fichier du client, la taille 12 existe dans au moins trois variables de Layout. Le nom UCM du style et celui de la variable de typographie pourraient donner ce candidat unique. Il faut aussi que le style lié garde ses valeurs : un style d'un dossier de point de rupture lié à une variable de Layout prendrait les valeurs du mode du cadre qui l'emploie. Le cas du client demande donc de fusionner les dossiers, pas seulement de lier un champ.

## 9. Les interfaces du marché

Deux recherches ont relu Tokens Studio, Supernova, Tokens Brücke, le plugin « Design Tokens » de Lukas Oppermann et l'export natif de Figma. Specify, arrêté fin 2024, n'a pas pu être lu. Aucune page lue n'est datée.

### Le choix

Chaque outil fait choisir les styles par sorte, jamais par dossier ni style par style. Tokens Studio montre les types de variables puis les types de styles, une case par type ([options](https://docs.tokens.studio/figma/export/options)). Tokens Brücke a une bascule par sorte de style, toutes décochées par défaut, et range les styles à part des collections ([réglages](https://tokensbruecke.com/plugin/settings)). Le plugin d'Oppermann coche tous les types par défaut ([README](https://github.com/lukasoppermann/design-tokens)). Supernova importe les styles par un autre chemin que les variables, avec un seul interrupteur ([import](https://learn.supernova.io/latest/design-systems/import-design-system-data/connect-figma/importing-from-figma/import-and-update-content-V9VjOLrL)). L'export natif de Figma ne sort aucun style.

### Les valeurs sans forme DTCG

Aucun outil ne prévient le designer, champ par champ. Tokens Studio et le plugin d'Oppermann écrivent `normal` pour un interligne « Auto » ([line-height](https://docs.tokens.studio/manage-tokens/token-types/typography/line-height)). Tokens Studio saute les dégradés non linéaires sans message d'écran ([dégradés](https://docs.tokens.studio/manage-tokens/token-types/color/gradient)). Tokens Brücke omet les flous d'un style qui commence par une ombre, range la géométrie des dégradés dans `$extensions`, et l'écrit seulement dans la console ([styles](https://tokensbruecke.com/reference/styles)).

### Liée ou en dur

Tokens Brücke et Supernova écrivent un champ lié en référence ([ticket #118](https://github.com/tokens-bruecke/figma-plugin/issues/118), [note de version](https://learn.supernova.io/latest/releases/november-2024/variable-references-in-typography-and-enhanced-tokens-previews-8lECy66C)). Aucun outil ne montre au designer quels champs sont en dur : la différence ne se lit que dans le JSON.

### Les changements

Supernova compte les styles ajoutés, modifiés et retirés. Tokens Studio colore les tokens ajoutés et retirés, et montre l'ancienne et la nouvelle valeur au Pull ([push et pull](https://docs.tokens.studio/token-storage/remote-push-pull-changes)). Aucune source ne nomme le champ modifié d'un token composé.

### Ce que la maquette retient

La case 2.2 en tire cinq points :

- Une carte par sorte suit l'usage du marché. Les rangées de dossiers reprennent la forme validée des collections de P23, qu'aucun outil n'offre pour les styles.
- Le blocage d'un champ sans forme DTCG, avec le style, le champ et le geste, n'existe chez aucun outil. Il découle de la règle zéro perte d'UCM.
- Le compte des styles à valeurs en dur (Q4) serait une information qu'aucun outil ne donne.
- La ligne « taille 18 px → 20 px » de la bande des changements est aussi sans équivalent. Elle demande l'aplati par champ de la section 6, étape 9.
- Pour Q4, `normal` est l'usage du marché pour l'interligne « Auto ». C'est une valeur CSS valide, mais DTCG refuse une chaîne dans `lineHeight` : la publier en valeur demanderait l'extension `com.ucm.figmaStyle`.

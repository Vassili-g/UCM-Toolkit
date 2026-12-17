# Noms libres des tokens

Piste P55, ouverte pendant la correction de StressTest (P22).

## Constat

En structure UCM, la grammaire lit un token groupé par variante en exactement cinq segments, `Hôte/valeur/groupe/famille/propriété` (`valeurDuTokenGroupe`, `packages/kit/src/controles/nommage.ts`). Un nom d'une autre forme reçoit C32 « nom illisible », de type `verifier`, qui retient le sceau d'Architect.

Le mainteneur a nommé deux tokens de StressTest `StressTest/Info/Cellule/Color/Selected/background` et `StressTest/Info/Cellule/Color/Unselected/background`. Il les juge valides : le dernier segment est un rôle, et les segments du milieu décrivent des variantes. Rien dans le kit ni dans les plugins n'explique au designer une structure de nom à suivre. Il veut aussi pouvoir écrire `StressTest/Info/Cellule/Color/Selected/nominatif/warning/background`.

En structure libre, P46 lit déjà chaque segment, à n'importe quelle place, contre les valeurs des propriétés de variante (`tokensLibresParEtapes`, `valeursLibres`, `segmentDeValeurLibre`). Le lot 5.7-B de P46 y ajoute des mots déclarés par le designer (`positive` vaut `success`). Ces deux mécanismes ne valent pas en structure UCM.

## Décision du mainteneur

Le designer choisit librement la structure de ses noms, et les contrôles restent entiers. La forme retenue, à préciser par la recherche et une maquette :

1. Un nom est valide dès que son dernier segment est un rôle. Le nombre et l'ordre des segments qui précèdent sont libres.
2. Un segment égal à une valeur de variante de Figma est reconnu sans geste du designer.
3. Pour un mot inconnu (`Unselected`, `nominatif`), Architect pose une seule question : à quelle valeur de variante il correspond, ou à aucune. La réponse est mémorisée avec les mots déclarés de P46, et le mot n'est plus demandé.
4. C15 et les contrôles qui lisent la place d'une valeur (C21, C22, C24) jugent chaque valeur reconnue ou déclarée. Un mot déclaré « à aucune valeur » est décoratif et n'est pas contrôlé.
5. C32 ne vise plus qu'un nom dont le dernier segment n'est pas un rôle.

## Les recherches à mener

1. Tous les lecteurs de la grammaire UCM : `valeurDuTokenGroupe`, `segmentDAxe`, `rangDuSegmentDAxe`, la lecture du rôle (`roleDuToken`), et les contrôles C15, C21, C22, C24, C32, les corrections qui proposent un nom (préparations, créations de variables), la Configuration d'Architect et le référentiel (`packages/kit/src/referentiel/`). Pour chacun, ce qui change.
2. Si le contrat publie quelque chose qui dépend de la forme du nom (`docs/format/FORMAT.md`) : chemins de tokens, clés des composants, sorties pour le code.
3. Comment réutiliser sans second chemin la lecture de P46 (`segmentDeValeurLibre`, `convientALaVariante`) et ses mots déclarés en structure UCM.
4. Les cas ambigus : un mot de variante égal au rôle, au groupe ou au nom d'une pièce ; une même valeur présente dans deux propriétés ; un nom qui porte deux valeurs d'une même propriété ; le nom d'une propriété à la place d'une valeur (`Selected` pour `Selected=true`).
5. Comment les outils du marché (Tokens Studio, Style Dictionary, Specify, les variables Figma) traitent un nom de longueur libre.

## Résultats

Relevé sur `8cc19ec1` et `332975d5`.

### 1. Les lecteurs de la grammaire

`calculerLesTokensParEtapes` (`packages/kit/src/controles/nommage.ts`) remplit `token.lecture` par la grammaire ; un nom qu'elle ne lit pas a `lecture: []`. `valeurDuTokenGroupe` rattrape seulement la forme à cinq segments, que `rangDuSegmentDAxe` lit au rang 1. Aucun lecteur de la grammaire n'existe dans `packages/plugin-architect/src` : le plugin transporte les constats.

| Lecteur | Constats | Token à `lecture: []` en structure UCM | Branche libre existante |
|---|---|---|---|
| `controlerNommageParEtapes`, `nommage.ts` | C7 à C13 | ignoré : `segmentDAxe` sans axes rend `undefined` | aucune |
| `controlerMappingParEtapes`, `mapping.ts` | C15, C16 | jugé seulement à cinq segments (`aLeTokenGroupeDeLaValeur`) | `valeursLibres` et `convientALaVariante` |
| `ecartsDeFratrie`, `mapping.ts` | C21 | jugé seulement à cinq segments | signature par `variable.cle` |
| C17, `mapping.ts` | C17 | lit déjà le dernier segment (`roleDuToken`) | sans objet |
| `corrigerAxe`, `corrections.ts` | corrections de C15, C16, C21 | aucune correction, sauf cinq segments | `nomLibrePourLaVariante` |
| correction d'écart d'axe, `corrigerRole`, `corrections.ts` | C22, C24 | `corrigerRole` marche ; l'écart d'axe exige cinq segments | aucune |
| `candidatsDeCouleur`, `corrections.ts` | C25, C66 | exclu | `candidatsLibresParEtapes` |
| `clesDesTokensDeTailleAttendus`, `constatsDeValeursEnDur`, `corrections.ts` | C29 | exclu | `candidatsLibresParEtapes` |
| `estUnTokenDePremierPlan`, `typographie.ts` | C66 | bascule déjà par token : `lecture`, sinon `valeurDuTokenGroupe` | sans objet |
| `nomVise`, `propagation.ts` | C80, C81 | exclu | `nomLibrePourLaVariante` |
| `oublis.ts` | C32, C33 | `valeurDuTokenGroupe`, sinon C32 `nom-illisible` | aucune |

`segmentEcritPourLaValeur` et `formesARemplacerDuToken` supposent la grammaire ; `nomLibrePourLaVariante` est leur version libre. `estUnTokenDuComposantHote` (C87, C88, C92) lit seulement le premier segment et ne change pas.

Les pièces : aucun contrôle ne rattache un token de l'hôte à une pièce ni à ses variantes. Pour `StressTest/Info/Cellule/Color/Selected/background`, C15 jugerait seulement `Info` contre la propriété `Variant` de l'hôte. Le relevé porte pourtant les valeurs de variante de chaque instance (`LayerLu.instanceDe.valeurs`). `.Cellule` a les propriétés `Size` (`Small`, `Large`) et `Selected` (`false`, `true`) ; l'hôte a `Variant` (`Success`, `Warning`, `Info`) et `Size` (`M`).

### 2. Le contrat publié

Le contrat ne dépend pas de la forme du nom. `docs/format/FORMAT.md` reconnaît un token de l'hôte au nom de l'hôte en premier segment, et la clé d'une couleur garde le dernier segment, plus les segments qui séparent deux couleurs. `joinTokenPath` et `cheminCitable` (`packages/kit/src/format/chemins-de-tokens.ts`) ne fixent aucune longueur.

### 3. Réutiliser la lecture de P46

`tokensLibresParEtapes` calcule `valeursLibres` d'un nom ; `segmentDeValeurLibre` est le seul point de comparaison d'un segment à une valeur, mots déclarés compris. P55 extrait le calcul des `valeursLibres` d'un nom dans une fonction appelée par les deux structures. Les lecteurs choisissent leur branche par token (`token.valeursLibres !== undefined`), comme `estUnTokenDePremierPlan` le fait déjà, au lieu de `catalogue.architecture === 'libre'`.

### 4. Les cas ambigus

Décidés plus bas (D3 à D5).

### 5. Le marché

Aucun outil lu ne relie un segment de nom à une valeur de variante d'un composant. Style Dictionary déclare la structure libre (« there are no restrictions ») et lit les positions seulement par le transform facultatif `attribute/cti` ([tokens](https://styledictionary.com/info/tokens/), [transforms](https://styledictionary.com/reference/hooks/transforms/predefined/)). Tokens Studio conseille un gabarit sans l'imposer, sans limite de profondeur ([noms de tokens](https://docs.tokens.studio/manage-tokens/token-names)). Les variables Figma n'imposent ni longueur ni profondeur ; le nom est unique dans sa collection ([REST](https://developers.figma.com/docs/rest-api/variables-endpoints/)). Le format DTCG dit que les outils ne doivent pas déduire le sens d'un token de ses groupes ([DTCG](https://www.designtokens.org/tr/drafts/format/)). Les conventions publiées placent la variante en deuxième, quatrième ou dernière position. Specify n'a pas pu être lu. Une valeur se retrouve donc par comparaison aux valeurs connues, jamais par sa position, et un mot inconnu se déclare.

## Décisions

Le mainteneur a validé D1 à D6.

- D1. En structure UCM, un token que la grammaire lit garde sa lecture. Un token que la grammaire ne lit pas reçoit la lecture de la structure libre, par la même fonction, quand son dernier segment est un rôle (token COLOR), une propriété de longueur (`gap`, `padding-x`, token FLOAT), ou un mot qui suit directement le segment `Color` ou `Size` de son type et n'est pas une valeur de variante (`Size/gap-rows`, `Color/tile`), comme la forme à cinq segments l'acceptait. Les lecteurs du tableau choisissent leur branche par token. `valeurDuTokenGroupe` disparaît : sa forme à cinq segments est un cas de D1.
- D2. Un segment qui nomme une pièce de l'hôte (`Cellule` pour `.Cellule`) ouvre la lecture des valeurs de variante de cette pièce dans les segments qui le suivent. Ces valeurs se jugent sur l'instance de la pièce (`instanceDe.valeurs`), pas sur la variante de l'hôte.
- D3. Le nom d'une propriété n'est pas lu comme une valeur : `Selected` est un mot inconnu. La question propose d'abord `Selected = true`. Le mot écrit juste avant le segment `Color` ou `Size` nomme un élément du composant (`Info/Divider/Size/height`), comme la position `element` de la grammaire : il ne reçoit pas de question.
- D4. Dans un nom qui porte deux valeurs d'une même propriété, la seconde est un mot inconnu, et sa question ne propose pas cette propriété.
- D5. Un mot inconnu donne un constat C32 de motif `mot-inconnu`, un par mot et par composant, avec une question : « Propriété = valeur » pour chaque valeur de l'hôte et des pièces que le nom désigne, ou « Aucune valeur ». La réponse s'écrit à Appliquer dans le choix du composant : `mots` pour une valeur, `decoratifs` pour aucune. Un mot décoratif n'est pas contrôlé. Le dernier segment, le premier, le segment de famille de tokens (`Color`, `Size`) et le nom d'une pièce ne sont jamais des mots inconnus.
- D6. C32 `nom-illisible` vise seulement un nom que la grammaire ne lit pas et dont le dernier segment n'est pas un rôle. Le contrat publié ne change pas.

## Questions au mainteneur

Les questions de la question elle-même (forme, textes) sont dans la maquette de l'étape 2 du plan.

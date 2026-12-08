# Recherche sur la compacité du contrat

## Verdict chiffré

Le cumul des classes, des tables, des chaînes partagées, de la sévérité constante et des codes de clés donne les plus petits JSON des prototypes essayés. Chaque gain comprend les tables, les références et les enveloppes du prototype.

| Contrat | Origine, octets | Cumul, octets | Gain net, octets | Gain | Jetons estimés économisés |
|---|---|---|---|---|---|
| Button | 54 615 | 39 778 | 14 837 | 27,2 % | 3 709 |
| Groupe | 90 858 | 44 018 | 46 840 | 51,6 % | 11 710 |
| `.Pastille` | 68 043 | 24 081 | 43 962 | 64,6 % | 10 990 |

La recommandation est de soumettre ce cumul au mainteneur avec un dépliage commun dans le kit. La CLI devra fournir à l’agent une variante complète dépliée. Le choix reste à la case 10.5 de [PLAN-P22.md](./PLAN-P22.md#étape-10-preuves-sur-les-captures). Ce lot ne change pas la forme publiée.

Si le mainteneur conserve la lecture directe du JSON, les feuilles partagées et la sévérité constante gagnent respectivement 3 246, 22 224, 30 712 octets. Les objets des feuilles gardent alors leurs champs nommés. Le cumul maximal essayé ajoute un décodage des clés et des lignes de classes.

### Corpus et rejeu

Le script local conserve une copie du montage de mesure-10.2.ts pour sauvegarder les contrats sérialisés. Le script de mesure antérieur ne les écrit pas.

Les mesures portent sur les exports 15.0 du moteur courant. Le montage réemploie `doubleDepuisCapture`, `doubleDuDocument` et `segmentInvente` de `_local/p22/scripts/mesure-10.2.ts`. Le moteur sérialise chaque contrat dans `_local/p22/codex/10.3/contrats/`. La date technique `meta.exportedAt` est seule figée pour stabiliser les empreintes.

| Contrat | Variantes de l’hôte | Pièces | Diagnostics | Octets actuels |
|---|---|---|---|---|
| Button | 90 | 2 | 3 | 54 615 |
| Groupe | 3 | 2 | 29 | 90 858 |
| `.Pastille` | 90 | 0 | 12 | 68 043 |
| E1 | 3 | 0 | 0 | 44 061 |

E1 désigne la capture complémentaire exportable de la case 1.3. Ce nom local remplace son nom de composant. Elle pèse 44 061 octets. Son cumul gagne 16 524 octets (37,5 %). Ses chiffres restent séparés du classement sur les trois contrats demandés.

La [mesure précédente](./MESURE-14-CONTRE-15.md#taille-et-temps-du-moteur-150) décrit une révision antérieure. Les écarts de taille du présent rejeu ne mesurent donc pas un effet de factorisation. `provenance.json` conserve la révision, la version de Node et les empreintes des entrées et des contrats. Les numéros de paquet en cours de modification par une autre session ne participent pas au calcul.

Rejouer les scripts depuis la racine dans cet ordre.

```sh
npx tsx _local/p22/codex/10.3/exporter.ts
node _local/p22/codex/10.3/mesurer.mjs
node _local/p22/codex/10.3/detecter.mjs
node _local/p22/codex/10.3/synthese.mjs
node _local/p22/codex/10.3/verifier.mjs
node _local/p22/codex/10.3/rediger.mjs
node _local/p22/codex/10.3/auditer.mjs
```

`prototypes.mjs` est le module des encodeurs et des déplieurs. Les autres scripts l’importent. `mesures.json`, `synthese.json`, `detecteurs.json` et `preuves.json` portent les résultats utilisés ci-dessous. Les captures, contrats, chemins exacts et valeurs restent dans le dossier local. Les tableaux du document masquent les clés propres aux composants.

## Question 1. Quelles redondances le contrat porte-t-il ?

### Sous-arbres identiques

`mesurer.mjs` compare le JSON minifié de chaque objet et tableau. Il retient les sous-arbres de plus de 64 octets UTF-8 présents au moins deux fois. Ce critère sert l’inventaire. Il ne fixe aucune limite de taille ou de temps au contrat.

| Contrat | Chemins anonymisés | Groupes | Occurrences | Poids cumulé, octets | Gain brut, octets |
|---|---|---|---|---|---|
| Button | `viewStructures.<vue>` et descendants | 6 | 17 | 2 494 | 1 632 |
| Groupe | `variants[*].values` et renvois | 1 | 2 | 130 | 65 |
| Groupe | `variants[*].tokens` et renvois | 30 | 118 | 21 316 | 15 932 |
| Groupe | `variants[*].strokes` et renvois | 40 | 198 | 19 117 | 15 185 |
| Groupe | `viewStructures.<vue>` et descendants | 19 | 110 | 30 394 | 24 110 |
| `.Pastille` | `variants[*].tokens` et renvois | 1 | 90 | 13 950 | 13 795 |
| `.Pastille` | `variants[*].strokes` et renvois | 4 | 272 | 35 172 | 34 702 |

Un sous-arbre et son descendant peuvent appartenir à deux lignes. Ces gains bruts se recouvrent. Les additionner ne donne pas une économie réalisable. Le prototype de tables choisit ses candidats avec le coût complet de leur encodage. Il gagne 793, 29 591, 30 997 octets sur les trois contrats.

| Contrat | Sous-arbre principal | Taille, octets | Occurrences | Gain brut, octets |
|---|---|---|---|---|
| Button | 1 dans `viewStructures.<vue>` et descendants | 342 | 3 | 684 |
| Button | 2 dans `viewStructures.<vue>` et descendants | 131 | 3 | 262 |
| Button | 3 dans `viewStructures.<vue>` et descendants | 127 | 3 | 254 |
| Button | 4 dans `viewStructures.<vue>` et descendants | 90 | 3 | 180 |
| Button | 5 dans `viewStructures.<vue>` et descendants | 80 | 3 | 160 |
| Groupe | 1 dans `viewStructures.<vue>` et descendants | 450 | 12 | 4 950 |
| Groupe | 2 dans `viewStructures.<vue>` et descendants | 283 | 12 | 3 113 |
| Groupe | 3 dans `viewStructures.<vue>` et descendants | 281 | 12 | 3 091 |
| Groupe | 4 dans `viewStructures.<vue>` et descendants | 490 | 6 | 2 450 |
| Groupe | 5 dans `viewStructures.<vue>` et descendants | 209 | 12 | 2 299 |
| `.Pastille` | 1 dans `variants[*].strokes` et renvois | 209 | 90 | 18 601 |
| `.Pastille` | 2 dans `variants[*].tokens` et renvois | 155 | 90 | 13 795 |
| `.Pastille` | 3 dans `variants[*].strokes` et renvois | 90 | 90 | 8 010 |
| `.Pastille` | 4 dans `variants[*].strokes` et renvois | 90 | 90 | 8 010 |
| `.Pastille` | 5 dans `variants[*].strokes` et renvois | 81 | 2 | 81 |

`Button.inventaire.json`, `Groupe.inventaire.json` et `Pastille.inventaire.json` donnent chaque chemin et chaque occurrence. Ils restent locaux pour conserver les noms confidentiels hors du document.

### Scalaires répétés

L’inventaire compte toutes les chaînes répétées. Il classe d’abord les références entre accolades, puis les identifiants de nœud, puis les couleurs littérales. Une autre chaîne entre dans les chaînes longues à partir de 32 octets de contenu. Le prototype de chaînes partage les textes dont le JSON occupe au moins 12 octets.

| Contrat | Famille | Valeurs distinctes | Occurrences | Poids, octets | Gain brut, octets |
|---|---|---|---|---|---|
| Button | Références de variables | 4 | 46 | 1 264 | 1 159 |
| Button | Identifiants de nœud | 2 | 110 | 846 | 828 |
| Button | Couleurs littérales | 0 | 0 | 0 | 0 |
| Button | Autres chaînes longues | 0 | 0 | 0 | 0 |
| Button | Autres scalaires texte | 71 | 935 | 7 884 | 7 252 |
| Groupe | Références de variables | 66 | 427 | 26 030 | 21 721 |
| Groupe | Identifiants de nœud | 10 | 38 | 474 | 345 |
| Groupe | Couleurs littérales | 0 | 0 | 0 | 0 |
| Groupe | Autres chaînes longues | 0 | 0 | 0 | 0 |
| Groupe | Autres scalaires texte | 128 | 1 681 | 14 169 | 13 114 |
| `.Pastille` | Références de variables | 2 | 360 | 22 680 | 22 554 |
| `.Pastille` | Identifiants de nœud | 0 | 0 | 0 | 0 |
| `.Pastille` | Couleurs littérales | 0 | 0 | 0 | 0 |
| `.Pastille` | Autres chaînes longues | 0 | 0 | 0 | 0 |
| `.Pastille` | Autres scalaires texte | 50 | 1 140 | 7 492 | 7 053 |

| Contrat | Autres scalaires | Valeurs distinctes | Occurrences | Poids, octets | Gain brut, octets |
|---|---|---|---|---|---|
| Button | Nombres | 0 | 0 | 0 | 0 |
| Button | Booléens | 1 | 291 | 1 164 | 1 160 |
| Button | Valeurs nulles | 0 | 0 | 0 | 0 |
| Groupe | Nombres | 0 | 0 | 0 | 0 |
| Groupe | Booléens | 2 | 78 | 335 | 326 |
| Groupe | Valeurs nulles | 0 | 0 | 0 | 0 |
| `.Pastille` | Nombres | 0 | 0 | 0 | 0 |
| `.Pastille` | Booléens | 1 | 10 | 40 | 36 |
| `.Pastille` | Valeurs nulles | 0 | 0 | 0 | 0 |

La seconde table compte aussi les nombres, les booléens et les valeurs nulles répétés. Leurs gains bruts ne paient ni table ni référence. Une référence JSON peut coûter davantage qu’un scalaire court. Leur partage général reste non mesuré ; les prototypes de valeurs neutres et de constante mesurent les omissions réversibles retenues pour ces champs.

Le gain brut conserve une occurrence de chaque texte. Il ignore le coût des références. Le prototype de chaînes gagne 2 027, 19 718, 20 175 octets après ce coût. Une référence de variable est déjà une référence sémantique. La remplacer par un indice ajoute une résolution avant celle du token.

### Champs déductibles et clés

La table suivante donne le nombre de champs, puis les octets retirés avec leur séparateur. Les valeurs neutres examinées sont `severity=warning`, `opacity=1`, `rotation=0`, `flexGrow=0`, `columnSpan=1` et `rowSpan=1`. La colonne du maître compare `view`, `tokens`, `strokes` et `pieces` du renvoi à la variante citée. La dernière colonne compare les valeurs posées aux défauts déclarés dans la pièce.

| Contrat | Constantes et neutres, champs / octets | Égalité au maître, champs / octets | Égalité au défaut de prop, champs / octets |
|---|---|---|---|
| Button | 3 / 63 | 0 / 0 | 270 / 4 140 |
| Groupe | 29 / 609 | 30 / 3 066 | 21 / 378 |
| `.Pastille` | 12 / 252 | 0 / 0 | 0 / 0 |

Ces égalités ne rendent pas les omissions licites en 15.0. [Le renvoi complet](./FORME-CONTRAT-15.md#24-renvoi-dune-occurrence-piecereference) donne une absence de peinture quand `tokens` manque. Une valeur posée égale au défaut reste une valeur posée. Le prototype de valeurs neutres conserve donc un masque de présence. Le prototype de sévérité constante utilise la règle du format qui exige `warning` sur chaque diagnostic. Son déplieur rétablit ce champ sur chaque entrée de `meta.diagnostics`.

| Contrat | Clés et deux-points, octets | Part du contrat | Gain du dictionnaire, octets |
|---|---|---|---|
| Button | 23 165 | 42,4 % | 11 576 |
| Groupe | 33 262 | 36,6 % | 17 918 |
| `.Pastille` | 24 912 | 36,6 % | 13 525 |

Le poids des clés inclut leurs guillemets, leurs échappements et leur deux-points. Il exclut les virgules. Le dictionnaire remplace toutes les clés, y compris les clés publiques et les clés de catalogues. Son coût contient la liste qui restitue leurs noms. Un lecteur doit décoder cette liste avant d’utiliser un accès de champ.

### Compression globale

| Contrat | JSON, octets | Gzip, octets | Gzip / JSON | Brotli, octets | Brotli / JSON |
|---|---|---|---|---|---|
| Button | 54 615 | 5 760 | 10,5 % | 4 669 | 8,5 % |
| Groupe | 90 858 | 6 787 | 7,5 % | 5 355 | 5,9 % |
| `.Pastille` | 68 043 | 3 766 | 5,5 % | 2 529 | 3,7 % |
| E1 | 44 061 | 4 440 | 10,1 % | 3 750 | 8,5 % |

`mesurer.mjs` utilise gzip au niveau 9 et brotli à la qualité 11. Ces tailles incluent l’enveloppe compressée. `verifier.mjs` décompresse chaque résultat et compare les octets d’origine. La compression réduit le transport. L’agent retrouve le même texte après décompression, donc le même nombre estimé de jetons.

## Question 2. Quelles factorisations retenir ?

### Techniques du marché

Chaque ligne cite la source du fait décrit et sa date de consultation.

| Source | Fait vérifié | Prototype UCM essayé | Consultation |
|---|---|---|---|
| [DTCG](https://www.designtokens.org/tr/2025.10/format/) | Les alias citent un autre token. Les références JSON Pointer peuvent viser un sous-champ. Les cycles doivent être signalés. | Tables de chaînes et de feuilles | 2026-12-08 |
| [JSON Schema](https://json-schema.org/understanding-json-schema/structuring) | `$defs` rassemble des schémas réutilisables. `$ref` applique le schéma ciblé à une instance. | Table partagée, sans présenter `$ref` comme une compression des données JSON | 2026-12-08 |
| [API REST de Figma](https://developers.figma.com/docs/rest-api/file-endpoints/) | La réponse porte les tables `components`, `componentSets` et `styles`. Les tables associent des identifiants à des métadonnées. | Catalogue commun, déjà employé par UCM pour ses vues | 2026-12-08 |
| [JSON-LD](https://www.w3.org/TR/json-ld11/) | Un objet avec seulement `@id` peut référencer un nœud. Un contexte associe des termes courts à leur sens. | Tables et dictionnaire de clés, sans prétendre produire du JSON-LD | 2026-12-08 |
| [Protocol Buffers, présence](https://protobuf.dev/programming-guides/field_presence/) | La présence implicite confond la valeur scalaire par défaut avec une absence. La présence explicite conserve cette distinction. | Valeurs neutres avec masque de présence | 2026-12-08 |
| [Protocol Buffers, encodage](https://protobuf.dev/programming-guides/encoding/) | Le format binaire identifie les champs par leur numéro et leur type. | Codes de clés en JSON, sans mesure du binaire Protocol Buffers | 2026-12-08 |
| [JSON Patch](https://www.rfc-editor.org/rfc/rfc6902.html) | Une liste ordonnée décrit les ajouts, retraits et remplacements. | Différences explicites avec suppression, sous une syntaxe locale | 2026-12-08 |

Les classes de pertes d’UCM sont déjà définies au [§2.11 de la forme](./FORME-CONTRAT-15.md#211-pertes-dans-metadiagnostics). Elles retrouvent les variantes par l’adresse du calque. Le prototype de classes de lignes ci-dessous utilise une liste de membres explicite. Il ne déduit aucune nouvelle classe de pertes à partir d’une ressemblance de message.

### Gains nets des prototypes

| Prototype, classé par gain cumulé | Button, octets et gain | Groupe, octets et gain | `.Pastille`, octets et gain |
|---|---|---|---|
| Cumul avec codes de clés | 14 837 (27,2 %) | 46 840 (51,6 %) | 43 962 (64,6 %) |
| Classes puis tables | 3 669 (6,7 %) | 34 341 (37,8 %) | 38 405 (56,4 %) |
| Tables de sous-arbres | 793 (1,5 %) | 29 591 (32,6 %) | 30 997 (45,6 %) |
| Feuilles et sévérité constante | 3 246 (5,9 %) | 22 224 (24,5 %) | 30 712 (45,1 %) |
| Feuilles partagées | 3 183 (5,8 %) | 21 615 (23,8 %) | 30 460 (44,8 %) |
| Classes de lignes | 2 946 (5,4 %) | 4 711 (5,2 %) | 38 362 (56,4 %) |
| Codes de clés | 11 576 (21,2 %) | 17 918 (19,7 %) | 13 525 (19,9 %) |
| Table de chaînes | 2 027 (3,7 %) | 19 718 (21,7 %) | 20 175 (29,7 %) |
| Différence avec la première variante | 136 (0,2 %) | 1 802 (2,0 %) | 30 529 (44,9 %) |
| Différence avec le maître | 0 (0,0 %) | 1 434 (1,6 %) | 0 (0,0 %) |
| Sévérité constante | 63 (0,1 %) | 609 (0,7 %) | 252 (0,4 %) |
| Valeurs neutres avec présence | -80 (-0,1 %) | 284 (0,3 %) | 46 (0,1 %) |

Un gain négatif désigne un contrat plus grand. Les lignes sont des essais indépendants, sauf les trois cumuls nommés. Les gains de lignes indépendantes ne s’additionnent pas.

Les tables de sous-arbres conservent une copie de chaque bloc choisi et remplacent ses usages par un indice. Le choix est glouton. Le prototype essaie chaque candidat et ne le garde que si le JSON entier diminue. Les références imbriquées sont admises. Leur dépliage refuse une boucle.

Les feuilles partagées limitent ce partage aux objets `tokens`, `strokes` et `values`. Elles peuvent partager des blocs inférieurs à la taille retenue pour l’inventaire. Ce choix explique le gain de Button malgré la faible répétition de grands sous-arbres. Les feuilles restent complètes après résolution.

Les classes de lignes transforment un tableau d’objets en champs communs, noms de colonnes et lignes. Chaque ligne cite les colonnes présentes. Un champ absent reste absent. Une ligne ne prend aucune valeur chez la ligne précédente. L’économie de `.Pastille` vient en partie des champs communs et des noms de clés répétés dans ses variantes.

Les différences avec le maître portent une base explicite et une liste de remplacements et de suppressions. Elles ne s’appliquent qu’aux renvois moins coûteux sous cette forme. La différence avec une variante de base prend la première variante de chaque propriétaire. Elle conserve chaque autre variante en clair quand le patch coûterait davantage. Ces deux essais changeraient la règle actuelle de lecture complète des occurrences ou des variantes.

Le cumul maximal essayé retire la sévérité constante, forme les classes, partage les sous-arbres, partage les chaînes, puis code les clés. Les tables et les enveloppes de chaque étape sont comptées. Le résultat ne constitue pas un optimum sur toutes les représentations possibles.

### Coût pour les lecteurs

Les codes de clés sont alphabétiques pour conserver l’ordre d’énumération des champs. Les patches portent aussi les réordonnancements nécessaires. La comparaison des vues résolues contrôle l’ordre des peintures après dépliage.

Le kit devra traiter la forme avant les lecteurs actuels. Les types et le schéma de `packages/kit/src/format/` devront décrire la forme publiée. Les lecteurs de `packages/kit/src/lecteurs/` devront recevoir une forme canonique ou résoudre les nouveaux renvois. Une seule entrée de dépliage éviterait une implémentation distincte dans chaque consommateur.

| Technique | Kit | CLI | Adaptateur | Agent du consommateur |
|---|---|---|---|---|
| Tables et feuilles | Valider les indices, les cibles et les cycles. Déplier les champs partagés. | Déplier avant le guide et les diagnostics. | Déplier avant les types et la parité. | Résoudre un bloc hors de la variante pour chaque référence non encore lue. |
| Chaînes partagées | Distinguer une référence de table d’une référence de token. | Rétablir les chemins lisibles. | Rétablir les clés avant toute comparaison. | Lire la table avant de connaître un identifiant ou un chemin de token. |
| Classes de lignes | Rétablir les champs communs et la présence par ligne. | Présenter des variantes avec leurs champs nommés. | Rétablir les tableaux avant les unions de types. | Lire les colonnes, les champs communs et la ligne choisie. |
| Valeurs neutres | Lire le masque avant de remplir un champ. | Rétablir la présence avant les aides. | Conserver les différences entre absence et valeur. | Décoder le masque ou lire une sortie dépliée. |
| Sévérité constante | Rétablir warning avant la validation canonique. | Rétablir le champ attendu par les diagnostics. | Utiliser le contrat canonique. | Aucun saut supplémentaire. |
| Codes de clés | Décoder le dictionnaire avant les accès de champ. | Déplier le JSON destiné au guide. | Décoder avant de parcourir props et variants. | Le JSON brut exige un dictionnaire pour lire chaque objet. |
| Différence avec le maître | Appliquer le patch avant la résolution des états. | Déplier avant de décrire la pose. | Comparer les occurrences complètes. | Lire le maître puis ses suppressions et remplacements. |
| Variante de base | Appliquer les écarts avant la sélection des variantes. | Déplier la variante demandée. | Rétablir chaque combinaison. | Lire la base puis le patch de la variante choisie. |
| Cumul | Composer les déplieurs dans un ordre défini. Garder la validation après expansion. | Fournir une variante dépliée dans le guide. | Partager le dépliage du kit. | Utiliser la sortie canonique du kit pour éviter les résolutions manuelles. |

Les chemins touchés seraient notamment `packages/kit/src/lecteurs/variant-views.mjs`, `validation-contrat.mjs`, `validation-echantillons.mjs`, `packages/cli/src/guide.mjs`, `packages/adapter-typescript/src/generation.mjs`, `types-variants.mjs` et `parite.mjs`. Les effets des lecteurs existants sont recensés au [§6.1 de la forme](./FORME-CONTRAT-15.md#61-lecteurs-du-contrat). Le coût en jours de migration est non vérifié.

La skill `ucm-implementer` n’existe pas comme source dans ce dépôt. La recherche prescrite trouve son rôle de relais. `packages/cli/src/fichiers-du-consommateur.mjs` nomme les destinations générées. `packages/cli/procedure.md` demande une lecture du contrat, puis de chaque pièce. [La procédure de recette](../../../../.agents/skills/consommer-contrat/SKILL.md) passe par `ucm guide`. Le cumul exige donc une évolution de cette lecture, à décider avec la forme.

### Jetons et sauts de référence

| Forme | Button, jetons estimés | Groupe, jetons estimés | `.Pastille`, jetons estimés |
|---|---|---|---|
| Origine | 13 654 | 22 715 | 17 011 |
| Tables de sous-arbres | 13 456 | 15 317 | 9 262 |
| Table de chaînes | 13 147 | 17 785 | 11 967 |
| Classes de lignes | 12 918 | 21 537 | 7 421 |
| Valeurs neutres avec présence | 13 674 | 22 644 | 17 000 |
| Codes de clés | 10 760 | 18 235 | 13 630 |
| Différence avec le maître | 13 654 | 22 356 | 17 011 |
| Différence avec la première variante | 13 620 | 22 264 | 9 379 |
| Classes puis tables | 12 737 | 14 130 | 7 410 |
| Feuilles partagées | 12 858 | 17 311 | 9 396 |
| Sévérité constante | 13 638 | 22 563 | 16 948 |
| Feuilles et sévérité constante | 12 843 | 17 159 | 9 333 |
| Cumul avec codes de clés | 9 945 | 11 005 | 6 021 |

L’estimation divise les octets UTF-8 par 4 et arrondit vers le haut. Elle mesure le fichier entier. Un tokenizer du modèle et la latence réelle de lecture par un agent restent non vérifiés.

| Forme | Button, moyenne / maximum | Groupe, moyenne / maximum | `.Pastille`, moyenne / maximum |
|---|---|---|---|
| Origine | 10,6 / 14 | 7,1 / 16 | 9,0 / 9 |
| Tables de sous-arbres | 10,6 / 14 | 9,4 / 22 | 11,0 / 11 |
| Table de chaînes | 12,0 / 17 | 11,6 / 28 | 13,0 / 13 |
| Classes de lignes | 12,6 / 16 | 9,1 / 18 | 11,0 / 11 |
| Valeurs neutres avec présence | 11,6 / 15 | 8,1 / 17 | 10,0 / 10 |
| Codes de clés | 11,6 / 15 | 8,1 / 17 | 10,0 / 10 |
| Différence avec le maître | 10,6 / 14 | 7,2 / 19 | 9,0 / 9 |
| Différence avec la première variante | 10,7 / 14 | 7,2 / 16 | 10,0 / 10 |
| Classes puis tables | 12,6 / 16 | 11,6 / 24 | 11,0 / 11 |
| Feuilles partagées | 11,6 / 15 | 9,5 / 25 | 11,0 / 11 |
| Sévérité constante | 10,6 / 14 | 7,1 / 16 | 9,0 / 9 |
| Feuilles et sévérité constante | 11,6 / 15 | 9,5 / 25 | 11,0 / 11 |
| Cumul avec codes de clés | 204,6 / 208 | 580,1 / 589 | 47,0 / 47 |

`mesurer.mjs` parcourt chaque variante de l’hôte et de ses pièces. Un saut désigne un accès à un bloc hors de la variante courante. Le modèle compte les vues, leurs catalogues, les styles référencés, les liaisons, les échantillons, les variantes citées et les nouvelles tables. Les champs communs et les colonnes d’une classe comptent chacun comme un accès. Les références de tokens vers le fichier DTCG et les contrats de dépendances externes sortent de ce compte.

Pour les codes de clés et les masques de défauts, le modèle compte une lecture de dictionnaire avant la lecture de la variante. Pour le cumul, il compte un dépliage complet du fichier, puis les sauts existants de la variante. Ce protocole donne un coût de normalisation entière, qui n’est pas le minimum d’un décodeur paresseux. Le dépliage se partage ensuite entre les variantes. `uniquesMoyens` dans `mesures.json` distingue les accès répétés des blocs déjà lus. Ces sauts sont des accès logiques mesurés par le script, pas des appels d’outil observés chez un modèle.

## Question 3. Comment détecter une redondance nouvelle ?

`detecter.mjs` compare chaque contrat à son origine. Le premier détecteur signale un nouveau groupe de sous-arbres identiques ou une hausse de ses occurrences. Le deuxième signale une baisse du ratio gzip sur JSON. Aucun des deux ne limite les octets ou le temps d’export.

Le troisième détecteur reprend la liste de référence de `tests/copiesDeCode.test.ts`. Il mémorise une empreinte et une famille de chemins. Les indices de variantes et les clés de pièces et de catalogues sont masqués. Un nouveau propriétaire peut répéter un bloc déjà admis dans la même famille de chemins. La liste contient aussi les blocs encore uniques, pour permettre leur réemploi par une variante ou une pièce nouvelle.

Les pertes ont une empreinte supplémentaire sans leur `contractPath`. Leur message perd son suffixe de comptage pour cette comparaison. La présence de `slotPath` distingue une classe d’une perte individuelle. Une hausse de pertes identiques se signale même quand leur empreinte existait déjà. L’adresse et le propriétaire restent à vérifier pendant la revue d’un signal.

| Détecteur | Faux positifs / cas légitimes | Injections détectées / cas redondants |
|---|---|---|
| Sous-arbres | 6 / 9 | 3 / 6 |
| Ratio gzip | 1 / 9 | 5 / 6 |
| Liste de référence | 0 / 9 | 6 / 6 |

| Contrat | Cas | Octets | Sous-arbres | Gzip | Référence |
|---|---|---|---|---|---|
| Button | Origine | 54 615 | Silence | Silence | Silence |
| Button | Une variante ajoutée | 55 108 | Signal | Silence | Silence |
| Button | Une pièce ajoutée | 55 378 | Signal | Silence | Silence |
| Button | Perte répétée | 109 235 | Silence | Signal | Signal |
| Button | Couleurs recopiées | 54 953 | Signal | Signal | Signal |
| Groupe | Origine | 90 858 | Silence | Silence | Silence |
| Groupe | Une variante ajoutée | 92 363 | Signal | Signal | Silence |
| Groupe | Une pièce ajoutée | 91 946 | Signal | Silence | Silence |
| Groupe | Perte répétée | 136 996 | Silence | Signal | Signal |
| Groupe | Couleurs recopiées | 91 224 | Signal | Signal | Signal |
| `.Pastille` | Origine | 68 043 | Silence | Silence | Silence |
| `.Pastille` | Une variante ajoutée | 68 744 | Signal | Silence | Silence |
| `.Pastille` | Une pièce ajoutée | 69 337 | Signal | Silence | Silence |
| `.Pastille` | Perte répétée | 93 985 | Silence | Signal | Signal |
| `.Pastille` | Couleurs recopiées | 68 377 | Signal | Silence | Signal |

L’ajout de variante crée une valeur d’axe et des identifiants inventés. L’ajout de pièce crée une entrée, une vue et un renvoi atteignable. Le lecteur du kit accepte chaque contrat d’origine et chaque ajout légitime sans refus supplémentaire. Les injections de couleurs ajoutent deux copies d’une feuille sous un champ inventé. La validation tolère ce champ inconnu, ce qui distingue un contrôle de redondance d’un contrôle de forme.

Groupe et `.Pastille` reçoivent le dépliage d’une classe de pertes en pertes individuelles. Button ne porte aucune classe de pertes. Son injection ajoute une copie d’une perte existante par variante de l’hôte. Ce témoin essaie une répétition de publication. Il ne prétend pas attribuer une nouvelle perte Figma à chacune de ces variantes.

La recommandation est de retenir la liste de référence avec les règles de familles de chemins et de pertes. Un signal devra rendre l’empreinte, les chemins, les occurrences, le gain d’un prototype et la raison de l’exception existante. Une entrée nouvelle devra recevoir une justification du mainteneur. Une entrée devenue inutile devra être retirée. Le ratio de compression restera une mesure du rapport.

Le résultat de ce banc ne garantit pas l’absence de faux positifs sur tout ajout légitime. Une forme nouvelle répétée avec un fait nouveau peut sortir de la liste. Une copie supplémentaire dans une famille de chemins déjà autorisée peut aussi passer. La revue devra donc distinguer la répétition de faits distincts d’une seconde publication du même fait. Un contrôle purement syntaxique ne peut pas établir cette distinction dans tous les cas.

## Question 4. Comment prouver la conservation des faits ?

Les encodeurs et leurs fonctions de dépliage sont dans `_local/p22/codex/10.3/prototypes.mjs`. Chaque fichier factorisé est sérialisé, relu, puis déplié. `assert.deepStrictEqual` compare le résultat au contrat d’origine.

| Encodage | Dépliage |
|---|---|
| shared, objets ou chaînes | unshared |
| classes | unclasses |
| defaults | undefaults |
| keycodes | unkeycodes |
| delta | undelta |
| based | unbased |
| leaves | unleaves |
| constant | unconstant |
| Classes puis tables | unshared puis unclasses |
| Feuilles et constante | unleaves puis unconstant |
| Cumul | unkeycodes, deux unshared, unclasses, unconstant |

| Preuve rejouée par verifier.mjs | Nombre |
|---|---|
| Artefacts factorisés dépliés | 48 |
| Variantes résolues et comparées | 3 372 |
| Épreuves de présence | 48 |
| Allers-retours sur les mutations | 90 |
| Décompressions égales aux octets d’origine | 8 |
| Collisions de marqueurs refusées | 2 |

La preuve sur les artefacts vérifie aussi le résultat de `resoudreVueDuVariant` pour chaque variante de chaque propriétaire. Les façades des pièces viennent de `contratDeLaPiece`. La validation du kit rend le même résultat après dépliage. Les essais de présence distinguent `null`, `[]`, `{}`, `false`, `0`, la chaîne vide et un champ absent. Les patches essaient aussi une suppression explicite.

Les pertes, leurs messages, leurs chemins, les identifiants et les variantes non posées font partie de l’égalité profonde. Une suppression de fait publié fait donc échouer cette preuve. L’ordre des propriétés d’un objet peut changer après dépliage. L’ordre des tableaux et chaque valeur restent comparés.

Un test du kit devrait partir de contrats fabriqués dans le dépôt. Il appliquerait chaque encodeur retenu, relirait le JSON publié, le déplierait et comparerait le contrat et les vues résolues. Les tests existants de sélection, de pièces et de diagnostics devraient recevoir la forme factorisée par cette même entrée. Les cas de présence et les refus d’indices, de cibles manquantes et de cycles devraient compléter ce test.

L’égalité du contrat publié ne prouve pas qu’un export a capté tous les faits de Figma. Les [épreuves de comparaison](./MESURE-14-CONTRE-15.md#méthode) et les contrôles des pertes gardent cette responsabilité. Le présent banc ne rejoue pas ces simulations anciennes contre une nouvelle forme publiée. Il prouve que les prototypes ne changent aucun de leurs faits d’entrée.

## Limites de la recherche

Le banc principal contient les trois contrats demandés. `.Pastille` est une construction inventée. E1 ajoute une capture exportable de la case 1.3. La capture destinée au refus de cette case n’a pas été trouvée dans les fichiers de recette recherchés. Un refus ne fournirait pas de contrat à compacter. La couverture de toutes les captures de 1.3 reste donc partielle.

Le montage complète par des recherches vides les critères de pages absents des captures. Les données qui manquent à une capture ne sont pas retrouvées par ce rejeu. Aucun export ne tourne dans Figma pendant cette recherche.

Les comparaisons de sous-arbres utilisent l’ordre de sérialisation des clés. Deux objets dont seules les clés sont permutées peuvent échapper à cet inventaire. Le choix glouton des tables peut manquer une combinaison plus petite. Les tailles gzip et brotli dépendent de la version des bibliothèques de Node.

Les gains concernent les octets du contrat. Le coût mémoire, le temps de dépliage, le temps de migration et le nombre réel d’appels d’outil d’un agent sont non vérifiés. Les prototypes JSON ne constituent ni un encodeur DTCG ni un encodeur Protocol Buffers.

La liste de référence a été ajustée sur les injections du banc. Elle n’a pas de corpus de validation indépendant. Les pertes dépendantes d’une valeur et les noms nouveaux répétés demandent une épreuve supplémentaire avant un usage bloquant. Les chiffres de faux positifs décrivent les cas essayés.

Une factorisation qui change la forme publiée exige une nouvelle majeure de `CONTRACT_VERSION`, selon [le versionnage du kit](../../../../packages/kit/invariants/versionnage.md). Les prototypes proposés changeraient la forme. Le dépliage devra être disponible avant leur publication. Le fichier 15.0 reste lu selon ses règles actuelles, y compris la complétude des renvois.

## Questions au mainteneur

1. Retenir le cumul maximal essayé pour la prochaine forme ? Recommandation, retenir ce cumul avec un dépliage commun dans le kit et une sortie de guide dépliée par variante. Le gain est de 14 837, 46 840, 43 962 octets sur les trois contrats. Si la lecture directe du JSON reste exigée, retenir d’abord les feuilles et la sévérité constante.
2. Autoriser les différences avec le maître ou une variante de base ? Recommandation, les écarter du premier lot. Les tables et classes partagent des valeurs complètes. Les différences changent aussi le protocole de reconstruction et les règles de mise à jour de la base.
3. Rendre la liste de référence bloquante dès son ajout ? Recommandation, commencer par un rapport de candidats et éprouver un corpus indépendant. Garder les tailles et ratios comme des mesures. Une hausse légitime ne devra pas échouer sur un seuil.
4. Fixer la prochaine majeure et écrire ses lots en 10.6 ? Recommandation, décider la forme en 10.5, puis écrire les tests de dépliage, les refus et les essais des consommateurs avant les lots de publication.

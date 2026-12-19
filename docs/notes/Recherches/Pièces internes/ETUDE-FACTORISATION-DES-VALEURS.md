# Factoriser les valeurs posées des renvois

Dossier d'étude de la case 14.1 de P22, écrit le 19/12/2026 pour une étude critique par Codex, puis une contre-analyse. Il décrit le constat, la cible, les solutions connues, les lecteurs touchés, les risques connus et les angles morts à chercher. Aucune solution n'est décidée.

## 1. Le constat

Le 19/12, l'épreuve de la case 10.7 a passé le détecteur de redondance (`npm run redondance`, `packages/plugin-exporter/tests/aides/redondance.ts`) sur les cinq contrats 15.1 réels du Playground, exportés les 17 et 18/12. Le détecteur rend 55 candidats. Un seul vient de la forme du contrat.

Button (62 730 octets) a 108 variants. 90 d'entre eux posent la pièce SizeWrapperButton, et leurs 90 renvois portent le même `values` :

```json
{"iconLeft":true,"iconRight":true,"label":true,"glyph":"arrow-left-long","iconRightGlyph":"arrow-right-long"}
```

Le bloc pèse 109 octets, et le détecteur estime le gain d'une table à 8 968 octets, soit 14 % du contrat. Les 18 autres variants ne portent pas de `values`.

Les cinq clés sont des props que Button expose : chaque prop de l'hôte porte `source: { slotPath: ["sizewrapperbutton"], prop: <clé> }`. Côté hôte, `iconLeft`, `iconRight` et `label` publient `default: true`, la valeur que la pièce déclare. `glyph` et `iconRightGlyph` (type `instance-swap`) ne publient aucun `default`, et `preferredValuesOmitted: 3144`. Les glyphes `arrow-left-long` et `arrow-right-long` n'apparaissent donc nulle part ailleurs que dans les 90 renvois.

Les 54 autres candidats répètent des faits distincts : deux vues qui partagent un sous-arbre, deux pièces qui ont la même forme de prop, deux diagnostics qui visent deux occurrences. Ils ne relèvent pas de cette étude, sauf si l'étude montre le contraire.

Deux défauts relevés par les reconstructions à froid touchent la même donnée (`docs/notes/Recherches/Défauts des reconstructions à froid/RECHERCHE-DEFAUTS-DES-RECONSTRUCTIONS-A-FROID.md`) :

- D4 : l'agent de Button ne trouve aucun défaut pour `glyph` et `iconRightGlyph`, et il prend la valeur du renvoi.
- D23 : `avecPuce` de StressTest publie `default: true`, le défaut de la pièce `.Cellule`, alors que le renvoi de la première cellule pose `false`. L'agent suit le renvoi.

## 2. Ce que la forme a déjà décidé

La forme 15.0 (`docs/notes/Recherches/Pièces internes/FORME-CONTRAT-15.md`) fixe trois règles que toute factorisation rencontre :

- §2.4, D4 : « Un renvoi est complet. Il ne reprend jamais une partie de la variante citée. » Le point 6 de la validation (`FORMAT.md`, ligne 183) exige une clé de `values` pour chaque propriété `BOOLEAN` et `INSTANCE_SWAP` de l'API de la pièce.
- §2.4, dernier paragraphe : « Le `default` de la prop de l'hôte ne dit pas cette valeur : un variant `y` peut poser `voir=false` quand le défaut vaut `true` (E07). […] Une valeur égale au défaut s'écrit aussi, pour qu'une absence n'ait qu'un sens. »
- §5.3, factorisations écartées : « Valeur posée d'une prop exposée omise quand elle égale le défaut de l'hôte : −5 130 octets sur Button (270 valeurs sur 270). Refus : deux sens pour une absence ; le défaut ne dit pas la valeur d'un variant (E07). » La même table écarte un « renvoi limité aux couleurs que l'hôte change », refusé par D4 et par l'invariant « Ni merge, ni héritage, ni défaut ».

L'aide `packages/cli/aides/composant.md` (lignes 50 à 53) le dit au développeur : « Sans réglage applicatif d'un BOOLEAN ou d'un INSTANCE_SWAP exposé, employer cette valeur, jamais le `default` de l'hôte. »

Le résolveur du kit l'applique : `resoudreVueDuVariant` (`packages/kit/src/lecteurs/variant-views.mjs`, ligne 569) écarte le `default` de toute prop qui porte `source`, et de tout `instance-swap` (« Le défaut d'un échange est le composant préféré, non celui que le variant dessine »).

Une factorisation qui retire des valeurs des renvois rouvre donc une décision écrite. L'étude dit si le fait nouveau (8 968 octets mesurés sur un contrat réel, D4, D23) suffit à la rouvrir, et sous quelle forme.

## 3. La cible

Une solution retenue tient ces sept conditions :

1. Aucun fait de Figma perdu : chaque valeur posée à chaque occurrence se retrouve, pour chaque variant, pièce imbriquée comprise.
2. Une absence garde un seul sens dans tout le contrat.
3. Chaque lecteur rend la même vue résolue avant et après, pour chaque variant et chaque réglage applicatif. Le banc le prouve sur ses tirages (`npm run banc:pieces`, 5 200 tirages, 0 écart non couvert).
4. Le nombre de lecteurs qui changent est le plus petit possible. Une restitution en un seul point, comme `formeCanonique` du kit, vaut mieux qu'un changement dans chaque lecteur.
5. Le gain se mesure sur les cinq contrats réels et sur le corpus du banc, en octets et en gzip.
6. Le détecteur de 10.7 devient bloquant après la solution, sans admettre la famille de Button.
7. D4 et D23 sont corrigés par la solution, ou déclarés hors de son champ avec leur cause.

## 4. Les solutions connues

| N° | Solution | Ce qui change | Gain sur Button | Première objection |
|---|---|---|---|---|
| S0 | Rien : la famille `variants/[]/pieces/[]/values` est admise dans `redondance.reference.json` | aucun lecteur | 0 | la redondance reste, D4 et D23 aussi |
| S1 | La valeur commune à tous les renvois d'un même slot devient le `default` de la prop exposée de l'hôte, et sort des renvois ; une valeur qui varie reste dans chaque renvoi | le moteur, le point 6, le résolveur, l'aide `composant.md`, le guide, le banc | ≈ 8 968 octets | rouvre §5.3 et E07 : le `default` prendrait deux sens, selon que les variants s'accordent ou non |
| S2 | Une valeur commune à tous les renvois d'un slot se publie une fois sur le slot `piece` de la vue de référence ou dans un champ de l'entrée (`valeursPosees` par slot), et le renvoi garde seulement les écarts | un champ nouveau, le point 6, le résolveur | ≈ 8 900 octets | un renvoi n'est plus complet (D4), la valeur vit hors du renvoi |
| S3 | Le renvoi omet une valeur égale au défaut que la pièce déclare | le moteur, le point 6, le résolveur | les 3 booléens seulement | `glyph` et `iconRightGlyph` viennent d'une instance que la pièce expose, sans défaut propre ; gain partiel |
| S4 | Une table de blocs répétés (`{"$c":0}`, prototype de 10.3) | tous les lecteurs, ou une restitution | ≈ 8 968 octets | un renvoi par référence ; la recherche de 10.3 l'a chiffré sans le retenir |
| S5 | Élision à l'écriture, restitution à la lecture par `formeCanonique` (`packages/kit/src/lecteurs/validation-contrat.mjs`, ligne 1404) et `elideNeutrals.ts` (`packages/plugin-socle/src/composant/contract/`), combinée à S1, S2 ou S3 | le moteur et un seul point de lecture | celui de la règle combinée | chaque lecteur doit passer par la restitution, CLI, adaptateur, guide et Exporter compris |
| S6 | Corriger seulement le `default` exposé (D4, D23) sans toucher aux renvois | le moteur et la sémantique de `default` | 0 | ne factorise rien |

L'étude peut en proposer d'autres.

## 5. Les lecteurs de `renvoi.values` et du `default` exposé

Relevé du 19/12 par `rg`, à compléter :

| Lecteur | Chemin | Ce qu'il fait de la donnée |
|---|---|---|
| Écriture des valeurs | `packages/plugin-socle/src/composant/contract/proprietesDesPieces.ts`, `poserLesValeurs` | pose une clé par propriété de la pièce et par prop d'une instance que la pièce expose |
| Assemblage | `packages/plugin-socle/src/composant/contract/assemblageDesPieces.ts`, lignes 215 et 264 | recopie `values` dans le renvoi publié |
| Pertes d'occurrence | `packages/plugin-socle/src/composant/contract/pertesDesPieces.ts`, ligne 316 | lit la présence d'une clé dans `values` pour décider d'une perte |
| Défaut des props | `packages/plugin-socle/src/composant/contract/propertySurface.ts`, ligne 75 | retire le `default` d'un enum ; pose les autres |
| Échantillons des pièces | `packages/plugin-socle/src/composant/contract/echantillonsDesPieces.ts` | parcourt les renvois |
| Élision | `packages/plugin-socle/src/composant/contract/elideNeutrals.ts` | retire `null`, `{}` et `[]` ; `false` reste |
| Validation, point 6 | `packages/kit/src/lecteurs/validation-contrat.mjs`, lignes 2290 à 2315 | exige chaque clé ; une clé `instance-swap` absente est excusée par toute perte `UCM_PORTABLE_PROJECTION_WARNING` du renvoi quand la couverture est `partial` |
| Forme canonique | `packages/kit/src/lecteurs/validation-contrat.mjs`, `formeCanonique` | restitue des élisions avant validation |
| Résolution | `packages/kit/src/lecteurs/variant-views.mjs`, lignes 556 et 569 | `values` du renvoi, puis réglages ; défauts propres sans `source` ni `instance-swap` |
| Taille qui suit la variante | `tailleQuiSuitLaVariante` (kit) | lit la variante résolue |
| Caractéristiques | `packages/kit/src/lecteurs/caracteristiques.mjs`, ligne 199 | `PieceReference.values` déclaré « toujours » |
| Mutations du banc | `packages/kit/tests/banc/mutations.mjs`, lignes 81, 82, 88, 221 | refus attendus du point 6 quand une clé manque |
| Générateur et juge du banc | `packages/plugin-socle/tests/generateur/` | oracle des valeurs posées |
| Aide du guide | `packages/cli/aides/composant.md`, lignes 50 à 53 | « employer cette valeur, jamais le `default` de l'hôte » |
| Guide | `packages/cli/src/guide.mjs` | aides et props pour le développeur |
| Génération des types | `packages/adapter-typescript/src/generation.mjs` | types et défauts des props |
| Parité | `packages/adapter-typescript/src/parite.mjs` | compare l'interface et les défauts du code au contrat |
| Détecteur | `packages/plugin-exporter/tests/aides/redondance.ts`, `redondance.reference.json` | familles admises |
| Schéma | `packages/kit/schema/ucm-contract.schema.json`, dérivé de `packages/kit/src/format/types.ts` | forme de `PieceReference` |
| Documents | `docs/format/FORMAT.md` (lignes 128, 183), `docs/format/CHANGELOG-FORMAT.md`, `FORME-CONTRAT-15.md` §2.4, §2.12, §5.3 | règles écrites |

## 6. Les risques connus

1. Deux sens pour une absence. Une clé `instance-swap` absente veut déjà dire « échange que l'export ne sait pas nommer », excusé par une perte. Une absence factorisée ferait lire une perte comme une valeur commune, ou l'inverse.
2. Deux sens pour `default` (S1). Pour une prop propre, `default` est la valeur de la propriété Figma. Pour une prop exposée, il deviendrait la valeur que l'hôte pose, mais seulement quand les variants s'accordent. Quand ils divergent, quel `default` publier, et que fait le code d'une prop sans défaut ?
3. Le `default` d'un `instance-swap` est aujourd'hui le composant préféré. S1 en ferait le composant posé, ce qui change le sens d'un champ que lisent le guide, l'adaptateur et le résolveur.
4. La valeur commune se calcule sur « tous les renvois d'un slot ». Un slot présent dans une partie des variants seulement (StressTest : `Button-a-exposer` dans 1 variant sur 3, `.Pastille` dans 2 sur 3) donne une valeur commune sur un sous-ensemble.
5. Deux occurrences du même maître (StressTest : `cellule` et `cellule-2`) ont deux slots et deux props de l'hôte (`avecPuce`, `cellule2AvecPuce`). Le regroupement par slot doit suivre la clé de l'hôte, pas la pièce.
6. Les renvois imbriqués (`variants[].pieces[].pieces[]`, et `pieces.<P>.variants[].pieces[]`) ont un autre propriétaire. La source se résout de propriétaire en propriétaire (§2.5). Une valeur commune factorisée chez quel propriétaire ?
7. Une valeur posée par une prop de l'hôte qui n'est pas exposée (une prop de la pièce fixée par l'hôte) n'a aucune prop de l'hôte où remonter. S1 ne la couvre pas.
8. Un calque masqué par `visibilityProp` garde son renvoi. Une valeur posée sous une instance masquée compte-t-elle dans la valeur commune ?
9. `resoudreOccurrence` transfère les écarts d'une variante citée vers une variante atteinte (§2.12, étape 5). Une valeur qui n'est plus dans le renvoi doit encore se transférer, et une variante atteinte « garde sa propre pose ».
10. Les pertes d'état (`UCM_PIECE_SELECTION_NON_UNIQUE`, `UCM_PIECE_APPARIEMENT_AMBIGU`) et `pertesDEtatAttendues` lisent les renvois. Le correctif du sandbox de Figma (12.18, `donnees-du-sandbox.mjs`) montre qu'un chemin de lecture peut casser dans Figma et passer sous Node.
11. Un contrat 15.2 lu par une CLI 0.4.165 est refusé (« ce repository lit les schémas 14.0 à 15.1 »). Un repository consommateur qui reçoit un export 15.2 avant d'avoir monté sa CLI voit sa demande de fusion bloquée. L'ordre de déploiement (kit, CLI, adaptateur publiés, pins du consommateur, puis Exporter reconstruit) doit être écrit.
12. Le kit lit 14.0 à 15.1 aujourd'hui et devra lire 15.2. Deux formes de `values` coexisteront dans les lecteurs.
13. `ucm check` compare le code au contrat. Un réexport en 15.2 change le contrat sans changer le composant : le code passe-t-il « en retard » ?
14. Le changement de `default` corrige D23, mais il change le comportement du code généré : `avecPuce` passerait de `true` à `false` sans aucune retouche dans Figma.
15. Le banc et le générateur sont les seuls juges de l'équivalence. Une loi qui vérifie « une clé par propriété » doit devenir « une clé restituable », et l'oracle doit rester indépendant du code qu'il juge.
16. Le détecteur compte la redondance après la factorisation. Une famille de chemins admise par erreur masquerait une régression.

## 7. Les angles morts à chercher

L'étude cherche au moins ces questions, et toute autre qu'elle trouve :

- Une prop de l'hôte peut-elle exposer une valeur que Figma rend différente selon le mode de variables ou selon un échange imbriqué, si bien qu'une valeur égale en JSON ne serait pas la même pose ?
- Un booléen posé `true` dans 89 renvois et absent du 90e (perte excusée) : valeur commune ou non ?
- Les `samples` (§2.10) citent-ils les valeurs posées, et une factorisation les rendrait-elle incohérents ?
- Les liaisons natives (`variants[].bindings` de l'entrée, `figmaPath`) dépendent-elles de la valeur posée ?
- L'empreinte d'un constat du moteur (`cleDUnConstatDuMoteur.ts`) ou une signature d'assemblage (`assemblageDesPieces.ts`, ligne 98) change-t-elle avec `values`, et un constat gardé par le designer (« Validé par le designer ») perdrait-il sa clé ?
- L'Exporter compare-t-il un contrat à sa version précédente (corps de la demande de fusion, diff) d'une façon qui ferait voir toute la factorisation comme un changement de design ?
- Le test « le moteur ne se teste sur aucun contrat commité » tient-il, si l'épreuve se fait sur les contrats du Playground ?
- Le gain en gzip, que reçoit réellement un agent ou une CI, est-il du même ordre que le gain en octets ?
- Une solution plus simple existe-t-elle hors du contrat : `ucm guide` donne déjà la vue résolue, et un agent ne lit peut-être jamais les 90 renvois (règle de 10.5) ?

## 8. Ce que l'étude rend

- Pour chaque solution de la section 4 et chaque solution nouvelle : les conditions de la section 3 qu'elle tient ou non, avec la preuve (ligne de code, test, mesure).
- Pour chaque risque de la section 6 : confirmé, écarté ou sans objet, avec la preuve.
- Les angles morts trouvés, avec leur cas concret.
- Une recommandation classée, et la forme exacte de la solution recommandée : champs, règle d'écriture, règle de lecture, point de restitution, version du contrat, lecteurs à changer, tests à écrire d'abord.
- Les questions que seul le mainteneur peut trancher, chacune avec une recommandation.

## 9. Décision du 19/12/2026

Le mainteneur juge la factorisation sur la précision du contrat, sa facilité de lecture et une optimisation intelligente, pas sur la compression, et délègue la décision. Après la critique de Codex ([CRITIQUE-FACTORISATION-CODEX.md](./CRITIQUE-FACTORISATION-CODEX.md)), la décision est S0 : aucune factorisation.

- La meilleure solution, S7, garde tous les faits sans en ajouter : elle ne gagne aucune précision.
- Elle ajoute un saut par renvoi, de `valuesRef` vers la table `pieceValues`, quand la forme 15.0 a choisi le renvoi complet pour qu'un lecteur ne recompose rien (D4).
- Le gain brut vaut 9 324 octets sur Button, 66 sur StressTest et 0 sur Icon, Alert et TileLink. Le gain gzip vaut 30 octets sur Button, et le banc grossit de 928 octets gzip.
- Elle coûterait un contrat 16.0, la migration des consommateurs avant l'Exporter, un déplieur public du kit et l'épreuve de 13 lecteurs.
- Les cinq reconstructions à froid de P22 (12.11, 12.20) n'ont montré aucune gêne due à cette répétition.

La question se rouvre quand un contrat réel porte des `values` répétées qui dépassent 20 % de sa taille brute et 20 000 octets, ou quand un agent consommateur montre une gêne due à elles. S7 est alors la forme de départ, avec ses tests (critique, section 7). D4 et D23 restent à P57, comme défauts de l'aide au développeur.

# Critique de la factorisation des valeurs posées

## 1. Verdict

Je recommande une table explicite de blocs `values` complets, avec un champ `valuesRef` exclusif de `values`.
Le prototype conserve chaque objet publié après restitution et gagne 9 324 octets sur Button.
Le gain gzip sur Button est de 30 octets.
La restitution doit appartenir au kit et précéder aussi la résolution, car `formeCanonique` ne sert actuellement que la validation.
La forme publiée et sa version restent soumises au mainteneur.

## 2. Faits vérifiés, faux ou incomplets

L'étude porte sur les cinq contrats 15.1 présents dans le Playground. Les scripts lisent ce dépôt voisin sans y écrire. Les mesures comparent des JSON minifiés en UTF-8 et gzip niveau 9.

| Fait du dossier | Verdict et preuve |
|---|---|
| Button a 108 variants | Faux. Le script `mesurer.mjs` compte 90 variantes de l'hôte et 108 renvois dans l'ensemble du contrat. Les variantes des pièces participent au second total. |
| 90 valeurs identiques et 18 absences | Confirmé pour les renvois de tout le contrat. Les 18 absences ne désignent pas 18 variantes supplémentaires de Button. |
| Le bloc pèse 109 octets | Confirmé. `verifier.ts` retrouve 90 occurrences et l'estimation de 8 968 octets de `packages/plugin-exporter/tests/aides/redondance.ts:47`. Le prototype S4 gagne réellement 8 969 octets, car la table rejoint la racine existante. |
| La factorisation économise environ 14 % | La table explicite du prototype gagne 15,07 % du JSON minifié courant. Le gain gzip est de 0,50 %. |
| Le défaut de l'hôte décrit la pose | Faux selon la règle actuelle. `packages/kit/src/lecteurs/variant-views.mjs:569` exclut les props portant `source`. |
| S5 ajoute un seul point de lecture | Incomplet. `packages/kit/src/lecteurs/validation-contrat.mjs:1411` déclare une fonction privée. `packages/kit/src/lecteurs/variant-views.mjs:556` lit directement le renvoi. |
| La génération et la parité lisent les défauts | Non confirmé par les modules cités. `packages/adapter-typescript/src/generation.mjs:14` sélectionne les enums. `packages/adapter-typescript/src/parite.mjs:473` compare les types, les valeurs et la consommation des props. |

| Le contrat Button pèse 62 730 octets | Confirmé sur le fichier. Le JSON minifié pèse 61 888 octets. Comparer les 8 968 octets estimés au fichier indenté mélange deux conventions de mesure. |
| Les cinq props portent `source` | Confirmé par `verification.json`, objet `button.props`. Les trois booléens ont `default: true`. Les deux échanges n'ont pas de défaut et portent chacun `preferredValuesOmitted: 3144`. |
| Les glyphes ne figurent que dans les renvois | Faux sur les chaînes du contrat. Chacun apparaît aussi dans `viewIcons.ic1`, `pieces.SizeWrapperButton.icons` et `samples.s2.composes`. Ces six présences sont relevées par `verifier.ts`. Elles ne remplacent pas la règle de lecture des valeurs posées de `packages/kit/src/lecteurs/variant-views.mjs:556`. |
| 55 candidats, dont 54 faits distincts | Le compte est confirmé, avec 52 candidats StressTest, 2 Alert et 1 Button. Leur classement en faits distincts ne suffit pas à prouver leur irréductibilité. Les feuilles complètes de renvois distincts peuvent aussi être partagées. S7 partage ainsi quatre blocs de `.Puce` dans StressTest. |
| La forme impose un renvoi complet | Confirmé par `docs/format/FORMAT.md:128`, `packages/kit/src/format/types.ts:1175` et le point 6 de `packages/kit/src/lecteurs/validation-contrat.mjs:2298`. La complétude concerne aussi les propriétés non exposées. |
| Le moteur pose toutes les valeurs disponibles | Confirmé par `packages/plugin-socle/src/composant/contract/proprietesDesPieces.ts:61`. Les propriétés exposées se lisent sur la copie intérieure avec l'identifiant joint. L'assemblage recopie les valeurs aux lignes 215 et 264 de `packages/plugin-socle/src/composant/contract/assemblageDesPieces.ts`. |
| Le défaut exposé vient de la pièce | Confirmé par la copie de la prop dans `packages/plugin-socle/src/composant/contract/propertySurface.ts:437`. Le retrait du défaut enum est à la ligne 75. |
| D4 et D23 exigent une correction du moteur | Non établi. D23 est conforme à la distinction actuelle entre défaut déclaré et pose. StressTest publie `avecPuce.default=true` et le renvoi `cellule.values.avecPuce=false`. D4 concerne une pose disponible, même sans défaut d'échange. Ces deux cas demandent d'abord une décision sur l'aide au consommateur. |
| Une factorisation retire nécessairement des faits du renvoi | Faux pour une référence explicite vers un bloc complet. La table partage le stockage, sans reprise partielle chez une variante. Elle demande néanmoins une nouvelle forme publiée. |
| Une future version serait 15.2 | Ce numéro ne convient pas à une rupture de lecture. `docs/notes/Recherches/Pièces internes/RECHERCHE-COMPACITE-DU-CONTRAT.md:351` exige une majeure pour ces prototypes. La 15.1 ajoute un compte facultatif, selon `docs/format/CHANGELOG-FORMAT.md:379`. |

Le détecteur courant rend des candidats sans bloquer (`packages/plugin-exporter/scripts/redondance.ts:1`). Après S7, il en rend encore 54. La case 10.7 de `docs/notes/Recherches/Pièces internes/PLAN-P22.md:418` reste donc ouverte.

## 3. Lecteurs ajoutés et corrections de la table

| Lecteur ou frontière | Preuve et effet |
|---|---|
| Contrastes | `packages/kit/src/lecteurs/diagnostic-contrastes.mjs:189` appelle le résolveur. Il doit recevoir les valeurs restituées. |
| Dépendances attendues pour la parité | `packages/kit/src/lecteurs/diagnostic-parite.mjs:47` résout chaque variante. Une mauvaise visibilité change les dépendances comptées. |
| Lecture directe d'une occurrence | `packages/kit/src/lecteurs/variant-views.mjs:523` exporte `resoudreOccurrence`. Restituer seulement dans `resoudreVueDuVariant` laisserait cette porte ouverte. |
| Façade d'une pièce | `packages/kit/src/lecteurs/variant-views.mjs:123` liste les catalogues partagés. Une nouvelle table racine doit rester accessible depuis `contratDeLaPiece`. |
| Réglages des liaisons natives | `packages/kit/src/lecteurs/variant-views.mjs:479` lit les valeurs résolues. Les liaisons sont jointes à la ligne 617. |
| Pertes d'état | `packages/kit/src/lecteurs/validation-contrat.mjs:2103` exporte `pertesDEtatAttendues`. `packages/plugin-socle/src/composant/contract/pertesDesPieces.ts:410` l'appelle avant publication. |
| Contrôle des API incomplètes | `packages/kit/src/lecteurs/validation-contrat.mjs:2313` n'excuse que les échanges absents, avec couverture partielle et perte au renvoi. Un booléen absent reste invalide. |
| Exports Node et navigateur | `packages/kit/src/lecteurs/index.mjs:42` et `packages/kit/src/lecteurs/navigateur.mjs:12` exposent les lecteurs. Leurs déclarations `.d.mts` doivent suivre toute nouvelle prise. |
| Comparaison entre exports | `packages/plugin-exporter/src/depot.ts:103` neutralise seulement `meta.exportedAt`. Une factorisation change la comparaison même si le dessin est identique. |
| État du code | `packages/kit/src/lecteurs/verdict-bilan.mjs:269` exige un écart restant pour annoncer le code en retard. Une modification du JSON seule ne suffit pas. |
| Guide d'implémentation | `packages/cli/src/guide.mjs:18` importe les lecteurs de vues et de validation, mais pas `resoudreVueDuVariant`. Il assemble des aides et des ancrages. Il ne rend pas les 90 occurrences résolues. |
| Types TypeScript | `packages/adapter-typescript/src/generation.mjs:34` et `packages/adapter-typescript/src/types-variants.mjs:64` produisent des déclarations. Ils ne produisent pas de corps de composant avec initialisation de `default`. |
| Caractéristiques | `packages/kit/src/lecteurs/caracteristiques.mjs:199` classe `PieceReference.values`. Le champ de référence et la table demanderaient aussi leur classement. |

La recherche a couvert `packages/*/src`, `packages/cli/aides`, `scripts/` et `docs/format/`. Les relevés sont dans `_local/p22/codex/14.1/lecteurs-rg.txt`, `tous-lecteurs.txt`, `default-lecteurs.txt` et `resolution-rg.txt`. Les modules en cours de modification dans `packages/kit/src/controles/`, `packages/plugin-architect/` et `packages/plugin-exporter/src/ui/` ne fondent aucun verdict de ce rapport.

## 4. Risques 1 à 16

« Confirmé » désigne un cas que l'implémentation doit traiter. Ce verdict ne signifie pas que S7 reproduit le défaut. Quatorze risques sont confirmés. Deux conséquences annoncées sont écartées.

| N° | Verdict | Preuve |
|---|---|---|
| 1 | Confirmé pour les omissions implicites | `packages/kit/src/lecteurs/validation-contrat.mjs:2313` excuse un échange absent sans identifier la propriété perdue. Une restitution depuis un défaut pourrait inventer cet échange. S7 conserve le bloc incomplet à l'identique. |
| 2 | Confirmé pour S1 | `packages/plugin-socle/src/composant/contract/propertySurface.ts:437` conserve le défaut déclaré. Remplacer `true` par la pose `false` de StressTest retire ce fait déclaré. |
| 3 | Confirmé pour S1 et S6 | `packages/kit/src/lecteurs/variant-views.mjs:568` distingue explicitement le composant préféré et le composant posé. L'absence de défaut des deux échanges de Button empêche de les confondre. |
| 4 | Confirmé | StressTest publie `pastille` dans 2 variantes sur 3. `cellule` et `cellule-2` n'existent que dans `success`. `button-a-exposer` est une dépendance `composes`, avec `source.component=Button`, pas une pièce à factoriser. |
| 5 | Confirmé | Les poses de `cellule` et `cellule-2` valent respectivement `false` et `true`. `verification.json` conserve les deux sources et leurs clés publiques distinctes. |
| 6 | Confirmé | StressTest contient les renvois de `.Puce` sous deux occurrences de `.Cellule` et dans les deux variantes de cette entrée. Le test `packages/kit/tests/resolution-pieces.test.mjs:135` exerce une source successive relative à chaque propriétaire. |
| 7 | Confirmé contre S1 | Les renvois `.Cellule` vers `.Puce` portent `avecIcone` et `glyph`. Aucune prop de `.Cellule` n'expose ce slot dans le contrat réel. Le prototype S1 ne peut pas les retirer. |
| 8 | Confirmé | `docs/format/FORMAT.md:128` garde le renvoi d'un calque masqué par prop. Exclure ce renvoi du consensus perdrait sa pose lors d'un réglage applicatif. La table de blocs ne filtre pas les occurrences masquées. |
| 9 | Confirmé | `packages/kit/src/lecteurs/variant-views.mjs:556` reprend toujours les valeurs du renvoi, après transfert des écarts. La restitution doit précéder ce chemin, y compris pour les renvois intérieurs d'une variante atteinte. |
| 10 | Confirmé | `packages/kit/src/lecteurs/donnees-du-sandbox.mjs:4` documente les trois API absentes. Le calcul des pertes passe par le kit depuis `packages/plugin-socle/src/composant/contract/pertesDesPieces.ts:410`. Un déplieur Node seul ne prouve pas ce chemin. |
| 11 | Confirmé, numéro corrigé | `verifier.ts` obtient `recent` pour 15.2 et 16.0 sur le lecteur courant. Les consommateurs doivent être mis à jour avant les exports factorisés. La rupture proposée relève de 16.0. |
| 12 | Confirmé | `packages/kit/src/lecteurs/version-contrat.mjs:21` fixe actuellement la borne à 14.0. Les contrats 15.1 complets et les futurs contrats factorisés doivent passer par des règles de lecture distinctes à l'entrée, puis une représentation commune. |
| 13 | Écarté comme conséquence automatique | `packages/kit/src/lecteurs/verdict-bilan.mjs:269` exige `restants.length > 0`. Avec une restitution équivalente et aucun écart préexistant, la seule factorisation ne classe pas le code en retard. Un écart préexistant peut changer de classement après une nouvelle date du contrat. |
| 14 | Écarté pour le générateur actuel | `packages/adapter-typescript/src/generation.mjs:34` génère des types. Il ne génère pas `avecPuce=true` dans un corps de composant. Un agent qui applique S6 pourrait changer le comportement, mais ce n'est pas une conséquence prouvée du générateur du dépôt. |
| 15 | Confirmé sur l'indépendance de l'oracle | `packages/plugin-exporter/tests/aides/banc.ts:28` compare plusieurs lois et le rendu attendu. `packages/kit/tests/banc/mutations.mjs:81` refuse une valeur manquante. Ces mutations doivent distinguer un bloc référencé valide d'une donnée réellement perdue. Le banc n'est pas le seul juge, car le validateur et le schéma contrôlent aussi la forme. |
| 16 | Confirmé | `packages/plugin-exporter/tests/aides/redondance.ts:116` construit un ensemble de familles admises. Une admission générale de `variants/[]/pieces/[]/values` cacherait les futures répétitions de cette famille. S7 retire le candidat de Button sans cette admission. |

## 5. Angles morts et cas concrets

| Cas | Constat et conséquence |
|---|---|
| Égalité JSON et modes | Les valeurs publiées sont des scalaires, selon `packages/kit/src/format/types.ts:1175`. Elles ne portent ni provenance ni mode. Deux poses égales en JSON peuvent donc cacher des origines Figma distinctes. Une table de blocs conserve exactement le niveau d'information actuel. Le banc possède la famille `modes-forces` dans `packages/plugin-socle/tests/generateur/pieces.ts:10`. Le rejeu runtime reste non prouvé. |
| 89 booléens présents, un absent | Le cas proposé par le dossier n'est pas une perte excusée. Le point 6 n'excuse pas les booléens absents. Pour un échange absent, conserver l'absence dans le bloc concerné et ne jamais lui attribuer le bloc des 89 autres. |
| Échantillons | `packages/plugin-socle/src/composant/contract/echantillonsDesPieces.ts:108` traite les textes, pas les valeurs BOOLEAN et INSTANCE_SWAP. Les échantillons de Button restent identiques après S7, comme tout l'objet restitué. Une factorisation des seuls renvois n'autorise pas à modifier `samples`. |
| Liaisons natives | `packages/kit/src/lecteurs/variant-views.mjs:484` applique les valeurs aux liaisons. Une restitution tardive peut changer la visibilité ou l'icône sans changer les coordonnées de la variante. Button fournit les trois booléens et les deux échanges de ce cas. |
| Clés gardées par le designer | `packages/plugin-socle/src/composant/contract/cleDUnConstatDuMoteur.ts:79` calcule sa clé avec le titre, les nœuds et les éléments. Il ne lit pas le renvoi publié. `packages/plugin-socle/src/composant/contract/assemblageDesPieces.ts:98` signe des définitions de catalogue. Placer la factorisation après ces calculs évite de les changer. La stabilité runtime d'Architect reste hors du périmètre lu. |
| Comparaison d'exports | `packages/plugin-exporter/src/depot.ts:103` enlève la date, sans déplier une table. Le premier réexport factorisé diffère donc du précédent. Présenter cette migration de format dans la demande de fusion reste une décision produit. |
| Mesures sur Playground | Les scripts locaux lisent les contrats réels comme mesures. Aucun test commité n'est ajouté. Le banc exporte ses propres dessins générés, conformément à `packages/plugin-exporter/invariants/tests-du-moteur.md:3`. |
| Coût de transport | Sur Button, S7 retire 9 324 octets bruts et 30 octets gzip. Sur StressTest, S7 retire 66 octets bruts et ajoute 9 octets gzip. Aucune mesure ne prouve que le consommateur reçoit effectivement du gzip niveau 9, ni combien de tokens son modèle consomme. |
| Lecture par un agent | Le guide assemble des aides selon `packages/cli/src/guide.mjs:1`. Il ne remplace pas le contrat par une vue résolue. Le nombre de sauts vers les catalogues augmente d'un pour chaque renvoi factorisé. Le bénéfice net sur un travail d'agent reste non mesuré. |
| Copie des blocs | Deux occurrences de Button partagent le même bloc encodé. Le déplieur doit rendre deux objets indépendants. Une mutation d'une occurrence après dépliage ne doit pas changer l'autre. Le prototype copie chaque bloc avec JSON. Le produit peut réutiliser `copieDeDonnees` du kit. |
| Valeur zéro et clés spéciales | Le premier indice de table vaut 0. Un test de vérité supprimerait cette référence. Une clé de prop `__proto__` doit rester une donnée. `packages/plugin-socle/src/composant/contract/proprietesDesPieces.ts:55` emploie déjà `Object.defineProperty` pour cette raison. |
| Table et empreintes | Une table globale peut partager un bloc entre deux propriétaires sans partager leur identité. Leurs `nodeId`, `slotPath`, `variant`, `view` et diagnostics restent sur chaque occurrence. L'ordre des clés des objets n'est pas un fait de Figma. L'ordre des tableaux reste un fait. |
| Fenêtre de lecture | Une majeure 16.0 ferait normalement monter la borne minimale vers 15.1, selon `packages/kit/invariants/versionnage.md:48`. Le dossier ne chiffre pas le coût de migration des consommateurs encore en 14.0 ou 15.0. |

## 6. Solutions et gains

Les mesures utilisent Node 22.23.2 et zlib 1.3.1-e00f703. Un gain positif indique des octets retirés. Une valeur négative indique un fichier plus gros. Les tailles incluent les tables et leurs références. Le prototype ne modifie pas le numéro de contrat.

| Contrat | Fichier actuel | JSON minifié | Gzip 9 |
|---|---:|---:|---:|
| Icon | 4 308 | 4 075 | 1 273 |
| Button | 62 730 | 61 888 | 6 027 |
| Alert | 12 002 | 11 620 | 2 457 |
| TileLink | 3 807 | 3 562 | 1 218 |
| StressTest | 71 313 | 70 665 | 8 266 |

Le prototype S1 remonte seulement les clés communes vers une prop exposée du propriétaire. S2 ajoute `posedValues: [{slotPath, values}]` chez chaque propriétaire et garde les écarts dans les renvois. Il ne filtre pas les groupes à une seule occurrence. S3 retire les valeurs égales au défaut de la pièce, sans inventer de défaut d'échange. S4 limite la table `$table` aux blocs `values` entiers et emploie `values: {$c: indice}`. S5 reprend exactement l'encodage S2, car il désigne un lieu de restitution, pas un encodage supplémentaire. S6 change les défauts des props exposées quand leurs poses présentes s'accordent, sans retirer les renvois. S7 emploie `pieceValues` et `valuesRef` pour ces mêmes blocs entiers. S4 et S7 ne gardent un groupe que si le JSON complet diminue.

| Solution | Icon brut / gzip | Button brut / gzip | Alert brut / gzip | TileLink brut / gzip | StressTest brut / gzip |
|---|---:|---:|---:|---:|---:|
| S0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| S1 | 0 / 0 | 10 653 / 48 | 0 / 0 | 0 / 0 | 54 / 8 |
| S2 | 0 / 0 | 10 540 / 38 | 0 / 0 | 0 / 0 | 15 / −8 |
| S3 | 0 / 0 | 4 140 / 12 | 0 / 0 | 0 / 0 | 95 / 17 |
| S4 | 0 / 0 | 8 969 / 30 | 0 / 0 | 0 / 0 | 55 / −13 |
| S5 avec S2 | 0 / 0 | 10 540 / 38 | 0 / 0 | 0 / 0 | 15 / −8 |
| S6 | 0 / 0 | −57 / −5 | 0 / 0 | 0 / 0 | −1 / −2 |
| S7 | 0 / 0 | 9 324 / 30 | 0 / 0 | 0 / 0 | 66 / −9 |

Le script du banc exporte 200 dessins générés, avec la graine 4242 et une pièce interne dans chaque tirage. Les 200 exports réussissent. Aucune cible de renvoi ne manque. Les 200 aller-retours S4 et S7 conservent les objets complets. Ces mesures n'exécutent pas l'oracle des 5 200 tirages.

| Solution | Gain brut cumulé du banc | Gain gzip cumulé du banc |
|---|---:|---:|
| S0 | 0 | 0 |
| S1 | 2 816 | 180 |
| S2 | −5 719 | −2 129 |
| S3 | 12 580 | 1 539 |
| S4 | 843 | −1 238 |
| S5 avec S2 | −5 719 | −2 129 |
| S6 | 0 | 0 |
| S7 | 1 149 | −928 |

Dans la table suivante, « oui » porte sur la règle proposée et ses preuves locales. « Partiel » désigne une vérification encore incomplète. Aucun « oui » ne remplace la validation d'une implémentation future. C1 conserve les faits. C2 garde le sens des absences. C3 conserve les résolutions. C4 limite les lecteurs modifiés. C5 mesure les gains. C6 permet le détecteur bloquant. C7 traite D4 et D23 ou les déclare hors champ.

| Solution | C1 | C2 | C3 | C4 | C5 | C6 | C7 | Objection et preuve |
|---|---|---|---|---|---|---|---|---|
| S0 | oui | oui | oui | oui | oui | non | oui, hors champ | Identité du contrat. L'admission de la famille Button contrevient à C6. |
| S1 | non | non | non en l'état | non | oui | partiel | non | La pose écrase le défaut déclaré. StressTest fournit `true` et `false` pour deux faits distincts. Aucune restitution ne retrouve le défaut effacé sans donnée supplémentaire. |
| S2 | partiel | non pour la clé publiée | non en l'état | partiel | oui | partiel | oui, hors champ | Une clé absente devient une reprise chez le propriétaire. Un consensus strict sur toutes les présences évite de remplir un échange perdu. Une variante à écarts plus permissive demanderait un masque de présence. Les contextes imbriqués doivent être séparés. |
| S3 | partiel | non | non en l'état | non | oui | non | oui, hors champ | Les échanges absents et les valeurs égales au défaut deviennent indiscernables. Les deux glyphes de Button restent répétés. |
| S4 | oui | oui avec référence explicite | partiel | partiel | oui | partiel | oui, hors champ | L'égalité profonde après dépliage couvre les données. Un `$c` générique introduit une grammaire de référence dans le dictionnaire des props. |
| S5 | dépend de la règle | dépend de la règle | partiel | non au seul validateur | oui avec S2 | dépend de la règle | dépend de la règle | `formeCanonique` privée ne sert ni la lecture directe d'occurrence ni les lecteurs externes. |
| S6 | non si le défaut déclaré disparaît | oui | non pour une nouvelle sémantique | non | oui | non | décision requise | Le générateur actuel ne produit pas de corps de composant. Le problème D23 n'est pas une erreur de pose dans le contrat. |
| S7 | oui | oui | partiel | partiel | oui | partiel | oui, hors champ | Les cinq objets réels et les 200 objets du banc se retrouvent exactement. Les 109 vues racines réelles sans réglage sont identiques. Les 5 200 tirages et les frontières publiques restent à éprouver. |

S7 ne remplit donc pas encore les sept conditions de livraison. Il remplit les conditions de conservation mieux que S1 à S3. Son gain brut dépasse S4 parce que `valuesRef` remplace aussi le nom du champ `values`. Le coût gzip du banc rend injustifiée une promesse générale de réduction du transport.

## 7. Forme exacte recommandée

La recommandation soumise au mainteneur est S7, avant S4. Je déconseille S1, S3 et S6 pour factoriser. S2 demande plus de règles de présence et de portée que le partage de blocs complets.

```json
{
  "pieceValues": [
    {"iconLeft": true, "iconRight": true, "label": true,
     "glyph": "arrow-left-long", "iconRightGlyph": "arrow-right-long"}
  ],
  "variants": [
    {"pieces": [{"valuesRef": 0}]}
  ]
}
```

Cet extrait montre seulement les champs nouveaux. Chaque renvoi conserve ses champs requis actuels.

`pieceValues` serait un tableau racine de dictionnaires complets de valeurs posées. `valuesRef` serait un entier supérieur ou égal à zéro, strictement inférieur à la longueur du tableau. Un renvoi porterait soit `values`, soit `valuesRef`, jamais les deux. L'absence des deux conserverait l'absence actuelle de valeurs, avec l'exception actuelle d'échange non nommé. Une clé absente d'un bloc référencé resterait absente après restitution. Le validateur appliquerait ensuite le point 6 à chaque usage dans l'API de sa pièce cible. Il ne déduirait jamais une valeur depuis `default`.

L'écrivain comparerait les blocs complets dans tous les renvois, y compris ceux des variantes de pièces et ceux des occurrences imbriquées. Il garderait les types et la présence de chaque clé. Il comparerait les clés dans un ordre stable, sans trier les tableaux du contrat. Le prototype utilise l'ordre JSON existant et peut donc manquer des partages entre objets dont les clés sont permutées. Cette limite affecte le gain, pas la conservation.

L'écrivain ne retiendrait un groupe qu'après comparaison du coût du JSON entier avec sa table et tous ses indices. Le parcours des variantes et des renvois fixerait l'ordre des indices. Aucun regroupement par maître ou par défaut de prop n'interviendrait. La table ne contiendrait ni référence intérieure, ni bloc vide, ni bloc inutilisé. La validation rejetterait les indices fractionnaires, négatifs, hors borne, les blocs de mauvais type et les doubles écritures.

La factorisation aurait lieu après l'assemblage, le calcul des pertes, le tri des valeurs préférées et les signatures des catalogues. Les pertes lisent encore les valeurs complètes dans `packages/plugin-socle/src/composant/contract/pertesDesPieces.ts:316`. Factoriser plus tôt ferait annoncer un échange absent à tort. La règle d'élision devrait protéger les entrées de table ou refuser les blocs vides avant de les indexer. L'élision actuelle conserve déjà le nombre 0, selon `packages/plugin-socle/src/composant/contract/elideNeutrals.ts:14`.

Le kit porterait un seul déplieur pur dans `packages/kit/src/lecteurs/`. Il copierait chaque bloc référencé vers `values` et retirerait la table et `valuesRef` de l'objet rendu. Il garderait la version publiée pour choisir la grammaire et produire les erreurs. Il réutiliserait `copieDeDonnees` et `possede` de `packages/kit/src/lecteurs/donnees-du-sandbox.mjs`. Il n'emploierait ni `structuredClone`, ni `Object.hasOwn`, ni `.at` dans le chemin sandbox.

Ce déplieur serait partagé par la validation, `resoudreVueDuVariant`, `resoudreOccurrence`, `pertesDEtatAttendues` et les façades de pièces. Une restauration au seul parseur JSON serait insuffisante, car plusieurs API publiques reçoivent directement un objet et une occurrence. Une occurrence passée séparément doit être restituée elle aussi. La validation de la forme encodée précéderait le dépliage. La validation sémantique actuelle suivrait le dépliage. Une référence invalide donnerait une erreur adressée sur le champ encodé, sans valeur de repli.

La recommandation de version est 16.0, avec lecture au moins de 15.1 et 16.0. Les types et le schéma publiés décriraient la forme encodée. Le kit pourrait garder une représentation interne distincte qui garantit `values` complet. `formeCanonique` pourrait employer le déplieur, mais son rôle actuel ne suffit pas à lui donner toute la responsabilité. Toute nouvelle prise publique, y compris son emplacement dans `@ucm-kit/core/modules` ou `@ucm-kit/core/lecteurs`, demande la décision du mainteneur.

Les lecteurs à adapter sont les portes du kit citées plus haut, leurs déclarations Node et navigateur, les caractéristiques et le schéma. L'assemblage et la publication du socle doivent appeler l'encodeur après les pertes. La CLI, l'adaptateur et les diagnostics doivent être éprouvés avec la forme encodée, même quand leur code continue d'appeler les mêmes portes du kit. L'aide `packages/cli/aides/composant.md` doit montrer la référence explicite avant de demander la valeur posée. Aucun changement de sens de `default` n'est requis.

| Test à écrire d'abord | Attendu |
|---|---|
| Bloc complet partagé entre 90 renvois fabriqués | L'objet restitué égale l'objet complet d'origine. Le détecteur ne trouve plus cette répétition de `values`. |
| Deux occurrences de même maître avec `false` et `true` | Chaque occurrence garde sa valeur. Un réglage de la première ne modifie pas la seconde. |
| Un échange absent avec perte, parmi 89 blocs complets | L'échange reste absent sur cette seule occurrence. Aucune valeur commune ne le remplit. |
| Un booléen absent avec la même perte | Le point 6 refuse le contrat, avant et après factorisation. |
| Indice 0, indice hors borne, fraction, double champ, table inutilisée | Zéro est lu. Les quatre formes invalides sont refusées à leur adresse encodée. |
| Pièce imbriquée exposée et non exposée, avec état atteint | Chaque source reste relative au propriétaire. Les valeurs suivent l'instance et les axes suivent la règle actuelle. |
| Occurrence masquée par prop, puis révélée | La valeur posée reste disponible et la vue résolue égale la vue d'origine. |
| Deux blocs contenant une clé spéciale, dont `__proto__` | Les clés restent propres à l'objet. Le dépliage ne modifie aucun prototype. |
| API d'occurrence appelée directement, sans validation préalable | La lecture rend les mêmes valeurs que la lecture depuis l'hôte. |
| Pertes, bindings et samples avant et après encodage | Les listes, adresses, clés et valeurs sont identiques après restitution. |
| Sandbox privé des trois API absentes | Le dépliage et les pertes d'état réussissent avec les mêmes résultats. |
| Banc complet et oracle indépendant | Les 5 200 tirages conservent les rendus pour les réglages et états exercés, sans écart non couvert. Les mutations refusent encore chaque perte réelle de valeur. |
| CLI et adaptateur sur fixtures temporaires complètes et factorisées | Les types, diagnostics et états de parité sont identiques. Un réexport seul n'invente pas de code en retard. |
| Compatibilité | Le lecteur courant refuse 16.0. Le futur lecteur accepte 15.1 et 16.0 selon leurs règles. |

L'ordre proposé de déploiement commence par les tests et les lecteurs du kit. Le mainteneur publie ensuite le kit, la CLI et l'adaptateur compatibles. Il met à jour les pins et les dépendances des consommateurs avant leur premier contrat 16.0. Il reconstruit ensuite le kit distribué et l'Exporter, puis autorise le premier réexport factorisé. Un consommateur qui conserve une ancienne CLI doit continuer à recevoir un export 15.1 ou différer son réexport. Le choix de maintenir deux écritures appartient au mainteneur.

La mise en blocage du détecteur reste un lot distinct. S7 élimine le candidat de Button sans admission de sa famille. Les 54 candidats restants demandent une politique qui distingue les identités de faits des copies évitables. La preuve actuelle ne permet pas de rendre le détecteur bloquant sans autre décision.

## 8. Questions au mainteneur

| Question | Recommandation |
|---|---|
| Accepter `pieceValues` et `valuesRef` comme nouvelle forme publiée ? | Retenir les blocs complets explicitement référencés. Conserver les valeurs différentes en clair quand leur partage augmente le JSON. |
| Viser la taille brute, le gzip ou le coût de lecture d'un agent ? | Viser d'abord la taille brute. Documenter les 30 octets gzip gagnés sur Button et le surcoût cumulé du banc. Ne pas annoncer de gain de tokens sans mesure. |
| Publier une 16.0 et fermer la lecture des 14.0 et 15.0 ? | Publier une majeure pour la rupture. Décider explicitement du calendrier des anciens consommateurs avant de déplacer la borne. |
| Exposer un déplieur public et sur quelle prise ? | Porter la restitution dans le kit. Préserver les API de résolution existantes. Décider la nouvelle prise avant de modifier `@ucm-kit/core/modules`. |
| D4 et D23 exigent-ils une nouvelle sémantique de `default` ? | Les déclarer hors du lot de factorisation. Montrer la pose et son accès dans l'aide. Garder séparés le défaut déclaré et la valeur de l'occurrence. |
| Comment fermer 10.7 avec 54 candidats restants ? | Éprouver une admission liée à la nature et à l'identité des faits. Refuser une admission générale de la famille des valeurs posées. |
| Comment présenter le premier réexport factorisé ? | Nommer la migration de format dans la demande de fusion. Garder la comparaison du contenu existante tant qu'une équivalence entre versions n'a pas été décidée. |
| Faut-il maintenir une écriture 15.1 pendant la migration ? | Mettre à jour les consommateurs avant l'Exporter. Prévoir une écriture transitoire seulement si ce calendrier ne couvre pas les consommateurs réels. |

Ces questions sont aussi dans `_local/p22/codex/QUESTIONS-14.1.txt`. L'absence de réponse conserve les recommandations comme propositions, sans décision de produit.

## 9. Doutes non prouvés et vérifications restantes

Le lot ne démontre pas l'équivalence d'une implémentation de production en 16.0. Le prototype prouve une égalité profonde sur cinq contrats et 200 exports générés. Cette égalité implique le même résultat pour un lecteur déterministe recevant l'objet restitué. Elle ne prouve pas que toutes les futures portes recevront cet objet. Les 109 résolutions réelles vérifiées couvrent les variantes racines sans réglage applicatif. Aucun oracle complet de 5 200 tirages n'a été exécuté dans ce lot.

La classification des 54 autres candidats ne démontre pas qu'ils sont incompressibles. Le détecteur trouve notamment des tokens, des sous-arbres et des props identiques sur des occurrences différentes. Leur identité distincte interdit de supprimer les occurrences, mais pas nécessairement de partager leur stockage. La mesure S7 de StressTest montre ce cas sur des valeurs inférieures au seuil de 64 octets du détecteur (`packages/plugin-exporter/tests/aides/redondance.ts:53`).

Les dates d'export et les numéros publiés sont des métadonnées des captures, pas une preuve de parité avec une version publiée précise. Les écritures voisines peuvent aussi changer pendant l'étude. Le changement courant de `validerVersion8` a été lu comme autorité du validateur. Aucun résultat de `packages/kit/src/controles/`, de `packages/plugin-architect/` ou de l'interface de l'Exporter ne fonde la recommandation.

Le moteur Figma réel, les échanges selon mode, le coût de lecture d'un agent et les clés gardées dans Architect n'ont pas été rejoués. Les scripts ne lancent aucun export Figma. Ils ne publient aucun paquet et n'écrivent dans aucun dépôt voisin.

Les scripts réutilisent `vueExacteDuVariant`, `resoudreVueDuVariant`, le détecteur courant, le générateur, son double et `exporterLeDocument`. Les encodeurs expérimentaux restent dans `_local/p22/codex/14.1/`. Ils ne constituent pas une seconde implémentation livrée. La copie JSON du prototype sert à isoler les occurrences dans la mesure. L'implémentation proposée doit importer l'aide existante du kit.

Les 37 tests de `packages/kit/tests/resolution-pieces.test.mjs` passent. La suite complète n'est pas exigée pour ce lot documentaire. `npm run agents:diff` a été exécuté. Sa liste couvre aussi les modifications des sessions voisines. Aucune vue n'a été régénérée, car l'interdit d'écriture du lot l'exclut. Le contrôle `node scripts/controle-style.mjs` déclare le rapport conforme. Son signal sans refus sur le mot « famille » concerne la famille de chemins du détecteur, nommée dans le rapport. Les vérifications de livraison de S7 restent celles de la section 7.

Les commandes de mesure à rejouer depuis la racine sont les suivantes.

```sh
node _local/p22/codex/14.1/mesurer.mjs
npx tsx _local/p22/codex/14.1/verifier.ts
npx tsx _local/p22/codex/14.1/banc.ts 200
```

Les résultats complets sont dans `_local/p22/codex/14.1/mesures.json`, `_local/p22/codex/14.1/verification.json` et `_local/p22/codex/14.1/banc.json`.

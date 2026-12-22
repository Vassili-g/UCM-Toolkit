# Vitesse d'Architect

L'analyse du Button dure 138,6 s dans UCM Architect, d'après le dernier rapport téléchargé. Une seule boucle du socle prend les trois quarts du calcul. Ce document porte les mesures et une solution proposée. Le [plan](./PLAN-VITESSE-D'ARCHITECT.md) commence par sa contre-expertise.

## Statut des affirmations

- Mesuré : relevé dans Figma, ou obtenu en rejouant la capture du rapport.
- Lu : constaté dans le code.
- À prouver : hypothèse que la contre-expertise confirme ou écarte.

## Les mesures

Mesuré dans Figma :

| Date | Durée du Button (90 variantes) | Source |
|---|---|---|
| 28 octobre | 5 s à froid, 2 s après prélecture | [lot 16](../UCM%20Architect/5%20Vitesse%20de%20l'analyse/lots/LOT-16.md) |
| 22 décembre, 13 h 08 | 105,1 s | rapport téléchargé, `analyse.dureeMs` |
| 22 décembre, 15 h 10 | 138,6 s | rapport téléchargé, `analyse.dureeMs` |

Le rapport donne seulement la durée totale. La capture qu'il contient permet de rejouer l'analyse sous Node.

Mesuré par le rejeu de la capture de 15 h 10, sous `node --jitless` (un interprète sans compilation à la volée, comme le sandbox de Figma) :

| | Code actuel | Avec la correction proposée |
|---|---|---|
| Durée totale | 33,6 s | 6,6 s |
| Étape `compaction.pertes` | 25,4 s | 0,3 s |
| Lectures de champs de nœuds | 11 408 483 | 314 360 |
| Constats rendus | 7 | les mêmes 7, au caractère près |

## La cause principale

Lu dans `packages/plugin-socle/src/composant/contract/pertesDesPieces.ts` : `pertesDesValeursPreferees` cherche si une valeur préférée d'un échange désigne une pièce interne. Pour chaque valeur, `pieceDeLaValeurPreferee` relit le composant principal de chaque instance de l'hôte et de ses pièces. L'échange d'icône du composant `Icon` déclare 3 144 valeurs préférées.

Mesuré : 11 095 512 des 11 408 483 lectures portent sur le champ `type` d'un component set. `componentOwner` (`composedComponents.ts`) lit ce champ sans passer par la mémoire de l'analyse. Dans Figma, chacune de ces lectures appelle l'API.

Lu dans l'historique :

- La boucle existe depuis le 1er décembre (f6f06b753). UCM Exporter la paie à chaque publication.
- Architect la paie depuis le 21 décembre (53eef620b, P57 2.4). `analyserLeComposant` assemble depuis ce jour le contrat complet quand `publier` vaut `false`, pour que les constats C97 à C103 annoncent les pertes des pièces.
- P48 avait mesuré 81 s dans l'étape compaction de l'Exporter pour un Button de 90 variantes (fd6330da0), sans trouver la fonction.

## Les causes secondaires

Mesuré sur le rejeu corrigé (6,6 s) :

1. Figma répète les 3 144 valeurs préférées dans `componentProperties` de chaque instance d'icône. 186 instances portent ainsi 220 Ko chacune, soit 41 Mo des 49 Mo de la capture. `proprietesPosees` (`renvoisDesPieces.ts`) prend 1,4 s à les lire. `extractSamples.ts` les relit hors de la mémoire. Aucun lecteur n'emploie ces valeurs sur une instance.
2. `memesDependances` (`porteeDAnalyse.ts`) prend 0,6 s. Elle compare le contenu de deux tables à chaque reprise d'un parcours déjà calculé.
3. Le contrôle du nommage prend 0,7 s, dont 0,5 s à redécouper les mêmes segments de noms (`frontieres`, `decouperSegment`).
4. 314 360 lectures portent sur 38 181 couples de nœud et de champ. La majorité relit `id`.
5. L'assemblage lit les échantillons des variantes (0,25 s) et élide le contrat (0,28 s). Architect n'emploie de cet assemblage que les pertes des pièces.

## La solution proposée

Le patch `_local/p61/correction-proposee.patch` s'applique sur f65e29575. Les 985 tests du socle passent avec lui. Il n'est pas dans le code. Il fait quatre changements :

1. Un index des pièces internes par clé de composant, construit une fois par contrat. La première pièce rencontrée garde son nom, comme aujourd'hui.
2. `componentOwner` lit le type du parent dans la mémoire de l'analyse.
3. `extractSamples.ts` lit `componentProperties` dans cette mémoire.
4. La mémoire garde `componentProperties` sans `preferredValues`.

Un test compare le nombre de parcours des composants posés pour 1 et pour 500 valeurs préférées. Il échoue sur le code actuel.

Quatre gains restent à étudier, sans prototype :

- garder le découpage d'un segment de nom pour les appels suivants ;
- reconnaître une table de dépendances identique sans comparer son contenu ;
- lire les pertes des pièces sans assembler les échantillons ni élider le contrat ;
- passer les contrôles du composant au Worker de l'écran, comme les contrôles du mode Tokens (P58 3.7, e4f770755).

Le rapport téléchargé doit aussi porter la durée de chaque étape. Cette mesure existe déjà (`mesurer: true`), et son absence a imposé un rejeu.

## Ce qui reste à prouver

- Le gain dans Figma. Si le rapport du rejeu tenait, l'analyse passerait de 138,6 s à 27 s. Si la boucle coûte les 81 s de P48, il resterait 57 s. Ces deux estimations dépassent les 14 s demandées.
- Le coût d'une lecture de `componentProperties` dans Figma. Le double du rejeu recopie la valeur en JavaScript. Figma la transmet par son API, à un coût inconnu.
- La croissance du reste. Le lot 16 mesurait 0,33 s de calcul sous Node en octobre. La capture d'octobre ne se rejoue plus sur le code actuel : le moteur s'arrête. La part due au code et la part due au fichier ne sont donc pas séparées.
- L'écart entre les moteurs. Le QuickJS du dépôt (`quickjs-emscripten` 0.15.0) rejoue l'analyse corrigée en 64 s. Le contrôle du nommage y prend 19,7 s et celui des oublis 8,9 s, contre moins de 1 s chacun sous `--jitless`. Il faut savoir lequel des deux moteurs ressemble à Figma avant de classer les gains.

## Rejouer les mesures

`_local/p61/` contient la capture, le patch, les sorties et les scripts. La capture porte des données d'un fichier Figma : elle ne se commite pas.

```sh
node _local/p61/bundle.cjs "$(pwd -W)" _local/p61/actuel.cjs
node --jitless _local/p61/actuel.cjs _local/p61/capture-button-2026-12-22.json _local/p61/actuel.json
node _local/p61/egal.cjs _local/p61/jl-avant.json _local/p61/actuel.json
node _local/p61/lectures.cjs _local/p61/actuel.cjs _local/p61/capture-button-2026-12-22.json
MAX=100 node _local/p61/qjs.cjs "$(pwd -W)" _local/p61/capture-button-2026-12-22.json _local/p61/qjs.json
```

`egal.cjs` compare le statut, les constats et les constats ignorés. Il ne compare pas le contrat que publie UCM Exporter.

## Questions au mainteneur

Aucune avant la contre-expertise.

# Vitesse d'Architect

L'analyse du Button dure 105 à 138,6 s dans UCM Architect, d'après deux rapports du 22 décembre. La liste des valeurs préférées du composant `Icon` prend la plus grande part de ce temps, par une boucle du code et par les réponses de Figma. La solution retenue ramène l'analyse à environ 10 s, durée estimée que la recette doit mesurer. Le [plan](./PLAN-VITESSE-D'ARCHITECT.md) porte les lots.

## Statut des affirmations

- Mesuré : relevé dans Figma, ou obtenu en rejouant la capture du rapport.
- Estimé : calculé depuis des mesures, sans relevé dans Figma.

## Les mesures dans Figma

| Date | Durée du Button (90 variantes) | Source |
|---|---|---|
| 28 octobre | 5 s à froid, 2 s après prélecture | [lot 16](../UCM%20Architect/5%20Vitesse%20de%20l'analyse/lots/LOT-16.md) |
| 22 décembre, 13 h 08 | 105,1 s | rapport téléchargé, `analyse.dureeMs` |
| 22 décembre, 15 h 10 | 138,6 s | rapport téléchargé, `analyse.dureeMs` |

## Où passe le temps

Le composant `Icon` déclare 3 144 valeurs préférées. Le contrat s'en sert pour nommer les composants recommandés et pour signaler une valeur qui désigne un composant interne. Elles ne lient pas le code ([FORMAT.md](../../../format/FORMAT.md)).

| Cause | Part des 138,6 s | Statut |
|---|---|---|
| `pertesDesValeursPreferees` reparcourt les composants posés pour chaque valeur préférée | environ 81 s | mesuré par P48 dans l'Exporter, sur un Button de 90 variantes |
| Figma joint la liste (220 Ko) à chaque lecture de `componentProperties` d'une icône, 371 fois par analyse | au plus 37 s | estimé, d'après l'heure des messages d'une capture |
| Le reste | environ 20 s | par différence |

La première description de P61 attribuait la boucle au coût de 11 millions de lectures du champ `type`. Le banc du 27 octobre mesure 0,4 µs pour `type`, donc 4 s en tout. Le temps de la boucle est du calcul : l'interprète du sandbox exécute 11 millions de tours.

La boucle existe depuis le 1er décembre (f6f06b753). Architect la paie depuis le 21 décembre (53eef620b, P57 2.4), car il assemble depuis ce jour le contrat complet pour annoncer les pertes des pièces.

## Le moteur de référence

`node --jitless` ressemble au sandbox de Figma, et le QuickJS du dépôt n'y ressemble pas. Le calage rejoue les contrôles du mode Tokens d'un rapport du 19 décembre, qui porte leurs durées dans Figma.

| Contrôle | Figma | `node --jitless` | QuickJS sous Node |
|---|---|---|---|
| Genres | 89 ms | 81 ms | 321 ms |
| Alias | 2 744 ms | 3 041 ms | 9 970 ms |
| Jeux | 1 746 ms | 1 442 ms | 6 624 ms |
| Paires | 66 ms | 97 ms | 223 ms |
| Styles | 2 908 ms | 3 145 ms | 10 792 ms |

Le rapport de `--jitless` à Figma va de 1 à 1,8 selon la charge de la machine. Une optimisation se classe donc sous `--jitless`.

## Les failles de la première solution

- Elle laissait 189 lectures de 220 Ko sur 371. Garder `componentProperties` en mémoire évite la seconde lecture d'une instance, et chaque instance reste lue une fois.
- La mémoire du champ `type` dans `componentOwner` ne gagnait rien, à 0,4 µs par lecture. Elle est retirée.
- L'index des pièces garde la première pièce rencontrée, comme la boucle. Un composant illisible ou sans clé ne nomme toujours aucune pièce.
- Aucun lecteur de `packages/*/src` ne prend `preferredValues` sur une instance.

## La solution retenue

1. Un index des pièces internes par clé remplace la boucle (`pertesDesPieces.ts`).
2. `proprietesDeLInstance.ts` déduit les propriétés d'une instance de son composant, sans la lire. La règle vaut pour un composant qui déclare des axes de variante et exactement un échange. Sur 13 186 instances relevées dans Figma, la déduction rend les mêmes noms, le même ordre, les mêmes types et les mêmes valeurs d'axe. Un booléen ou un texte change l'ordre que rend Figma, donc l'instance se lit alors comme avant.
3. La mémoire de l'analyse sert aussi les lectures qui la contournaient : `parent`, `constraints`, `rotation`, `effects`, `layoutGrids`, `children` et les propriétés sans champ.
4. La table qui arrête aux pièces se garde avec son relevé, et une table identique se reconnaît sans comparer son contenu (`exportableNodes.ts`, `porteeDAnalyse.ts`).
5. Le kit garde le découpage d'un segment et la comparaison de deux valeurs d'axe, 20 000 entrées au plus.
6. L'élision du contrat copie une valeur simple sans générateur.
7. Le rapport téléchargé porte la durée de chaque étape et le compte des lectures de `componentProperties`.

| Mesuré par le rejeu du Button | Avant | Après |
|---|---|---|
| Lectures de champs de nœuds | 11 408 483 | 296 434 |
| Lectures de plus de 20 Ko | 371 | 3 |
| Lectures répétées, au tarif du banc | non mesuré | 1 s |
| Toutes les lectures, au tarif du banc | 9,7 s | 3,7 s |

L'estimation de 10 s additionne 4 s de lectures et 3 à 6 s de calcul. Le plancher des lectures, un champ lu une seule fois, est de 2,5 s.

## La preuve d'égalité

Les constats, les messages et le contrat de l'Exporter sont identiques avant et après sur 18 captures, soit 54 sorties comparées par empreinte. Seule la date d'export est neutralisée. 11 captures vont jusqu'au contrat complet. Les 7 autres rendent la même erreur ou le même arrêt des deux côtés.

## Les gains écartés

- Passer les contrôles du composant au Worker de l'écran. Les contrôles prennent moins de 1,5 s sous `--jitless`, et le transfert du relevé en reprend une part. À rouvrir si le rapport de la recette montre plus de 3 s dans les contrôles.
- Passer le moteur entier au Worker. Il lit Figma tout au long du calcul, et un Worker n'a pas accès à Figma.
- Lire les pertes des pièces sans assembler le contrat. L'assemblage restant prend environ 0,5 s, et une seconde voie de calcul pourrait diverger de l'Exporter.
- Ne plus publier les valeurs préférées. Le gain serait de moins de 0,5 s, et le contrat perdrait un champ.

## Rejouer les mesures

`_local/p61/` contient la capture, la première solution, les sorties et les scripts. La capture porte des données d'un fichier Figma : elle ne se commite pas.

```sh
node _local/p61/bundle.cjs "$(pwd -W)" _local/p61/actuel.cjs
node --jitless _local/p61/actuel.cjs _local/p61/capture-button-2026-12-22.json _local/p61/actuel.json
node _local/p61/egal.cjs _local/p61/jl-avant.json _local/p61/actuel.json
```

`oracle.sh` compare les constats, les messages et le contrat de deux versions sur toutes les captures locales. `natives.cjs` liste les lectures répétées par fonction, `gros.cjs` les lectures de plus de 20 Ko.

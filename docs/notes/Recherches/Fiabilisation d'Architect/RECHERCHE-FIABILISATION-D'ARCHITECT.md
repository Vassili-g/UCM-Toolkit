# Fiabilisation d'Architect

Cette recherche suit la piste P36. Elle relève les constats d'UCM Architect sur un composant réel, `StressTest` du fichier « UCM Tests - Composants », et classe chacun : juste, faux, ou juste mais mal dit. Les rapports viennent du mainteneur et restent dans `_local/p22/rapports-bibliotheque/`. Le dernier a été pris après l'application des corrections C86.

## 1. Les constats du rapport

| Code | Nombre | Ce qu'il dit | Verdict |
|---|---|---|---|
| C20 | 73 | un token du composant vise une couche que son rôle n'admet pas | juste, mais répété |
| C32 | 66 | le nom d'un token ne se lit pas | juste, mais mal dit |
| C86 | 25 | une variable vient d'une library qui n'est plus activée, sans candidat unique | juste |
| C19 | 24 | un layer est lié à un token d'un autre composant | faux |
| C59 | 20 | un texte lié à un foreground de surface n'a aucune surface dessous | faux |
| C24 | 4 | un layer lie un token d'un autre rôle que celui qu'il attend | à trancher |
| C49 | 5 | contraste ou taille de texte | juste |

## 2. Les constats faux

### C19 sur les layers d'une dépendance

Les 24 constats visent des instances de `TileLink` (20) et de `Button` (4) posées dans `StressTest`. Leurs layers sont liés aux tokens de `TileLink` et de `Button`. Une dépendance posée garde ses propres tokens : FORMAT.md, « Composition et dépendances », dit que le contrat cite la dépendance sans recopier son contenu. C19 doit donc ignorer un layer posé dans l'instance d'une dépendance quand le token appartient à cette dépendance. Aucun des 24 constats ne porte de surcharge : les liaisons viennent du maître de la dépendance.

Hypothèse à vérifier : C19 compare le préfixe du token au nom du composant analysé sans regarder dans quelle instance le layer est posé.

### C59 sur un vecteur d'une dépendance

Les 20 constats visent un layer `Vector`, l'icône de chaque `TileLink`, lié à `TileLink/Color/Info/Default/foreground`. Deux défauts se cumulent. C59 parle d'un texte alors que le layer est un vecteur. La surface que cherche la règle appartient au maître de `TileLink`, que la règle ne regarde pas.

Hypothèse à vérifier : C59 accepte tout layer dont le remplissage vise un foreground, et cherche la surface dans l'arbre du composant analysé seulement.

## 3. Les constats justes mais mal dits

### C20, une ligne par usage

Les 73 constats portent sur 21 tokens distincts de `StressTest`, qui visent `Primitives` ou `Components` au lieu de `theme`, `layout` ou `typography`. La correction porte sur le token, pas sur chaque layer qui l'emploie. Un constat par token suffit, avec le nombre de layers concernés.

### C32, nom que le kit ne sait pas lire

La variable `StressTest/Info/Divider/Size/height` appartient à la collection `Components`. Le groupe `Size` rassemble des variables de taille. Le maître déclare `Info` comme valeur de `Variant`. Le mainteneur conserve ce rangement. Voir le [bilan P36](./BILAN-P36.md) pour le résultat du rejeu.

### C49 et C50, cause du contraste non mesuré

Le libellé « mode illisible » couvrait plusieurs causes. Le rejeu identifie deux variables inaccessibles. Une seule a un C86 portant la même clé. Les contours qui restent sans fond opaque demandent une vérification dans Figma.

## 4. Le constat à trancher

C24 attend le rôle `divider` pour un layer nommé `Divider`, lié à `StressTest/Info/Divider/Color/background`. Le kit déduit le rôle attendu du nom du layer. La question est de savoir si un layer `Divider` peut prendre un token de rôle `background`.

## 5. Démarche proposée

1. Rejouer chaque rapport par `npm run recette:architect -- <capture> --detail`, et écrire un fichier d'attentes pour `StressTest`, comme ceux de `_local/recettes/`.
2. Pour chaque constat faux, un test qui échoue sur un double aux noms inventés, puis la correction de la règle dans le kit.
3. Pour chaque constat mal dit, le texte écrit selon `.agents/skills/rediger-diagnostics-ucm/SKILL.md`, validé par le mainteneur.
4. Rejouer les bancs de stress d'Architect, dont les attentes changent avec les règles.

## Décisions du mainteneur

1. Un calque Divider attend un token de rôle divider.
2. La bibliothèque V2 conserve le rangement de ses variables par variant, groupe et famille.

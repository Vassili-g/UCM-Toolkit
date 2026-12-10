# Vitesse de l'Exporter

Après P23, l'Exporter fige Figma. Ce document recense, pour chaque déclencheur, ce que le sandbox recalcule, et donne les mesures faites hors de Figma. Le plan est dans [PLAN-VITESSE-DE-L'EXPORTER.md](./PLAN-VITESSE-DE-L'EXPORTER.md).

## 1. Mode Composant

### Ce que chaque déclencheur lance

| Déclencheur | Travail du sandbox | Origine |
|---|---|---|
| Au repos, toutes les 1,5 s, tant qu'un composant est affiché | `exportAsync({ format: 'JSON_REST_V1' })` du component set entier, puis de chaque maître local de ses pièces (`signatureDuDessin`) | P34 7.1, commits f18d74a6 et 2e746955 |
| Sélection d'un autre composant, après 200 ms | une analyse complète (ligne suivante) | P23 4.1, commit 81f0f58e |
| Retouche vue par `nodechange`, après 800 ms | une analyse complète | P34 7.1, commit c7078699 |
| Analyse complète | parcours de l'arbre avec `getMainComponentAsync` sur chaque instance (`maitresLocauxDe`), export JSON du jeu et des maîtres, `afficherLeSujet` (lecture des règles), moteur, `afficherLeSujet` une seconde fois, parcours des identifiants, projection du sceau propriété par propriété (`jugerLeSceau`, fichier `ucm` seulement), lecture du dépôt | `code.ts`, `analyserComposant` et `analyser` |
| Publier ou Télécharger | une nouvelle projection du sceau (`refusDuSceau`) | P34 6.4 |

### Constats

- **Le minuteur de 1,5 s est la cause probable des gels au repos.** L'export JSON_REST_V1 d'un jeu de 90 variantes se sérialise sur le fil principal de Figma, et il repart sans fin tant que le composant reste affiché, même quand le designer travaille ailleurs. Il remplace un `nodechange` que Figma n'a pas envoyé pendant la recette 6.7.
- Une analyse lit les règles d'usage trois fois. `extractRules` parcourt toute la page (`findAllWithCriteria` sur les textes, puis sur les instances et les composants). `afficherLeSujet` l'appelle avant le moteur et après lui, hors de la mémoire `inventaires` du moteur, qui fait sa propre lecture.
- La projection du sceau refait à Publier la lecture de toutes les variantes, alors que la signature de l'analyse suffit à savoir si le dessin a changé.
- La sélection d'un composant lance son analyse après 200 ms. Revenir sur un composant déjà analysé et inchangé relance tout le moteur.

Ces coûts ne se mesurent que dans Figma. La trace `[ucm:mesure]` de la console donne la durée de chaque étape d'une analyse ; aucune trace ne couvre la relecture au repos.

## 2. Mode Tokens

### Ce que chaque déclencheur lance

| Déclencheur | Travail du sandbox |
|---|---|
| Ouverture du mode, Actualiser | lecture des variables et du dépôt, relevé des collections, `vueDuChoix`, construction du contenu |
| Case cochée | `vueDuChoix` tout de suite ; 400 ms après le dernier clic, `construireLeContenu` (export filtré, jugement du dépôt, aplati, changements) |
| Publier ou Télécharger | lecture neuve des variables, puis `verifierLExport` : export filtré, export complet de référence, garde |

### Mesures hors de Figma

Fichier inventé de `tests/aides/fichierDeTaille.ts`, Node 24, moyenne de trois passages après le premier :

| Étape | 300 variables | 1 500 variables |
|---|---|---|
| `releverLesCollections` | 14 ms | 42 ms |
| `vueDuChoix` | 12 ms | 42 ms |
| `construireLeContenu`, à chaque case cochée | 113 ms | 520 ms |
| `verifierLExport`, à Publier | 300 ms | 1 490 ms |

Le profil CPU de six constructions à 1 500 variables donne 3,26 s, dont 2,70 s dans `modesPerdus` :

| Poste dans `modesPerdus` | Temps | Dépend du choix |
|---|---|---|
| construction de l'export complet (`construireSansLesPertes(lecture, undefined, false, true)`) | 676 ms | non |
| lectures récursives `lire` des deux documents, avec une mémoire neuve à chaque appel et une clé `JSON.stringify(contexte)` par lecture | 1 390 ms | moitié |
| tables `documents` des deux documents | 299 ms | moitié |
| comparaisons `canonique` | 161 ms | oui |

### Constats

- **L'export complet ne dépend que de la lecture des variables.** `modesPerdus` le reconstruit, le relit et le réindexe à chaque case cochée. Gardé par lecture, il sort de chaque clic, avec sa table et la mémoire de ses lectures.
- `verifierLExport` construit deux exports, et chacun relance `modesPerdus`, donc deux exports complets de plus. Avec la mémoire par lecture, l'export complet ne se construit qu'une fois par vérification.
- La clé de mémoire `JSON.stringify(contexte)` et la copie `new Set(vus)` à chaque lecture coûtent sur chaque feuille et chaque contexte.
- Le sandbox de Figma exécute le code dans QuickJS. Architect y a mesuré un calcul environ dix fois plus lent que sous Node ([MESURE-DES-FAILLES.md, G5.2](../UCM%20Architect/8%20Fiabilisation/MESURE-DES-FAILLES.md)). Les 520 ms d'une case cochée valent donc de l'ordre de 5 s dans Figma, et les 1,5 s de Publier de l'ordre de 15 s.
- Le même relevé d'Architect montre l'effet d'un Worker de l'interface : le calcul des noms passe de 13,5 s à 0,4 s, transfert compris. Le client du Worker est `packages/plugin-architect/src/ui/nomenclature/calculDesNoms.ts`.
- Le banc de Node lit des objets simples. Dans Figma, chaque lecture de `valuesByMode` ou de `modes` passe par l'hôte ; le banc ne mesure pas ce coût.

## 3. Décisions

- D1. La relecture du dessin quitte le minuteur. Le sandbox compare la signature quand le designer revient sur le plugin (`mouseenter` ou `focus` de la fenêtre), quand il resélectionne le composant affiché, et avant Publier ou Télécharger. Une signature changée relance l'analyse sans délai ; à Publier, elle refuse l'envoi et relance l'analyse. Au repos, le sandbox n'appelle plus Figma. L'écoute `nodechange` reste. D1 est suspendue : P34 a besoin de dire en direct si le composant affiché reste valide, ce que la relecture au retour sur le plugin ne fait pas. La case 0.3 du plan cherche une autre voie.
- D2. Une analyse lit les règles d'usage une fois : `afficherLeSujet` et le moteur partagent les `inventaires` de l'analyse.
- D3. Publier et Télécharger reprennent le verdict du sceau de l'analyse quand la signature n'a pas changé.
- D4. Le mode Tokens garde l'export complet, sa table et la mémoire de ses lectures par objet `LectureDesVariables`. Une lecture neuve (Actualiser, Publier) repart de zéro.
- D5. Les tests comptent les appels (exports JSON, constructions complètes, lectures de règles), pas des durées. La console écrit `[ucm:mesure-tokens]` avec la durée de chaque construction, pour la recette.

## Questions au mainteneur

| Question | Choix retenu en attendant |
|---|---|
| Q1. Une retouche faite pendant que le designer reste sur le canevas n'est vue qu'à son retour sur le plugin. Le pied peut donc dire « prêt » sur un dessin modifié tant que le plugin n'a pas été survolé. Est-ce acceptable ? | Oui : Publier relit la signature et refuse un dessin changé. |
| Q2. Revenir sur un composant déjà analysé et inchangé pourrait réafficher son résultat sans relancer le moteur (mémoire des cinq derniers, par signature). Le faire après la recette du lot 2 ? | Décidé après la mesure de la recette. |

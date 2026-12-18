# Plan de P55 : noms libres des tokens

En structure UCM, un nom de token de composant est valide dès que son dernier segment est un rôle, et les contrôles lisent chaque valeur de variante du nom, à n'importe quelle place. La recherche [RECHERCHE-NOMS-LIBRES-DES-TOKENS.md](./RECHERCHE-NOMS-LIBRES-DES-TOKENS.md) donne le relevé des lecteurs et les décisions D1 à D6.

## Règle du plan

Chaque case cochée porte le hash de son commit. La lecture d'un nom hors grammaire est celle de la structure libre de P46 (`segmentDeValeurLibre`, `valeursLibres`, `motsLibres`), appelée par les deux structures : aucun second chemin. La structure libre ne change pas : ses tests passent sans modification. Les tests utilisent les noms de StressTest et des formes inventées. Le kit prend la version 0.21.40 au premier commit, après le 0.21.39 de P46, et se publie à la fin du plan de P46.

## Interface entre le kit et Architect

Les lots 3.2 et 4.1 s'écrivent en parallèle sur cette interface.

- Constat : C32, type `verifier`, famille de constats `tokens`, `faits.motif` vaut `mot-inconnu`, `faits.mot` porte le mot tel qu'écrit, `faits.token` le premier token qui le porte, `faits.tokens` leur nombre. Identifiant `C32:mot-inconnu:<forme reconnue du mot>`.
- Question : `constat.question.id` égale l'identifiant du constat. Un candidat par valeur proposée, `{ nom: '<Propriété> = <valeur>', cle: '<propriété>\u0000<valeur>' }`, où `<propriété>` vaut `<nom du jeu de la pièce>/<propriété>` pour une pièce (`.Cellule/Selected`). Le dernier candidat est `{ nom: 'Aucune valeur', cle: '' }`. Pour un mot égal au nom d'une propriété, le candidat de sa valeur `true` porte `recommande: true` et la carte le coche d'avance (Q3). L'ordre des candidats suit Q2 : la pièce que le nom désigne, puis l'hôte.
- Correction de la réponse : `sorte: 'mot-de-variante'`, `cible: { layer: <id du jeu>, champ: 'mots' }`, `avant: <mot>`, `apres: { nom: <nom du candidat>, cle: <clé du candidat> }`.
- Mémoire : le choix du composant d'Architect garde `mots[<propriété>][<valeur>] = <mot>` pour une valeur, et ajoute le mot à `decoratifs` pour « Aucune valeur ». Le catalogue du kit reçoit `motsDesVariants` et `motsDecoratifs?: readonly string[]` dans les deux structures.

## Étape 1. Cadrage

- [x] 1.1 (1663574f) Recherche complétée (questions 1 à 5) et décisions D1 à D6 validées par le mainteneur.
  - Fichiers : `RECHERCHE-NOMS-LIBRES-DES-TOKENS.md`, ce plan, `pistes.json`. Agent : la conversation principale.

## Étape 2. Maquette

- [x] 2.1 (6c1f78e7) Maquette de la question d'un mot inconnu, faite sur la carte de question de la galerie sombre d'Architect, avec ses textes et un tableau de questions.
  - Fichiers : `Maquettes/` de ce dossier. Dépend de : 1.1. Agent : la conversation principale.
- [x] 2.2 (22923d3f) Validation de la maquette par le mainteneur : Q1 à Q5 retenues en A.
  - Dépend de : 2.1. Agent : le mainteneur.

## Étape 3. Le kit

- [x] 3.1 (96e4d31b) Lecture par token. `calculerLesTokensParEtapes` donne `valeursLibres` et `motsLibres` à un token que la grammaire ne lit pas et dont le dernier segment est un rôle (D1), par une fonction extraite de `tokensLibresParEtapes`. `valeurDuTokenGroupe` disparaît. Chaque lecteur du tableau de la recherche choisit sa branche par token ; C7 compte les valeurs des tokens lus librement. C32 `nom-illisible` vise seulement un dernier segment qui n'est pas un rôle (D6). Critère : `StressTest/Info/Cellule/Color/Selected/background` ne reçoit plus C32, et un token `…/Info/…/background` relié dans une variante `Variant=Warning` reçoit C15.
  - Fichiers : `packages/kit/src/controles/nommage.ts`, `mapping.ts`, `corrections.ts`, `propagation.ts`, `oublis.ts`, `typographie.ts`, tests du kit. Dépend de : 1.1. Agent : `implementeur-exigeant`.
- [x] 3.2 (9463befb, kit 0.21.43) Pièces et mots inconnus. Un segment qui nomme une pièce de l'hôte ouvre la lecture des valeurs de cette pièce dans les segments suivants, jugées sur `instanceDe.valeurs` de l'instance de la pièce (D2). Un mot inconnu donne le constat et la question de l'interface (D3 à D5) ; un mot de `motsDecoratifs` n'est ni demandé ni contrôlé ; un mot de `motsDesVariants` vaut sa valeur. Le kit ajoute la sorte `mot-de-variante` et ses textes. Critère : `…/Color/Selected/background` relié sur une `.Cellule` à `Selected=false` reçoit C15 une fois `Selected` déclaré pour `true` ; `nominatif` donne une seule question, et « Aucune valeur » le retire des contrôles. Rejeu du rapport StressTest de 17:12 : 2 questions (`Selected`, `Unselected`) ; le mot écrit juste avant `Color` ou `Size` nomme un élément et n'en reçoit pas (D3).
  - Fichiers : les mêmes que 3.1, `catalogue.ts`, `constat.ts`, `textesDesConstats.ts`, `phrasesDesConstats.ts`. Dépend de : 3.1, 2.2 pour les textes. Agent : `implementeur-exigeant`.

## Étape 4. Architect

- [x] 4.1 (6e5a529a) Réponse et mémoire. `sandbox/questions.ts` fait de la réponse la correction `mot-de-variante` ; Appliquer l'écrit dans le choix du composant (`mots`, `decoratifs`) et périme l'analyse. `catalogueDeFigma` passe les mots et les mots décoratifs dans les deux structures. La carte de correction montre le mot et sa valeur. Les hunks de `ecriture/configuration.ts` se commitent seuls : P46 5.7-D écrit dans le même fichier.
  - Fichiers : `packages/plugin-architect/src/sandbox/questions.ts`, `sandbox/analyse.ts`, `sandbox/corrections.ts`, `ecriture/configuration.ts` (`lireLesChoixDesComposants`, `rangerLeChoixDuComposant` et leur type), `messages/corrections.ts`, `ui/questions/`, `ui/corrections/carte.ts`, tests d'Architect. Dépend de : 2.2 ; s'écrit en parallèle de 3.2 sur l'interface. Agent : `implementeur-exigeant`.

- [x] 4.2 (6e5a529a, Codex) Changer un mot retenu. L’onglet Composants de la Configuration montre aussi en structure UCM la section « Variantes de {nom} » (P46, 5.7-B) : les mots retenus et les mots de description, chacun avec Retirer ce choix. Un mot retiré redevient inconnu ; seule la question en ajoute un.
  - Fichiers : `packages/plugin-architect/src/sandbox/configuration.ts`, `messages/configuration.ts`, `ui/nomenclature/configuration.ts`. Dépend de : 4.1 et du commit de P46 5.7-D, qui écrit dans ces fichiers. Agent : `implementeur`.

## Étape 5. Vérification et recette

- [x] 5.1 (18 décembre ; vues régénérées par 012a4c42 de P46 : 3682 tests d’Architect, typecheck et build verts ; rejeu de la capture du 17 décembre à 17 h 12 : 2 C32 avant les réponses, aucun après, les 30 autres constats inchangés) Relecture des diffs, rejeu de la capture StressTest renommée, `npm test`, `npm run typecheck`, `npm run build`, `npm run vues`, `npm run build:plugin -- architect`.
  - Dépend de : 3.2, 4.1. Agent : la conversation principale, `verificateur`.
- [x] 5.2 (rapport du 18 décembre à 10 h 42 : aucun C32, 7 constats ; la configuration garde `.Cellule/Selected` : `false` → `Unselected`, `true` → `Selected`) Recette : StressTest corrigé dans Figma, nouveau rapport d'Architect sans C32 sur les deux tokens `Selected` et `Unselected`.
  - Dépend de : 5.1. Agent : le mainteneur.
- [ ] 5.3 Archivage du sujet (skill `archiver-un-sujet`).
  - Dépend de : 5.2. Agent : la conversation principale.

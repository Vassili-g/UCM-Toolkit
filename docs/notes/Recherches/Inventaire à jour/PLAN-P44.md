# Plan de P44 : inventaire à jour

Ce plan suit la piste P44 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la [recherche](./RECHERCHE-INVENTAIRE-A-JOUR.md). Chaque case cochée porte le hash de son commit. Les repères E1.01 à E9.04 renvoient aux tableaux « Écarts de la page, par section » de la recherche.

## Règle du plan

- La page reste générée : `npm run vues` l'écrit, jamais une main. Un fait que le code porte se lit dans le code par `docs/inventaire/releves.ts` ; seul le texte d'explication reste dans `docs/inventaire/gabarit.html`.
- Un lot de texte suit l'ordre des sections du gabarit et ne touche que les lignes de ses repères. Codex rédige, la conversation principale relit le diff contre la livraison citée par chaque repère.
- Les lignes qui décrivent un travail encore ouvert de P23 se corrigent à la fermeture de P23, par la case que 4.2 ajoute à son plan. P22 a déjà sa case 11.7.
- D'autres sessions régénèrent la page. Chaque lot commite par chemins explicites (`git commit -- <chemins>`) et lance `npm run vues` juste avant son commit.
- Aucun texte de ce plan ne s'adresse au designer : la skill `rediger-diagnostics-ucm` ne s'applique pas. Le style du bloc « Écrire » d'`AGENTS.md` s'applique, contrôlé par `node scripts/controle-style.mjs docs/inventaire/gabarit.html`.

## Étape 0. Décisions

- [x] 0.1 (mainteneur, 2606aab4) Réponses aux questions Q1 à Q4 de la recherche, consignées dans sa section « Décisions du mainteneur ».

## Étape 1. Panneau des variables

- [x] 1.1 (7675cf28) Valeurs de la référence du kit dans le panneau. Agent : Codex. Dépend de : 0.1 (Q1).
  - Objectif : `referencePourLePanneau` (`docs/inventaire/releves.ts`) rend aussi les entrées de `ECHELLES_DE_REFERENCE` avec leur valeur résolue, les variables de `variablesAttendues('brands')` et `variablesAttendues('utility')`, et les cibles de `CIBLES_DE_L_ELEVATION`, qui remplacent le calcul propre au panneau. `docs/inventaire/page.js` affiche, dans `primitives`, chaque dimension et chaque réglage de police avec sa valeur ; dans `layout` et `typography`, chaque variable, l'alias qu'elle vise et sa valeur. Les phrases « Le kit ne définit aucune valeur de référence » et les lignes « aucune valeur » disparaissent. Le texte d'introduction du panneau (`gabarit.html`, section 4) dit que les couleurs viennent des palettes de démonstration et le reste de la référence du kit. `docs/inventaire/couverture.ts` retire l'exclusion de `CIBLES_DE_L_ELEVATION`, `ECHELLES_DE_REFERENCE` et `variablesAttendues`.
  - Tests, dans `tests/inventaire.test.ts` : (1) chaque entrée de `ECHELLES_DE_REFERENCE` figure dans les données du panneau avec sa valeur ; (2) la page ne contient plus « aucune valeur de référence » ; (3) une variable de `brands` et une de `utility` tirées de `variablesAttendues` figurent dans le panneau.
  - Fin : `npx tsx --test tests/inventaire.test.ts`, `npm run vues`, `npm run typecheck`.

## Étape 2. Garde des sections

- [x] 2.1 (9c998447) Sections du gabarit à relire. Agent : `implementeur`. Dépend de : 0.1 (Q4).
  - Objectif : `docs/inventaire/sources.json` reçoit une clé `sections`, qui donne à chaque identifiant de section du gabarit (`concept`, `outils`, `chaine`, `architecture`, `contrat`, `controles`, `suite`, `developpeurs`, `annexes`) les motifs des fichiers qu'elle décrit. `diff()` de `scripts/agents-contexte.mjs` rend une liste « Sections de l'inventaire à relire » pour les fichiers changés.
  - Tests : un fichier de `packages/kit/src/format/` changé nomme la section `contrat` ; un fichier hors de tout motif n'en nomme aucune ; un identifiant de section absent du gabarit est refusé.
  - Fin : `npx tsx --test tests/domiciles.test.ts tests/inventaire.test.ts`, `npm run agents:diff`.
- [x] 2.2 (dd624f03) Relecture à l'archivage. Agent : conversation principale, avec la skill `rediger-pour-agents`. Dépend de : 2.1.
  - Objectif : avant l'archivage, la skill `archiver-un-sujet` fait lancer `npm run agents:diff` sur les fichiers des commits de la piste, relire les sections qu'il nomme et corriger leur texte dans un commit à part.

## Étape 3. Textes, section par section

Chaque lot : Codex corrige les lignes de ses repères dans `docs/inventaire/gabarit.html`, puis `npm run vues` et `node scripts/controle-style.mjs docs/inventaire/gabarit.html`.

- [x] 3.1 (5ec13ba1) Sections 1 et 2 : E1.01, E1.02, E2.01, E2.02, E2.03, E2.05, E2.07, E2.08, E2.09. Agent : Codex.
- [x] 3.2 (5ec13ba1) Section 4 : E4.01 à E4.04. Agent : Codex. Après 1.1, qui touche la même section.
- [x] 3.3 (5ec13ba1) Section 5 : E5.01 à E5.11. Agent : Codex. Dépend de : 0.1 (Q2).
- [x] 3.4 (5ec13ba1) Section 6 : E6.01 à E6.08. Agent : Codex.
- [x] 3.5 (5ec13ba1) Sections 7, 8 et 9 : E7.01, E8.01 à E8.05, E9.01 à E9.04. Agent : Codex.

## Étape 4. Pistes voisines

- [x] 4.1 (mainteneur, beb8144f) Archivage de P37, P38, P39, P40, P41 et P42 avec la skill `archiver-un-sujet`, une piste par commit. Dépend de : 0.1 (Q3).
- [x] 4.2 (5ce79459) Case d'inventaire dans le plan de P23. Agent : conversation principale. Le plan `Plugin Exporter/PLAN-MODE-TOKENS.md` reçoit, avant 8.6, une case qui corrige E2.04 et E2.06 à la fin du mode Tokens. La case 11.7 du plan de P22 cite les repères que 3.3 n'a pas fermés.

## Étape 5. Fin

- [x] 5.1 (vérifié le 9 décembre ; les rouges restants viennent du travail non commité d'autres sessions, et la reconstruction de couleur passe seule) Vérification complète. Agent : `verificateur`. `npm test`, `npm run typecheck`, `npm run build`, puis le mainteneur relit la page générée.
- [x] 5.2 (archivage) Archivage du sujet avec la skill `archiver-un-sujet`.

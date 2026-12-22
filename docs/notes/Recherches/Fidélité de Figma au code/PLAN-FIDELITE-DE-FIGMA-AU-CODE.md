# Plan de P59 : fidélité de Figma au code

La [recherche](./RECHERCHE-FIDELITE-DE-FIGMA-AU-CODE.md) décrit chaque point F1 à F9 et M1 à M6, avec sa preuve. Une case cochée porte le hash de son commit. Chaque correction arrive avec un test qui échoue sans elle.

## 1. Corriger les défauts établis

- [ ] 1.1 Garder le spread d'une ombre liée (F1). Remettre le spread d'avant après chaque `setBoundVariableForEffect`, par une seule fonction appelée aux deux endroits. Le double de test rend d'abord un spread à 0, comme le cas à couvrir. Le test applique une correction de couleur sur une ombre de spread 4 et relit 4.
  - Fichiers : `packages/plugin-architect/src/ecriture/structure.ts`, `packages/plugin-architect/tests/figmaDeTest.ts`.
- [ ] 1.2 Lire les props de toutes les branches d'une union (F2). Une prop présente dans une seule branche existe et compte comme facultative. Le test reprend le composant de la recherche et attend `manquantes: []`. Une prop absente de toutes les branches reste manquante.
  - Fichiers : `packages/adapter-typescript/src/parite.mjs`.
- [ ] 1.3 Juger le type d'une prop de texte (F3). `number` ou `boolean` seul donne `typesIncorrects`. `string`, `ReactNode` et une union qui contient du texte passent. Un type illisible donne `typesNonAnalyses`.
  - Fichiers : `packages/adapter-typescript/src/parite.mjs`. Dépend de : 1.2 (même fichier).
- [ ] 1.4 Écrire un gap négatif en marges (F4). L'aide dit de poser une marge négative sur chaque enfant sauf le premier, dans le sens de la disposition, quand le token a une valeur négative. Le lot vérifie d'abord ce que l'Exporter publie pour un gap de -8 lié à une variable.
  - Fichiers : `packages/cli/aides/disposition.md`, `packages/cli/tests/aides.test.mjs`.
- [ ] 1.5 Placer l'ombre intérieure sous une bordure comptée (F5). L'aide et FORMAT.md disent d'ajouter l'épaisseur de la bordure au spread. Une page de test compare les deux rendus dans les trois moteurs, sur une bordure égale des quatre côtés. Une bordure inégale reçoit une limite écrite.
  - Fichiers : `packages/cli/aides/ombre.md`, `docs/format/FORMAT.md`.

## 2. Mesurer Figma, puis corriger

- [ ] 2.1 Écrire le relevé à lancer dans Figma. Un script crée les cas F1 et F6 à F9 sur une page neuve, lit les réponses de Figma, affiche un tableau et supprime la page. Il s'exécute dans un plugin de développement, car le connecteur de Figma peut répondre autrement qu'un plugin.
- [ ] 2.2 (mainteneur) Lancer le relevé dans Figma et rendre le tableau. Dépend de : 2.1.
- [ ] 2.3 Accepter l'opacité qui vient de la variable (F6). Un fill dont l'opacité égale celle de sa variable ne donne plus de perte. Une opacité posée en plus par le designer en donne toujours une. Dépend de : 2.2.
  - Fichiers : `packages/plugin-socle/src/composant/contract/unsupportedProperties.ts`, et chaque lecteur de l'opacité d'un paint.
- [ ] 2.4 Lire la vraie taille d'un layer masqué (F7) ou tourné (F8). Un layer masqué se lit par `primaryAxisSizingMode`, `counterAxisSizingMode` ou `textAutoResize`. Dépend de : 2.2.
  - Fichiers : `packages/plugin-socle/src/composant/contract/flexLayout.ts`.
- [ ] 2.5 Avertir quand Figma ne dessine pas le spread publié (F9). Le lot choisit entre un avertissement et un spread non publié d'après le relevé. Dépend de : 2.2.

Un point que le relevé dément se ferme sans code, avec la réponse de Figma écrite dans la recherche. Un double de test reprend chaque réponse mesurée.

## 3. Compléter les pistes du rendu, des corrections et du diff

Chaque case écrit la méthode et son critère de fin dans la piste qui la réalisera.

- [ ] 3.1 Inscrire dans P20 les fausses mesures (M2), les écarts regroupés (M4) et la comparaison d'images (M5). Chaque ligne du tableau M2 devient un cas de test du vérificateur, avec un composant témoin qui le provoque. Corriger la phrase de P20 qui exclut le survol, le focus et l'appui, car la recherche de P10 les obtient dans les trois moteurs.
  - Fichiers : `docs/notes/Recherches/Linter Dev/PLAN-CONFORMITE-RENDU.md`, `docs/notes/Recherches/Evolutions globales/pistes.json`.
- [ ] 3.2 Inscrire dans P9 et P20 la largeur de montage (M3). Vérifier que le contrat permet de la retrouver. Sinon, poser la question au mainteneur avant de toucher au format.
- [ ] 3.3 Inscrire dans P8 la preuve par le rendu (M1). Critère de fin : une correction qui change un second champ, ou un second composant, est retirée et nommée.
  - Fichiers : `docs/notes/Recherches/Evolutions globales/pistes.json`.
- [ ] 3.4 Inscrire dans P11 la mention de renommage (M6), comme ajout à D5. Cas de test : une valeur renommée, une valeur supprimée puis recréée, deux valeurs échangées.
  - Fichiers : `docs/notes/Recherches/Diff Sémantique/PLAN-DIFF-SEMANTIQUE.md`.

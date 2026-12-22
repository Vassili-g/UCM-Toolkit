# Plan de P59 : fidélité de Figma au code

La [recherche](./RECHERCHE-FIDELITE-DE-FIGMA-AU-CODE.md) décrit chaque point F1 à F21 et M1 à M9, avec sa preuve. Une case cochée porte le hash de son commit. Chaque correction arrive avec un test qui échoue sans elle.

## 1. Corriger les défauts établis

- [x] 1.1 (4ad16d13) Garder le spread d'une ombre liée (F1). Remettre le spread d'avant après chaque `setBoundVariableForEffect`, par une seule fonction appelée aux deux endroits. Le double de test rend d'abord un spread à 0, comme le cas à couvrir. Le test applique une correction de couleur sur une ombre de spread 4 et relit 4.
  - Fichiers : `packages/plugin-architect/src/ecriture/structure.ts`, `packages/plugin-architect/tests/figmaDeTest.ts`.
- [x] 1.2 (900dda05) Lire les props de toutes les branches d'une union (F2). Une prop présente dans une seule branche existe et compte comme facultative. Le test reprend le composant de la recherche et attend `manquantes: []`. Une prop absente de toutes les branches reste manquante.
  - Fichiers : `packages/adapter-typescript/src/parite.mjs`.
- [x] 1.3 (900dda05) Juger le type d'une prop de texte (F3). `number` ou `boolean` seul donne `typesIncorrects`. `string`, `ReactNode` et une union qui contient du texte passent. Un type illisible donne `typesNonAnalyses`.
  - Fichiers : `packages/adapter-typescript/src/parite.mjs`. Dépend de : 1.2 (même fichier).
- [x] 1.4 (900dda05) Écrire un gap négatif en marges (F4). L'aide dit de poser une marge négative sur chaque enfant sauf le premier, dans le sens de la disposition, quand le token a une valeur négative. Le lot vérifie d'abord ce que l'Exporter publie pour un gap de -8 lié à une variable.
  - Fichiers : `packages/cli/aides/disposition.md`, `packages/cli/tests/aides.test.mjs`.
- [x] 1.5 (900dda05) Placer l'ombre intérieure sous une bordure comptée (F5). L'aide et FORMAT.md disent de retirer l'épaisseur de la bordure au spread. La mesure a corrigé cette case, qui disait d'ajouter l'épaisseur : le navigateur dessine l'ombre depuis l'intérieur de la bordure, donc trop loin de cette épaisseur. Une page de test compare les deux rendus dans les trois moteurs, sur une bordure égale des quatre côtés. Une bordure inégale reçoit une limite écrite.
  - Fichiers : `packages/cli/aides/ombre.md`, `docs/format/FORMAT.md`.
- [x] 1.6 (dea1fe6d) Partager la place entre deux Fill comme Figma (F10). Les deux aides font écrire `flex: 1 1 0` avec `min-width: 0` en ligne et `min-height: 0` en colonne. Sous un parent en Hug, elles gardent `flex-grow: 1`. Une page de test mesure les deux cas et le retour à la ligne dans les trois moteurs. Avant la case 5.2 de P57, qui rejoue les reconstructions avec ces aides.
  - Fichiers : `packages/cli/aides/disposition.md`, `packages/cli/aides/dimensions.md`, `packages/cli/tests/aides.test.mjs`.
- [x] 1.7 (900dda05) Avertir quand un cadre arrondi rogne un enfant aux coins carrés (F11). L'avertissement part si un enfant visible couvre un coin arrondi du cadre et si son propre rayon est plus petit. Un enfant éloigné des coins n'en donne pas. Architect porte le même constat avant l'export.
  - Fichiers : `packages/plugin-socle/src/composant/contract/unsupportedProperties.ts`, et chaque lecteur de ce constat.
- [x] 1.8 (900dda05) Accepter les types React corrects (F12). `boolean` avec un mot en plus passe pour un booléen. `1 | 2 | 3` passe pour un enum de mêmes valeurs. Un composant en classe se lit par le type de ses props. Dépend de : 1.2 et 1.3 (même fichier).
  - Fichiers : `packages/adapter-typescript/src/parite.mjs`.
- [x] 1.9 (dea1fe6d) Donner le bon attribut à `selected` (F13). L'aide associe l'attribut à l'élément : `aria-selected` pour un onglet ou une option, `aria-pressed` pour un bouton bascule, `aria-checked` ou `:checked` pour une case et un bouton radio. Avant la case 5.2 de P57.
  - Fichiers : `packages/cli/aides/etats.md`, `docs/format/FORMAT.md`.
- [ ] 1.10 Écrire dans `meta` la version du plugin qui a produit le contrat (F15). `ucm check` ne compare pas ce champ. Un contrat sans ce champ reste valide. Le contrat passe en 15.3 : une mineure se publie kit d'abord, donc le commit attend le réexport de Button et de StressTest en 15.2 (P57 5.2).
  - Fichiers : `packages/kit/src/format/types.ts`, `packages/plugin-socle/src/composant/contract/publication.ts`, `docs/format/FORMAT.md`, `docs/format/CHANGELOG-FORMAT.md`.
- [x] 1.11 (900dda05) Accepter `boolean` pour un axe `true` / `false` (F12, décision 1). Un axe qui porte une troisième valeur le refuse. Dépend de : 1.8 (même fichier).
  - Fichiers : `packages/adapter-typescript/src/parite.mjs`.
- [x] 1.12 (53e19d74) Porter jusqu'au code la distinction entre texte d'illustration et texte final (F14, décision 2). `composant.md` ne recopie plus le défaut d'une prop de texte. La prop est obligatoire si son texte est toujours visible, facultative si une prop peut le masquer. `echantillon.md` fait écrire tel quel un texte sans propriété, sans créer de prop. Le guide imprime les deux listes avec ces mots, « texte d'illustration » et « texte final ». FORMAT.md dit la même règle, et la forme du contrat ne change pas. Avant la case 5.2 de P57.
  - Fichiers : `packages/cli/aides/composant.md`, `packages/cli/aides/echantillon.md`, `packages/cli/src/guide.mjs`, `docs/format/FORMAT.md`, et leurs tests.
- [x] 1.13 (66063ba2) Poser la question de C104 pour un texte que l'hôte écrit dans une instance non exposée (F14). Le lot vérifie d'abord ce que l'Exporter publie quand l'instance est exposée et quand elle ne l'est pas. « Doit être modifiable » ne peut pas relier ce texte à une propriété de l'hôte : la carte dit alors d'exposer l'instance.
  - Fichiers : `packages/plugin-architect/src/textesSansPropriete.ts`, `packages/kit/src/controles/textesDesConstats.ts`.

## 2. Mesurer Figma, puis corriger

- [x] 2.1 (f4597181) Écrire le relevé à lancer dans Figma. Un script crée les cas F1, F6 à F9 et F16 à F20 sur une page neuve, lit les réponses de Figma, affiche un tableau et supprime la page. Il s'exécute dans un plugin de développement, car le connecteur de Figma peut répondre autrement qu'un plugin.
  - Fichiers : [releve-figma/](./releve-figma/). Le relevé rend 43 mesures.
- [x] 2.2 (4a97baad) (mainteneur) Lancer le relevé dans Figma et rendre le tableau. Fait le 22 décembre 2026. Les réponses sont dans la [recherche](./RECHERCHE-FIDELITE-DE-FIGMA-AU-CODE.md#relevé-du-22-décembre-2026).
- [x] 2.3 (4a97baad) Accepter l'opacité qui vient de la variable (F6). Un fill dont l'opacité égale celle de sa variable ne donne plus de perte. Une opacité posée en plus par le designer en donne toujours une. Architect ne compte plus cette opacité deux fois dans un contraste.
  - Fichiers : `packages/plugin-socle/src/composant/contract/opacitesDesVariables.ts`, `packages/kit/src/controles/accessibilite.ts`, `packages/kit/src/controles/gardeDuDessin.ts`.
- [x] 2.4 (4a97baad) Lire la vraie taille d'un texte masqué (F7) et d'un layer tourné de 90° (F8). Le texte se lit par `textAutoResize`. Le menu d'un layer tourné parle des axes du parent, donc sa largeur et sa hauteur s'échangent.
  - Fichiers : `packages/plugin-socle/src/composant/contract/flexLayout.ts`.
- [x] 2.5 (4a97baad) Avertir quand Figma ne dessine pas le spread publié (F9). Le lot retient l'avertissement : un style d'effets se partage entre plusieurs layers, donc le contrat ne peut pas retirer le spread pour un seul.
  - Fichiers : `packages/plugin-socle/src/composant/contract/ombresNonDessinees.ts`.
- [x] 2.6 (4a97baad) Avertir d'une ombre que Figma ne dessine pas (F16), d'un Hug sans contenu (F17) et d'un composant principal supprimé (F20). Le relevé dément F18 et F19, fermés sans code.
  - Fichiers : `ombresNonDessinees.ts`, `flexLayout.ts`, `extractLayout.ts` et `composedComponents.ts` de `packages/plugin-socle/src/composant/contract/`.
- [x] 2.7 (477ca9ac) Publier la couleur d'une variable à 0 % (F21). Un fill ou un stroke lié à une variable transparente garde son token dans le contrat. Une opacité à 0 posée par le designer reste écartée. Sur les captures, Icon gagne 6 couleurs de stroke et Button ne change pas. SegmentedButton n'a pas de capture.
  - Fichiers : `opacitesDesVariables.ts`, `extractSlotTokens.ts` et `unsupportedProperties.ts` de `packages/plugin-socle/src/composant/contract/`, `docs/format/FORMAT.md`, `packages/plugin-exporter/invariants/couleurs.md`.

Un point que le relevé dément se ferme sans code, avec la réponse de Figma écrite dans la recherche. Un double de test reprend chaque réponse mesurée.

## 3. Compléter les pistes du rendu, des corrections et du diff

Chaque case écrit la méthode et son critère de fin dans la piste qui la réalisera.

- [x] 3.1 (236a1356) Inscrire dans P20 les fausses mesures (M2), les écarts regroupés (M4) et la comparaison d'images (M5). Corriger la phrase qui exclut le survol, le focus et l'appui.
  - Fichiers : `docs/notes/Recherches/Linter Dev/PLAN-CONFORMITE-RENDU.md`, `docs/notes/Recherches/Evolutions globales/pistes.json`.
- [x] 3.2 (236a1356) Inscrire la configuration de montage (M3). P20 la crée, P9 la relit et attend P20. La largeur vient de cette configuration, car le contrat ne la donne pas pour une racine en Fill.
  - Fichiers : les mêmes.
- [x] 3.3 (236a1356) Inscrire dans P8 la preuve par le rendu (M1). Critère de fin : une correction qui change un second champ, ou un second composant, est retirée et nommée.
  - Fichiers : `docs/notes/Recherches/Evolutions globales/pistes.json`.
- [x] 3.4 (236a1356) Inscrire dans P11 la mention de renommage (M6, décision D5) et la liste des changements avant publication (M7, décision D11 et lot L9).
  - Fichiers : `docs/notes/Recherches/Diff Sémantique/PLAN-DIFF-SEMANTIQUE.md`.
- [x] 3.5 (236a1356) Inscrire dans P10 et P20 les 21 défauts posés (M8) comme cas de test.
  - Fichiers : `docs/notes/Recherches/Comparateur de rendu/RECHERCHE-COMPARATEUR-RENDU.md`, `docs/notes/Recherches/Evolutions globales/pistes.json`.
- [x] 3.6 (236a1356) Inscrire dans P24 les tokens inutilisés et les composants touchés (M9).
  - Fichiers : `docs/notes/Recherches/Evolutions globales/pistes.json`.

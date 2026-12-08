# Plan de P42 : langage visuel des mentions

Ce plan suit la piste P42 de `docs/notes/Recherches/Evolutions globales/pistes.json` et le modèle de [MAQUETTE-MENTIONS-V3.html](./MAQUETTE-MENTIONS-V3.html), validé par le mainteneur le 5 décembre avec ses six recommandations. Chaque case cochée porte le hash de son commit.

## Règle du plan

- Une mention a une seule source, `packages/kit/src/referentiel/mentions.ts`, et un seul rendu, `creerMention` du socle. Aucun lot ne recopie la règle du préfixe, des valeurs communes, des porteurs ou des modes dans un plugin.
- Les tests emploient des composants inventés : un hôte `Pastille` à quatre propriétés, sa pièce `.enveloppePastille`, la dépendance `Pictogramme` et son tracé `Trait`, et un `Etiquette` dont `Type` et `Size` ont tous deux la valeur `Default`.
- Chaque lot de code commence par ses tests rouges et en donne le nombre avant le code.
- Le premier lot qui change le contenu publiable du kit monte le chiffre du bas de sa version, avec `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur et les tests de la racine (`versionSuitLeContenu`). Il relit d'abord `git log -1 -- packages/kit/package.json`.
- Les lots d'Architect touchent `packages/plugin-architect/src/ui/textes/`, que les correcteurs de la passe de vérification de P37 à P41 modifient aussi. Ils commencent après la case 4.2b de ces cinq plans. Les lots 1 et 2 touchent des fichiers neufs et `langage.css`, et peuvent commencer avant. Les commits se font par chemins explicites.

## Le modèle retenu

| Sorte | Rôle et teinte | Règle |
|---|---|---|
| Composant analysé, variante, plusieurs variantes | sujet, violet `--teinte-variants` | Valeurs dans l'ordre des propriétés du jeu, paire Figma au survol. Plusieurs variantes : valeurs communes puis nombre, la liste se déplie au clic ; sans valeur commune, « toutes les variantes » ou le nombre seul. |
| Pièce interne | pièce, lilas au contour sans fond | Reconnue par `estUnePieceInterne` et `sorteDeLImbrique`. |
| Dépendance | dépendance, gris | Composant d'une library, cité sans ses valeurs. |
| Layer | layer, encre du texte | Signe de son type et nom, précédés des porteurs (pièce, dépendance) dans l'encre de leur rôle. Au-delà de deux porteurs, ceux du milieu deviennent « … » et le chemin complet passe au survol. |
| Mode | mode, `--texte-terme-figma` | Seulement les collections dont le mode change le résultat ; la collection au survol. |
| Token | inchangé | Forme `.ch` actuelle. |

Le nom d'une propriété précède une valeur quand cette valeur existe dans deux propriétés du jeu. La règle se calcule une fois par jeu. Une variante seule ne réagit pas au clic. Les phrases écrivent « variante ».

## Étape 1. Conception

- [x] 1.1 Maquettes v1 à v3 des mentions. (2b3ff386, 70be64a1)
- [x] 1.2 (mainteneur) Valider le modèle et répondre aux questions Q1 à Q6 de la maquette v3. Les six recommandations sont retenues.

## Étape 2. Kit

- [x] 2.1 Lot 1, modèle des mentions dans le kit. (cdf7899c) Agent : `implementeur-exigeant`.
  - Objectif : `packages/kit/src/referentiel/mentions.ts` définit le type `Mention` (sortes du tableau ci-dessus) et trois fonctions pures. `mentionDeVariantes(jeu, variants)` rend les valeurs communes dans l'ordre des propriétés, le nombre, et le préfixe calculé une fois par jeu. `mentionDeLayer(releve, layer)` rend le type du layer, la chaîne des porteurs et leur rôle. `mentionDeMode(combinaison)` retire les collections à un seul mode et celles dont le mode ne change pas le résultat. L'index du référentiel les exporte. Le signe `vector` de `packages/kit/src/referentiel/signes.ts` devient une courbe et ses deux points (Q6).
  - Tests : (1) une variante de `Pastille` rend ses quatre valeurs sans préfixe ; (2) une variante d'`Etiquette` rend `Type=Default` et `Size=Default` ; (3) dix-huit variantes de `Pastille` qui partagent une valeur rendent cette valeur et 18 ; (4) toutes les variantes sans valeur commune rendent « toutes » ; (5) `Trait` dans `Pictogramme` dans `.enveloppePastille` rend deux porteurs, pièce puis dépendance ; (6) quatre porteurs rendent le premier, « … » et le dernier ; (7) une combinaison à trois collections à un mode et une collection Theme rend le seul mode de Theme.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run typecheck`.

## Étape 3. Socle

- [x] 3.1 Lot 2, rendu unique des mentions. (caf52f63) Agent : `implementeur-exigeant`. Dépend de : 2.1.
  - Objectif : `packages/plugin-socle/src/ui/Mention.ts` exporte `creerMention(mention)`, qui dessine les segments, les signes du kit, le survol et la liste dépliable de la maquette v3. `packages/plugin-socle/src/ui/langage.css` reçoit les classes `.mention-*` et la teinte de la pièce. La galerie de chaque plugin qui affiche des cartes reçoit un état par sorte et par rôle, panneau étroit compris.
  - Tests : la structure DOM de chaque sorte, le préfixe d'`Etiquette`, le dépliage et `aria-expanded`, et la coupure entre deux segments.
  - Fin : `npm run test:paquet -- socle`, `npm run typecheck`.

## Étape 4. UCM Architect

- [x] 4.1 Lot 3, textes en morceaux et cartes de corrections et de constats. (e74dd2fa) Agent : `implementeur-exigeant`. Dépend de : 3.1 et la case 4.2b de P37 à P41.
  - Objectif : les textes destinés au designer rendent `{ texte } | { mention }`, généralisation de `MorceauDeTexte` (`packages/plugin-architect/src/ui/ignores/modele.ts`). `packages/plugin-architect/src/ui/structure/carte.ts`, `structure/corrections.ts`, `corrections/index.ts` et `textes/corrections.ts` appellent `creerMention` à la place de `creerPuces`, `creerVariantEnPhrase`, `creerCheminEnPhrase` et `nomDeLayer` pour un variant, un layer ou un mode. Le message de contraste cite son mode par `mentionDeMode`.
  - Tests : les quatre cartes de la maquette v3 (C92, C80, C49, C42) rendues sur `Pastille`, et une carte C49 sur quatre collections dont trois à un mode qui ne cite qu'un mode.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 4.2 Lot 4, ignorés, questions, préparation et table. (b0d4bff7) Agent : `implementeur`. Dépend de : 4.1.
  - Objectif : `ignores/`, `questions/`, `preparation/creation.ts`, `table.ts` et leurs textes passent à `creerMention`. Les phrases écrivent « variante ».
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.

## Étape 5. Exporter, et un constat de Palettes

- [x] 5.1 Lot 5, mentions de l'Exporter et calques étrangers de Palettes. (bc680e3c) Agent : `implementeur`. Dépend de : 3.1.
  - Objectif : `packages/plugin-exporter/src/ui/components/citations.ts` (qui a remplacé `CarteComposant.ts`) cite variantes et layers par `creerMention`. Palettes ne cite ni variante ni layer de composant, et sa « variante » (Soft, Vivid) n'est pas celle d'un jeu. Seul `constatDesCalquesEtrangers` (`packages/plugin-palettes/src/i18n/fr.ts`) cite des calques ajoutés dans un cadre généré : il les cite par la mention de layer.
  - Fin : `npm run test:paquet -- exporter`, `npm run test:paquet -- palettes`, `npm run typecheck`.

## Étape 6. Règle tenue par les tests

- [x] 6.1 Lot 6, loi des mentions. (b0d4bff7) Agent : `implementeur`. Dépend de : 4.2, 5.1.
  - Objectif : `tests/loiDesMentions.test.ts` refuse dans `packages/plugin-*/src` tout appel à `nomDeLayer`, `creerPuces` ou `creerVariantEnPhrase`, toute chaîne « Prop=Valeur » ou « N variants » écrite dans un texte, et toute couleur de mention hors de `langage.css`. Les fonctions remplacées partent. `CONTRIBUTING.md` (« Messages destinés au designer ») et un invariant du kit renvoient à `mentions.ts` ; la règle actuelle des puces y est remplacée.
  - Fin : `npm test`, `npm run typecheck`, `npm run agents:diff`.

## Étape 7. Fin

- [x] 7.1 Vérification complète, page locale de tous les constats d'Architect pour la relecture du mainteneur (la relecture de la galerie par captures est retirée à sa demande, 6 décembre), `npm run build:plugin` pour Architect, Exporter et Palettes. Agent : `verificateur`. Dépend de : 6.1. Fait à fd5ba328 : toutes les suites vertes, trois plugins construits, page des constats livrée (_local/p42/catalogue/constats.html).
- [x] 7.2 (mainteneur) Recette dans Figma sur Button. Recette considérée faite par le mainteneur (6 décembre).
- [x] 7.3 Publication du kit, de la CLI et de l'adaptateur. Dépend de : 7.1. Publication commune de P37 à P42 : core 0.19.42, cli 0.4.72, adapter 0.3.74 (run 47683531662, à 6617d064).

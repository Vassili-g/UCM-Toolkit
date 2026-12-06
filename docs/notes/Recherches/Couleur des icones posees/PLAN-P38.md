# Plan de P38 : couleur des icônes posées

Ce plan suit la piste P38 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la [recherche](./RECHERCHE-COULEUR-DES-ICONES-POSEES.md), section 4. Chaque case cochée porte le hash de son commit.

## Règle du plan

- Les tests emploient des composants inventés (`BaliseAction`, `Pastille`).
- Chaque lot de code commence par ses tests rouges, et en donne le nombre avant le code.
- Le lot 2.1 change le contenu publiable du kit : il monte le chiffre du bas de sa version, avec `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur et les tests de la racine. La publication attend la case 4.3, commune avec P37, P39 et P40.
- P37 modifie en même temps `packages/kit/src/controles/releve.ts`, `packages/kit/src/controles/codes.ts`, `packages/plugin-architect/src/releveDuComposant.ts` et la version du kit. Un lot qui touche ces fichiers commence par `git status` et attend que P37 ait commité les siens. Les commits se font par chemins explicites.
- Le renommage de `Icon/Color/inherit` en `Icon/Color/icon` dans Figma reste au mainteneur, hors du plan.

## Étape 1. Conception

- [x] 1.1 Recherche, critique de Codex sur `inherit` et décisions du mainteneur. (1bb6c15a)

## Étape 2. Kit

- [x] 2.1 Lot 1, peinture inchangée d'une icône et C92. Agent : `implementeur`. Dépend de : 1.1. (d5b860ba)
  - Objectif : `PeintureDInstance` (`packages/kit/src/controles/releve.ts`) porte `inchangee?: true`. Une fonction du kit, à côté de `peintureDInstanceChangee` dans `packages/kit/src/controles/couleursDansLesInstances.ts`, rend l'état d'un emplacement : changé, inchangé ou inconnu ; un emplacement inchangé a une peinture `SOLID` visible et des liaisons lisibles. `peintureDInstanceChangee` garde son sens. C92 entre au catalogue `packages/kit/src/controles/codes.ts` (`corriger`, `liaisons`). Le contrôle rend un C92 par variant, layer d'instance, calque, champ et indice, pour un emplacement `inchangee` d'un layer que `estUneIconeCertaine` reconnaît, quand sa liaison n'est pas un token de l'hôte (`estUnTokenDuComposantHote`) ou qu'il n'a pas de liaison. Faits : ceux de C88, avec le token du maître. Sans dossier désigné, aucun C92. L'en-tête du fichier remplace « Une peinture que le composant placé tient sans changement ne reçoit rien » par la règle des icônes.
  - Tests : (1) l'instance `Icon` d'un hôte `BaliseAction`, dont le tracé reste lié à `icon/color/icon`, donne un C92 qui nomme l'instance, le calque et ce token ; (2) le même tracé lié à `balise-action/color/foreground` ne donne rien ; (3) un tracé inchangé en dur donne un C92 d'origine `en-dur` ; (4) l'instance inchangée d'un composant `Pastille`, qui n'est pas une icône, ne donne rien ; (5) le maître d'Icon analysé seul, glyphe lié à `icon/color/icon`, ne donne rien ; (6) un emplacement changé donne C88 et jamais C92 ; (7) sans dossier, aucun C92 ; (8) une instance d'icône dans le variant d'une pièce donne un C92 sans variant, comme C88.
  - Fin : `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`, `npm run typecheck`.

## Étape 3. Architect

- [x] 3.1 Lot 2, relevé des peintures inchangées des icônes. Agent : `implementeur`. Dépend de : 2.1. (c1d77390)
  - Objectif : `peinturesDeLInstance` (`packages/plugin-architect/src/peinturesDesInstances.ts`) reçoit une option qui garde aussi les emplacements inchangés, marqués `inchangee`, selon la fonction d'état du kit. `lireLeLayer` (`packages/plugin-architect/src/releveDuComposant.ts`) passe l'option quand `estUneIconeCertaine(layer)` est vrai, après avoir posé `layer.instanceDe`. Aucune règle de comparaison ne s'écrit dans Architect. Le gabarit de `packages/plugin-architect/src/sandbox/projectionsDesControles.ts` couvre le nouveau champ. `analyse.ts` joint les C92 aux contrôles, comme les C88 (`packages/plugin-architect/src/couleursDesPieces.ts`).
  - Tests : (1) une instance d'icône dont le tracé reste à la couleur du maître garde l'emplacement `inchangee` ; (2) une instance d'un composant qui n'est pas une icône ne garde que les emplacements changés ; (3) le budget de paires ne change pas entre les deux cas ; (4) une analyse de bout en bout d'un hôte inventé rend le C92 (`tests/analyse.test.ts`) ; (5) une capture ancienne sans `inchangee` se charge et ne rend aucun C92.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 3.2 Lot 3, texte et sélection du constat. Conversation principale, skill `rediger-diagnostics-ucm`. Dépend de : 3.1. (c1d77390)
  - Objectif : la phrase et le statut de C92 dans `packages/plugin-architect/src/ui/textes/ignores.ts`, et la sélection du calque dans `packages/plugin-architect/src/ui/ignores/modele.ts`, sur le modèle de C88. La phrase dit le fait (l'icône garde la couleur de son composant), le statut le geste (la relier à un token de l'hôte).
  - Tests : (1) le texte de C92 nomme l'instance, le variant et le token du maître ; (2) le bouton de sélection vise le calque peint.
  - Fin : `npm run test:paquet -- architect`, `node scripts/controle-style.mjs` sur les textes.

## Étape 4. Clôture

- [x] 4.1 Documents. Conversation principale. Dépend de : 3.2. (c1d77390)
  - `packages/plugin-architect/invariants/explorateur.md` : le relevé garde les peintures inchangées des icônes, et le kit les juge par C92. `packages/plugin-architect/SPEC.md` et les cartes des deux paquets suivent. Puis `npm run agents:diff`.
- [x] 4.2 Vérification complète par un `verificateur` : `npm test`, `npm run typecheck`, `npm run build`. Puis `npm run build:plugin -- architect`. Dépend de : 4.1. Vérifiée sur c1d77390 : `npm run build` et `npm run build:plugin -- architect` passent ; adapter, cli, couleur, exporter, palettes et socle passent ; les échecs restants du kit et d'Architect viennent des lots non commités de P39 (`vocabulaire.ts`) et de P40 (`garanties.ts`, gabarit de `controle-theme`), aucun ne touche C88 ni C92.
- [x] 4.2b Passe de vérification croisée : des chasseurs Opus et Codex explorent chaque zone critique de la piste, en tours alternés, jusqu'à un tour sans faille prouvée. Chaque faille est corrigée avec un test de régression. Dépend de : 4.2. Tours 1 à 7 faits ; le tour 7 ne trouve aucune faille bloquante (fd5ba328).
  - [x] 4.2b1 Tour 1 (Codex) : 6 failles prouvées sur C92 (réponse à la question, relecture avant écriture, Badge dans une pièce neutre, maître repeint, échange de glyphe, sélection). Corrigées. (b2130fd1)
  - [x] 4.2b2 Tour 2, moteurs inversés : Opus là où Codex a chassé, Codex là où Opus a chassé. Puis tours 3 à 7 ciblés par famille de défaut (ccd62464, 70ac519e, e0df2238, 3e8e6b50, 014a8a60, fd5ba328).
- [x] 4.3 Publication de `@ucm-kit/core`, de la CLI et de l'adaptateur, selon la skill `publier-paquets`, commune avec P37, P39 et P40 : la dernière de ces pistes dont le code est fini publie pour toutes, depuis un arbre sans modification non commitée dans les paquets. C92 n'est lu que par Architect, qui embarque le kit local à son build : P38 ne publie pas seule. Dépend de : 4.2b. Publication commune de P37 à P42 : core 0.19.42, cli 0.4.72, adapter 0.3.74 (run 47683531662, à 6617d064).
- [x] 4.4 (mainteneur) Relancer l'analyse d'un composant qui pose Icon, après le renommage de la variable. Une icône laissée grise reçoit C92 ; une icône recolorée n'en reçoit pas. Dépend de : 4.2.

# Plan de P57 : corriger les défauts des reconstructions à froid

La recherche [RECHERCHE-DEFAUTS-DES-RECONSTRUCTIONS-A-FROID.md](./RECHERCHE-DEFAUTS-DES-RECONSTRUCTIONS-A-FROID.md) décrit chaque défaut D1 à D30, sa cause, son traitement, la vérification du code du 21/12 et les décisions Q1 à Q6 du mainteneur. Chaque case renvoie à ses défauts et ajoute les fichiers, la dépendance et l'agent.

## Règle du plan

Chaque case cochée porte le hash de son commit. Une case sur Codex a son prompt dans `_local/p57/codex/PROMPT-<case>.md`, écrit par la conversation principale avec la skill `rediger-prompt-codex`. Codex ne commite pas : la conversation principale relit le diff, fait lancer les vérifications par un `verificateur`, puis commite. Les paquets se publient une seule fois, à l'étape 5.

Agents : Codex effort `medium` pour un lot isolé aux tests clairs, effort `high` pour une écriture dans Figma ou une règle lue par plusieurs lecteurs. `implementeur-exigeant` pour une règle nouvelle du format, qui a plusieurs lecteurs. La conversation principale pour les maquettes et les décisions.

Hors du plan : les corrections du fichier Figma (Ring n'en demande plus, D25, réponses aux nouveaux constats) et le réexport des contrats du Playground, faits par le mainteneur. Le mainteneur ajoute aussi la variante `@fixed` au `.ruleItem` du kit de règles publié sur la Community (décision du 21/12, case 2.2) : la conversation principale le lui rappelle à la fin du projet.

Défauts sans traitement : D15 (Q6), D17 (environnement), D20 et D30 (voulus par le banc), D23 (le guide le dit déjà). D12 est corrigé par `29cdfc93` et part à la publication de l'étape 5.

## Étape 1. Ce que publie le contrat

- [x] 1.1 (27eb9e50) D6. `releverLesConstats` écarte les deux avertissements « sans auto layout » (hauteur sans variable, gap et padding) d'une pièce que chaque renvoi pose en `absolute`, contraintes `stretch` dans les deux axes. Un seul renvoi posé autrement garde les deux avertissements. Un test couvre les deux cas.
  - Fichiers : `packages/plugin-socle/src/composant/contract/pertesDesPieces.ts`, `extractLayout.ts` (`warnUntokenizedFreeSize`), `nodeBindings.ts` (`resolveGroup`). Dépend de : rien. Agent : `implementeur` (le mainteneur a demandé un seul agent Claude). Les deux titres s'importent de leurs émetteurs. Test : `packages/plugin-socle/tests/pieceEtireeParSonHote.test.ts`.
- [x] 1.2 (ffaf24ea) D4, D9. Une icône de dépendance exposée, ou d'une pièce, garde une seule prop. `mergeIconRules` reprend la prop exposée (`glyph`, `iconRightGlyph`) au lieu de fabriquer `iconName`, `iconLeftName` ou `iconRightName`, comme FORMAT.md le prévoit (« Les icônes suivent leur propriétaire »). Les contrats de TileLink et Button, refaits en fixture, n'ont plus de doublon.
  - Fichiers : `packages/plugin-socle/src/composant/contract/mergeIconRules.ts`, `propertySurface.ts`, `docs/format/FORMAT.md`. Dépend de : rien. Agent : `implementeur-exigeant`. `validation-contrat.mjs` admettait déjà une `runtimeProp` d'échange ; le guide et `parite.mjs` ne lisent pas `runtimeProp`. Aucune entrée de CHANGELOG-FORMAT : aucune forme nouvelle, seul le doublon disparaît. Tests : `packages/plugin-exporter/tests/iconesDesPieces.test.ts`.
- [x] 1.3 (53eef620) D7 et la taille d'icône, côté format (Q3). Une règle de `.componentRules` dit qu'une prop qu'une instance exposée remonte est fixe : tag `@fixed`, cible la prop de l'hôte. L'Exporter ne publie plus cette prop ; la valeur de chaque variante reste dans ses renvois. La même règle s'applique à un `glyph` exposé que `@icons` déclare `strict`. FORMAT.md, `CHANGELOG-FORMAT.md`, `types.ts` et le schéma dérivé suivent.
  - Fichiers : `packages/plugin-socle/src/composant/contract/extractRules.ts`, `propertySurface.ts`, `packages/kit/src/format/types.ts`, `docs/format/FORMAT.md`, `docs/format/CHANGELOG-FORMAT.md`. Dépend de : 1.2 (même surface de props). Agent : `implementeur-exigeant`. Fait : `types.ts` ne change pas, seule la prop disparaît. Le kit `.ruleItem` n'a pas de variant `@fixed` : un calque tag renommé sur une instance `@default` donne un warning de contradiction, à régler en 2.2.
- [x] 1.4 (6cb9470a) D24 (Q8). Le défaut d'un échange publie aussi le réglage de son instance : le slot `badge` de StressTest dit « Icon, glyphe `square-dashed`, taille `extra-large` », et plus seulement « Icon ». FORMAT.md, `CHANGELOG-FORMAT.md`, `types.ts` et le schéma dérivé suivent ; le guide imprime ce réglage.
  - Fichiers : `packages/plugin-socle/src/composant/analyse/proprietesEtEtats.ts`, `packages/plugin-socle/src/composant/analyse/resultat.ts`, `packages/kit/src/format/types.ts`, `docs/format/FORMAT.md`, `docs/format/CHANGELOG-FORMAT.md`, `packages/cli/src/guide.mjs`. Dépend de : 1.3 (même schéma). Agent : `implementeur-exigeant`.

## Étape 2. Les constats d'Architect avant l'export

- [x] 2.1 (78833c4c) Maquette des deux nouvelles cartes, sur la galerie réelle d'Architect : la question « La taille de l'icône est fixe » ou « Le code peut la changer » (Q3), et le texte sans propriété avec « Rendre modifiable » ou « Garder tel quel » (Q4). Les cartes reprennent les formes validées et le geste « Garder tel quel » existant. La maquette finit par son tableau de questions, et le mainteneur la valide.
  - Dépend de : rien. Agent : la conversation principale. Maquette validée le 21/12 : [MAQUETTE-2.1-QUESTIONS-DU-COMPOSANT.html](./Maquettes/MAQUETTE-2.1-QUESTIONS-DU-COMPOSANT.html). Les cartes disent qu'un texte, une taille ou une icône « doit être modifiable » ou « reste toujours le même », jamais ce que fait le développeur. Une carte par propriété ; la propriété de texte prend le nom du calque et se crée à Appliquer.
- [ ] 2.2 (en cours : Codex) Q3, côté Architect. Pour chaque prop qu'une instance exposée remonte et qu'aucune règle ne couvre, Architect pose la question de 2.1. « La taille de l'icône est fixe » écrit la ligne `@fixed` dans le bloc `.componentRules` par les fonctions du socle (`poserUnElement`, `ajouterLesRegles`). « Le code peut la changer » range le constat par « Garder tel quel ». Architect relit le bloc avant de reposer la question. Le `.ruleItem` du fichier n'a pas de variante `@fixed` (constat de 1.3) : Architect l'ajoute quand elle manque, copiée de la variante `@default`, calque de tag renommé (décision du 21/12). Un test rejoue Appliquer sur un double de Figma.
  - Fichiers : `packages/kit/src/controles/codes.ts`, `packages/plugin-architect/src/sandbox/`, `packages/plugin-architect/src/ui/textes/`, `packages/plugin-socle/src/composant/template/ecriture.ts`. Dépend de : 1.3, 2.1. Agent : Codex, effort `high`.
- [x] 2.3 (6cb9470a) Q4. Architect signale chaque calque de texte d'un composant sans propriété TEXT. « Rendre modifiable » crée la propriété (`addComponentProperty`) et la relie au calque (`componentPropertyReferences`) ; `loiDEcriture.test.ts` admet cette écriture. « Garder tel quel » laisse le texte fixe. Un test rejoue Appliquer sur un double de Figma, puis l'export du composant publie la prop.
  - Fichiers : `packages/kit/src/controles/codes.ts`, `packages/plugin-architect/src/sandbox/`, `packages/plugin-architect/src/ecriture/`, `packages/plugin-architect/tests/loiDEcriture.test.ts`. Dépend de : 2.1. Agent : Codex, effort `high`.
- [x] 2.4 (53eef620) D18, D19, D21, D22. Chaque perte que l'Exporter publie sur une pièce (`UCM_PIECE_SELECTION_NON_UNIQUE`, slot rempli que le développeur ne rendra pas, mode de variables forcé, pièce en valeur préférée d'un échange) a un constat d'Architect avant l'export. Le constat du mode forcé dit que le calque ne suivra pas le thème de l'écran (Q7) ; le contrat ne publie pas ce mode. Le lot vérifie d'abord ce qu'Architect signale déjà, puis ajoute les constats manquants. Un test croise la liste des pertes de l'Exporter et les codes d'Architect, et refuse une perte sans constat.
  - Fichiers : `packages/plugin-socle/src/composant/contract/pertesDesPieces.ts`, `renvoisDesPieces.ts`, `modesForces.ts`, `packages/kit/src/controles/codes.ts`. Dépend de : rien. Agent : Codex, effort `high`. Fait : C97 à C103, un par code de perte du socle (`CODES_DES_PERTES_DES_PIECES`), à vérifier et gardables ; textes à valider par le mainteneur.

D25 n'a pas de constat : la règle devrait lire le nom d'une variable. Le designer relie chaque dimension à sa variable.

## Étape 3. Le guide de la CLI et `ucm check`

- [x] 3.1 (841fa4be) Textes des aides. D1 (Q1) : `peinture.md` et `composition.md` disent que l'hôte pose `--ucm-<rôle>` sur le slot d'une dépendance ; `icone.md` et `icone-composant.md` disent que la dépendance lit `var(--ucm-<rôle>, <son token>)`. D2 (Q2) : `composant.md` dit qu'un axe sans `default` donne une prop obligatoire. D10 : le guide dit que `rendering.roles` est un catalogue fixe. D14, D27 : `attributs-natifs.md` dit de déclarer la prop du contrat dans l'interface et d'omettre l'attribut natif homonyme. D29 : `dimensions.md` donne l'écriture d'un slot qui remplit avec une borne maximale.
  - Fichiers : `packages/cli/aides/`. Dépend de : rien. Agent : `implementeur`. D10 est dans `peinture.md`, faute d'une aide qui parle de `rendering`.
- [x] 3.2 (bc3c30e5) `ucm check`. D2 : un axe sans défaut déclaré facultatif (`?`) dans l'interface donne un écart. D5 (Q5) : une pièce sans interface se compare par les props de l'hôte au lieu de partir dans `piecesNonComparees`. L'en-tête de `parite.mjs` suit. Fait : l'écart `facultative-sans-defaut`, et `axeSansDefaut` partagé avec le générateur de `<Hôte>Props`, qui rend ces axes obligatoires.
  - Fichiers : `packages/adapter-typescript/src/parite.mjs`, `packages/kit/src/lecteurs/diagnostic-parite.mjs`. Dépend de : 3.1 (les aides citent la règle). Agent : Codex, effort `high`.
- [x] 3.3 (cd8d090d) Messages d'`ucm check`. D16 : chaque point d'export nomme son contrat. D26 : le message de cardinalité dit la forme comptée (balise JSX directe, fonction locale dépliée), et l'aide `comptage-dependances` reçoit cette écriture par défaut. D28 : le lot lit l'origine des « valeurs calculées par le code, non jugées », puis le message dit lesquelles et l'aide dit comment les rendre jugeables.
  - Fichiers : `packages/kit/src/lecteurs/avertissements-export.mjs`, `diagnostic-parite.mjs`, `packages/cli/src/controle-repository.mjs`, `packages/cli/aides/comptage-dependances.md`. Dépend de : 3.2 (même fichier de diagnostics). Agent : Codex, effort `medium`.
- [x] 3.4 (56c465c5) D3. `ucm guide` imprime la vue résolue de chaque combinaison que l'hôte atteint, calculée par `resoudreOccurrence` du kit. Le test de Button montre les peintures des tailles `large` et `small`.
  - Fichiers : `packages/cli/src/vues-resolues.mjs` (nouveau), `packages/cli/src/guide.mjs`, `packages/cli/procedure.md`. Dépend de : rien. Agent : `implementeur-exigeant`. La section « Vues résolues des pièces » croise les axes exposés de chaque pièce, regroupe les variants de l'hôte de même vue, et pèse 5 230 octets sur Button (+14 %). La reconstruction de 5.2 dira si sa forme suffit.
- [x] 3.5 (ef14220f) D11, côté CLI. `aides.mjs`, `conventions.mjs` et le commentaire écrit par `ucm init` (`fichiers-du-consommateur.mjs`) disent la même place pour la ligne « Contrôle : ». Règle tenue par `conventions.mjs` et ses tests : la ligne vaut pour l'aide de sa section ; avant la première section, pour l'aide `composant`, sans répondre à la question `controles`. L'avertissement et le commentaire le disent maintenant ; le Playground se règle en 4.2.
  - Fichiers : `packages/cli/src/aides.mjs`, `fichiers-du-consommateur.mjs`, `packages/cli/README.md`, `packages/cli/tests/commande-aides.test.mjs`. Dépend de : rien. Agent : `implementeur`.

## Étape 4. Les skills et les conventions du Playground

- [x] 4.1 (d8e0af30) D13. La procédure qu'imprime `ucm guide` dit que le code d'une dépendance se lit seulement pour son API, et que l'écriture d'un token vient de l'aide `resolution-token` et des conventions. Elle interdisait déjà un composant voisin pris comme modèle. La skill `consommer-contrat` renvoie au guide, et le relais `ucm-implementer` ne recopie aucune règle : ni l'un ni l'autre ne change.
  - Fichiers : `packages/cli/procedure.md`. Dépend de : rien. Agent : la conversation principale.
- [x] 4.2 (6cb9470a) D11, D14, D27. Décision du mainteneur : une réponse valable pour tout repository TypeScript et CSS va dans le produit, pas dans le Playground. Les aides `attributs-natifs` (`Omit<…, keyof <identifiant>PropsDuContrat>`), `controles`, `focus-clavier`, `chargement-feuilles` et `portee-mode` de la CLI reçoivent une écriture par défaut et gardent leur question, que `ecritures-par-defaut: non` rend au développeur. `UCM-Playground/.ucm/conventions.md` répond aux deux ancrages qui restent, `identifiants` et `icone-composant`, et `src/main.tsx` charge `index.css` avant `App`.
  - Fichiers : `packages/cli/aides/` (cinq aides), `packages/cli/src/{guide,aides,fichiers-du-consommateur}.mjs`, `packages/cli/README.md`, leurs tests ; `UCM-Playground/.ucm/conventions.md`, `UCM-Playground/src/main.tsx`. Dépend de : 3.1, 3.5. Agent : la conversation principale.

## Étape 5. Publication et recette

- [ ] 5.1 Publier `@ucm-kit/core`, `@ucm-kit/cli` et `@ucm-kit/adapter-typescript`, avec D12, par la skill `publier-paquets`.
  - Dépend de : 1.1, 1.2, 1.3, 1.4, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 3.4, 3.5, 4.1, 4.2. Agent : la conversation principale.
- [ ] 5.2 Rejouer à froid Icon, Button, Alert, TileLink et StressTest, comme en P22 12.11, sur les contrats que le mainteneur a réexportés. Chaque défaut D1 à D30 est fermé ou rangé dans une case nouvelle.
  - Dépend de : 5.1. Agent : cinq agents Sonnet sans contexte, deux à la fois.

## Décisions du 21/12

Q7 (D21) : un composant suit le thème de l'écran. Le contrat ne publie pas le mode forcé d'une pièce ; Architect le signale (2.4), et le designer retire le mode forcé ou le garde tel quel.

Q8 (D24) : le défaut d'un échange publie le réglage de son instance (1.4).

# Plan de P34 : sceau de validation

Ce plan suit la piste P34 de `docs/notes/Recherches/Evolutions globales/pistes.json` et les décisions de la [recherche](./RECHERCHE-SCEAU-DE-VALIDATION.md#décisions-du-mainteneur). Chaque case cochée porte le hash de son commit. La case 4.4 du [plan de P23](../Plugin%20Exporter/PLAN-MODE-TOKENS.md) attend ce plan : elle dessine dans le pied du mode Composant le refus que pose la case 4.1 ci-dessous.

## Règle du plan

- Le sceau sert seulement le mode structure UCM. Le signal est la déclaration du fichier lue par `architectureDuDocument` du kit (`packages/kit/src/referentiel/produits.ts`), seule lecture admise : seule la valeur `ucm` fait poser, montrer ou exiger un sceau. Un fichier `libre` ou sans déclaration ne voit aucun sceau, aucun état « sans sceau » ni aucun renvoi vers Architect, dans Architect comme dans l'Exporter. Chaque lot de code teste ce cas.
- L'empreinte est celle du contrat publié, sans `meta` ni diagnostics (décision 1). Les deux plugins la calculent par la même fonction du kit, sur le contrat que la même fonction du socle assemble. Aucune règle de projection ne s'écrit dans un plugin.
- Les tests emploient des composants inventés (`BaliseAction`, `Pastille`, la pièce `.anneau`).
- Chaque lot de code commence par ses tests rouges, et en donne le nombre avant le code.
- Le lot 2.1 change le contenu publiable du kit : il monte le chiffre du bas de sa version, avec `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur et les tests de la racine. Les paquets se publient une seule fois, à la case 5.3.
- P23 écrit dans `packages/plugin-exporter/` lot après lot. Le lot 4.1 prend place dans cette file : il commence par `git status` et attend qu'aucun fichier de `src/` de l'Exporter ne porte de modification d'un autre lot.
- Un texte destiné au designer s'écrit avec la skill `rediger-diagnostics-ucm`. Les textes de l'Exporter vont dans son catalogue et passent par Codex à la case 7.1 de P23.
- Aucun agent ne fait de geste dans Figma. Les gestes du mainteneur sont les cases 5.4 et 5.5.

## Étape 1. Conception

- [x] 1.1 (d6e4caf2) Recherche de Codex et décisions du mainteneur sur les questions Q1 à Q10.

## Étape 2. Kit

- [x] 2.1 (2024978d) Empreinte du contrat et forme du sceau. Agent : Codex, ou `implementeur` si Codex manque de quota. Dépend de : 1.1.
  - Objectif : `packages/kit/src/protocoles/sceau.ts` (créé) porte la projection canonique d'un contrat (sans `meta` ni diagnostics, clés des objets triées, ordre des tableaux gardé), un SHA-256 pur sans dépendance, car le sandbox de Figma n'offre pas d'API de chiffrement documentée, et `empreinteDuContrat(contrat)`. Il définit la forme du sceau (`version`, `empreinteVersion`, `moteurVersion`, `date`, `empreinte`, `ignores` triés), `ecrireLeSceau` qui refuse au-delà de 100 kB, `lireLeSceau(texte)` qui rend `absent`, `illisible`, `futur` ou le sceau, et `verdictDuSceau(sceau, empreinte, ignores, versions)` qui rend `valide` ou la raison du refus : absent, périmé (empreinte, ignorés ou version), illisible, futur. La clé `sceau-validation` entre dans `CLES_D_ARCHITECT` de `packages/kit/src/referentiel/produits.ts`, sous `ESPACE_ARCHITECT`. `packages/kit/src/protocoles/index.ts` exporte le tout.
  - Tests : (1) le SHA-256 pur égale `node:crypto` sur la chaîne vide, « abc », un texte de 1 Mo et un texte accentué ; (2) deux contrats égaux aux clés rangées dans deux ordres donnent la même empreinte ; (3) changer `meta` ou les diagnostics ne change pas l'empreinte ; (4) changer un token cité, une variante, une entrée de `pieces` ou l'ordre d'un tableau la change ; (5) chaque raison de `verdictDuSceau` ; (6) un sceau de plus de 100 kB est refusé à l'écriture ; (7) une version d'enveloppe supérieure donne `futur`.
  - Fin : `npm run test --workspace @ucm-kit/core`, `node scripts/run-tests.cjs`, `npm run typecheck`.

## Étape 3. Architect

- [x] 3.1 (eb6314e9) Contrat assemblé en fin d'analyse. Agent : `implementeur-exigeant` (le contrat d'Architect et celui de l'Exporter doivent rester égaux). Dépend de : 1.1.
  - Objectif : l'analyse d'Architect (`packages/plugin-architect/src/sandbox/analyse.ts`) assemble le contrat 15.0 du composant par la fonction du socle que l'Exporter appelle (`assemblerEn15`, `packages/plugin-socle/src/composant/contract/assemblageDesPieces.ts`), sur le résultat du moteur qu'elle calcule déjà, sans second parcours de Figma. Une pièce interne analysée seule n'assemble rien : le contrat de son hôte la décrit (décision 3).
  - Tests : (1) pour un `BaliseAction` inventé à deux variantes et une pièce `.anneau`, le contrat d'Architect égale celui que publie l'Exporter (`packages/plugin-exporter/tests/`), hors `meta` ; (2) une pièce analysée seule n'assemble aucun contrat ; (3) la durée de l'analyse s'écrit dans le test, sans en faire un échec.
  - Fin : `npm run test:paquet -- architect`, `npm run test:paquet -- socle`, `npm run typecheck`.
- [x] 3.2 (edfd2a2b) Pose du sceau. Agent : `implementeur-exigeant`. Dépend de : 2.1, 3.1.
  - Objectif : dans un fichier dont la déclaration est `ucm`, Architect pose le sceau sur le component set ou sur le composant autonome (décisions 3 et 6) quand l'analyse est complète, que son statut final n'est pas partiel, et qu'aucun constat visible n'est de type `bloquant`, `corriger` ou `verifier` (`packages/kit/src/controles/constat.ts`). Après une correction écrite, la pose attend la réanalyse. Après Ignorer, elle recalcule les constats avec les clés écrites. « Ne plus proposer » ne compte pas comme Ignorer. La pose prend le verrou d'écriture et vérifie la génération du sujet, comme `packages/plugin-architect/src/sandbox/ignores.ts`. Une validation identique garde sa date et n'écrit rien. Une écriture refusée laisse l'état « sceau non posé » avec sa raison. Un nouveau constat ouvert ne retire pas le sceau : l'empreinte suffit à le périmer.
  - Tests : (1) une analyse sans constat ouvert pose le sceau, dont l'empreinte égale celle du contrat ; (2) un constat `verifier` ouvert retient la pose ; (3) Ignorer le dernier constat ouvert pose le sceau, avec l'ignoré dans `ignores` ; (4) une correction écrite, puis la réanalyse, pose le sceau ; (5) une seconde analyse identique n'écrit rien ; (6) une écriture refusée rend « sceau non posé » ; (7) un fichier `libre` ou sans déclaration ne reçoit aucun sceau ; (8) une pièce interne ne reçoit aucun sceau.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 3.3 (6ac3caa3) État du sceau dans l'interface d'Architect. Conversation principale, skill `rediger-diagnostics-ucm`, puis `implementeur`. Dépend de : 3.2.
  - Objectif : le bilan du composant dit que le composant est validé pour l'export, ou pourquoi le sceau n'est pas posé (constat ouvert, écriture refusée). Dans un fichier `libre` ou sans déclaration, le bilan ne parle pas du sceau. Un état de galerie par cas, dont le fichier `libre`.
  - Textes validés par le mainteneur. Sceau posé ou déjà valide (alerte `tenu`) : « Validé pour l’export. » Constats ouverts (alerte `verifier`) : « Pas encore validé pour l’export. n constats restent ouverts. Corrigez-les ou ignorez-les. », au singulier « 1 constat reste ouvert. Corrigez-le ou ignorez-le. » Analyse partielle : « Pas validé pour l’export. L’analyse n’a pas tout lu. Relancez l’analyse. » Contrat non assemblé : « Pas validé pour l’export. Architect n’a pas pu décrire ce composant. Relancez l’analyse. S’il reste, signalez-le par Rapport. » Écriture refusée : « Pas validé pour l’export. Figma n’a pas laissé enregistrer la validation. Vérifiez que vous pouvez modifier ce fichier, puis relancez l’analyse. » La ligne se place sous le résumé du panneau d’analyse.
  - Fin : `npm run test:paquet -- architect`, `npm run fidelite --workspace ucm-architect-plugin` sans écart nouveau face à `_local/p23/fidelite-base-67328f94.log`.
- [x] 3.4 (3fec3d6b) Marque du sceau visible dans Figma : recherche et maquette. Conversation principale, un `chercheur` par question. Dépend de : 3.2.
  - Exigence du mainteneur : chaque composant d'un fichier `ucm` montre dans Figma son état de validation, lisible d'un coup d'œil par un designer, sans ouvrir de plugin. Les données partagées où vit le sceau ne se voient pas dans Figma.
  - Questions : (1) les annotations (`node.annotations`, catégorie colorée par `figma.annotations.addAnnotationCategoryAsync`) s'écrivent-elles depuis un plugin en mode Design, se voient-elles sur le canevas en mode Design, et sur les instances ? (2) que montrent `setRelaunchData` et le panneau des propriétés ; (3) un calque témoin à côté du component set, posé comme l'instance des règles d'usage ; (4) comment chaque option dit qu'une retouche faite après la pose, plugin fermé, rend l'état incertain (la marque montre la date de la validation, l'Exporter juge sur l'empreinte) ; (5) ce que l'option écrit dans Figma et son point d'annulation.
  - Ce que chaque option doit tenir : la marque n'entre pas dans le contrat, donc pas dans l'empreinte ; son écriture ne périme pas l'analyse (même règle que les données de plugin dans `porteeDuChangement`) ; elle n'existe que dans un fichier `ucm` ; une pièce interne n'en porte pas.
  - Sortie : la recherche complète `RECHERCHE-SCEAU-DE-VALIDATION.md`, et une maquette HTML montre chaque option sur un composant dans Figma (validé, non validé, retouché depuis la validation), avec ses questions au mainteneur.
- [ ] 3.5 Pose de la marque visible. Agent : `implementeur-exigeant`. Dépend de : 3.4 et la décision du mainteneur.
  - Objectif et tests : écrits après la décision de 3.4. La case 5.4 ajoute le relevé de la marque dans Figma.

## Étape 4. Exporter

- [ ] 4.1 Refus d'un composant sans sceau valide. Agent : `implementeur-exigeant`. Dépend de : 2.1, 3.1, et la case 4.3 de P23.
  - Objectif : l'Exporter lit la déclaration par `architectureDuDocument(figma.root)` du kit. En `ucm`, il exige un sceau valide ; sans déclaration ou en `libre`, il n'exige rien (décision 7) ; une déclaration illisible ou future refuse, car le fichier peut être en structure UCM ; son explication ne parle pas du sceau et demande d'ouvrir le fichier dans UCM Architect. À l'analyse, il calcule l'empreinte du contrat qu'il assemble et rend le verdict du sceau. Au lancement de Publier et du téléchargement local (décision 9), il relit le sceau, recalcule l'empreinte sur la même acquisition que le contrat publié, et refuse si le verdict n'est pas `valide`. Le refus est un état distinct des avertissements de `verdictDePrevol` (`packages/plugin-exporter/src/prevol.ts`). L'Exporter n'écrit rien dans le document. Le texte du refus est provisoire jusqu'à la case 7.1 de P23.
  - Tests, dans `packages/plugin-exporter/tests/code.test.ts`, du message `publier` au contenu passé à `Forge.publier` ou au message `download` : (1) un composant scellé publie ; (2) une retouche qui change le contrat après la pose refuse Publier et le téléchargement ; (3) une retouche sans effet sur le contrat publie ; (4) un ignoré retiré après la pose refuse ; (5) un fichier sans déclaration, puis un fichier `libre`, publient sans sceau, sans calcul d'empreinte et sans état « sans sceau » envoyé à l'interface ; (6) une déclaration future refuse ; (7) une retouche entre l'analyse et Publier refuse ; (8) l'Exporter n'appelle jamais `setSharedPluginData`.
  - Fin : `npm run test:paquet -- exporter`, `npm run typecheck`.

## Étape 5. Documents, publication et recette

- [ ] 5.1 Documents. Conversation principale. Dépend de : 3.3, 4.1. `packages/plugin-architect/SPEC.md` : forme du sceau, condition de pose. `packages/plugin-exporter/SPEC.md` : le refus et l'exemption. `CONCEPT.md` : le sceau entre Architect et l'Exporter. `docs/guides/POUR-LES-DESIGNERS.md` : valider dans Architect avant d'exporter.
- [ ] 5.2 Vérification complète par un `verificateur` : `npm test`, `npm run typecheck`, `npm run build`, `npm run vues`, puis `npm run build:plugin -- architect` et `npm run build:plugin -- exporter`. Dépend de : 5.1.
- [ ] 5.3 Publication de `@ucm-kit/core`, de la CLI et de l'adaptateur, selon la skill `publier-paquets`. Dépend de : 5.2.
- [ ] 5.4 (mainteneur). Relevés Figma de la section « Survie du sceau dans Figma » de la recherche. Aucun lot ne les attend : un sceau perdu demande seulement une nouvelle validation. Leurs résultats complètent la recherche.
- [ ] 5.5 (mainteneur). Recette dans Figma : un composant validé par Architect publie ; une retouche de l'hôte, puis d'une pièce interne, refuse l'export avec le renvoi vers Architect ; un déplacement sur la page publie ; un fichier sans déclaration publie. Dépend de : 5.3 et la case 4.4 de P23.
- [ ] 5.6 Archivage du sujet. Skill `archiver-un-sujet`. Dépend de : 5.5.

## Ordre et parallélisme

1. 2.1 (kit) et 3.1 (Architect, socle) en parallèle : ils n'écrivent pas dans le même paquet.
2. 3.2, puis 3.3, dans Architect. 3.4 en parallèle de 3.3 ; 3.5 après la décision du mainteneur sur 3.4.
3. 4.1 dans la file de l'Exporter de P23, après la case 4.3 de P23.
4. Étape 5.

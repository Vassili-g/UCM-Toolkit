# Plan de P48, la vitesse de l'Exporter

Ce plan retire de l'Exporter les calculs que rien n'a demandés. La recherche [RECHERCHE-VITESSE-DE-L'EXPORTER.md](./RECHERCHE-VITESSE-DE-L'EXPORTER.md) donne les déclencheurs, les mesures et les décisions D1 à D5.

## Règle du plan

Chaque case cochée porte le hash de son commit. Un lot ne change ni le contrat publié ni `tokens.json` : les tests d'équivalence et de garde existants restent verts sans retouche. Chaque lot ajoute un test qui compte des appels, jamais une durée. Le plan ne touche pas le kit, donc aucun paquet ne se publie ; l'Exporter se reconstruit par `npm run build:plugin -- exporter`.

## Cibles

Mesurées dans Figma sur le fichier du client, validées par le mainteneur : une case cochée répond en moins de 100 ms, le contenu est à jour en moins de 300 ms, Publier dure moins d'une seconde, et au repos le plugin n'appelle pas Figma. Une case cochée qui fige l'interface plus de 500 ms est refusée, quel que soit le compromis. Le calcul lourd quitte donc le sandbox pour un Worker de l'interface, sans attendre la fin de la recherche. Si le Worker dépasse encore 500 ms, la garde des modes perdus passe à Publier seulement, avec l'accord du mainteneur. Les compromis radicaux sont admis, à une condition : `tokens.json` et le contrat restent identiques à l'octet, et la garde d'exécution de P23 1.17 reste.

## Étape 0. Mesurer dans Figma, puis chercher

L'étape remplace l'ancienne case 1.0. Codex mesure, cherche et prototype ; seules les options mesurées dans Figma entrent à l'étape 1, que la conversation principale réécrit en 0.6.

- [x] 0.1 (08760ba1) Sonde et banc. La console écrit `[ucm:mesure-tokens]` à chaque construction et à chaque vérification. Une commande de menu « Banc de vitesse » rejoue chaque déclencheur du mode Tokens sur le fichier ouvert, mesure la relecture du composant sélectionné, sur les objets de Figma et sur un instantané en objets simples, et rend un JSON de chiffres sans aucun nom. Un banc local fait les mêmes passages sous Node et sous QuickJS sur `fichierDeTaille`. Test : le contenu construit sur l'instantané égale celui construit sur la lecture.
  - Dépend de : rien. Agent : Codex (`_local/p48/codex/PROMPT-0.1.md`).
- [ ] 0.2 (mainteneur). Premier passage du banc dans Figma sur le fichier du client ; le JSON va dans `_local/p48/`.
  - Dépend de : 0.1. Agent : le mainteneur, après `npm run build:plugin -- exporter` par la conversation principale.
- [ ] 0.3 Recherche des options, d'après les chiffres de 0.2 : moteur du sandbox, coût des lectures de l'hôte, calcul dans un Worker de l'interface (déjà fait par Architect), calcul incrémental, travail refait à Publier, choix passés à remettre en cause. Pour le mode Composant, la recherche cherche comment P34 garde en direct la validité du composant affiché sans exporter le jeu toutes les 1,5 s : coût mesuré en 0.2, événements de Figma, signature moins chère, rythme adaptatif. Livrable : une section « Options » de la recherche, avec un tableau d'options avec gain, certitude, coût, garantie touchée et test d'équivalence.
  - Dépend de : 0.2. Agent : Codex, effort `high`, recherche web permise.
- [ ] 0.4 Prototypes des deux ou trois meilleures options, derrière un réglage du banc, avec un test qui compare leur sortie à l'implémentation actuelle.
  - Dépend de : 0.3. Agent : Codex.
- [ ] 0.5 (mainteneur). Second passage du banc dans Figma, prototypes compris.
  - Dépend de : 0.4. Agent : le mainteneur.
- [ ] 0.6 Options retenues d'après 0.5, et réécriture de l'étape 1.
  - Dépend de : 0.5. Agent : la conversation principale.

## Étape 1. Mode Tokens

Le mode Tokens est le plus lent pour le mainteneur. 1.1 et 1.2 se réécrivent en 0.6.

- [ ] 1.1 Mémoire par lecture dans `modesPerdus` (D4). Dans `packages/plugin-exporter/src/tokens/exportTokens.ts`, garder dans une `WeakMap` indexée par l'objet `LectureDesVariables` l'export complet que construit `construireSansLesPertes(lecture, undefined, false, true)`, son index `indexerTokensDtcg`, sa table `documents`, sa mémoire `lire`, ses axes, ses contextes et `variablesCompletes`. Dans `lire`, calculer la clé de chaque contexte une fois (table des contextes, pas de `JSON.stringify` par lecture), et suivre les chemins visités sans copier l'ensemble à chaque appel. Écrire `[ucm:mesure-tokens]` et la durée de chaque `construireEtMontrer` dans la console de `code.ts`. Test : une case cochée puis une autre sur la même lecture construisent l'export complet une seule fois ; `verifierLExport` le construit une seule fois ; les tests d'équivalence, de garde et de modes perdus passent sans retouche.
  - Dépend de : 0.6. Agent : `implementeur`.
- [ ] 1.2 Mesurer à nouveau avec le banc de la recherche (300 et 1 500 variables) et écrire les chiffres dans la section 2 de la recherche. Objectif : `construireLeContenu` divisé au moins par deux à 1 500 variables.
  - Dépend de : 1.1. Agent : la conversation principale.

## Étape 2. Mode Composant

- [ ] 2.1 Relecture au retour sur le plugin (D1). Retirer le minuteur `RELECTURE_DU_DESSIN_MS` et `programmerLaRelecture` de `packages/plugin-exporter/src/code.ts`. L'interface envoie un message `regard` au `mouseenter` du document et au `focus` de la fenêtre, au plus une fois par seconde ; `messages.ts` le déclare. Sur `regard`, et sur un `selectionchange` qui resélectionne le sujet affiché, le sandbox compare la signature quand aucune opération ne court ; une signature changée relance l'analyse sans le délai de 800 ms. Publier et Télécharger relisent la signature d'abord : changée, ils refusent avec un texte de `ui/textes.ts` (« Le composant a changé depuis l'analyse. L'analyse reprend. Publiez quand elle est finie. ») et relancent l'analyse. Tests : au repos, aucun `exportAsync` pendant 10 s de minuteurs simulés ; un `regard` lit la signature une fois ; une retouche suivie de Publier refuse et relance l'analyse.
  - Dépend de : 0.3. D1 perd la validité affichée en direct que P34 demande quand le designer reste sur le canevas ; la case se réécrit d'après l'option que retient 0.3. Agent : Codex.
- [ ] 2.2 Une lecture des règles par analyse (D2). `analyserComposant` crée les `inventaires` de l'analyse (`creerInventairesDeLaDemande`), les passe au moteur, et `afficherLeSujet` lit les règles par `inventaires.reglesDeLaPage`. Test : une analyse appelle `findAllWithCriteria` sur la page une fois pour les textes, au lieu de trois.
  - Dépend de : 2.1. Agent : `implementeur`.
- [ ] 2.3 Verdict du sceau repris à Publier (D3). Quand la signature lue par 2.1 égale celle de l'analyse, `refusDuSceau` reprend le jugement gardé dans `AnalyseGardee.sceau` au lieu de projeter le composant. Test : Publier sur un dessin inchangé ne lance aucune projection ; sur un sceau retiré entre-temps, la signature change et Publier refuse.
  - Dépend de : 2.1. Agent : `implementeur`.

## Étape 3. Fin

- [ ] 3.1 Vérification complète (`npm test`, `npm run typecheck`, `npm run build`), puis `npm run build:plugin -- exporter`.
  - Dépend de : 1.2, 2.2, 2.3. Agent : `verificateur`, puis la conversation principale.
- [ ] 3.2 (mainteneur). Recette dans Figma : mode Composant sur Button, 30 s au repos sans gel, puis une retouche et un retour sur le plugin qui relance l'analyse ; mode Tokens sur le fichier du client, dix cases cochées, et la durée `[ucm:mesure-tokens]` de la console.
  - Dépend de : 3.1. Agent : le mainteneur.
- [ ] 3.3 (mainteneur). Trancher Q1 et Q2 de la recherche d'après la recette.
  - Dépend de : 3.2. Agent : le mainteneur.

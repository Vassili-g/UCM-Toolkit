# Plan de P48, la vitesse de l'Exporter

Ce plan retire de l'Exporter les calculs que rien n'a demandés. La recherche [RECHERCHE-VITESSE-DE-L'EXPORTER.md](./RECHERCHE-VITESSE-DE-L'EXPORTER.md) donne les déclencheurs, les mesures et les décisions D1 à D5.

## Règle du plan

Chaque case cochée porte le hash de son commit. Un lot ne change ni le contrat publié ni `tokens.json` : les tests d'équivalence et de garde existants restent verts sans retouche. Chaque lot ajoute un test qui compte des appels, jamais une durée. Le plan ne touche pas le kit, donc aucun paquet ne se publie ; l'Exporter se reconstruit par `npm run build:plugin -- exporter`.

## Étape 1. Mode Tokens

Le mode Tokens est le plus lent pour le mainteneur. Il demande une analyse plus profonde que le profil de la recherche, à la recherche de solutions radicales ; 1.1 et 1.2 se révisent d'après elle.

- [ ] 1.0 Analyse approfondie du mode Tokens : profil de chaque déclencheur sur un fichier de la taille de celui du client, part de `lireLesVariables` dans Figma, et pistes radicales (calcul incrémental par case cochée, construction hors du sandbox dans l'interface, garde calculée une seule fois par lecture). Écrire les mesures et les options dans la section 2 de la recherche, puis réviser 1.1 et 1.2.
  - Dépend de : rien. Agent : la conversation principale, quand le mainteneur la lance.
- [ ] 1.1 Mémoire par lecture dans `modesPerdus` (D4). Dans `packages/plugin-exporter/src/tokens/exportTokens.ts`, garder dans une `WeakMap` indexée par l'objet `LectureDesVariables` l'export complet que construit `construireSansLesPertes(lecture, undefined, false, true)`, son index `indexerTokensDtcg`, sa table `documents`, sa mémoire `lire`, ses axes, ses contextes et `variablesCompletes`. Dans `lire`, calculer la clé de chaque contexte une fois (table des contextes, pas de `JSON.stringify` par lecture), et suivre les chemins visités sans copier l'ensemble à chaque appel. Écrire `[ucm:mesure-tokens]` et la durée de chaque `construireEtMontrer` dans la console de `code.ts`. Test : une case cochée puis une autre sur la même lecture construisent l'export complet une seule fois ; `verifierLExport` le construit une seule fois ; les tests d'équivalence, de garde et de modes perdus passent sans retouche.
  - Dépend de : 1.0. Agent : `implementeur`.
- [ ] 1.2 Mesurer à nouveau avec le banc de la recherche (300 et 1 500 variables) et écrire les chiffres dans la section 2 de la recherche. Objectif : `construireLeContenu` divisé au moins par deux à 1 500 variables.
  - Dépend de : 1.1. Agent : la conversation principale.

## Étape 2. Mode Composant

- [ ] 2.1 Relecture au retour sur le plugin (D1). Retirer le minuteur `RELECTURE_DU_DESSIN_MS` et `programmerLaRelecture` de `packages/plugin-exporter/src/code.ts`. L'interface envoie un message `regard` au `mouseenter` du document et au `focus` de la fenêtre, au plus une fois par seconde ; `messages.ts` le déclare. Sur `regard`, et sur un `selectionchange` qui resélectionne le sujet affiché, le sandbox compare la signature quand aucune opération ne court ; une signature changée relance l'analyse sans le délai de 800 ms. Publier et Télécharger relisent la signature d'abord : changée, ils refusent avec un texte de `ui/textes.ts` (« Le composant a changé depuis l'analyse. L'analyse reprend. Publiez quand elle est finie. ») et relancent l'analyse. Tests : au repos, aucun `exportAsync` pendant 10 s de minuteurs simulés ; un `regard` lit la signature une fois ; une retouche suivie de Publier refuse et relance l'analyse.
  - Dépend de : rien. Agent : `implementeur`.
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

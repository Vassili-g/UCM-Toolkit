# Plan de P47, les styles en tokens

Ce plan publie les styles locaux de texte, d'ombre et de dégradé dans `tokens.json`. La recherche [RECHERCHE-STYLES-EN-TOKENS.md](./RECHERCHE-STYLES-EN-TOKENS.md) donne la forme publiée, les conversions et les décisions Q1 à Q6. Chaque lot de l'étape 3 a ses fichiers, ses tests et son agent. Le lot 4.9 de P49 a livré la place des styles dans le mode Tokens. Les lots de P47 peuvent commencer sur cette base. La revue, la publication et la recette de P49 restent ouvertes dans son plan.

## Règle du plan

Chaque case cochée porte le hash de son commit. Aucune donnée ni aucun nom du fichier client n'entre dans un fichier suivi : les relevés restent dans `_local/p23/styles/`. Les paquets se publient ensemble à la fin du plan.

## Étape 1. Relevé et décisions

- [x] 1.1 (a9be524c) (mainteneur). Lancer le plugin de relevé de `_local/p23/styles/releve-styles/` sur le fichier du client et déposer le JSON dans `_local/p23/styles/releve-styles/resultats/`. Mode d'emploi : section 5 de la recherche.
  - Dépend de : rien. Agent : le mainteneur.
- [x] 1.2 (cfb3d672) (mainteneur). Trancher Q4 : les valeurs en dur sont-elles publiées, avec une mention « à vérifier » ? Section 8 de la recherche. Décidé le 11 décembre : publiées avec une mention non bloquante en structure libre, bloquantes en structure UCM, relevées par UCM Architect dans les deux structures.
  - Dépend de : rien. Agent : le mainteneur.
- [x] 1.3 (a9be524c) Lire le relevé : comptes des trois sortes, unités des interlignes, liaisons des ombres et du dégradé, interlignes « Auto », flous, polices inconnues. Écrire dans la recherche la règle de conversion ou le refus de chaque cas rencontré.
  - Dépend de : 1.1. Agent : la conversation principale.
- [x] 1.4 (d4ac3b7b) Correction automatique d'Architect en structure UCM. Refusée : aucune règle écrite ne donne un seul candidat, et la fusion des dossiers par point de rupture demande une décision (section 8.1, quatre questions). Dire si une règle écrite du référentiel (nom UCM du style, nom de la variable de typographie, modes) donne pour chaque champ en dur un seul candidat, et ce que devient un style rangé par point de rupture quand ses champs se lient (section 8 de la recherche). Rendre la règle retenue, ou la raison du refus, dans la recherche.
  - Dépend de : 1.2. Agent : Codex, relu par la conversation principale.

## Étape 2. Écran du mode Tokens

- [x] 2.1 (22ed1509) Recherche d'interface : comment les outils du marché (Tokens Studio, Supernova, Specify, plugins d'export de styles) présentent le choix des styles à côté des variables, leurs dossiers, leurs erreurs et leurs changements. Une question par `chercheur`.
  - Dépend de : rien. Agent : `chercheur`.
- [x] 2.2 (07d3dec4) Maquette sur la galerie réelle du mode Tokens, dans `docs/notes/Recherches/Styles en tokens/Maquettes/`, qui reprend les formes validées de P23 : cartes des styles, dossiers, style qui bloque, mention des valeurs en dur en structure libre et blocage en structure UCM, pied, Publier grisé pendant la vérification du Worker (P48, case 2.3), bande des changements avec un champ modifié. Elle se termine par sa table de questions.
  - Dépend de : 1.3, 2.1. Agent : la conversation principale.
- [x] 2.3 (43c257ad) (mainteneur). Valider la maquette et répondre à ses questions. Le mainteneur a validé le mode Tokens avec styles dans la proposition de P49 ([MAQUETTE-PROPOSITION.html](../Refonte%20de%20l'Exporter/Maquettes/MAQUETTE-PROPOSITION.html)) : groupe « Styles » sous les collections, signe par sorte (Textes, Ombres, Dégradés), dépendance montrée seulement quand elle change un style. P49 livre la place du groupe (lot 4.9), P47 la remplit.
  - Dépend de : 2.2, puis de la piste de refonte de l'Exporter choisie dans P49 (cases 2.3 et 3.1 de [PLAN-REFONTE-DE-L'EXPORTER.md](../Refonte%20de%20l'Exporter/PLAN-REFONTE-DE-L'EXPORTER.md)) : la maquette du mode Tokens sera reprise dans cette piste. Agent : le mainteneur.
- [x] 2.4 (8e5034d6) Maquette d'UCM Architect sur sa galerie réelle : le constat « à corriger » d'un style à valeurs en dur, avec les variables de même valeur, dans les deux structures, et la correction automatique en structure UCM si 1.4 la retient. Elle reprend les formes validées des constats d'Architect et se termine par sa table de questions.
  - Dépend de : 1.4. Agent : la conversation principale.
- [x] 2.5 (b034b7f2) (mainteneur). Valider la maquette d'Architect et répondre à ses questions. Le mainteneur a délégué les choix : chaque question suit la recommandation de la maquette.
  - Les constats des styles entrent dans le panneau Constats du mode Tokens, accessible aussi en structure libre.
  - Les styles se rangent dans les catégories existantes, plus Textes et Ombres. Chaque nom garde son dossier.
  - Chaque champ montre trois variables, puis un repli pour les suivantes.
  - Un champ sans candidat dit « Aucune variable de même valeur. » dans son encart.
  - Un dossier par point de rupture montre son chemin. Une aide dit que le mode du cadre fixe la valeur après liaison. La migration des dossiers reste hors de P47.
  - Une variable de même valeur est une ligne consultable, sans sélection ni bouton de liaison.
  - Chaque valeur montre sa collection et son mode. Le mode ne se déduit jamais du dossier du style.
  - Un espacement des lettres garde son pourcentage, avec sa mesure en pixels quand elle sert à chercher des variables.
  - En structure UCM, chaque carte dit que la publication sera refusée, au-dessus de ses champs.
  - Dépend de : 2.4. Agent : le mainteneur.

## Étape 3. Réalisation

- [x] 3.1 (56669a5d) Détailler les lots de réalisation dans ce plan, d'après la section 6 de la recherche, dont le circuit imposé par P48 (lecture copiée dans l'instantané, calcul dans le Worker de l'écran, repli du sandbox, verdict repris à Publier), l'analyse de Codex et la maquette validée. Lots : forme et version 4 du format, lecture et contrôle des composés dans le kit, lecture des styles par l'Exporter, choix du designer, construction, garde de publication, CSS et `ucm check`, bande des changements, textes, puis lecture des styles par Architect, son constat et sa correction si 1.4 la retient. Chaque lot a ses fichiers, ses tests et son agent.
  - Dépend de : 2.3, 2.5. Agent : la conversation principale.
- [x] 3.2 (95f9e1c0) Forme publiée et version 4. `docs/format/FORMAT.md` décrit le groupe réservé `styles`, ses trois branches, les conversions de la section 3 et l'extension `com.ucm.figmaStyle`. `packages/kit/src/format/tokens.ts` déclare les feuilles `typography`, `shadow` et `gradient`, `TOKENS_FORMAT_VERSION` passe à 4 et `VERSIONS_DE_TOKENS_LUES` garde 1 à 3. `CHANGELOG-FORMAT.md` reçoit la version 4, puis `npm run schema`.
  - Tests : un document de version 4 avec une feuille de chaque sorte se lit ; un document de version 3 se lit sans changement ; une collection publiée nommée `styles` est refusée ; `schema.test.ts` passe.
  - Dépend de : 3.1. Agent : `implementeur-exigeant` (kit, CLI et adaptateur lisent le format).
- [x] 3.3 (8cc9ce75) Lecture et contrôle des composés dans le kit. Les références imbriquées d'un composé se résolvent par `packages/kit/src/format/references.ts`. Le contexte d'un composé est l'union des axes des tokens qu'il cite. Le catalogue de `controles/projection-dtcg.ts` lit les composés sans les prendre pour des variables.
  - Tests : un composé qui cite deux tokens d'axes différents se résout dans chaque contexte de l'union ; une référence absente dans un composé rend le même diagnostic que dans une feuille simple.
  - Dépend de : 3.2. Agent : `implementeur-exigeant`.
- [x] 3.4 (f597e68b) Lecture des styles par l'Exporter. `lireLesVariables` (`packages/plugin-exporter/src/tokens/exportTokens.ts`) lit les styles de texte, d'effet et de peinture une fois, sans charger de police. `liaisonsDesTextStyles` se déduit des copies. `lireEtCopierLesVariables` (`packages/plugin-exporter/src/code.ts`) mesure la lecture. `LectureDesVariables` les porte en objets simples, et `instantane.ts` les copie, les sérialise et les réhydrate. La trace `[ucm:mesure-tokens]` mesure cette lecture à part.
  - Tests : après la lecture, aucune propriété d'un style de Figma n'est relue ; un instantané avec styles fait l'aller-retour à l'identique ; aucun `loadFontAsync` n'est appelé.
  - Dépend de : 3.1. Agent : `implementeur`.
- [x] 3.5 (d17aeb4c) Construction des composés. `exportTokens.ts` construit les typographies, puis les ombres et les dégradés, selon le tableau de la section 3 et la règle des graisses de la section 5. Les cas sans forme DTCG bloquent : interligne « Auto », flou, police inconnue, valeur perdue entre deux modes. Une valeur en dur se publie en structure libre avec une mention non bloquante, et bloque en structure UCM (Q4).
  - Tests : un test par ligne du tableau de conversion ; chaque cas bloquant rend son constat avec le style, le champ et le geste ; la même lecture rend des octets identiques dans le Worker et dans le sandbox.
  - Dépend de : 3.3, 3.4. Agent : `implementeur-exigeant`.
- [x] 3.6 (bcc552bb) Garde de publication. `garde.ts` et `contenuConstruit.ts` comparent chaque champ d'un composé dans les contextes de ses seuls axes. La table de référence paresseuse calcule un composé seulement quand la garde le compare. Publier reprend le verdict sur un instantané identique à l'octet.
  - Tests : un champ altéré d'un composé est refusé ; un style changé dans un dossier décoché relance la garde entière ; deux vérifications sur la même lecture construisent la référence une fois.
  - Dépend de : 3.5. Agent : `implementeur-exigeant`.
- [x] 3.7 (21882154) Choix du designer. `tokens/choix.ts`, `vueDuChoix.ts` et `rangement.ts` traitent les dossiers de styles comme les collections : case par dossier, rangée « Sans dossier », choix rangé sur le poste, nouvelles cartes cochées (Q3). Le groupe Styles posé par P49 (lot 4.9) reçoit une carte par sorte avec son signe, selon la proposition de P49.
  - Tests : une case de dossier met l'écran à jour sans calcul du sandbox ; la clé du choix compte les dossiers cochés ; Publier reste grisé jusqu'à la réponse du Worker.
  - Dépend de : 3.5. Agent : `implementeur-exigeant` (écran fidèle à la maquette).
- [x] 3.8 (1ca64cdf) CSS et `ucm check`. `packages/cli/src/tokens-css.mjs` écrit les composés en propriétés CSS, `tokens-references.mjs` suit leurs références imbriquées, et `check.mjs` les contrôle.
  - Tests : sur une fixture de version 4, la feuille CSS porte une propriété par champ de typographie et une ombre en `box-shadow` ; `ucm check` refuse un composé qui cite un token absent.
  - Dépend de : 3.3. Agent : `implementeur`.
- [x] 3.9 (a3eb69b5) Bande des changements et textes. `changements.ts` aplatit un composé par champ, et la bande nomme le champ modifié (« taille 18 px → 20 px »). Les textes du designer passent par la skill `rediger-diagnostics-ucm`.
  - Tests : un champ changé rend une ligne qui le nomme ; un style ajouté apparaît en nouvelle avant le premier envoi.
  - Dépend de : 3.5, 3.7. Agent : Codex pour les textes, `implementeur` pour le code.
- [x] 3.10 (90e20a75) Constat des styles dans Architect. Architect lit les styles locaux et relève chaque champ en dur dans un constat « à corriger » du kit, avec les variables de même valeur, selon les choix de 2.5. Le constat entre dans le panneau Constats du mode Tokens, dans les deux structures. Aucune correction automatique (1.4).
  - Tests : un style à taille en dur rend son constat avec trois variables puis un repli ; un champ sans candidat dit qu'aucune variable n'a la même valeur ; un espacement des lettres garde son pourcentage.
  - Dépend de : 3.3. Agent : `implementeur-exigeant`.
- [x] 3.11 (c90083c2, 3c0ca6d2) Galeries et documents. États de galerie de l'Exporter et d'Architect pour chaque écran des maquettes ; `packages/plugin-exporter/SPEC.md`, `packages/plugin-architect/SPEC.md`, cartes et invariants touchés.
  - Dépend de : 3.7, 3.9, 3.10. Agent : `implementeur`, puis reconstruction des galeries par la conversation principale.

## Étape 4. Fin

- [x] 4.1 (paquets publiés en 0.21.15 par le run 49492103043, c9d96677) Vérification complète et publication des trois paquets ensemble.
  - Dépend de : 3.6, 3.8, 3.11. Agent : la conversation principale.
- [x] 4.2 (recette validée par le mainteneur ; l'export du fichier du client porte 108 typographies et 4 ombres, contrôlées par la lecture à froid de P50) (mainteneur). Recette dans Figma sur le fichier du client, puis comparaison de la sortie des styles avec celle de Supernova. Recette du constat d'Architect sur le même fichier.
  - Dépend de : 4.1. Agent : le mainteneur.

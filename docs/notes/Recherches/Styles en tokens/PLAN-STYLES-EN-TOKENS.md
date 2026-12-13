# Plan de P47, les styles en tokens

Ce plan publie les styles locaux de texte, d'ombre et de dégradé dans `tokens.json`. La recherche [RECHERCHE-STYLES-EN-TOKENS.md](./RECHERCHE-STYLES-EN-TOKENS.md) donne la forme publiée, les conversions et les décisions Q1 à Q6. Les lots de l'étape 3 se détaillent après la maquette validée, chacun avec ses fichiers et ses tests.

## Règle du plan

Chaque case cochée porte le hash de son commit. Aucune donnée ni aucun nom du fichier client n'entre dans un fichier suivi : les relevés restent dans `_local/p23/styles/`. Les paquets se publient ensemble à la fin du plan.

## Étape 1. Relevé et décisions

- [x] 1.1 (4e2a0d5c) (mainteneur). Lancer le plugin de relevé de `_local/p23/styles/releve-styles/` sur le fichier du client et déposer le JSON dans `_local/p23/styles/releve-styles/resultats/`. Mode d'emploi : section 5 de la recherche.
  - Dépend de : rien. Agent : le mainteneur.
- [x] 1.2 (0bc036cb) (mainteneur). Trancher Q4 : les valeurs en dur sont-elles publiées, avec une mention « à vérifier » ? Section 8 de la recherche. Décidé le 11 décembre : publiées avec une mention non bloquante en structure libre, bloquantes en structure UCM, relevées par UCM Architect dans les deux structures.
  - Dépend de : rien. Agent : le mainteneur.
- [x] 1.3 (4e2a0d5c) Lire le relevé : comptes des trois sortes, unités des interlignes, liaisons des ombres et du dégradé, interlignes « Auto », flous, polices inconnues. Écrire dans la recherche la règle de conversion ou le refus de chaque cas rencontré.
  - Dépend de : 1.1. Agent : la conversation principale.
- [x] 1.4 (d0c37edc) Correction automatique d'Architect en structure UCM. Refusée : aucune règle écrite ne donne un seul candidat, et la fusion des dossiers par point de rupture demande une décision (section 8.1, quatre questions). Dire si une règle écrite du référentiel (nom UCM du style, nom de la variable de typographie, modes) donne pour chaque champ en dur un seul candidat, et ce que devient un style rangé par point de rupture quand ses champs se lient (section 8 de la recherche). Rendre la règle retenue, ou la raison du refus, dans la recherche.
  - Dépend de : 1.2. Agent : Codex, relu par la conversation principale.

## Étape 2. Écran du mode Tokens

- [x] 2.1 (28d7a0b7) Recherche d'interface : comment les outils du marché (Tokens Studio, Supernova, Specify, plugins d'export de styles) présentent le choix des styles à côté des variables, leurs dossiers, leurs erreurs et leurs changements. Une question par `chercheur`.
  - Dépend de : rien. Agent : `chercheur`.
- [x] 2.2 (a000ee6c) Maquette sur la galerie réelle du mode Tokens, dans `docs/notes/Recherches/Styles en tokens/Maquettes/`, qui reprend les formes validées de P23 : cartes des styles, dossiers, style qui bloque, mention des valeurs en dur en structure libre et blocage en structure UCM, pied, Publier grisé pendant la vérification du Worker (P48, case 2.3), bande des changements avec un champ modifié. Elle se termine par sa table de questions.
  - Dépend de : 1.3, 2.1. Agent : la conversation principale.
- [x] 2.3 (67955685) (mainteneur). Valider la maquette et répondre à ses questions. Le mainteneur a validé le mode Tokens avec styles dans la proposition de P49 ([MAQUETTE-PROPOSITION.html](../Refonte%20de%20l'Exporter/Maquettes/MAQUETTE-PROPOSITION.html)) : groupe « Styles » sous les collections, signe par sorte (Textes, Ombres, Dégradés), dépendance montrée seulement quand elle change un style. P49 livre la place du groupe (lot 4.9), P47 la remplit.
  - Dépend de : 2.2, puis de la piste de refonte de l'Exporter choisie dans P49 (cases 2.3 et 3.1 de [PLAN-REFONTE-DE-L'EXPORTER.md](../Refonte%20de%20l'Exporter/PLAN-REFONTE-DE-L'EXPORTER.md)) : la maquette du mode Tokens sera reprise dans cette piste. Agent : le mainteneur.
- [x] 2.4 (fafa97d8) Maquette d'UCM Architect sur sa galerie réelle : le constat « à corriger » d'un style à valeurs en dur, avec les variables de même valeur, dans les deux structures, et la correction automatique en structure UCM si 1.4 la retient. Elle reprend les formes validées des constats d'Architect et se termine par sa table de questions.
  - Dépend de : 1.4. Agent : la conversation principale.
- [x] 2.5 (mainteneur). Valider la maquette d'Architect et répondre à ses questions. Le mainteneur a délégué les choix : chaque question suit la recommandation de la maquette.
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

- [ ] 3.1 Détailler les lots de réalisation dans ce plan, d'après la section 6 de la recherche, dont le circuit imposé par P48 (lecture copiée dans l'instantané, calcul dans le Worker de l'écran, repli du sandbox, verdict repris à Publier), l'analyse de Codex et la maquette validée. Lots : forme et version 4 du format, lecture et contrôle des composés dans le kit, lecture des styles par l'Exporter, choix du designer, construction, garde de publication, CSS et `ucm check`, bande des changements, textes, puis lecture des styles par Architect, son constat et sa correction si 1.4 la retient. Chaque lot a ses fichiers, ses tests et son agent.
  - Dépend de : 2.3, 2.5. Agent : la conversation principale.

## Étape 4. Fin

- [ ] 4.1 Vérification complète et publication des trois paquets ensemble.
  - Dépend de : 3.1. Agent : la conversation principale.
- [ ] 4.2 (mainteneur). Recette dans Figma sur le fichier du client, puis comparaison de la sortie des styles avec celle de Supernova. Recette du constat d'Architect sur le même fichier.
  - Dépend de : 4.1. Agent : le mainteneur.

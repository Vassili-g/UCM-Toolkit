# Plan de P43 : lisibilité des constats

Ce plan suit la piste P43 de `docs/notes/Recherches/Evolutions globales/pistes.json` et la maquette v2 de [MAQUETTE-ARCHETYPES.html](./MAQUETTE-ARCHETYPES.html), validée par le mainteneur avec ses six propositions (Q1 à Q6). Chaque case cochée porte le hash de son commit.

## Règle du plan

- La carte a une seule source de données, le modèle du kit, et un seul rendu, celui du socle. Aucun plugin ne pose lui-même une tête, une ligne Où, un encart ou une rangée d'actions.
- Les objets cités ont une seule source, `packages/kit/src/referentiel/mentions.ts`, et un seul rendu, `creerMention` du socle. Un lot qui a besoin d'une forme nouvelle l'ajoute là.
- Les tests emploient les composants inventés de P42 (`Pastille`, `.enveloppePastille`, `Pictogramme`, `Etiquette`) et ceux de la maquette (`Jauge`, `Puce`, `Champ de saisie`).
- Chaque lot de code commence par ses tests rouges et en donne le nombre avant le code.
- Le premier lot qui change le contenu publiable du kit monte le chiffre du bas de sa version, avec `packages/kit/CHANGELOG.md`, les pins de la CLI et de l'adaptateur et les tests de la racine (`versionSuitLeContenu`). Il relit d'abord `git log -1 -- packages/kit/package.json`. La publication sur npm attend la fin du plan.
- P23 écrit dans `packages/plugin-exporter/`, `packages/plugin-socle/` et `packages/plugin-architect/`. Chaque lot commite par chemins explicites (`git commit -m … -- <chemins>`) et relit `git diff --cached --stat` avant.
- Les phrases des lots 2 à 6 reprennent les textes d'aujourd'hui sans les changer. Codex les réécrit à l'étape 7, sur le tableau des phrases.

## Le modèle retenu

La carte a six places, dans cet ordre. Une place vide disparaît sans laisser d'écart.

| Place | Contenu | Règle |
|---|---|---|
| Tête | gravité (bloquant, à corriger, à vérifier, information, tenu) ou gabarit (correction, correction par modèle, question), état ou nombre à droite | Une correction et une question ont un liseré gris (Q1). Les états (appliquée, annulée, plus tard, composant changé, ignorée) changent la tête et les actions. |
| Où | mentions jointes par › | Du plus large au plus précis. Un mode qui change le résultat ferme la ligne. Le panneau d'une mention à plusieurs variantes se déplie dessous, sans répéter le composant. |
| Quoi | une ou deux phrases, puis la conséquence en gris | Un objet cité garde sa forme. |
| Encart | valeurs, choix, mesure, liste ou rampe, dans une zone bordée | Une case de correction est sur la ligne qui change. L'encart se met en colonnes quand chaque valeur tient, sinon il empile aujourd'hui, puis la flèche et après, avec des colonnes partagées par `subgrid`. |
| Geste | phrase à l'impératif après la flèche | Absent d'une correction. |
| Actions | bouton bordé qui agit, puis boutons texte, puis « ⋯ » pour les actions rares (Q6) | Toujours la dernière place. |

Écarts, tous du socle : 4 px dans le contexte (`--espace-serre`), 8 px avant la phrase (`--espace-controle`), 12 px entre les blocs et au bord de la carte (`--espace-bloc`), 8 px au bord de l'encart et entre ses lignes. Un objet paraît une fois par carte : la ligne Où porte le conteneur, l'encart l'objet qui change.

Formes d'objets nouvelles, toutes construites comme les mentions de P42 (un signe du kit, puis le nom, en segments) :

| Objet | Forme |
|---|---|
| Champ de Figma | signe de la propriété, mot droit en graisse 600, sans fond. `usage-fill` et `usage-stroke` reçoivent un pictogramme pour un champ cité sans couleur. |
| Rôle de token | dernier segment, teinte des tokens ; vert quand il est attendu |
| Token du composant | signe de Components, chemin entier qui commence par le composant |
| Variable | segment de collection, puis chemin ; sans la collection dans l'encart quand la ligne Où la nomme |
| Collection | signe de sa couche, nom |
| Scope | contour, signe de la propriété qu'il ouvre, nom |
| Valeur en dur | contour pointillé, signe `en-dur`, valeur |
| Palette | point du cran 500, nom, segment d'intensité facultatif (Soft, Vivid), dans les couleurs de la palette avec une encre à 4,5:1 (Q2) |
| Fichier du dépôt | signe de fichier, chemin (`ucm.config.json`, chemin d'un contrat) |
| Variante dans l'encart | valeurs seules, sous une ligne Où qui nomme le composant (Q3) |
| Mode | seul pour Theme ; collection en tête ailleurs, sauf si la ligne Où la nomme (Q5) |
| Layer | sept signes nouveaux : rectangle, ellipse, ligne, polygone, étoile, booléen, section (Q4) |

## Couverture des trois plugins

| Sorte | Plugin | Entrée dans la carte |
|---|---|---|
| Constats, corrections, questions, ignorés, informations, bloquants | Architect | les 18 archétypes de la maquette |
| Points du moteur gardés après P33 (huit constats du dépôt et des variables) | Exporter | Où : fichier du dépôt, collection ou composant ; encart liste pour les éléments ; gravité bloquant ou à vérifier |
| `ConstatDeCollection` du mode Tokens | Exporter | Où : collection ; encart liste des variables |
| Messages d'état (`status`, `verdict`, `download`, `demande`, `phase`, `avancement`) | Exporter | hors de la carte : ce sont des lignes du journal de publication |
| Contraste d'un groupe, garantie | Palettes | Où : palette et intensité, ou variable et mode ; encart mesure, une ligne par intensité ou par mode |
| Alertes de proximité, de référence, fond hors courbe, comparaison | Palettes | Où : une ou deux palettes ; tête tenu pour « elles se distinguent » |
| Issues d'écriture (destination, reprise) | Palettes | Où : collection et dossier de destination, ou palette |
| Bilan des palettes | Palettes | hors de la carte : liste à onglets dont chaque ligne reprend la tête et la ligne Où |

## Étape 1. Conception

- [x] 1.1 Généralisation des retours du mainteneur à tous les codes. (5c5fc672)
- [x] 1.2 Maquettes v1 et v2 des archétypes, avec les champs de retour. (52b304fe, b270632d, ffef01d0)
- [x] 1.3 (mainteneur) Valider la v2 et répondre à Q1 à Q6. Les six propositions sont retenues ; les phrases de A11 et A16 vont à Codex.
- [x] 1.4 Couverture de l'Exporter et de Palettes, au tableau ci-dessus.

## Étape 2. Kit

- [x] 2.1 Lot 1, objets nouveaux des mentions. (972b2ef7) Agent : `implementeur-exigeant`.
  - Objectif : `packages/kit/src/referentiel/mentions.ts` ajoute les sortes `champ`, `role`, `token`, `variable`, `collection`, `scope`, `en-dur`, `palette` et `fichier`, et leurs fonctions pures. `mentionDeVariantes` rend aussi la forme « valeurs seules ». `mentionDeMode` reçoit la collection nommée par la ligne Où. `packages/kit/src/referentiel/signes.ts` reçoit les sept signes de layer, le signe de fichier et les pictogrammes de champ ; `SIGNES_DES_TYPES_DE_LAYER` les emploie. La palette calcule son encre par `ucm-couleur` (cran le plus foncé à 4,5:1 sur le fond du cran 500 à 20 %).
  - Tests : (1) chaque sorte rend ses segments ; (2) un token garde le composant en tête de chemin ; (3) une variable sans collection quand la ligne Où la nomme ; (4) les quinze types de layer ont un signe ; (5) un mode de Brands garde sa collection, sauf si la ligne Où la nomme ; (6) l'encre des six palettes de la maquette tient 4,5:1 ; (7) une palette avec intensité rend deux segments.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run typecheck`.
- [x] 2.2 Lot 2, modèle de carte. (03b6eafe) Agent : `implementeur-exigeant`. Dépend de : 2.1.
  - Objectif : un module du kit, au domicile que rend `npm run agents:domicile`, définit `CarteDeConstat` en données pures, avec la tête, l'état, ligne Où, quoi, conséquence, encart (valeurs, choix, mesure, liste, rampe), geste et actions, avec des morceaux `{ texte } | { mention }`. Une fonction `objetsRepetes(carte)` rend les mentions citées deux fois, pour les tests des lecteurs.
  - Tests : une carte par forme d'encart, `objetsRepetes` sur A7 v1 (répété) et v2 (aucun), une correction sans geste, une carte vide de toute place facultative.
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run typecheck`.
- [x] 2.3 Lot 3, phrases du catalogue dans le kit. (27b4f11b) Agent : `implementeur-exigeant` (réécriture sans perte). Dépend de : 2.2.
  - Objectif : les phrases des codes C7 à C93, aujourd'hui dans `packages/plugin-architect/src/ui/ignores/modele.ts`, `ui/textes/` et `ui/panneau/informations.ts`, passent dans le kit à côté de `packages/kit/src/controles/codes.ts`. Une fonction rend, pour un `Constat`, son quoi, sa conséquence et son geste en morceaux. Les textes restent mot pour mot.
  - Tests : pour chaque code du catalogue, la phrase rendue par le kit est égale à celle d'aujourd'hui (instantané pris avant le déplacement).
  - Fin : `npm run test --workspace @ucm-kit/core`, `npm run test:paquet -- architect`, `npm run typecheck`.

## Étape 3. Socle

- [x] 3.1 Lot 4, rendu des mentions nouvelles. (e03e1b80) Agent : `implementeur`. Dépend de : 2.1.
  - Objectif : `creerMention` dessine les sortes du lot 1. `packages/plugin-socle/src/ui/langage.css` reçoit leurs classes, celles du champ et du rôle, et le panneau des variantes (bordé, rattaché sous la ligne Où, « Voir les N autres »).
  - Tests : structure DOM de chaque sorte, encre de la palette, panneau des variantes déplié et replié.
  - Fin : `npm run test:paquet -- socle`, `npm run typecheck`.
- [x] 3.2 Lot 5, rendu de la carte. (24dc2d9d) Agent : `implementeur-exigeant` (interface au pixel). Dépend de : 2.2, 3.1.
  - Objectif : `packages/plugin-socle/src/ui/` exporte `creerCarteDeConstat(carte, gestes)`, qui pose les six places de la maquette v2, les écarts du socle, les cinq formes d'encart et la disposition en colonnes ou empilée choisie par mesure (`ResizeObserver`). Les cases et les choix rendent leur état par des rappels. Une galerie du socle montre les archétypes A1 à A18, les états et les épreuves à 340 px.
  - Tests : ordre des places, place vide sans écart, case dans l'encart, encart empilé sous 400 px et colonnes alignées, case partielle, « ⋯ ».
  - Fin : `npm run test:paquet -- socle`, `npm run typecheck`, comparaison de la galerie avec la maquette v2.

## Étape 4. UCM Architect

- [x] 4.1 Lot 6, constats à faire, informations, bloquants et ignorés. (8940b38f) Agent : `implementeur-exigeant`. Dépend de : 2.3, 3.2.
  - Objectif : `ui/ignores/index.ts`, `ui/panneau/informations.ts`, `ui/panneau/rendu.ts` et l'en-tête des bloquants construisent une `CarteDeConstat` et la passent à `creerCarteDeConstat`. Les défauts B de [GENERALISATION-DES-RETOURS.md](./GENERALISATION-DES-RETOURS.md) se corrigent ici, chacun avec son test de régression.
  - Tests : A1, A2, A7 à A10, A14, A15 rendus sur `Pastille`, et `objetsRepetes` vide sur chaque carte.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 4.2 Lot 7, corrections et correction par modèle. (68d9bfb5, 7a20cbc1) Agent : `implementeur-exigeant`. Dépend de : 4.1.
  - Objectif : `ui/corrections/` et la carte du modèle (C81) passent à la carte commune. La case quitte la tête pour la ligne de l'encart ; Appliquer ouvre la rangée d'actions et dit le nombre de liaisons.
  - Tests : A3, A4, états décochée, appliquée et annulée ; Appliquer rejoué jusqu'à `src/ecriture` avec les seules lignes cochées.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 4.3 Lot 8, questions. (68d9bfb5, ebcbd0d7, Codex) Agent : `implementeur`. Dépend de : 4.1.
  - Objectif : `ui/questions/` passe à la carte commune. Les réponses vont dans l'encart, la réponse proposée est choisie d'avance, Lier applique le choix, et Ne plus proposer et Ignorer passent sous « ⋯ ».
  - Tests : A5, A6, A12, A16 et l'état plus tard ; la réponse choisie rejouée jusqu'à `src/ecriture`.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.
- [x] 4.4 Lot 9, structure du thème. (20809114) Agent : `implementeur`. Dépend de : 4.1.
  - Objectif : `ui/structure/aFaire.ts`, `ui/structure/corrections.ts` et `ui/structure/carte.ts` passent à la carte commune, avec A11, A13, les corrections de modes et le menu d'Ignorer de la palette.
  - Tests : A11, A13 à deux variables, une correction de mode, Ignorer pour la palette.
  - Fin : `npm run test:paquet -- architect`, `npm run typecheck`.

## Étape 5. Palettes

- [x] 5.1 Lot 10, constats de Palettes. (a5be8807) Agent : `implementeur`. Dépend de : 3.2.
  - Objectif : `packages/plugin-palettes/src/ui/constats.ts` rend chaque constat par `creerCarteDeConstat`. Les phrases restent dans `src/i18n/` en français et en anglais, et rendent des morceaux ; le champ `ou` devient une ligne d'objets (palette et intensité, variable, collection, mode). Les mesures de `constatDeGroupe` et des garanties passent à l'encart mesure. Les constats de la comparaison et les issues d'écriture suivent le tableau de couverture. Le bilan garde ses onglets.
  - Tests : un constat par sorte du tableau de couverture, en français et en anglais.
  - Fin : `npm run test:paquet -- palettes`, `npm run typecheck`.

## Étape 6. Exporter

- [x] 6.1 Lot 11, constats gardés par l'Exporter. (46778d0c) Agent : `implementeur`. Dépend de : 3.2, la case 4.3 de [PLAN-MODE-TOKENS.md](../Plugin%20Exporter/PLAN-MODE-TOKENS.md).
  - Objectif : `packages/plugin-exporter/src/ui/components/CompteRendu.ts` rend les constats que la décision 3 de P33 garde par `creerCarteDeConstat`, avec la ligne Où (fichier du dépôt, collection, composant) et l'encart liste pour `elements`. `ConstatDeCollection` du mode Tokens prend la même carte. Les messages d'état restent des lignes du journal.
  - Tests : les huit constats gardés, un `ConstatDeCollection` de chaque genre.
  - Fin : `npm run test:paquet -- exporter`, `npm run typecheck`.

## Étape 7. Rédaction

- [x] 7.1 Tableau des phrases. (local, `_local/p43/phrases/`) Dépend de : 2.3, 5.1, 6.1.
  - Objectif : un script local rend une ligne par code et genre (Architect, depuis le kit), par constat de Palettes et par constat gardé de l'Exporter. Chaque ligne donne la phrase d'aujourd'hui, les règles R qui la visent et le retour du mainteneur s'il y en a un.
- [x] 7.2 Réécriture par Codex. (79f003b1, af04896d, b5a22045) Dépend de : 7.1.
  - Objectif : une session Codex par lot de codes réécrit les phrases dans le kit, `packages/plugin-palettes/src/i18n/` et l'Exporter, avec la skill `rediger-diagnostics-ucm`, les règles R et les retours sur A11 et A16. Le prompt suit la skill `rediger-prompt-codex`.
  - Fin : `npm test`, `node scripts/controle-style.mjs` sur les fichiers touchés, relecture de chaque phrase par la conversation principale.
- [x] 7.3 (mainteneur, validé le 9 décembre) Relire le tableau des phrases réécrites. Les suites relevées pendant la clôture deviennent la piste P45, décision du mainteneur.

## Étape 8. Page des constats

- [x] 8.1 Lot 12, page générée. (41ba3210) Agent : `implementeur`. Dépend de : 4.4, 5.1, 6.1.
  - Objectif : `npm run vues` génère une page qui montre une carte par code et genre, rendue par le socle sur des composants réalistes (règle D), liée depuis [INVENTAIRE-UCM.html](../../../../INVENTAIRE-UCM.html). Un test de fraîcheur la tient.
  - Fin : `npm test`, `npm run vues`.

## Étape 9. Clôture

- [x] 9.1 Vérification d'ensemble. (d386fd63) Dépend de : 7.2, 8.1.
  - Objectif : chaque lecteur d'une règle de la carte passe par le kit et le socle, `objetsRepetes` vide sur toute la page des constats, `npm test`, `npm run typecheck`, `npm run build`.
- [x] 9.2 Publication de `@ucm-kit/core`, de la CLI et de l'adaptateur, avec la skill `publier-paquets`. (kit 0.19.56, CLI 0.4.86, adaptateur 0.3.88, run 48251906503 sur cdc17cc3) Dépend de : 9.1.
- [x] 9.3 (mainteneur, validée le 9 décembre) Recette dans Figma des trois plugins. Dépend de : 9.2.

## Suites relevées pendant la clôture

Ces améliorations demandent du code hors des catalogues de textes. Le mainteneur a décidé en 7.3 d'en faire la piste P45 (« Constats plus précis »).

- Architect, `variablesQuiVisentUneCouche` : nommer les modes dans l'encart de la carte groupée (`src/ui/structure/carte.ts`) et retirer leur nombre de la phrase.
- Architect, `choisirLaCible` et `changerSaCible` : transmettre la variable et le mode depuis `src/ui/structure/lecture.ts`, pour que le geste nomme la variable exacte.
- Palettes, `copieSansCouleur` : transmettre la palette source au catalogue et la citer en mention.
- Palettes, `coucheInterdite` : citer la collection dans une mention propre, puis la retirer de la phrase.
- Architect `src/ui/structure/aFaire.ts:103` et Palettes `src/ui/ongletVerification.ts:41` lisent des classes du DOM de la carte du socle (`.carte-constat-reponse input`, `.carte-constat-actions > button`). Le socle pourrait exposer un état figé et ses actions.

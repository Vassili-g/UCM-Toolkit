# Plan de P58 : fiabiliser les constats du mode Tokens en structure libre

La recherche [RECHERCHE-FIABILISATION-DES-CONSTATS-EN-MODE-LIBRE.md](./RECHERCHE-FIABILISATION-DES-CONSTATS-EN-MODE-LIBRE.md) décrit chaque constat R1 à R14 : ce que le rejeu rend, la cause dans le code, la correction attendue et son test. Chaque case du plan renvoie à son entrée et ajoute les fichiers, la dépendance et l'agent.

## Règle du plan

Chaque case cochée porte le hash de son commit. Une case sur Codex a son prompt dans `_local/p58/codex/PROMPT-<case>.md`, écrit par la conversation principale avec la skill `rediger-prompt-codex`. Codex ne commite pas : la conversation principale relit le diff, fait lancer les vérifications par un `verificateur`, monte la version du kit après accord des sessions voisines, puis commite. Aucun nom ni aucune donnée du fichier client n'entre dans un fichier suivi : la correspondance reste dans `_local/p58/CORRESPONDANCE-CLIENT.md`, et les tests utilisent des noms inventés. Chaque correction proposée suit la règle D7 de P46 : exacte et à un seul candidat, sinon question. Une correction qui change le rendu arrive décochée. Le kit se publie à la fin du plan.

Agents : Codex `gpt-6.1-sol` effort `medium` pour un lot isolé aux tests clairs, effort `high` pour un lot qui touche une écriture dans Figma ou plusieurs lecteurs d'une règle. `implementeur-exigeant` (Claude) pour un lot dont la règle a plusieurs lecteurs et une déclaration du designer. La conversation principale pour une maquette et la vérification d'ensemble.

## Étape 1. Cartes regroupées et cartes fausses

- [x] 1.1 (618a5a81) R8a. Un C63 `dossier-d-un-seul-cote` par dossier présent d'un seul côté d'une paire, qui absorbe les `nom-d-un-seul-cote` de ses variables, avec ses dossiers candidats et Garder. Rejeu attendu : `nom-d-un-seul-cote` de 80 à 8 au plus.
  - Fichiers : `packages/kit/src/controles/pairesDeGroupes.ts`, `packages/kit/tests/dossiersDUnSeulCote.test.ts`, `packages/plugin-architect/src/ui/structure/lecture.ts`, `packages/plugin-architect/src/ui/textes/structure.ts`, `packages/plugin-architect/src/sandbox/structure.ts`. Dépend de : `35e3b7a2` (L1 de P46). Agent : Codex, effort `medium`.
- [ ] 1.2 R8b. Le geste de la carte de dossier. Avec un seul candidat, une correction décochée « Renommer le dossier F en G » renomme les variables du dossier par l'écriture des noms de Nomenclature (`packages/plugin-architect/src/ecriture/noms.ts`, `planifier`). Avec plusieurs candidats, une question à choix dont la réponse fait le même renommage. Historique annule le renommage. Un test rejoue Appliquer sur un double de Figma.
  - Dépend de : 1.1. Agent : Codex, effort `high`.
- [x] 1.3 (07c35901) R8c. Un même dossier répété sous plusieurs parents, avec les mêmes candidats, donne une seule carte qui liste ses parents.
  - Dépend de : 1.1. Agent : Codex, effort `medium`.
- [x] 1.4 (07c35901) R3. `pairesDeGroupesAProposer` écarte deux dossiers sœurs quand une paire de premier niveau couvre déjà leurs noms.
  - Fichiers : `packages/kit/src/controles/pairesDeGroupes.ts`. Dépend de : 1.1, même fichier. Agent : Codex, effort `medium`.
- [ ] 1.5 (en cours : implementeur-exigeant) R4. Une question « mots collés » seulement si le fichier sépare ailleurs les mêmes mots ; les fautes passent avant les mots collés sous le plafond de 10.
  - Fichiers : `packages/kit/src/referentiel/questions.ts`, lu par Nomenclature et par Harmonisation. Dépend de : rien. Agent : Codex, effort `high`.
- [x] 1.6 R1. Le rapport téléchargé du mode Tokens écrit ses constats et ses gardés, par le dernier message de structure (5a54451e).
  - Fichiers : `packages/plugin-architect/src/ui/telechargement.ts`, `packages/plugin-architect/src/ui/structure/rapport.ts`. Dépend de : rien. Agent : Codex, effort `medium`.
- [x] 1.8 (1e17d878) R1, suite. Le rapport écrit aussi les déclarations, l'architecture du fichier et le catalogue que le sandbox lit : variables, valeurs par mode, alias et scopes Figma. La demande du rapport les lit dans le sandbox, et le message de structure, envoyé à chaque analyse, ne grossit pas. Un rapport téléchargé suffit alors à rejouer le moteur hors de Figma, alors que l'export de l'Exporter remplace les alias vers une collection non exportée par leur valeur et ne publie aucun scope.
  - Fichiers : `packages/plugin-architect/src/sandbox/rapport.ts`, `packages/plugin-architect/src/messages/rapport.ts`, `packages/plugin-architect/src/ui/structure/rapport.ts`, `packages/plugin-architect/src/ui/telechargement.ts`. Dépend de : 1.6. Agent : `implementeur` (quota de Codex épuisé par 3.1).
- [x] 1.7 (3b547f97) R2. Les candidats d'un C95 se classent par le scope Figma qui admet le champ, sans lire aucun nom et sans en retirer aucun. Sur la library de référence, le premier candidat a le bon scope pour 216 champs sur 216, au lieu de 156.
  - Fichiers : `packages/kit/src/controles/styles.ts` (`candidatsDuChamp`). Dépend de : rien. Agent : `implementeur`, mené en même temps que 3.2 et 3.3, car aucun de ces lots ne touche `styles.ts`.

## Étape 2. Analyse du rapport téléchargé dans Figma

Le rapport du mode Tokens téléchargé le 19 décembre sur la library de référence rend 404 constats et 67 corrections : 249 `alias-attendu`, 112 C95, 41 `alias-entre-groupes`. Le rejeu du 18 décembre en comptait 245. L'étape juge chaque forme de constat sur quatre questions : constat légitime ou défaut du moteur, regroupement possible, phrase compréhensible par le designer, correction automatique possible. Le rapport, les motifs et l'analyse restent dans `_local/p58/analyse/`, car ils citent des noms du client. Une règle tirée de l'analyse ne lit aucun mot d'un nom (Q1 de la recherche).

- [x] 2.1 (analyse locale, `_local/p58/analyse/`) Motifs du rapport. Un script range les constats par code, genre, collection et cibles, nombre de cibles, forme des modes et nombre de candidats. Pour chaque motif, il donne l'effectif, 3 à 5 exemples et la phrase que voit le designer. Il compte, par le catalogue du relevé, les candidats de même type et de même valeur dans les collections cibles : un seul candidat donne une correction exacte, plusieurs un classement par scope, aucun une question. Il compte les gestes du designer, un Appliquer par lot de corrections et une réponse par question.
  - Dépend de : rien. Agent : agent Sonnet, dans le même appel que 2.2.
- [x] 2.2 (analyse locale, `_local/p58/analyse/`) Analyse de chaque motif. Pour chaque motif : constat légitime ou défaut du moteur, avec la ligne de code en cause ; regroupement avec d'autres motifs ; phrase claire ou phrase à réécrire ; correction automatique, avec sa règle, son nombre de candidats et le nombre de constats qu'elle ferme. Chaque motif est rattaché à son entrée R1 à R13, ou marqué nouveau. Les décisions qui ferment le plus de constats passent en tête. Sortie : `motifs.json` et `ANALYSE-MOTIFS.md`.
  - Dépend de : 2.1. Agent : agent Sonnet.
- [x] 2.3 (11310208) Lots tirés de l'analyse. La conversation principale vérifie chaque défaut annoncé dans le code, puis range les propositions en cases : une proposition qui complète une case existante l'enrichit, une autre devient une case de l'étape 7, avec ses fichiers, sa dépendance et son agent.
  - Dépend de : 2.2. Agent : la conversation principale.
- [ ] 2.4 (en cours : implementeur) Rejeu sur deux ou trois design systems publics dont les tokens sont publiés (par exemple Material 3, Carbon, Primer), montés en fixtures avec leur licence. Un constat sur une library sans défaut est un faux positif ; le rejeu prouve aussi qu'aucune règle ne lit un nom.
  - Dépend de : rien. Agent : Codex, effort `medium`.

## Étape 3. Lots tirés de l'analyse du 19 décembre

L'analyse range les 404 constats en 16 motifs et y trouve 11 défauts du moteur. Le designer fait aujourd'hui 475 gestes pour vider le rapport ; les cases 4.1, 4.5, 5.2 et 3.1 à 3.5 en laissent 91. Chaque défaut a été relu dans le code. Les tests reproduisent chaque cas avec des noms inventés.

Ordre de passage : 3.1 d'abord, car il retire 61 faux constats et fixe les candidats que lisent 3.2, 3.3, 3.5 et 4.1 ; puis 1.8, qui donne le rejeu fidèle ; puis 3.6, car le designer attend 172 s chaque analyse, et 3.7, qui sort ce calcul du sandbox ; puis 3.2, 3.3, 4.1, 3.4, 3.9 et 3.5.

- [x] 3.1 (06546a99) Moteur des candidats d'alias, corrections exactes. Une variable dont aucune collection cible ne porte le type n'est pas jugée : une règle sans type ne visait jusqu'ici que les nombres de la cible et jugeait aussi les textes et les booléens (43 faux constats). Un alias qui aboutit dans une collection cible en passant par une variable de la collection qui cite est admis (18 faux constats). Une cible de la même collection se compare dans le même mode, non dans le mode par défaut de sa collection. Deux variables de même valeur ne se proposent plus l'une l'autre en alias, ce qui formerait une boucle.
  - Fichiers : `packages/kit/src/controles/aliasEntreCollections.ts` (`controlerLesAliasAttendus`, `constatDeLaRegle`, `candidatsDeLaValeur`, `visee`). Dépend de : rien. Agent : Codex, effort `medium` (quota de la semaine à 6 %).
- [x] 3.2 (3b547f97) Étage du bas d'une règle à plusieurs cibles. Quand les candidats d'un mode se répartissent sur deux étages d'alias, la variable qui ne cite aucune autre cible devient la correction, cochée (Q5). Une variable de la collection source saisie dans le mode passe après les autres, car elle enfreint la même règle. Sur la library de référence, 73 constats `alias-attendu` portent une correction au lieu de 12, et les questions passent de 79 à 18, avec 8 candidats au plus au lieu de 268.
  - Fichiers : `packages/kit/src/controles/aliasEntreCollections.ts`. Dépend de : 3.1 (même fichier), Q5. Agent : Codex, effort `medium` (quota de la semaine à 3 %). Le lot ne coche rien : 3.3 coche les corrections `alias-attendu` dans l’écran.
- [x] 3.3 (303ff9e8) Sorties des cartes `alias-attendu`. Une correction exacte vers une variable de même valeur arrive cochée, car le rendu ne change pas (23 corrections). Une carte sans candidat offre « Garder tel quel » (71 constats), rangé dans la liste des Ignorer avec la marque « gardé », comme en mode Composant. Hors UCM, ce geste est le seul qui écrit dans la liste, et « Ne plus garder » n’y retire qu’un gardé.
  - Fichiers : `packages/plugin-architect/src/ui/structure/lecture.ts`, `packages/plugin-architect/src/ui/structure/carte.ts`, `packages/plugin-architect/src/ui/textes/structure.ts`, `packages/plugin-architect/src/sandbox/structure.ts`. Dépend de : 3.1. Agent : `implementeur-exigeant`, en même temps que 3.2 sur Codex.
- [ ] 3.9 Regroupement des cartes `alias-attendu`. Les cartes d'une même règle et d'un même état de modes se regroupent en une carte qui liste leurs variables. Le regroupement est sorti de 3.3 pour garder ce lot petit.
  - Fichiers : `packages/plugin-architect/src/ui/structure/lecture.ts`, `packages/plugin-architect/src/ui/structure/carte.ts`. Dépend de : 3.3 (mêmes fichiers). Agent : `implementeur-exigeant`.
- [x] 3.4 (20a7cd2f) Textes des cartes d'alias. La carte nomme la collection visée et ne dit plus « une autre collection » quand l'alias reste dans la même collection. La couleur transparente garde « fill ou stroke », que la loi du vocabulaire impose (`packages/plugin-architect/tests/loiDuVocabulaire.test.ts`).
  - Fichiers : `packages/plugin-architect/src/ui/textes/structure.ts`, `packages/plugin-architect/src/ui/structure/lecture.ts` pour passer les collections visées à la phrase. Dépend de : 3.1. Agent : Codex, effort `medium`, avec la skill `rediger-diagnostics-ucm`.
- [ ] 3.8 Chemin d'une variable de structure libre. Le chemin affiché garde le nom de sa collection, sans le rôle UCM que `cheminComplet` déduit du nom de la collection ; la structure UCM garde le chemin actuel.
  - Fichiers : `packages/kit/src/controles/catalogue.ts` (`cheminComplet`) et ses lecteurs en structure libre. Dépend de : 3.1. Agent : Codex, effort `medium`.
- [x] 3.5 (de981e6e) Écriture d'un alias vers une library distante et sur un alias existant hors UCM (Q9). Historique annule l'écriture. Un test rejoue Appliquer sur un double de Figma.
  - Fichiers : `packages/plugin-architect/src/ecriture/structure.ts`. Dépend de : Q9, 3.3. Agent : Codex, effort `high`.
- [x] 3.6 (ddeb4a9a) Durée du mode Tokens en structure libre. Sur la library de référence, la phase `lire-structure` dure 172 s dans Figma ; l'objectif est 15 s au plus. Le rejeu hors de Figma donne la cause : `traiterAvec` y prend 6,9 s, dont 6,5 s dans `controlerLesAliasAttendus`. Pour chaque variable de la collection qui cite et chaque mode saisi, `candidatsDeLaValeur` parcourt toutes les variables cibles et recalcule leur chaîne d'alias par `valeursParMode` (5,2 s) ; `retirerLesBoucles` ajoute 1,1 s. Le lot calcule une fois par règle la valeur résolue de chaque cible par mode, range les cibles dans une table par type et par valeur, et cherche les boucles en un seul parcours du graphe. Les constats restent identiques. Un test de durée borne `traiterAvec` sur une library inventée de 2000 variables, et le rejeu de la library de référence passe sous 0,5 s hors de Figma (le sandbox de Figma est environ 25 fois plus lent). Le lot découpe aussi `lire-structure` dans le journal des phases (catalogue, styles, jeux, paires, règles d'alias, genres physiques), pour mesurer le reste dans un rapport téléchargé.
  - Fichiers : `packages/kit/src/controles/aliasEntreCollections.ts`, `packages/plugin-architect/src/sandbox/structure.ts`, `packages/plugin-architect/src/sandbox/capture.ts` (`mesuresDuModeTokens`). Dépend de : 3.1 (même fichier). Agent : Codex, effort `medium`.
- [x] 3.7 (e4f77075) Contrôles du mode Tokens dans le Worker de l'écran. Le sandbox de Figma exécute le JavaScript environ 14 fois plus lentement que le moteur du navigateur : sur le rapport téléchargé à 13 h 14, `lire-structure` prend 117 s dans Figma et le même calcul 8,3 s dans Node. Après 3.6, le rapport de 13 h 25 donne 14 s d'analyse, dont 8,8 s pour `lire-structure` : 3,0 s de styles, 2,7 s d'alias, 1,7 s de jeux, 1,0 s de lecture du catalogue. La Nomenclature d'Architect et l'Exporter confient déjà leurs calculs purs au Worker de l'écran, par le client commun du socle (`packages/plugin-socle/src/clientDeTravailleur.ts`) ; les contrôles du catalogue et de l'intégrité en structure UCM y passent déjà, par `packages/plugin-architect/src/nomenclature/controlesDistants.ts`. Le sandbox garde les lectures de Figma et les écritures. Il envoie au Worker le catalogue, les styles et les déclarations, et le Worker rend les constats et les corrections de `constatsHorsUcm`. Sans Worker, ou quand il se replie, le sandbox calcule lui-même, comme aujourd'hui. Un test compare les constats des deux voies sur une library inventée, et le rejeu `_local/p58/analyse/rejeu-rapport.ts` retrouve les constats du rapport.
  - Fichiers : `packages/plugin-architect/src/sandbox/structure.ts`, le Worker de l'écran d'Architect et son protocole (sur le modèle de `packages/plugin-architect/src/ui/nomenclature/calculDesNoms.ts`), `packages/plugin-architect/src/lecture.ts` pour la voie du calcul dans le journal des phases. Dépend de : 3.6 (même fichier `structure.ts`). Agent : `implementeur-exigeant`.
## Étape 4. Corrections exactes sans maquette

- [ ] 4.1 (en cours : Codex) R7. Correction décochée « Citer `sombre/…` » d'un `alias-entre-groupes` quand le même chemin existe dans l'autre groupe, par l'écriture `alias-de-mode` existante. Les cartes se regroupent par variable citée (41 constats, 21 cartes sur le rapport du 19 décembre ; le même chemin existe pour les 41).
  - Fichiers : `packages/kit/src/controles/pairesDeGroupes.ts`, `packages/plugin-architect/src/ecriture/structure.ts`. Dépend de : 1.4, même fichier. Agent : Codex, effort `high`.
- [ ] 4.2 R10. Correction décochée vers la valeur ou la variable des autres jeux quand `autresDAccord` vaut `oui`.
  - Fichiers : `packages/kit/src/controles/jeuxDeStyles.ts`, l'écriture des liaisons de style de `ecriture/structure.ts`. Dépend de : rien. Agent : Codex, effort `high`.
- [ ] 4.3 R9. Une carte par variable pour une valeur à espace, et la correction « Retirer l'espace ».
  - Fichiers : `packages/kit/src/controles/jeuxDeStyles.ts` (`controlerLesEspaces`). Dépend de : 4.2 (même fichier). Agent : Codex, effort `medium`.
- [ ] 4.4 R12. Nom compatible CSS proposé pour un nom publié hors de `[a-z0-9_-]`, correction décochée.
  - Fichiers : `packages/kit/src/nommage/calcul.ts`, Nomenclature d'Architect. Dépend de : `35e3b7a2` (L12 de P46). Agent : Codex, effort `medium`.
- [ ] 4.5 R5. Un C95 sans candidat devient « à vérifier » avec « Garder tel quel », sur le modèle du C30 hors UCM. Le geste vaut aussi pour un champ d'espacement ou d'ombre sans candidat (16 champs sur le rapport du 19 décembre).
  - Fichiers : `packages/kit/src/controles/styles.ts`, textes du C95. Dépend de : 1.7 (même fichier). Agent : Codex, effort `medium`.

## Étape 5. Jeux de styles par mode et styles homologues

- [ ] 5.1 Maquette de la déclaration E : case « Les jeux suivent les modes de {collection} » pré-cochée quand les noms sont égaux, association d'un jeu à un mode à la main sinon, et carte de correction d'un jeu (Q1 de la recherche). La même déclaration associe chaque style d'une série homologue à son groupe de variables (R14), avec la carte du champ lié au groupe d'un autre style.
  - Dépend de : rien. Agent : la conversation principale.
- [ ] 5.2 R6. Correction cochée qui lie les champs des styles d'un jeu à la variable désignée par la règle des jeux et des modes et par le scope ; une question pour deux candidats. Aucun mot du nom n'est lu. Sur le rapport du 19 décembre, la règle ferme 42 des 108 cartes C95 de texte ; le dossier commun au style et à la variable ne sert qu'à pré-remplir l'association (Q6).
  - Fichiers : `packages/kit/src/controles/styles.ts`, `packages/kit/src/controles/jeuxDeStyles.ts`, la Configuration de l'onglet Library. Dépend de : 5.1, 1.7, Q6. Agent : `implementeur-exigeant`.
- [ ] 5.3 R13. Constat « à vérifier » quand des jeux de styles portent les mêmes liaisons.
  - Dépend de : 5.2. Agent : Codex, effort `medium`.
- [ ] 5.4 R14 (L11, venu de P56 le 21 décembre). Constat d'un champ de style lié à une variable hors du groupe déclaré du style, avec la correction vers la variable de même chemin relatif dans ce groupe, ou « Garder tel quel » sans candidat.
  - Fichiers : `packages/kit/src/controles/styles.ts`, la déclaration E de l'onglet Library. Dépend de : 5.1, 5.2 (mêmes fichiers). Agent : `implementeur-exigeant`.

## Étape 6. Candidat du dossier de palette

- [ ] 6.1 R11. Le candidat du dossier de palette qui porte le nom du mode devient une correction décochée.
  - Fichiers : `packages/kit/src/controles/aliasEntreCollections.ts`. Dépend de : lots L7 et L8 de P46. Agent : Codex, effort `medium`.

## Étape 7. Vérification et publication

- [ ] 7.1 Rejeu des deux exports de la library de référence : comptes par genre avant et après, nombre de gestes du designer avant et après (case 2.1), aucune correction fausse, une library inventée sans défaut sans constat.
  - Dépend de : étapes 1 à 6. Agent : `verificateur` pour les commandes, la conversation principale pour le jugement.
- [ ] 7.2 Publication du kit, de la CLI et de l'adaptateur (skill `publier-paquets`), puis `npm run build:plugin -- architect`.
  - Dépend de : 7.1. Agent : la conversation principale.
- [ ] 7.3 (mainteneur) Recette dans Figma sur la library de référence.
  - Dépend de : 7.2. Agent : le mainteneur.
  - Reprend les recettes 3.5 et 6.2 de P46, archivée le 19 décembre : sur un fichier déclaré en structure libre et relié à la library du client, analyser Button, appliquer, puis vérifier quelques variantes ; relire le mode Tokens d'une library en structure libre (règle d'alias à plusieurs cibles, cartes alias-attendu groupées par modes, couleur transparente dans Valeurs).

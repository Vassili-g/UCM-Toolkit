# Vitesse de l'Exporter

Après P23, l'Exporter fige Figma. Ce document recense, pour chaque déclencheur, ce que le sandbox recalcule, et donne les mesures faites hors de Figma. Le plan est dans [PLAN-VITESSE-DE-L'EXPORTER.md](./PLAN-VITESSE-DE-L'EXPORTER.md).

## 1. Mode Composant

### Ce que chaque déclencheur lance

| Déclencheur | Travail du sandbox | Origine |
|---|---|---|
| Au repos, toutes les 1,5 s, tant qu'un composant est affiché | `exportAsync({ format: 'JSON_REST_V1' })` du component set entier, puis de chaque maître local de ses pièces (`signatureDuDessin`) | P34 7.1, commits bf3c58e3 et 86c9281d |
| Sélection d'un autre composant, après 200 ms | une analyse complète (ligne suivante) | P23 4.1, commit a2c6be1c |
| Retouche vue par `nodechange`, après 800 ms | une analyse complète | P34 7.1, commit da349ca7 |
| Analyse complète | parcours de l'arbre avec `getMainComponentAsync` sur chaque instance (`maitresLocauxDe`), export JSON du jeu et des maîtres, `afficherLeSujet` (lecture des règles), moteur, `afficherLeSujet` une seconde fois, parcours des identifiants, projection du sceau propriété par propriété (`jugerLeSceau`, fichier `ucm` seulement), lecture du dépôt | `code.ts`, `analyserComposant` et `analyser` |
| Publier ou Télécharger | une nouvelle projection du sceau (`refusDuSceau`) | P34 6.4 |

### Constats

- **Le minuteur de 1,5 s est la cause probable des gels au repos.** L'export JSON_REST_V1 d'un jeu de 90 variantes se sérialise sur le fil principal de Figma, et il repart sans fin tant que le composant reste affiché, même quand le designer travaille ailleurs. Il remplace un `nodechange` que Figma n'a pas envoyé pendant la recette 6.7.
- Une analyse lit les règles d'usage trois fois. `extractRules` parcourt toute la page (`findAllWithCriteria` sur les textes, puis sur les instances et les composants). `afficherLeSujet` l'appelle avant le moteur et après lui, hors de la mémoire `inventaires` du moteur, qui fait sa propre lecture.
- La projection du sceau refait à Publier la lecture de toutes les variantes, alors que la signature de l'analyse suffit à savoir si le dessin a changé.
- La sélection d'un composant lance son analyse après 200 ms. Revenir sur un composant déjà analysé et inchangé relance tout le moteur.

Ces coûts ne se mesurent que dans Figma. La trace `[ucm:mesure]` de la console donne la durée de chaque étape d'une analyse ; aucune trace ne couvre la relecture au repos.

## 2. Mode Tokens

### Ce que chaque déclencheur lance

| Déclencheur | Travail du sandbox |
|---|---|
| Ouverture du mode, Actualiser | lecture des variables et du dépôt, relevé des collections, `vueDuChoix`, construction du contenu |
| Case cochée | `vueDuChoix` tout de suite ; 400 ms après le dernier clic, `construireLeContenu` (export filtré, jugement du dépôt, aplati, changements) |
| Publier ou Télécharger | lecture neuve des variables, puis `verifierLExport` : export filtré, export complet de référence, garde |

### Mesures hors de Figma

Fichier inventé de `tests/aides/fichierDeTaille.ts`, Node 24, moyenne de trois passages après le premier :

| Étape | 300 variables | 1 500 variables |
|---|---|---|
| `releverLesCollections` | 14 ms | 42 ms |
| `vueDuChoix` | 12 ms | 42 ms |
| `construireLeContenu`, à chaque case cochée | 113 ms | 520 ms |
| `verifierLExport`, à Publier | 300 ms | 1 490 ms |

Le profil CPU de six constructions à 1 500 variables donne 3,26 s, dont 2,70 s dans `modesPerdus` :

| Poste dans `modesPerdus` | Temps | Dépend du choix |
|---|---|---|
| construction de l'export complet (`construireSansLesPertes(lecture, undefined, false, true)`) | 676 ms | non |
| lectures récursives `lire` des deux documents, avec une mémoire neuve à chaque appel et une clé `JSON.stringify(contexte)` par lecture | 1 390 ms | moitié |
| tables `documents` des deux documents | 299 ms | moitié |
| comparaisons `canonique` | 161 ms | oui |

### Constats

- **L'export complet ne dépend que de la lecture des variables.** `modesPerdus` le reconstruit, le relit et le réindexe à chaque case cochée. Gardé par lecture, il sort de chaque clic, avec sa table et la mémoire de ses lectures.
- `verifierLExport` construit deux exports, et chacun relance `modesPerdus`, donc deux exports complets de plus. Avec la mémoire par lecture, l'export complet ne se construit qu'une fois par vérification.
- La clé de mémoire `JSON.stringify(contexte)` et la copie `new Set(vus)` à chaque lecture coûtent sur chaque feuille et chaque contexte.
- Le sandbox de Figma exécute le code dans QuickJS. Architect y a mesuré un calcul environ dix fois plus lent que sous Node ([MESURE-DES-FAILLES.md, G5.2](../UCM%20Architect/8%20Fiabilisation/MESURE-DES-FAILLES.md)). Les 520 ms d'une case cochée valent donc de l'ordre de 5 s dans Figma, et les 1,5 s de Publier de l'ordre de 15 s.
- Le même relevé d'Architect montre l'effet d'un Worker de l'interface : le calcul des noms passe de 13,5 s à 0,4 s, transfert compris. Le client du Worker est `packages/plugin-architect/src/ui/nomenclature/calculDesNoms.ts`.
- Le banc de Node lit des objets simples. Dans Figma, chaque lecture de `valuesByMode` ou de `modes` passe par l'hôte ; le banc ne mesure pas ce coût.

## 3. Décisions

- D1. La relecture du dessin quitte le minuteur. Le sandbox compare la signature quand le designer revient sur le plugin (`mouseenter` ou `focus` de la fenêtre), quand il resélectionne le composant affiché, et avant Publier ou Télécharger. Une signature changée relance l'analyse sans délai ; à Publier, elle refuse l'envoi et relance l'analyse. Au repos, le sandbox n'appelle plus Figma. L'écoute `nodechange` reste. D1 est suspendue : P34 a besoin de dire en direct si le composant affiché reste valide, ce que la relecture au retour sur le plugin ne fait pas. La case 0.3 du plan cherche une autre voie.
- D2. Une analyse lit les règles d'usage une fois : `afficherLeSujet` et le moteur partagent les `inventaires` de l'analyse.
- D3. Publier et Télécharger reprennent le verdict du sceau de l'analyse quand la signature n'a pas changé.
- D4. Le mode Tokens garde l'export complet, sa table et la mémoire de ses lectures par objet `LectureDesVariables`. Une lecture neuve (Actualiser, Publier) repart de zéro.
- D5. Les tests comptent les appels (exports JSON, constructions complètes, lectures de règles), pas des durées. La console écrit `[ucm:mesure-tokens]` avec la durée de chaque construction, pour la recette.

## 4. Options

### Réponse

Recommandation, mesuré et déduit. Garder l'instantané, les mémoires de l'étape 1 et le Worker déjà décidé. Faire répondre `choix.ts` dans l'écran et supprimer les 400 ms de délai. Retirer le minuteur du mode Composant avec une invalidation sur événement et une garde complète avant l'envoi. Aucune combinaison mesurée ne prouve encore toutes les cibles.

Mesuré dans Figma, 0.2. Sur 3 211 variables, la construction passe de 71 à 78 s sur l'hôte à 21 à 22 s sur l'instantané. La vérification passe de 213 à 72 s. Le relevé local de 0.3a contient 3 153 variables. Ses durées servent à classer les options, sans constituer une mesure du fichier de 0.2 dans un Worker Figma.

Mesuré dans Chromium local. Les fonctions de choix essayées demandent au plus 0,3 ms, hors DOM, contre la cible de 100 ms. Le clic de 0.3a passe de 587,8 à 216,9 ms avec les contextes regroupés, soit 222 ms avec le retour du Worker. Un autre passage atteint 517,9 ms. Le complément mesure 135,2 ms pour la vue et 307,5 ms pour le contenu optimisé. Leur somme, 442,7 ms, dépasse 300 ms. La cible de contenu et la borne de gel de 500 ms restent à vérifier dans Figma.

Mesuré et déduit. Publier paie 1 004 ms de lecture, 1 379 ms de copie et 310 ms de sérialisation et d'envoi, soit 2 693 ms avant la garde. Même un verdict repris en 1,7 à 4,3 ms ne ramène pas cette voie sous une seconde. Préparer la lecture au retour sur le plugin déplace cette attente. Cette préparation ne prouve pas qu'aucune variable n'a changé avant le clic. La signature du composant coûte encore 4 065 ms. Le délai réseau d'une publication s'ajoute à ces budgets.

### Options classées

Les gains Node et QuickJS viennent de passages distincts sous charge. Les lignes algorithmiques sont cumulatives. « Égalité » désigne les octets, l'empreinte et le verdict sur le relevé réel et `fichierDeTaille`. Les coûts nomment les fichiers proposés, sans modification dans cette recherche.

| Option | Déclencheur | Gain mesuré | Certitude | Coût proposé | Garantie et maintien | Équivalence |
|---|---|---|---|---|---|---|
| 1. Instantané et Worker prêt à l'ouverture | Case et calcul | Figma, construction 71 à 78 s puis 21 à 22 s ; Worker local, clic de base 588 ms | mesuré ; doc | `tokens/instantane.ts`, `code.ts`, `ui/calculDesTokens*.ts`, socle ; 1.0 et 2.1 à 2.3 | Même code pur ; génération et réponse périmée écartée ; repli sandbox | Huit égalités du banc ; réponses comparées en mémoire |
| 2. Complet, index et lecteurs gardés par lecture | Case | Node, construction 797 à 434 ms ; QuickJS, 11 395 à 6 383 ms | mesuré | `tokens/exportTokens.ts` ; 1.1 | Invalider toute mémoire à lecture différente | Égalité des variantes `complet` et `preparation` |
| 3. Référence paresseuse et contextes utiles | Case et garde | Node, clic 929 à 362 ms ; QuickJS, 13 623 à 4 240 ms ; Worker, 588 à 217 ms | mesuré | `tokens/garde.ts`, `tokens/exportTokens.ts` ; 1.2 à 1.4 | Garder les métadonnées des feuilles absentes et le premier contexte du diagnostic | Égalité `paresseuse` et `contextes` ; mutations de la garde |
| 4. Sortie et verdict repris, référence sans constats internes | Publier | Worker local, garde après case 469 à 936 ms selon passage ; reprise 1,7 à 4,3 ms | mesuré | `tokens/contenuConstruit.ts`, `tokens/exportTokens.ts`, Worker ; 1.5 et 2.4 | P23 1.17 reste ; reprise seulement sur instantané entier identique, choix et empreinte identiques | Égalité `fusion` ; description d'une collection exclue invalide la reprise |
| 5. État local par `choix.ts` | Case visible | Chromium local, au plus 0,3 ms hors DOM ; aucun appel Figma au clic | mesuré ; déduit pour le rendu | `ui/`, `messages.ts` ; 2.3 | Cases et verrouillage locaux ; comptes, conflits et blocages reviennent du Worker | Réemploi des fonctions existantes ; comparer chaque état final au calcul courant |
| 6. Copier pendant la lecture et lire moins de champs | Publier | Figma, poste copie 1 379 ms ; gain d'une fusion inconnu ; supprimer toute la copie laisserait 1 314 ms avant garde | mesuré pour le poste ; déduit pour le gain | `tokens/exportTokens.ts`, `tokens/instantane.ts` ; un lot de prototype | Garder alias, extensions et styles ; réduire les champs remet en cause l'identité entière exigée par 2.4 | À prouver sur les deux jeux et sur une mutation de chaque champ |
| 7. Lecture anticipée au retour | Publier préparé | Jusqu'à 2 693 ms déplacés avant le clic ; durée totale inchangée | mesuré pour le poste ; déduit pour la préparation | `code.ts`, `messages.ts`, Worker ; un lot | Lecture fraîche au clic conservée en attendant Q3 ; `focus` ne certifie pas la fraîcheur | Mutation entre préparation et clic ; garde entière si fraîcheur inconnue |
| 8. Garde incrémentale par dépendances | Case et Publier | Gain non mesuré ; zéro gain établi sur la lecture de Figma | déduit | `tokens/garde.ts`, graphe et Worker ; au moins deux lots | Invalider dépendants, axes, types et feuilles supprimées ; sinon garde entière | À prouver par mutations, cycles, modes et libraries sur les deux jeux |
| 9. Constats de modes perdus à Publier seulement | Case | Prototype local, contenu 517 ms sur le relevé et 132 ms sur 1 500 variables ; 300 ms non prouvés | mesuré | `tokens/contenuConstruit.ts`, `tokens/exportTokens.ts`, `ui/` ; un lot après 0.5 | Diagnostics retardés ; P23 1.17 et les octets restent à Publier | Contenu et empreinte égaux ; verdict final entier égal |
| 10. Invalidation sur événement, garde avant envoi | Composant au repos | Figma, 4 065 ms par signature supprimés au repos ; faux nœuds, zéro appel sans événement | mesuré ; doc ; commu | `code.ts`, `messages.ts`, `ui/` ; 3.1 réécrite | Le sceau reste obligatoire ; événement absent, fraîcheur inconnue ; garde complète avant envoi | Signature entière égale sur faux nœuds ; contrat inchangé à vérifier en 0.5 |

### Mode Composant et P34

Doc, lue le `2026-12-11`. [`documentchange`](https://developers.figma.com/docs/plugins/api/properties/figma-on/) exige `loadAllPagesAsync` sous `dynamic-page`. [`nodechange`](https://developers.figma.com/docs/plugins/api/properties/PageNode-on/) écoute une page. Écouter les pages du sujet et des maîtres limite le chargement. La cause de l'absence de 6.7 reste inconnue. Le code actuel ignore les événements pendant une opération et les maîtres des autres pages. Un [signalement de variante imbriquée](https://forum.figma.com/report-a-problem-6/changes-overrides-of-componentproperties-not-exposed-via-the-plugin-api-24016), lu le même jour, interdit de promettre une couverture complète sans recette.

Réécriture proposée de 3.1, déduit. Retirer le minuteur. Charger les pages du sujet et des maîtres, puis enregistrer leurs écoutes. Toute retouche reçue invalide aussitôt la génération affichée, même pendant une analyse. Après regroupement des événements, relancer une seule analyse. Journaliser les événements bruts avant tout filtre. Au retour, à la resélection et avant Publier ou Télécharger, relire la signature complète et le sceau. Une erreur ou une génération changée refuse l'envoi. Garder un état de fraîcheur inconnue quand la couverture des événements manque. Q4 porte ce changement de produit.

Mesuré et déduit. Sur faux nœuds, recomposer le JSON de 90 variantes après une seule variante coûte 24,4 ms sous Node et conserve les octets fabriqués. Le coût hôte manque à cette mesure. Une empreinte réduite de propriétés manque une modification vectorielle. Un rythme adaptatif conserve des appels au repos et retarde la détection. Ces deux voies ne remplacent pas la garde complète.

### À mesurer en 0.5

Mesurer dans Figma de bureau et dans le navigateur, `Developer VM` désactivée. Rendre froid, médiane, maximum et nombre de passages pour le démarrage du Worker, le transfert des 1,8 Mo, la vue, le contenu, la garde neuve et le verdict repris. Rendre séparément clic vers case peinte, clic vers contenu rendu et plus longue tâche du fil de Figma et de l'écran. Essayer dix choix effectifs et des clics rapprochés. Mesurer Publier de bout en bout, avec lecture au clic, puis avec préparation, et isoler le réseau. Comparer les octets et les verdicts sur le même instantané.

Pour P34, compter les événements reçus avant et après filtrage pour une retouche directe, une variante imbriquée, un maître hors page, une suppression, un déplacement, les règles d'usage, le sceau, Ignorer, Annuler, Rétablir et une retouche pendant l'analyse. Mesurer le délai d'invalidation, les pages chargées, les appels au repos pendant 30 s et la garde avant envoi. Tester une variable modifiée entre préparation et clic. Une source muette ou une mesure au-dessus de la cible laisse la cible non validée.

## Questions au mainteneur

| Question | Choix retenu en attendant |
|---|---|
| Q1. Une retouche faite pendant que le designer reste sur le canevas n'est vue qu'à son retour sur le plugin. Le pied peut donc dire « prêt » sur un dessin modifié tant que le plugin n'a pas été survolé. Est-ce acceptable ? | Tranché par le mainteneur : oui. Le pied peut dire « prêt » sur un dessin retouché hors de la sélection, parce que Publier relit la signature entière et refuse un dessin changé. |
| Q2. Revenir sur un composant déjà analysé et inchangé pourrait réafficher son résultat sans relancer le moteur (mémoire des cinq derniers, par signature). Le faire après la recette du lot 2 ? | Tranché par le mainteneur : non. Aucune mémoire des dernières analyses : revenir sur un composant relance l'analyse, car prouver qu'il n'a pas changé demande déjà de relire toutes ses variantes. |
| Q3. Le délai de Publier commence-t-il à la demande de préparation ou au clic après préparation ? | Tranché par le mainteneur : Publier peut durer plus longtemps et relit Figma au clic. Le plugin doit rester réactif à l'utilisation. |
| Q4. P34 peut-il afficher une fraîcheur inconnue quand les événements ne suffisent pas à établir la validité en direct ? | Sans objet, tranché par le mainteneur : les essais du mainteneur montrent que Figma n'envoie aucun événement quand le designer change à la main un paramètre d'un composant. L'option 10 est écartée. La case 3.1 retient une signature ciblée sur les variantes sélectionnées, mesurée en 0.5. |

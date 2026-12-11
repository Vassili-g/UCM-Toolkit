# Carte : plugin-exporter

Le plugin : routage, configuration, forges et interface. Le moteur d'extraction vit dans le socle (`plugin-socle/src/composant/`), et ce paquet le lit en source.

## ./
- README.md : ouvrir le plugin, ses deux commandes, ses limites
- SPEC.md : le moteur, ce que le plugin lit, élit et signale
- manifest.json : chargé dans Figma depuis `dist/` ; la permission `teamlibrary` donne le nom des libraries
- invariants/ : les invariants du paquet, un fichier par groupe
- galerie/ : états de l'UI, atteignables hors de Figma
- tests/ : tests du paquet
- tests/opaciteVersionnee.test.ts : fractions du format 3, comparaison des feuilles du format 2, opacités citées et scopes contradictoires
- redondance.reference.json : familles de chemins admises et raisons fondées sur le format
- scripts/redondance.ts : rapport des candidats de compacité et des références inutiles, sans refus sur un candidat
- scripts/banc-tokens.cjs : banc P48 sous Node et QuickJS, fixtures et module de lecture externe facultatif
- scripts/build-code.cjs : Worker embarqué dans l'écran du banc puis dans le sandbox, par le build du socle
- scripts/build-ui-js.cjs : `dist/ui.js` par `construireUiAvecTravailleur` du socle : le bundle du Worker des tokens est construit d'abord, puis embarqué dans celui de l'écran (`__SOURCE_DU_WORKER_DE_TOKENS__`)
- scripts/build-manifest.cjs : manifeste distribuable
- tests/instantaneDeLaLecture.test.ts : égalité des contenus et des vérifications, transfert JSON, garde des champs et des ensembles
- tests/bancTokens.test.ts : statistiques, poursuite après erreur et mesures des exports du composant
- tests/bancDansFigma.test.ts : routage du menu, transfert et confidentialité du bilan sur un faux Figma
- tests/calculDesTokens.test.ts : le Worker des tokens égale le calcul du sandbox (vue, contenu, changements, annonce, verdict) sur `fichierDeTaille` et `fichierDeVariables` ; génération, remplacement, file, replis du client, bundle sans `figma`
- tests/interface/calculDesTokens.test.mjs : le vrai Worker sous Chromium, hors `test:ui` (`node --test` seul)
- tests/mesureTokens.test.ts : déclencheurs, étapes et comptes anonymes de la trace Tokens
- tests/redondance.test.ts : injections de pertes et de couleurs, ajouts de variante et de pièce, références inutiles
- tests/aides/redondance.ts : empreintes des sous-arbres et des pertes, familles de chemins et estimation du gain d'une table
- tests/aides/corpusRedondance.ts : contrats produits pour `.Pastille` et les cas nommés du banc portant des variantes ou des pièces
- tests/loiDuVocabulaire.test.ts : textes des commandes, de la publication et de l’interface, jugés par l’aide commune du socle
- tests/aides/constatsDuDessin.ts : constats indépendants du JSON pour les identifiants, props exposées, modes, slots remplis, échanges et pertes de contour ; `lois.ts` les transmet au parcours de `aides/banc.ts`
- tests/aides/qualiteDesProps.ts : définitions des propriétés du dessin et rendu des arguments publics
- tests/aides/elisionDuBanc.ts : conservation de l'entrée et du rendu après l'élision interruptible
- tests/aides/echantillonsEtEtats.ts : comparaison des échantillons et des modèles d'états au dessin
- tests/couvertureEnActe.test.ts : propriétés isolables sur un calque d'hôte, d'occurrence et de variante non posée ; routage des relations et des limites restantes
- tests/qualiteDesProps.test.ts : définitions et arguments des constructions du StressTest
- tests/factorisationDuBanc.test.ts : mutations des catalogues et factorisation du StressTest
- tests/elisionDuBanc.test.ts : rendu du StressTest après élision
- tests/ordreDesEnfants.test.ts : permutation de frères de noms différents
- tests/echantillonsEtEtatsDuBanc.test.ts : échantillons et états du StressTest, mutations du modèle d'états
- tests/aides/temoinsDesMutations.ts : dessins inventés et contrats manuscrits depuis les fabriques du kit, pour les dix mutations d'autorité dessin de `constatsDuDessin.test.ts`
- tests/aides/interfaceMontee.ts : le bundle de l'interface monté sur le DOM de test du socle, avec un pont qui garde les envois au sandbox, que `vuesParMode.test.ts` et `vueComposant.test.ts` pilotent
- tests/aides/cacheDesForges.ts : relevé des options de cache des demandes ouvertes
- tests/aides/acceptationDesTokens.ts : la construction par Style Dictionary 5 (`cssDeStyleDictionary`, `defautsDuCss`), avec le nom CSS de `FORMAT.md` (`name/ucm`), et le refus de `ucm tokens css` (`refusDeLaCli`, avec la section `modes` de la configuration) d'un `tokens.json`, que `styleDictionary.test.ts`, `exportAccepteParLaCli.test.ts` et `aliasAvecOpacite.test.ts` partagent
- tests/aides/exportFiltreDeTaille.ts : l'export sans choix et deux exports filtrés de la fixture de `fichierDeTaille` (collection, mode, dossier exclus ; library décochée, puis cochée), que les quatre tests d'acceptation jugent (P23, 1.10)
- tests/aides/nodesLitteraux.ts : liaisons, résolveur et composants littéraux des tests d'extraction
- tests/aides/noeudsDeParcours.ts : doubles de Figma et parcours des descendants dans les tests
- tests/aides/segmentInvente.ts : composant inventé de 90 variantes, 4 axes et 3 booléens, de la forme de `.Segment`

## src/
- entree.ts : routage synchrone du menu vers le banc ou le plugin normal
- code.ts : routage de l'UI vers les commandes
- cession.ts : pause entre deux exports du dessin, partagée avec le banc
- base64.ts : encodage UTF-8/Base64 sans dépendance au sandbox
- config.ts : configuration locale (dépôts, dépôt actif, clé de destination, reprise des anciennes clés) ; lecture et écriture du choix et des derniers envois de tokens par `clientStorage`
- fenetre.ts : bornes et clé de la fenêtre ; le socle la lit et la range
- connexion.ts : ce que vaut la connexion au dépôt, et le geste qu'elle demande
- prevol.ts : ce que l'analyse conclut avant d'écrire, et l'action qu'elle propose
- sceau.ts : lecture seule du sceau de validation d'Architect : déclaration du fichier, verdict asynchrone de l'empreinte du composant Figma par la projection du socle et le hachage du kit, cause transmise au pied et texte du refus lu dans `ui/textes.ts` ; signature du dessin par variantes et parcours des maîtres locaux partagé avec le banc
- cible.ts : ce sur quoi l'export porte ; cite variantes et layers par les mentions du kit
- selection.ts : ce que la vue du composant cite de la sélection : jeu et variants, variante choisie
- depot.ts : où écrire, lecture du dépôt et jugement du jumeau, collision, refus d'une variable absente (collection non exportée nommée), corps de la demande (collections exclues, premiers `com.ucm.id`) et comparaison de la lecture affichée à celle de Publier (`changementDuDepot`) ; tests/code.test.ts
- messages.ts : les deux sens de la frontière sandbox ↔ UI ; requêtes et réponses du Worker des tokens
- modeDOuverture.ts : mode initial selon les nœuds sélectionnés
- ui/ : interface du plugin

## src/ui/
- textes.ts : catalogue des textes de la barre, de la vue du composant, du pied de publication, des informations de la configuration, de la carte de constat et des phrases provisoires des collections
- constats.ts : données de la carte commune pour un point du moteur, un refus ou une consigne du dépôt (`ConstatDeRefus` des messages `status` et `verdict`) et un constat du relevé des collections ; aucun DOM. `carteDeConstatDeCollection` attend l'écran du relevé des collections (P23), qui ne le rend pas encore
- calculDesTokens.ts : le client du Worker des tokens, sur celui du socle ; rend chaque réponse avec sa mesure, ou `non-calcule` et la cause du repli
- calculDesTokensEcran.ts : transfert de la lecture au Worker, rapprochement des cases par `tokens/choix.ts`, rendu par les messages de la galerie, attente du contenu, verdict numéroté de Publier et demandes de repli au sandbox
- calculDesTokensWorker.ts : le Worker, un bundle séparé que le build embarque ; sa file sert la lecture, puis la vue, puis le reste
- calculDesTokensAtelier.ts : la lecture d'une génération et le résultat de chaque requête, par les fonctions de `tokens/`
- calculDesTokensRemplacement.ts : la règle qui dit qu'une requête en rend une autre inutile, partagée par le client et le Worker
- components/Barre.ts : la barre du haut, bascule de mode, Actualiser et Configuration
- components/VueComposant.ts : trois états (vide, analyse, composant analysé), carte résumé et contrôles faits, étapes et résultat de publication dans le corps, reprise du téléchargement de secours, offres de création des règles
- components/PiedDePublication.ts : le pied fixe, ce qui part, la destination (lien vers la configuration) et l'unique bouton d'action, avec ses états (dont « sans sceau valide » et « déclaration illisible ») et, quand le choix ou le dépôt n'est pas lu, un bouton secondaire de téléchargement
- components/CarteTokens.ts : liste des collections locales puis des libraries (nature « library », décochée à l'arrivée) par carte cochable dépliable (dossiers, modes, extensions et verrous des axes déclarés), comptes du choix, alertes d'ouverture, conflits de publication sur la carte de chaque porteur, constats bloquants de library illisible en alerte du fichier et comparaison au choix publié ; gestes de `tokens/choix.ts`, sans règle de cochage propre ; conflits et blocages lus dans le message `vue-du-choix` ; héberge la bande des changements sous les alertes du fichier et les avertissements non bloquants de l'export (message `contenu-construit`, rang « à vérifier »)
- components/BandeDesChangements.ts : la bande des changements de 6.2 (message `changements`) : repliée avec le nombre total, dépliée avec cinq puces de nature, puis une ligne de 22 px par entrée rangée par collection dans l'ordre des cartes puis par chemin ; collection repliée au-delà de cinq lignes ; bande verte sans changement, mention « historique non lu » avec Actualiser et « poste trop gros » ; pastilles, jetons et segments du socle ; tests/bandeDesChangements.test.ts compare ses règles à la maquette

## src/tokens/
- instantane.ts : copie détachée de la lecture des variables, sur laquelle le mode Tokens calcule ; copie des ensembles et paire de transfert JSON du banc et du Worker
- mesure.ts : traces du mode Tokens, par déclencheur dans le sandbox et par requête dans le Worker ; indépendante de la mesure globale d'une analyse
- collections.ts : relevé des collections, dossiers, libraries atteintes (nom de library par `teamLibrary` quand elle est activée) et constats bornés aux variables exportées ; `collectionsRacines` donne les collections de la clé locale du poste sans relever les variables ; réemploie `parcourirLesChaines` et `versionPrincipale` de `exportTokens.ts`
- vueDuChoix.ts : ce que le choix change sur les cartes, recalculé par le Worker à chaque choix (sandbox en repli) : variables atteintes par library, `conflitsDePublication`, constats bloquants de library illisible ; tests/librariesDeLaListe.test.ts
- contenuConstruit.ts : le contenu de `tokens.json` que le choix affiché produit (`construireLesTokens`), ses avertissements non bloquants (`warnings`, sans les points `danger`), ses points bloquants (`bloquants`, que `verifierLExport` refuse aussi), son empreinte (`empreinteDuTexte`) et le verdict de `jugerLeDepot` rejoué, puis `verifierLExport`, la vérification de chaque publication et téléchargement (empreinte, cible de library illisible, points bloquants, garde de l'export filtré) ; sans lecture ; le Worker construit à l'ouverture du mode, à Actualiser et après la dernière case en attente, puis vérifie Publier et Télécharger ; `code.ts` appelle le même atelier en repli ; tests/code.test.ts, tests/calculDesTokensEcran.test.ts
- baseDesChangements.ts : la base de la comparaison (dernière publication de M1, aplati du poste, historique non lu) et les changements du contenu construit contre elle ; message `changements` ; tests/code.test.ts (« 6.1 »)
- contratsCitantLesTokens.ts : références des contrats par le lecteur du kit, cache par blob et dépôt, plafond et abandon de la recherche ; tests/contratsCitantLesTokens.test.ts, tests/code.test.ts (« 6.6 »)
- changements.ts : aplati compact des publications de tokens (empreintes, hexadécimaux des couleurs, lecture `a` des valeurs simples et des alias pour la liste) et comparaison par identifiant puis chemin ; tests/changements.test.ts
- choix.ts : forme du choix de l'export (`com.ucm.selection`) : rapprochement des entrées avec les collections ouvertes (identifiant, puis préfixe), apparues, gestes de cochage, rangement ; fonctions pures
- exportTokens.ts : export DTCG ; `construireLesTokens(lecture, choix?)` applique le choix (collections, dossiers, modes, rangées d'extension), écrit `com.ucm.id` sur chaque feuille et `com.ucm.selection` à la racine ; résout les alias vers une variable exclue ou de library (D2) et constate en bloquant les modes perdus ; publie les variables des libraries cochées que les valeurs exportées atteignent (`bibliothequesAPublier`, parcours `parcourirLesChaines` partagé avec `collections.ts`) et rend les conflits de publication (`conflitsDePublication`) ; tests/filtreDeLExport.test.ts, tests/resolutionDesAliasExclus.test.ts, tests/equivalenceDeLExportFiltre.test.ts, tests/librariesCochees.test.ts
- familles.ts : type d'une famille STRING, décidé sur une composante d'alias
- garde.ts : comparaison pure de l'export filtré au complet par les lecteurs du kit, écarts de valeur, type, référence et feuille absente, constats bloquants ; tests/gardeDeLExportFiltre.test.ts, tests/equivalenceDeLExportFiltre.test.ts
- graisses.ts : type d'une graisse STRING, décidé sur tout le graphe d'alias
- mouvement.ts : une TIMING en durée, une EASING en courbe, et les easings sans courbe
- rangement.ts : clé du poste (dépôt, ou fichier en export local), tables du choix et des derniers envois, plafonds des aplatis, source du choix à l'ouverture ; fonctions pures ; tests/rangementDesTokens.test.ts

## src/banc/
- index.ts : passages du sandbox et du Worker, transferts, empreintes comparées et bilan partiel anonyme
- calculTokens.ts : opérations communes aux bancs Figma, Node et QuickJS, comptes, égalités privées par empreinte des sorties
- mesures.ts : passage froid, médiane, bornes, arrêt après le froid d'un calcul lourd et tranches synchrones instrumentées
- composant.ts : signature complète et exports des variantes, statistiques, tailles et rang de la plus lourde
- ecran.ts : écran du banc, copie et téléchargement des bilans anonymes
- ecranClient.ts : Worker et observation des tâches de l'écran, fenêtre séparée pour la signature complète
- clientTravailleur.ts : client du socle adapté aux mesures et aux replis du banc
- travailleur.ts : froid et chaud des calculs communs, réhydratation et empreintes des sorties
- entreeTravailleur.ts : port du Worker du banc sans API Figma
- lecture.ts : relecture chronométrée des quatre API et parcours des valeurs de l'hôte
- compatibiliteQuickjs.ts : Array.at pour la machine virtuelle 0.15 du banc local, sans import par le plugin Figma

## src/forges/
- forge.ts : port des forges, liste des blobs et troncature, lecture et datation communes de l'historique
- termes.ts : mots et limites de chaque forge
- index.ts : l'adaptateur que la configuration désigne
- github.ts : branche, fichier et pull request par l'API GitHub
- gitlab.ts : commit atomique et merge request par l'API GitLab

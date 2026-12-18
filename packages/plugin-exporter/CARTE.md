# Carte : plugin-exporter

Le plugin : routage, configuration, forges et interface. Le moteur d'extraction vit dans le socle (`plugin-socle/src/composant/`), et ce paquet le lit en source.

## ./
- README.md : ouvrir le plugin, ses deux commandes, ses limites
- SPEC.md : le moteur, ce que le plugin lit, élit et signale
- manifest.json : chargé dans Figma depuis `dist/` ; la permission `teamlibrary` donne le nom des libraries
- invariants/ : les invariants du paquet, un fichier par groupe
- galerie/ : états de l'UI, atteignables hors de Figma ; cartes des styles, collection décochée citée, interligne Auto, valeurs en dur selon la structure, calcul après une case, feuille des changements, fichiers pour le code (écrans de la maquette P52) ; tests/galerie.test.ts
- tests/ : tests du paquet
- tests/opaciteVersionnee.test.ts : fractions du format 3, comparaison des feuilles du format 2, opacités citées et scopes contradictoires
- redondance.reference.json : familles de chemins admises et raisons fondées sur le format
- scripts/redondance.ts : rapport des candidats de compacité et des références inutiles, sans refus sur un candidat
- scripts/build-code.cjs : bundle du sandbox depuis src/code.ts
- scripts/build-ui-js.cjs : `dist/ui.js` par `construireUiAvecTravailleur` du socle : le bundle du Worker des tokens est construit d'abord, puis embarqué dans celui de l'écran (`__SOURCE_DU_WORKER_DE_TOKENS__`) ; le `buildSync` passé au socle ajoute le chargeur `text` pour `.svg` (logo de l'écran de chargement)
- scripts/build-manifest.cjs : manifeste distribuable
- tests/instantaneDeLaLecture.test.ts : égalité des contenus et des vérifications, transfert JSON, garde des champs et des ensembles
- tests/calculDesTokens.test.ts : le Worker des tokens égale le calcul du sandbox (vue, contenu, changements, annonce, verdict) sur `fichierDeTaille` et `fichierDeVariables`, avec les mêmes octets pour les composés de format 4, des sorties réglées et un refus du kit ; génération, remplacement, file, replis du client, bundle sans `figma`
- tests/stylesComposes.test.ts : conversions des textes, ombres et dégradés, défauts Figma, valeurs en dur selon la structure, références D2, libraries atteintes par les styles, modes et extensions perdus, collisions et constats du format 4
- tests/interface/calculDesTokens.test.mjs : le vrai Worker sous Chromium, hors `test:ui` (`node --test` seul)
- tests/sortiesDesTokens.test.ts : réglage effectif, état de chaque fichier de sortie, refus du kit en point bloquant, lecture de la base et publication d'une seule demande, sur forge en mémoire
- tests/interfaceDesSorties.test.ts : les états `tokens-fichiers-*`, `reglages-fichiers-*` et `pied-connexion-*` de la galerie joués par l'interface réelle, et les faits de la maquette P52 lus dans le DOM : section et carte des fichiers, comptes, réglage et ses trois formes, `regler-sorties`, point de connexion, valeurs de `styles.css`
- tests/sortiesDansLesForges.test.ts : liste d'un dossier et suppressions dans une demande, GitHub et GitLab, sur réponses simulées
- tests/aides/sortiesDesTokens.ts : un petit fichier de variables sans défaut, et sa version en `DISPLAY_P3` que le kit refuse
- tests/sansBancDeVitesse.test.ts : absence du menu du banc de vitesse et des imports de son dossier dans les sources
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
- tests/aides/interfaceMontee.ts : le bundle de l'interface (son import `.svg` lu comme chaîne) monté sur le DOM de test du socle, avec un pont qui garde les envois au sandbox (ceux de l'index et ceux des composants, par `parent.postMessage`), que `vuesParMode.test.ts`, `vueComposant.test.ts` et `destinationEtReglages.test.ts` pilotent
- tests/aides/cacheDesForges.ts : relevé des options de cache des demandes ouvertes
- tests/aides/acceptationDesTokens.ts : la construction par Style Dictionary 5 (`cssDeStyleDictionary`, `defautsDuCss`), avec le nom CSS de `FORMAT.md` (`name/ucm`), et le refus de `ucm tokens css` (`refusDeLaCli`, avec la section `modes` de la configuration) d'un `tokens.json`, que `styleDictionary.test.ts`, `exportAccepteParLaCli.test.ts` et `aliasAvecOpacite.test.ts` partagent
- tests/aides/exportFiltreDeTaille.ts : l'export sans choix et deux exports filtrés de la fixture de `fichierDeTaille` (collection, mode, dossier exclus ; library décochée, puis cochée), que les quatre tests d'acceptation jugent (P23, 1.10)
- tests/aides/nodesLitteraux.ts : liaisons, résolveur et composants littéraux des tests d'extraction
- tests/aides/noeudsDeParcours.ts : doubles de Figma et parcours des descendants dans les tests
- tests/aides/segmentInvente.ts : composant inventé de 90 variantes, 4 axes et 3 booléens, de la forme de `.Segment`

## src/
- code.ts : routage de l'UI vers les commandes ; clé du choix local par collections, ou par styles sans collection
- cession.ts : pause entre deux exports du dessin
- base64.ts : encodage UTF-8/Base64 sans dépendance au sandbox
- config.ts : configuration locale (dépôts, dépôt actif, clé de destination, reprise des anciennes clés) ; lecture et écriture du choix, des derniers envois de tokens (avec leurs fichiers de sortie) et du réglage des fichiers pour le code par `clientStorage`
- fenetre.ts : bornes et clé de la fenêtre ; le socle la lit et la range
- connexion.ts : ce que vaut la connexion au dépôt, et le geste qu'elle demande
- prevol.ts : ce que l'analyse conclut avant d'écrire, et l'action qu'elle propose
- sceau.ts : lecture seule du sceau de validation d'Architect : déclaration du fichier, verdict asynchrone de l'empreinte du composant Figma par la projection du socle et le hachage du kit, cause transmise au pied et texte du refus lu dans `ui/textes.ts` ; signature du dessin par variantes et parcours des maîtres locaux
- cible.ts : ce sur quoi l'export porte ; cite variantes et layers par les mentions du kit
- selection.ts : ce que la vue du composant cite de la sélection : jeu et variants, variante choisie
- depot.ts : où écrire, lecture du dépôt et jugement du jumeau, collision, refus d'une variable absente (collection non exportée nommée), corps de la demande (collections exclues, premiers `com.ucm.id`, fichiers de sortie touchés et provenance du réglage, points gardés séparés des corrections sous le budget commun), lecture des fichiers de sortie de la base, publication de `tokens.json`, des sorties et des retraits en une demande, et comparaison de la lecture affichée à celle de Publier (`changementDuDepot`) ; tests/code.test.ts
- pointsGardes.ts : lecture des marques « gardé » à chaque préparation de l'artefact, par les clés communes du socle ; titre et impact transmis au corps de la demande
- messages.ts : les deux sens de la frontière sandbox ↔ UI ; requêtes et réponses du Worker des tokens ; `regler-sorties` et `sorties-du-plugin`
- modeDOuverture.ts : mode initial selon les nœuds sélectionnés
- ui/ : interface du plugin

## src/ui/
- index.ts : l'écran de chargement tient la fenêtre dès l'ouverture, et la barre, la vue et le pied restent cachés (`data-chargement`) jusqu'à la première vue prête : le premier `contenu-construit` en mode Tokens, le premier `cible` ou `status` en mode Composant, ou un échec (statut d'erreur sans opération, `depots-illisibles`, erreur de l'interface), qui monte la fenêtre au besoin ; monte la fenêtre seulement quand `mode` et le premier `settings` (ou `depots-illisibles`) sont reçus, et révèle la carte Tokens au premier `contenu-construit` ; routage des messages, destination du pied et gel pendant une publication ou les Réglages ; rappel du blocage vers `CarteTokens.montrerPremierBloquant` ou le constat du mode Composant ; tests/destinationEtReglages.test.ts
- svg.d.ts : le type d'un `.svg` importé comme chaîne, que `scripts/build-ui-js.cjs` charge par le chargeur `text` d'esbuild
- components/EcranDeChargement.ts : le logo de la marque (`docs/marque/logos/ucm-exporter.svg`, importé tel quel) dans l'écran de chargement ; `terminer` le retire par un fondu, ou sans fondu avant son délai de 120 ms ; la feuille recolore les formes par rang et les anime ; tests/ecranDeChargement.test.ts
- styles.css : styles propres à l'Exporter ; écran de chargement (gris des variables du socle, boucle de 1,6 s, mouvement réduit statique) ; formulaire du tiroir sans cadre au repos et au survol ; tests/stylesUi.test.ts
- textes.ts : catalogue de la barre, du composant, de la publication, de la destination et des dépôts, des Réglages, des constats et de la revue Tokens (`tokensP49`)
- constats.ts : données des constats du moteur, du dépôt (`ConstatDeRefus`, messages `status` et `verdict`) et des collections ; `carteDeConstatDeCollection` alimente les cartes Tokens ; `collectionsDuPoint` rattache les points aux collections nommées ; aucun DOM
- calculDesTokens.ts : le client du Worker des tokens, sur celui du socle ; rend chaque réponse avec sa mesure, ou `non-calcule` et la cause du repli
- calculDesTokensEcran.ts : transfert de la lecture au Worker, rapprochement des cases par `tokens/choix.ts`, rendu par les messages de la galerie, attente du contenu, verdict numéroté de Publier et demandes de repli au sandbox
- calculDesTokensWorker.ts : le Worker, un bundle séparé que le build embarque ; sa file sert la lecture, puis la vue, puis le reste
- calculDesTokensAtelier.ts : la lecture d'une génération et le résultat de chaque requête, par les fonctions de `tokens/`
- calculDesTokensRemplacement.ts : la règle qui dit qu'une requête en rend une autre inutile, partagée par le client et le Worker
- components/Barre.ts : la barre du haut, bascule de mode, Actualiser et Réglages, deux boutons à icône ; ni titre ni retour, la page des Réglages se ferme par son propre bouton
- components/VueComposant.ts : trois états (vide, analyse, composant analysé), carte résumé et contrôles faits, étapes et résultat de publication dans le corps, reprise du téléchargement de secours, offres de création des règles
- components/PiedDePublication.ts : le pied du socle (`creerPiedDePublication`) avec les états de l'Exporter (prêt, en cours, bloqué, désactivé, alerte, publié, résultat avec le lien de la demande), la destination (dépôt et branche, ou le poste, avec le point de connexion du dépôt actif), les notes sous la destination (alerte du choix, raison d'un bouton grisé, repli vers le poste, connexion refusée du dépôt actif) et le tiroir à trois vues (destination, ajout, gestion) ; gelé derrière les Réglages ; tests/piedDePublication.test.ts, tests/destinationEtReglages.test.ts
- components/ListeDesDepots.ts : les trois vues du tiroir : liste des destinations (un dépôt par option, l'option du poste qui choisit l'export local, l'ajout et la gestion des dépôts), formulaire d'ajout neuf à chaque ouverture, cartes de la gestion ; ne ferme ni n'ouvre le tiroir
- components/CarteDepot.ts : une carte de dépôt (repliée : nom, branche, forge et statut ; dépliée : champs du socle, geste du test, destination des exports) et, en mode formulaire, le formulaire d'ajout sans en-tête ni suppression
- components/ConfigurationPage.ts : les Réglages sans onglets : gestion des tokens, fichiers pour le code (`ReglageDesFichiers`), version du schéma, durée de l'analyse et format lu ; titre et rangée d'en-tête du socle, fermés par un bouton à icône ; tests/informationsDeConfiguration.test.ts
- components/CarteTokens.ts : Variables (collections puis libraries) et Styles (Textes, Ombres, Dégradés), cartes cochables du socle, dossiers et signes par sorte ; verrous des axes déclarés, comptes du choix et des changements ; gestes de `tokens/choix.ts` ; dépendances et conflits de `vue-du-choix`, points de `contenu-construit` dans les cartes nommées, sinon dans les alertes ; comparaison au choix publié, avertissements « à vérifier », bande sous les alertes ; `montrerPremierBloquant` ouvre et marque la carte ; `attendreLaPremiereLecture` et `reveler` gardent la carte à son attente jusqu'à la première lecture entière, puis la montrent d'un coup par le fondu de `styles.css`
- components/CarteDesFichiers.ts : la carte « Fichiers envoyés » du mode Tokens : carte cochable sans case, signe `fichiers-produits`, une rangée par fichier (`dtcg`, `typescript`) avec son contenu et son compte de changements ; données de `SortiesDuContenu`, que `CarteTokens` lui passe
- components/ReglageDesFichiers.ts : le réglage « Fichiers pour le code » des Réglages : interrupteur, deux choix segmentés (bascule du socle), dossier (champ du socle), note ; grisé quand `ucm.config.json` du dépôt règle ses fichiers ; envoie `regler-sorties` ; masqué sans dépôt actif
- components/BandeDesChangements.ts : bande de `changements`, feuille haute du socle, cinq filtres et tableau groupé par collection dans l'ordre des cartes puis par chemin ; sortes de styles ensuite (Textes, Ombres, Dégradés), champs composés nommés et valeurs comparées ; toutes les lignes, retrait groupé pour une collection décochée, base comparée au pied ; bande verte sans changement, mentions de l'historique non lu (avec Actualiser) et du poste trop plein ; tests/bandeDesChangements.test.ts et tests/modeTokensP49.test.ts

## src/tokens/
- instantane.ts : copie détachée des variables, des styles locaux et de la structure du fichier, sur laquelle le mode Tokens calcule ; copie des champs de styles, réemploi des peintures du socle, ensembles et paire de transfert JSON du Worker
- mesure.ts : traces du mode Tokens, par déclencheur dans le sandbox et par requête dans le Worker ; indépendante de la mesure globale d'une analyse
- collections.ts : relevé des collections, dossiers, libraries atteintes (nom de library par `teamLibrary` quand elle est activée) et constats bornés aux variables exportées, sortes et dossiers de styles relevés par `choix.ts` ; `collectionsRacines` donne les collections de la clé locale du poste sans relever les variables ; réemploie `parcourirLesChaines` et `versionPrincipale` de `exportTokens.ts`
- vueDuChoix.ts : ce que le choix change sur les cartes, recalculé par le Worker à chaque choix (sandbox en repli) : variables atteintes par library, `conflitsDePublication`, constats bloquants de library illisible et collections décochées atteintes par les styles choisis ; tests/librariesDeLaListe.test.ts, tests/modeTokensP49.test.ts
- contenuConstruit.ts : le contenu de `tokens.json` que le choix affiché produit (`construireLesTokens`), ses avertissements non bloquants (`warnings`, sans les points `danger`), ses points bloquants (`bloquants`, que `verifierLExport` refuse aussi), ses constats à vérifier de sortie (`aVerifier`, que `verifierLExport` ne refuse pas), son empreinte (`empreinteDuTexte`) et le verdict de `jugerLeDepot` rejoué, puis `verifierLExport`, la vérification de chaque publication et téléchargement (empreinte, cible de library illisible, points bloquants, garde de l'export filtré) ; table de référence paresseuse et verdict gardés par lecture ; sans lecture ; le Worker construit à l'ouverture du mode, à Actualiser et après la dernière case en attente, puis vérifie Publier et Télécharger ; `code.ts` appelle le même atelier en repli ; tests/code.test.ts, tests/calculDesTokensEcran.test.ts
- baseDesChangements.ts : la base de la comparaison (dernière publication de M1, aplati du poste, historique non lu) et les changements du contenu construit contre elle ; message `changements` ; tests/code.test.ts (« 6.1 »)
- contratsCitantLesTokens.ts : références des contrats par le lecteur du kit, cache par blob et dépôt, plafond et abandon de la recherche ; tests/contratsCitantLesTokens.test.ts, tests/code.test.ts (« 6.6 »)
- changements.ts : aplati compact des publications de tokens (empreintes, hexadécimaux des couleurs, lecture `a` des valeurs simples et des alias, champs composés `c` par mode) et comparaison par identifiant puis chemin ; une ligne par champ modifié, compatibilité des aplatis sans `c` ; tests/changements.test.ts
- choix.ts : choix de l'export (`com.ucm.selection`), rapprochement des collections (identifiant puis préfixe) et des sortes de styles, relevé de leurs dossiers, filtre des styles choisis, gestes de cochage et rangement ; fonctions pures ; tests/choix.test.ts
- exportTokens.ts : lecture unique des styles locaux de texte, d'effet et de peinture en copies simples, liaisons des familles déduites des copies et transport de la structure du fichier ; export DTCG ; `construireLesTokens(lecture, choix?)` applique le choix (collections, dossiers, modes, rangées d'extension et dossiers de styles), construit les styles par `stylesComposes.ts`, écrit `com.ucm.id` sur chaque feuille de variable et `com.ucm.selection` à la racine ; résout les alias vers une variable exclue ou de library (D2) et constate en bloquant les modes perdus, champs de styles compris ; publie les variables des libraries cochées que les valeurs exportées ou les styles atteignent (`bibliothequesAPublier`, parcours `parcourirLesChaines` partagé avec `collections.ts`) et rend les conflits de publication (`conflitsDePublication`) ; tests/filtreDeLExport.test.ts, tests/resolutionDesAliasExclus.test.ts, tests/equivalenceDeLExportFiltre.test.ts, tests/librariesCochees.test.ts, tests/stylesComposes.test.ts
- familles.ts : type d'une famille STRING, décidé sur une composante d'alias
- garde.ts : comparaison pure de l'export filtré au complet par les lecteurs du kit, champs des composés et réglages Figma résolus dans leurs seuls axes, écarts de valeur, type, référence et feuille absente, constats bloquants ; `tableDeReference` calcule chaque feuille à la première comparaison et `garderAvecLaReference` reprend cette table ; tests/gardeDeLExportFiltre.test.ts, tests/equivalenceDeLExportFiltre.test.ts
- graisses.ts : type d'une graisse STRING, décidé sur tout le graphe d'alias
- mouvement.ts : une TIMING en durée, une EASING en courbe, et les easings sans courbe
- sorties.ts : les fichiers pour le code (P52) : réglage effectif (clé `sorties` du dépôt, sinon réglage du plugin), fichiers candidats d'un dossier, état de chaque fichier (`nouveau`, `modifie`, `inchange`, `retrait`) et nombre de lignes, nombre et `$type` de chaque fichier, lus sur ce que rend `fichiersDeSortie` (`sortiesAffichees`), constats à vérifier des refus du kit rangés par collection et sorte de refus ; appelle `fichiersDeSortie` ; sans lecture ; tests/sortiesDesTokens.test.ts, tests/code.test.ts (« P52 4.2 »)
- rangement.ts : clé du poste (dépôt, ou fichier en export local, key des styles sans collection), tables du choix et des derniers envois, lecture des choix anciens et des dossiers de styles, plafonds des aplatis, source du choix à l'ouverture ; fonctions pures ; tests/rangementDesTokens.test.ts, tests/choix.test.ts
- stylesComposes.ts : construction des typographies, ombres et dégradés du format 4 depuis les copies ; `stylesAConstruire` donne les sortes présentes au choix ; réglages Figma hors défaut dans leur extension, valeurs en dur selon la structure, constats bloquants des formes non publiables et des chemins en collision ; résolution des liaisons fournie par exportTokens.ts ; tests/stylesComposes.test.ts

## src/forges/
- forge.ts : port des forges, liste des blobs et troncature, liste d'un dossier sans ses sous-dossiers (`listerLeDossier`), fichiers à écrire et à supprimer d'une demande, lecture et datation communes de l'historique, lecture du corps JSON d'une réponse réussie (`corpsJsonDeLaReponse`)
- termes.ts : mots et limites de chaque forge
- index.ts : l'adaptateur que la configuration désigne
- github.ts : branche, fichiers, suppressions (`sha: null`) et pull request par les API Contents et Git Data de GitHub
- gitlab.ts : commit atomique (créations, mises à jour, suppressions) et merge request par l'API GitLab

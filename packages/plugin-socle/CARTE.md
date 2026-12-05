# Carte : plugin-socle

Ce que les plugins partagent : ucm-plugin-socle, privé, lu en source.

## ./
- galerie/ : banc de galerie, sa capture et décalque du thème Figma ; `planche.cjs` et `planche/` : la planche des signaux du langage et la planche des signes, leurs sources et leurs coques
- lois/ : lois des styles, du gabarit, du manifest et de la galerie, que le test de chaque plugin appelle
- tests/ : build, manifest, fenêtre, banc et loi des styles, pour un plugin quelconque
- tests/aides/espionDeChamps.ts : journal des accès aux objets déclarés, avec format des arguments fourni par chaque plugin
- tests/aides/loiDuVocabulaire.ts : règle commune aux lois de vocabulaire du socle, de l’Exporter et d’Architect, lecture des littéraux sans les commentaires ni les identifiants interpolés, exceptions comptées
- tests/loiDuVocabulaire.test.ts : textes du moteur et de la création des règles, libellés des réglages dans les diagnostics publiés
- tests/couvertureFigma.table.ts et couvertureFigma.test.ts : la table qui classe chaque propriété de l'API Plugin (34 types de nœud et leurs sous-structures) selon le §2.14 de la forme 15.0, et le test qui la compare aux typages installés de `@figma/plugin-typings` ; une propriété ajoutée ou retirée par une montée des typages le fait échouer
- tests/generateur/ : le générateur commun de composants (modèle, tirage, opérateurs, oracle, réduction, dialectes) et les doubles de Figma neutres (`atelierDeCalques.ts`, `double.ts`) et les écritures de modèle des familles à pièces (`capacites.ts` : instances, propriétés effectives, surcharges, jeux de variantes, modes forcés) ; l’analyse à juger se passe en paramètre (`Analyseur`), le socle n’importe aucun plugin ; le lanceur ne découvre que les `*.test.ts` de `tests/`, pas ce dossier
- tests/generateur/ (suite) : le banc des pièces, que `plugin-exporter/tests/bancDesPieces.test.ts` fait tourner pour un variant et que `tests/comparateurDuBanc.test.ts` éprouve sans moteur : `verite.ts` (rendu attendu d'un variant ou d'une occurrence selon la convention d'UCM, sans le format du contrat), `equivalences.ts` (les trois équivalences de projection, chacune avec la section de FORMAT.md qui la fonde), `lecture.ts` (rendu des variantes et des occurrences après résolution unique par le kit, axes et états compris), `rendu.ts` (la langue commune : identité de calque, jetons, champs), `pertes.ts` (les pertes du §2.11 et du §2.14, ce que chacune couvre), `comparateur.ts` (écarts non couverts par les pertes) et `reductionDuBanc.ts` (réduction d'un document qui échoue, sur `reduireSelon` de `reduction.ts`)
- tests/generateur/pieces.ts : neuf familles à pièces pour le banc
- tests/generateur/figmaParDefaut.ts : la forme de Figma que le double rend sur ce que le modèle n'écrit pas (valeurs par défaut par type, liaisons coin par coin et côté par côté, typographie liée en listes, style de texte complet) ; `tests/fideliteDuDouble.test.ts` la confronte aux formes relevées sur les captures
- tests/registreDesPertes.test.ts : complétude du registre des textes du panneau et des pertes publiées
- tests/generateur/analyse.ts : analyse d'un dessin sur le double, travail facultatif avant restitution du double
- tests/generateur/regles.ts : blocs d'usage communs au générateur d'Architect et aux familles à pièces
- tests/generateur/casStressTest.ts : les 25 constructions de la confrontation, avec le refus F29 isolé et l'attente de la construction 13 ouverte jusqu'à 1.6
- tests/generateur/dessinsLaboratoires.ts : dessins inventés des 45 cas, 30 assemblages et 22 attentes manuscrites, sans contrat en entrée
- tests/generateur/casLaboratoires.ts : registre réutilisable des scénarios, preuves du dessin et attentes de la forme, comptées « attendu en 15.0 » ou refusées ; A05 garde l'impossibilité de dessin d'une boucle dans Figma
- tests/casDesLaboratoires.test.ts : assertions propres aux 97 scénarios, identifiants des 45 cas comparés au kit, régression de la racine remplacée par `echanger`
- tests/identitesDuGenerateur.test.ts : unicité des identifiants des deux occurrences d'une pièce exposée
- tests/elisionDesPieces.test.ts : états sans sélecteur et bornes de SLOT déclarées sans limite, hôte et pièces
- tests/enfantsDuGroupeDeTransformation.test.ts : recherches de TRANSFORM_GROUP et publication de son enfant dessiné
- tests/visibiliteDeLEnfant.test.ts : visibilité native du dessin sans promotion à son enveloppe
- tests/espacementDesLignesAutomatique.test.ts : perte de répartition automatique avec deux gaps synchronisés
- tests/nomsApiDesPertes.test.ts : noms API des pertes de masque et de fusion
- tests/pertesDesReglagesVisuels.test.ts : relevé des propriétés omises, perte propre à une occurrence et absence de doublon à sa racine

## build/
- inline-ui.cjs : du bundle et des feuilles de style à un HTML autonome
- manifest.cjs : manifest de distribution
- run-tests.cjs : découvreur de tests, que chaque plugin appelle

## src/
- fenetre.ts : taille bornée de la fenêtre, rangée dans clientStorage
- inventaireDeNoms.ts : acquisition de l'inventaire depuis Figma : ports de lecture, lecture par lots, lecture du suivi de Palettes ; forme de l'inventaire et protection sont dans `@ucm-kit/core/nommage`
- bibliotheque.ts : noms des variables des libraries activées (sans valeur), lus huit collections à la fois par `limiteur.ts`, et choix de la library la plus liée
- ui/ : bouton, onglets dont un peut être indisponible (désactivé, sauté par les flèches), interrupteur, chevron `Chevron.ts` (signe `chevron` du kit, SVG qui tourne par CSS), feuille modale, poignée de redimensionnement, bouton « Configuration » (engrenage puis libellé ; tracés `poignee` et `reglages` du kit), bascule de l'en-tête et composants du langage visuel (voir `## src/ui/`)

## src/composant/
- annonce.ts : le type `Annonce`, par lequel le moteur dit son étape sans dépendre de l'UI
- variables.ts : index commun, collisions et alias

## src/composant/analyse/
- acquisition.ts : copieurs de la mise en page scalaire d'un nœud (`layoutMode`, espacements, rayons, épaisseurs de contour) et de ses peintures (`fills`, `strokes`, avec une variante qui cède la main) en états de `faits.ts` ; lecture des segments de texte en une union de champs (`lireLesSegments`) et projection par lecteur avec fusion des plages voisines égales sur la valeur lue (`projeterLesPlages`) ; le relevé d'Architect, `contract/nodeBindings.ts`, `contract/extractSlotTokens.ts` et `contract/unsupportedProperties.ts` en tirent chacun leur projection ; `LecteurDeChamp` et `lectureNative` nomment la lecture d'un champ, directe ou mémorisée
- ressources.ts : mémoire des variables, collections, styles et maîtres d'instance lus par identifiant, une lecture par id et par demande, rendus en `FaitDeRessource` (acquis, `leve`, `introuvable`) ; `lireUneFoisParIdentifiant` mémorise l'appel natif et son refus, que le moteur lit pour les styles et les maîtres ; relevé d'Architect (variables, collections, style nommé, maître copié en `MaitreLu`) et `VariableNameResolver` la consomment ; une demande d'Architect n'en crée qu'une, par `inventaires.ts`, que le relevé, les dépendances et le moteur partagent
- inventaires.ts : les inventaires d'une demande d'analyse, lus une fois pour tous ses lecteurs : collections et variables locales, scan des règles d'une page, libraries, noms de composant d'une page, pages chargées et balayées de la demande (`pagesDeLaDemande`, partagées par le relevé et le moteur) ; porte la `MemoireDeRessources` de la demande quand on lui donne ses lectures, et sa mémoire de champs de nœud (`champs`, `creerMemoireDeChamps`) que le relevé, les dépendances et le moteur partagent ; `creerInventairesDeLaDemande` crée l'objet que la demande oublie à sa fin
- limiteur.ts : `executerAuPlus`, les requêtes d'une liste connue au plus `REQUETES_EN_VOL` (huit) à la fois, résultats à leur rang, arrêt par `avant` ; libraries, vagues d'alias et modes d'Architect l'emploient
- topologie.ts : lecture de la topologie d'un jeu (jeu, enfants directs, descendants par `findAll`) avec sa couverture, et inventaire de péremption qu'Architect surveille ; un `children` ou un `findAll` qui lève devient un trou, une page non écoutée s'ajoute aux trous
- proprietesEtEtats.ts : première famille de requêtes pures, le modèle de propriétés (`props`) et le modèle d'états (`stateModel`) : entrées en paramètres, résultat et points à pousser dans l'ordre de l'ancien chemin, dépendances déclarées ; `parsers.ts` et `semantics.ts` ré-exportent ses points d'entrée
- resultat.ts : `calculerLAnalyse`, étapes `regles` à `structure.typographie-exacte` de l'hôte puis de ses pièces par id de propriétaire, ressources et budget communs ; résultat interne (messages joints, parties, localisations, `props`, `stateModel`, imbriqués, règles, couverture, entrées de la publication), analyses de pièces dans `pourLaPublication.pieces`, lues après les propriétaires qui les posent ; `routerLesIcones` pose les props d'icône sourcées de chaque exposant ; `joindreLesCanaux` joint les canaux dans l'ordre bloquants, principal, structure ; raccord des points des pièces sans règles et des cibles de règles sans propriété publiée
- couverture.ts : matrice de couverture des événements, par entrée lue (`nodechange` sous condition de page, `stylechange` pour les styles locaux, ou relecture à chaque demande), et portée d'un changement reçu (sujet, hors sujet, inconnue) d'après l'inventaire, les ancêtres, les anciens parents (suppression, déplacement), les maîtres suivis ou les styles suivis ; `relecturesObligatoires` liste les ressources d'une acquisition à relire avant réutilisation et les maîtres qu'un événement couvre
- journal.ts : journal ordonné des changements de nœuds et de styles reçus (type, identifiant, propriétés, identifiant du parent à la réception, sans objet Figma), avec curseur, oubli par curseur, débordement à une borne et interruptions d'écoute de page (`couvertureDepuis`), écritures du plugin (`ecritureDepuis`)
- session.ts : la session d'analyse, une entrée par sujet : sorties des lecteurs, requêtes pures avec le nom de leurs entrées, suivi de l'acquisition (curseur, inventaire, couverture) ; types génériques, aucun champ d'état affiché (réponses, corrections fixées, identité de génération) ; marques d'invalidation à part de l'entrée, levées par la promotion qui la remplace
- invalidations.ts : `raisonsDInvalidation`, les raisons (sujet touché, portée inconnue, style, écriture, page interrompue, journal débordé) pour lesquelles une entrée de session ne tient plus, lues dans le journal depuis un curseur et dans le suivi retenu, sans Figma ; les changements de nœuds se rejouent dans l'ordre avec leurs anciens parents
- validation.ts : `egalesExactement`, égalité exacte de deux sorties lues (ordre des listes, des clés, des `Map` et `Set` compris, `Object.is` pour les primitives, identité pour un objet qui n'est pas simple), et `ecartsDesSorties`, les sorties relues qui diffèrent de leur version retenue ; Architect en tire la validation d'une entrée de session avant réutilisation
- retention.ts : les bornes de la session d'analyse (sujets, octets estimés, arêtes) et `estimerLesOctets`, estimation pure, déterministe et plafonnée ; `session.ts` évince le moins récent, jamais le sujet rangé, et ne retient pas un sujet qui dépasse seul une borne
- revisions.ts : la révision de travail d'une demande d'analyse : contenu préparé hors de la session, promu seulement quand l'appelant le dit valide, sinon jeté ; la session garde l'entrée d'avant
- requetes.ts : l'ossature des requêtes pures incrémentales : clé d'une requête (nom, arguments en forme canonique, session du document, version d'algorithme, jamais la génération d'interface ni l'identité d'analyse) et registre de révisions (révision globale, `revisionVerifiee` et `revisionChangee` par valeur ; un fait ou un résultat égal exactement ne monte rien) ; sans dépendances ni validation à la demande
- faits.ts : faits ordinaires d'une analyse, sans type Figma : topologie, champs acquis, mixtes, refusés ou non demandés, segments, maîtres, ressources, provenance et couverture

## src/composant/contract/
- exportComponent.ts : orchestration : `calculerLAnalyse`, puis `publierLeContrat` sauf avec l'option `publier: false` ; une analyse partielle ne se publie pas (`PublicationPartielleRefusee`)
- refusDePublication.ts : textes des refus de l'export (pièce sélectionnée seule, deux composants au même identifiant de code) ; `exporterLeContratSelectionne` de exportComponent.ts est la porte de l'Exporter, qui applique le premier
- publication.ts : `publierLeContrat`, qui écrit le contrat 15.0 d'`assemblerEn15` depuis le résultat interne, le sérialise et rend le `ComponentExport`
- componentTree.ts : axes, matrice et faits des instances imbriquées ; `releverLesFaitsDUnImbrique` relève les `FaitsDImbrique` d'une instance, et la sorte se décide par `sorteDeLImbrique` du kit (loi : `tests/imbriquesParLeKit.test.ts`)
- compactVariants.ts : catalogue par partie de vue, et liaisons exactes ; les tables se passent en paramètre, un propriétaire à la fois, et `finirLaCompaction` hisse `nodeSuffix` sur toutes les occurrences
- elideNeutrals.ts : retrait des silences facultatifs ; entrées et adresses vides porteuses de sens, bornes de SLOT déclarées sans limite
- serializeJson.ts : une entrée par ligne, sur deux niveaux
- layoutNodes.ts : élection du node de layout, une fois par variant
- exportableNodes.ts : parcours de l'arbre, hors dépendances composées ; `avecArretAuxPieces` rend le relevé où chaque pièce arrête le parcours de l'hôte, `sansLArretDe` celui qui décrit l'occurrence d'une pièce depuis sa racine, `avecLeContenuCoupe` celui qui retire le contenu des `SLOT` que l'hôte remplit
- porteeDAnalyse.ts : `maitreDe` (mémoire de la portée) et `maitreDansLIndex` (index des maîtres déjà relevé, sans la mémoire), `enfantsDe` pour les enfants lisibles ; mémoire des maîtres par instance, des styles par identifiant (`styleDeLaPortee`, `ressources.ts`, ou la mémoire de ressources de la demande quand les inventaires en portent une), des peintures copiées par nœud et champ (`peinturesDuNoeud`), des champs lus par nœud (`champDuNoeud`, `etatDuChamp` : `name`, `parent`, `children`, `layoutMode`, `boundVariables`, `visible`, `fills`, `componentPropertyReferences` et les autres champs que `champDuNoeud` reçoit, dans la mémoire de champs des inventaires de la demande, sinon dans celle de la portée), des plages de texte par nœud (`plagesDuNoeud` : un appel pour `listOptions` et `textStyleOverrides`) et du parcours brut, du parcours filtré et des chemins de texte par racine, et budget coopératif injectable partagé avec les lecteurs ; `ressourcesDesVariables` et `collectionDeLaVariable` : variables lues par la mémoire de la demande, que le résolveur de noms et `modesForces.ts` partagent
- mesure.ts : trace de chaque analyse : durées, compteurs, avancement de la barre
- budget.ts : budget de layers et préfixe admis, voies synchrone et coopérative du même parcours, curseur commun à l'hôte et aux pièces ; `parcourirLesLayers` est l'unique décompte (relevé d'Architect et moteur), un décompte qui lève manque son variant sans couper les suivants
- parsers.ts : propriétés Figma vers API publique (le modèle est dans `analyse/proprietesEtEtats.ts`)
- merge*.ts : doc et icônes des règles, rangées sur leur axe
- rulesModel.ts : modèle pur des règles d’usage
- semantics.ts : vocabulaire sémantique partagé
- colorKeys.ts : clé d'une couleur dans la feuille d'un variant, décidée par entrée (hôte ou pièce) (`clesDesFeuilles`), et rôle de chaque clé
- structureTree.ts : qui est un conteneur, qui est une feuille
- textRendering.ts : propriétés de texte sans variable, en CSS
- unsupportedProperties.ts : `REGISTRE_DES_PERTES`, textes communs du panneau et des pertes ; ce qu'un calque publié porte et que le schéma ignore ; `reglagesVisuelsNonPortes`, relevé commun au panneau et aux écarts des occurrences ; miroir, cisaillement, `scaleFactor`, contrainte `scale`, `TEXT_PATH`, `TRANSFORM_GROUP` ; `grillesDesContraintes`, critère commun des contraintes relatives aux colonnes ou rangées de `layoutGrids` ; `donnees3dEtTemporellesNonPortees`, critère commun des données 3D, Motion et de prototype, lecture refusée comprise, `reactions` neutres quand elles changent seulement de variante dans le même jeu `destinationsDisparues` lit chaque destination d'interaction : `null` ou `removed` compte comme absente.
- localisation.ts : le Constat : où, quoi, impact et action, séparés ; `retirerLesConstatsAbsents` nettoie les registres après un filtre du canal
- extract*.ts : structure, layout, tailles, tokens et règles ; `extractSlotTokens.ts` exporte `releveDesPeintures` (chaque peinture lue par champ et indice, liée ou libre) et `correspondancesDeLaDependance`, l'appariement par position des calques d'une dépendance et de leur contrepartie dans le maître placé (maître du nouveau composant après échange, sans descente sous un SLOT ni à nombre d'enfants différent), que `couleursDesDependances` et le relevé d'Architect appellent avec leurs lecteurs
- flexLayout.ts : propriétés de flux et avertissements non portables
- extractSamples.ts : ce que la maquette montre, sans rien exiger
- renvoisDesPieces.ts : un renvoi par slot `piece` de la structure 15.0, relevé sur l'instance (variante citée, vue avec typographie et effets, couleurs, renvois imbriqués, propriétés posées, textes de propriété, pertes d'un `SLOT` rempli, dont le contenu sort de la vue, et `pertesDeValeur` : contour changé par l'occurrence, `scaleFactor` de l'occurrence, effet non écrit que l'occurrence ajoute ou change, contraintes relatives à une grille ajoutées ou changées, données 3D, Motion et de prototype ajoutées ou changées, lecture refusée comprise) ; les constats de ses calques passent au canal de l'hôte, sans ceux que la lecture pose sur la racine de l'occurrence (hors réglages non portés) ; retrait des messages filtrés dans les registres du canal
- pertesDesPieces.ts : `pertesDuContrat`, les pertes de `meta.diagnostics` du contrat 15.0 (hôte, pièces, occurrences, échanges exposés, deux pertes d'état), leur regroupement par classe de variantes, la perte de couleur d'ombre au chemin d'`effectStyles` et une perte par champ d'un effet non écrit ; pertes de lecture distinctes des données omises ; autorité du regroupement
- modesForces.ts : `poserLesModesForces`, la perte d'un mode de variables forcé par une occurrence quand une variable liée de sa collection change un rendu, dans les variantes qu'elle atteint
- proprietesDesPieces.ts : `values` des renvois et partage des liaisons natives entre un propriétaire et les variantes de ses pièces, une fois les analyses faites ; interne
- iconesDesDependances.ts : les icônes que `extractIconLayers` ne relève pas (règle `@icons` sur une dépendance, règles qu'une pièce exposée reçoit de son exposant), rangées dans `iconesEn15`
- assemblageDesPieces.ts : `assemblerEn15`, le contrat 15.0 d'un hôte à pièces (hôte, entrées de `pieces`, renvois) rangé dans des catalogues communs, publié par `publierLeContrat`
- jugementDesCouleurs.ts : `jugerLesCouleursDesPieces`, le verdict de chaque couleur d'une variante de pièce par emplacement (réelle, aperçu, anomalie) et les feuilles sans les couleurs d'aperçu, `tenues` (le verdict de la couleur qu'une icône garde de sa dépendance, `couleursTenuesDeLaFeuille` de `extractSlotTokens.ts`, jamais publiée), `variantesAtteintes` d'une occurrence (axes lus par `axesAtteignables` du kit) ; le verdict vient du kit (`verdictDeLaCouleur`) ; chaque entrée de `couleurs` porte `noeuds`, les calques du maître qui la portent, pour qu'Architect retrouve layer, champ et indice ; l'assemblage l'appelle avant les clés ; avec un dossier désigné, une peinture libre du maître se juge aussi à son indice (`enDur`, `indice`, signature de couleur), et `apercusEnDur` liste les calques dont chaque peinture libre est d'aperçu ; `occurrences` (`OccurrenceJugee` : pièce, instance, variante citée, variantes atteintes, repeints par emplacement et signature `lie:<id>@<opacité>`, `libre:…`, `type:…` ou `retiree`, emplacements incertains) et `cheminsParVariante` (chemin publié de chaque calque, par variante) nourrissent le contraste de toutes les variantes de la pièce que calcule Architect (P41, lot 3.4)
- echantillonsDesPieces.ts : `echantillon` des renvois, les écarts de contenu indicatif de l'occurrence contre la variante citée (`args`, `text`, `composes`, `pieces`), une fois les analyses faites ; interne
- slotNames.ts : nommage des slots et calques d'icônes
- slotRelations.ts : composition et visibilité dans un slot
- composedComponents.ts : dépendances entre composants
- nodeBindings.ts : groupes complets de liaisons Figma et publication des espacements et du rayon résolus
- propertyBindings.ts : component properties situées dans chaque variant, avec celles qui viennent d'une instance exposée
- propertySurface.ts : surface publique : props propres, props des instances exposées (`estUneInstanceExposee`, seule lecture du drapeau `isExposedInstance` ; un Component n'a pas `exposedInstances`), sur plusieurs niveaux (`finirLesSurfaces` finit chaque surface après celles de ses pièces exposées et refuse un cycle), clés (`cleDUneProprieteExposee` pour toute prop exposée), marque de la taille d'une icône exposée (`taillesDIcones`, que `estUneIconeCertaine` décide, un axe se reconnaissant à son nom d'axe de taille puis à ses valeurs ; lue par les règles d'usage d'Architect) et pertes

## src/composant/template/
- modele.ts : du contrat au modèle des règles à poser, sans Figma ; `piecesAPoser` désigne les composants internes à choix sans bloc, avec le modèle de chacun et le texte repris de l'hôte
- sources.ts : ce que le document offre, et les maîtres à copier ; `sourcesDeLaPiece` donne ceux d'une pièce et son conteneur vierge
- ecriture.ts : le seul fichier qui écrive dans le document ; `creerLesReglesEnUnGeste` pose plusieurs blocs d'un coup, avec ou sans celui de l'hôte, `creerLesRegles` en est le cas d'une cible ; un geste interrompu lève `CreationInterrompue`, qui compte les instances créées restées et les instances collées touchées

## src/ui/
- socle.css : échelle de texte, trame, rôles de couleur et replis sombres, avant la feuille de chaque plugin
- langage.css : le langage visuel commun, après `socle.css` : rôles `--ton-*`, `--teinte-*` et de place, classes de chemin, jeton, alerte, changement, filtre, signe ; sa loi est dans `lois/styles.ts`
- Chemin.ts : chemin de token, chemin ou variant dans une phrase, segment qui part ou arrive, pastille de couleur
- Mention.ts : `creerMention` dessine une mention du kit (rôle, segments, signes, survol) ; `creerListeDeMention` rend la liste que déplie le bouton d'une mention à plusieurs variantes ; classes `mention-*` de `langage.css`
- Jeton.ts : jeton d'un renommage, flèche, mot de place
- Terme.ts : terme de Figma cité dans une phrase, comme un scope (`terme-figma`)
- Alerte.ts : les cinq types d'alerte, tirés de `TYPES_D_ALERTE` du kit : icône, gravité, alerte, liseré, pastille de compte, lien externe (signe `lien-externe`) ; `svgDeLAlerte` rend l'icône en texte sans DOM, et `texteDuType` lit le repli texte du kit
- Changement.ts : colonnes et ligne de diff, ligne de réussite, carte ciblée
- Filtre.ts : puce de filtre et recherche active
- Signe.ts : la tuile d'un signe de `SIGNES` (kit) : taille 14, 16 ou 24 px, gris ou dans la teinte de sa famille, valeur de couleur de token dans la tuile ; `creerSvgDuSigne` pose le SVG d'un signe par `createElementNS`, `creerGlyphe` et `glypheDe` donnent les caractères des glyphes de la famille `interface`
- PoigneeDeSeparation.ts : poignée entre deux vues

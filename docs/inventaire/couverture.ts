/**
 * Ce que la page de l'inventaire ne montre pas exprès. `tests/inventaire.test.ts` exige, pour chaque univers, que chaque
 * élément attendu soit montré par la page ou nommé ici avec sa raison. Un nom s'écrit tel quel, jamais en motif ; un nom
 * montré ou disparu n'a pas sa place ici. La reconnaissance libre reste avec les aides de lecture du composant.
 */
export interface GroupeExclu {
  /** La raison de l'exclusion, en une phrase. */
  motif: string;
  noms: string[];
}

export const EXCLUSIONS: Readonly<Record<string, GroupeExclu[]>> = {
  "export ./referentiel": [
    {
      motif: "Citation d'un layer ou d'un mode par son nom Figma, appelée par les phrases des constats.",
      noms: ["cleDeCalque", "etiquetteDUnMode", "mentionDuModeNomme"],
    },
    {
      motif: "Le classement d'un champ de typographie dans sa collection sert aux contrôles et à l'export.",
      noms: ["collectionDuChampDeTypographie"],
    },
    {
      motif: "Écriture et lecture d'un nombre dans un segment de nom Figma (virgule décimale), appelées par les contrôles et l'export.",
      noms: ["nombreDuSegment", "segmentDeNombre"],
    },
    {
      motif: "Le registre figure dans REGISTRES, REGISTRES_ARCHITECTURE ou REGISTRES_COMPOSANTS, que la page lit.",
      noms: ["REGISTRE_AXES_ETAT", "REGISTRE_COMPOSANTS", "REGISTRE_COTES", "REGISTRE_COULEURS_ABSOLUES", "REGISTRE_CRANS", "REGISTRE_DOSSIERS_THEME", "REGISTRE_ELEMENTS_COMPOSANT", "REGISTRE_ELEVATIONS", "REGISTRE_ETATS", "REGISTRE_GROUPES", "REGISTRE_INTENSITES", "REGISTRE_MARQUES", "REGISTRE_MODES", "REGISTRE_PALETTES", "REGISTRE_PALETTES_COMPOSANT", "REGISTRE_PROFILS", "REGISTRE_PROPRIETES_TYPOGRAPHIQUES", "REGISTRE_ROLES", "REGISTRE_STATUTS", "REGISTRE_STYLES_COMPOSANT", "REGISTRE_VALEURS_THEME"],
    },
    {
      motif: "Registre hors des listes que la page lit : la page montre les casses et les séparateurs par CONVENTIONS, et les variables du thème par VARIABLES_DU_THEME.",
      noms: ["REGISTRE_CASSES", "REGISTRE_SEPARATEURS", "REGISTRE_VARIABLES_THEME"],
    },
    {
      motif: "Table de vocabulaire ou de forme de nom que la grammaire des noms interroge ; la page montre les termes par les registres.",
      noms: ["IDENTIFIANT_DES_FORMES_TOLEREES", "ABREVIATIONS", "CATEGORIES_DE_NOM", "CHAMPS_DE_TYPOGRAPHIE", "CHAMPS_DES_STYLES", "CONVENTION_DE_SEGMENT_DE_TOKEN", "CONVENTION_DE_VALEUR_DE_VARIANT", "ECHELLES_DE_TAILLES", "ETATS_FRANCAIS_INTERACTIFS", "FORMES_ANCIENNES_DES_COLLECTIONS", "FORMES_DES_CHEMINS", "FORMES_D_UN_MEME_MOT", "INTERRUPTEURS", "LIBELLES_DE_CATEGORIE", "MOTS_DISTINCTS", "MOTS_D_ICONE", "MOTS_PAR_DEFAUT_DE_FIGMA", "NOMS_D_AXES", "NOMS_D_AXES_FRANCAIS", "NOMS_D_AXES_GENERIQUES", "NUMEROS_DE_PALETTE", "PREFIXES_DE_PIECE_INTERNE", "RECOMMANDATIONS", "REGLE_SCALE", "SIZE_VALUES", "STATE_AXIS_NAMES", "STATE_PRECEDENCE", "STATE_SELECTORS", "SYNONYMES_COURANTS", "TAILLES_DE_VARIANT"],
    },
    {
      motif: "Table du kit de règles d'usage qu'Architect crée ; la page décrit le geste sans lister ses calques.",
      noms: ["AIDES_A_MARQUER", "CALQUES_DE_CONTENU", "CALQUES_DU_KIT_DE_REGLES", "CALQUES_LUS_PAR_TAG", "MAITRES_COMPACTES", "MAITRES_DU_KIT_DE_REGLES", "MARQUEUR_A_COMPLETER", "ROLES_QUI_DESIGNENT_UN_LAYER", "SECTIONS_DU_KIT_DE_REGLES", "TAGS_DES_REGLES", "TAGS_D_INTENTION"],
    },
    {
      motif: "Texte partagé que le panneau des constats d'Architect reprend, sans intérêt pour le lecteur de la page.",
      noms: ["TEXTE_DE_L_ANALYSE_PERIMEE"],
    },
    {
      motif: "Clé de stockage, espace de noms ou réglage interne des plugins, sans intérêt pour le lecteur de la page.",
      noms: ["CLES_D_ARCHITECT", "CLES_PARTAGEES_DE_PALETTES", "CLE_ARCHITECTURE_DU_FICHIER", "CLE_NOMMAGE_DE_PALETTES", "CLE_RECETTE", "DESTINATION_DES_PALETTES", "ESPACE_ARCHITECT", "ESPACE_PARTAGE", "INTENSITE_UNIQUE", "PLACES_DES_THEMES", "POSE_DES_ALERTES"],
    },
    {
      motif: "Table du thème, des crans ou d'un seuil de contraste que la page rend par d'autres noms (collections, thème, garanties).",
      noms: ["AXES_DES_COLLECTIONS", "BORNES_DES_CRANS_LIBRES", "CIBLES_ABSOLUES_DU_NEUTRE", "CIBLES_DES_COULEURS_DE_COMPOSANT", "COUCHES_SANS_PALETTES", "CRANS", "DEFINITIONS_DES_VARIABLES", "ETAT_DU_FOND", "MINIMUMS_ADMIS", "OPAQUE", "PROFONDEUR_D_ALIAS", "SEUILS_PAR_ROLE", "SEUIL_DE_PALETTE", "SEUIL_GRAND_TEXTE_AA", "SEUIL_TEXTE_AAA", "SUPPORT_DES_VARIABLES", "TABLE_DES_DOSSIERS"],
    },
    {
      motif: "Aide de calcul de couleur ou de contraste, appelée par le moteur ; la page montre ses résultats, pas son appel.",
      noms: ["aDixDecimales", "atteintLeSeuil", "composer", "contraste", "contrasteTronque", "couleurDansLeGamut", "composanteDansLeGamut", "decoder", "ecrireContraste", "encreLisible", "hexaDeFigma", "luminanceLineaire", "luminanceRelative", "niveauxWcag", "rapportDeLuminances", "rgb8VersLineaire", "versOctet", "versRgb8"],
    },
    {
      motif: "Fonction de lecture du thème ou de ses variables, appelée par les outils ; la page montre la table qu'elle lit.",
      noms: ["ciblesAdmises", "collectionUcmReconnue", "cranDeLaVariable", "cransRequis", "estNeutre", "etatDuFond", "garantieJugeable", "glypheDuSigne", "seuilDeLaGarantie", "seuilDuTexteGaranti", "libellesDesVariables", "modeDuThemeReconnu", "paletteDuTheme", "rangDuCranLeger", "sensDeLaPalette", "sensDuTheme", "texteDesBoutonsDuSens", "variableDuThemeReconnue", "variablePresente", "variablesAEtats", "variablesDuCran", "variablesDuDossier"],
    },
    {
      motif: "Fonction de la grammaire des noms ou du kit de règles, appelée par Architect ; la page montre ses constats par les codes.",
      noms: ["architectureDuDocument", "champsEnDurDuStyle", "documentEnUcmComplet", "jugeeCommeUcm", "assembler", "calqueDuTag", "categorieDuSegment", "cheminConforme", "citeParUneRegleDIcone", "nomDIcone", "cleDeRegleDuTerme", "commencerLexique", "decouperSegment", "MOT_DU_NOMBRE_NEGATIF", "nombreNegatif", "detecterLesConventions", "detecterLesQuestions", "detecterParEtapes", "ecritureDuVariant", "estLAxeDEtats", "estUnAnneau", "estUnNomDAnneau", "estUnNomDeSeparateur", "estUnTraceDeDessin", "estUnTypeDeTrace", "estUnVariantDeDessin", "estUnTraceDeLIcone", "estUneDependance", "estUneIcone", "estUneIconeCertaine", "estUneIconeCertaineParSurcharge", "estUneIconeJugee", "estUneIconeMesuree", "estUneIconeMesureeParSurcharge", "estUneInstanceDIconeCertaine", "motDIconeCertainDansLeNom", "estUneInstanceDIcone", "estUneInstanceVierge", "formeDuChemin", "formeReconnue", "formesReconnues", "indexerVocabulaire", "leNomDuLayerDitLeRole", "libelleDuTerme", "lireLArchitectureDuFichier", "motDIconeDansLeNom", "motsAvecCasse", "natureDuChamp", "naturesDesNoms", "naturesDesNomsParEtapes", "nomCompacte", "normaliserLeLexique", "normaliserLesNoms", "nomParDefautDeFigma", "normaliserParEtapes", "porteLeMarqueur", "porteeDeLaGrammaire", "porteesTouchees", "reconnaitreLeChemin", "roleQueLeLayerDesigne", "segmentDeToken", "sorteDeLImbrique", "termePourCategorie", "termeReconnu", "termeRetenu", "texteDeLArchitectureDuFichier", "validerLeKitDeRegles"],
    },
    {
      motif: "Règle des mentions et modèle de la carte que le rendu des plugins lit ; la page montre les cartes, pas la construction d'une mention ni d'une carte.",
      noms: ["FOND_DE_CARTE", "SIGNES_DES_CHAMPS", "SIGNES_DES_SCOPES", "SIGNES_DES_TYPES_DE_LAYER", "VARIANTES_MONTREES_AVANT_LE_RESTE", "mentionDeChamp", "mentionDeCollection", "mentionDeComposantImbrique", "mentionDeFichier", "mentionDeLayer", "mentionDeMode", "mentionDePalette", "mentionDeRole", "mentionDeScope", "mentionDeToken", "mentionDeValeurEnDur", "mentionDeVariable", "mentionDeVariantes", "signeDuTypeDeLayer", "valeursAPrefixer", "erreursDeCarte", "erreursDeCarteDeComposant", "morceauDiscret", "morceauEmphase", "morceauMention", "morceauTexte", "objetsRepetes"],
    },
    {
      motif: "Noms des mentions de variants, de layers et de modes que les phrases des constats construisent, et aplatissement d'une phrase en texte ; la page montre les cartes, pas leur construction.",
      noms: ["aplatirLesMorceaux", "jeuDeMention", "mentionDUneVariante", "mentionDesModes", "mentionDesVariants", "mentionDuLayerNomme", "modesDeLEtiquette", "pairesDuNom", "texteDeLaMention"],
    },
  ],
  "export ./emplois": [
    {
      motif: "Table du thème, des crans ou d'un seuil de contraste que la page rend par d'autres noms (collections, thème, garanties).",
      noms: ["CIBLES_ABSOLUES_DU_NEUTRE", "ETAT_DU_FOND", "OPAQUE", "PROFONDEUR_D_ALIAS", "SUPPORT_DES_VARIABLES", "TABLE_DES_DOSSIERS"],
    },
    {
      motif: "Aide de calcul de couleur ou de contraste, appelée par le moteur ; la page montre ses résultats, pas son appel.",
      noms: ["aDixDecimales", "atteintLeSeuil", "composer", "contraste", "contrasteTronque", "couleurDansLeGamut", "composanteDansLeGamut", "decoder", "ecrireContraste", "encreLisible", "hexaDeFigma", "luminanceLineaire", "luminanceRelative", "rapportDeLuminances", "rgb8VersLineaire", "versOctet", "versRgb8"],
    },
    {
      motif: "Fonction de lecture du thème ou de ses variables, appelée par les outils ; la page montre la table qu'elle lit.",
      noms: ["cranDeLaVariable", "cransRequis", "etatDuFond", "garantieJugeable", "rangDuCranLeger", "seuilDeLaGarantie", "seuilDuTexteGaranti", "sensDeLaPalette", "sensDuTheme", "texteDesBoutonsDuSens", "variablePresente", "variablesAEtats", "variablesDuCran", "variablesDuDossier"],
    },
  ],
  "export ./controles": [
    {
      motif: "La fonction du composant que le designer déclare, avec la couleur de ses icônes et composants placés, sert à la Configuration d'Architect.",
      noms: ["CHAMPS_DE_LA_FONCTION", "cleDeLaPiecePlacee", "fonctionAConfigurer", "fonctionAvecLaCouleur", "fonctionAvecLaReponse", "lireLaFonction", "piecesPlacees"],
    },
    {
      motif: "Les listes de mots des variantes servent à la Configuration d'Architect.",
      noms: ["avecLeMotDeLaValeur", "avecLePremierMotDeLaValeur", "motsDeLaValeur", "reponseDesMots", "variantesLibresAConfigurer"],
    },
    {
      motif: "Liste tirée de CODES_DES_CONSTATS, dont la page montre déjà chaque code.",
      noms: ["CONSTATS_DE_LA_STRUCTURE_LIBRE"],
    },
    {
      motif: "Sous-ensemble des codes que la page montre déjà, ouvert par le choix des règles d’usage du fichier libre.",
      noms: ["CONSTATS_DES_REGLES_D_USAGE"],
    },
    {
      motif: "Fonction d'un contrôle d'Architect ; la page montre ses constats par leurs codes de constat.",
      noms: ["controlerCouches", "controlerLeNommageDesCalques", "controlerLesStyles", "controlerCouchesParEtapes", "controlerLesAliasDesComposants", "controlerLAccessibilite", "controlerLAccessibiliteParEtapes", "controlerLeContrasteDeLaPiece", "controlerLeContrasteDeLaPieceParEtapes", "controlerLIntegriteUcm", "corrigerLaQuestionDeLien", "controlerLaStructure", "controlerLaStructureParEtapes", "controlerLaTypographie", "controlerLaTypographieParEtapes", "controlerLeCatalogue", "controlerLeTheme", "controlerLeThemeParEtapes", "controlerLesAliasesManquants", "controlerLesGenresPhysiques", "controlerLesModes", "controlerMapping", "controlerMappingParEtapes", "controlerNommage", "controlerNommageParEtapes", "controlerOublis", "controlerOublisParEtapes", "validerUnNomDeCalque", "adapterLesExpositionsIcones", "corrigerLaQuestionDeNom", "sansLesNomsDejaJuges"],
    },
    {
      motif: "Règles d'alias, paires de groupes, jeux de styles et textes des variables de la Configuration d'Architect ; la page montre leur constat par le code C63.",
      noms: ["controlerLesAliasAttendus", "lireLesModesDAlias", "blancheDansUnMode", "corrigerLaQuestionDAlias", "corrigerLaQuestionDeDossier", "REGLE_DU_RENOMMAGE_DE_DOSSIER", "estUnEcartGarde", "retirerUneException", "retirerUneExceptionDeJeu", "lireLesReglesDAlias", "lireLesCiblesDAlias", "dossiersDesQuestionsDAlias", "dossiersHorsRegle", "choisirUnDossier", "compterLesVariablesSignalees", "regrouperLesReglesDAlias", "reglesDAliasProposees", "texteDesReglesDAlias", "controlerLesPairesDeGroupes", "controlerLesModesCroises", "lireLesValeursParMode", "lireLesContrastes", "lireLesRendus", "poserLesEffetsDAlias", "rangerLesAlias", "GENRES_D_ALIAS", "etatDuDefaut", "cheminDeLAlias", "SOUS_DOSSIERS_COMMUNS_MINIMUM", "composantDuChemin", "rangDuComposant", "dossiersDeComposantsAProposer", "lireLesDossiersDeComposants", "texteDesDossiersDeComposants", "corrigerVersUneVariable", "composantDeLAlias", "aliasCocheParDefaut", "pairesDeGroupesAProposer", "lireLesChoixDePaires", "texteDesChoixDePaires", "choisirPourUnePaire", "ajouterUneException", "RECOUVREMENT_MINIMUM", "VARIABLES_MINIMUM_PAR_GROUPE", "GRAPPE_MAXIMALE", "CHAMPS_DE_JEU", "SANS_CHOIX_DE_JEUX", "ajouterUneExceptionDeJeu", "cocherLesEspaces", "cocherUnChamp", "compterLesChamps", "compterLesEspaces", "controlerLesCouleursTransparentes", "controlerLesCouleursConfondues", "controlerLesEspaces", "controlerLesJeuxDeStyles", "jeuxDeStyles", "jeuxProposes", "modesDesDossiersProposes", "lireLeChoixDesJeux", "texteDuChoixDesJeux"],
    },
    {
      motif: "Champ de style lié hors du groupe des autres ; la page montre son constat par le code C63.",
      noms: ["corrigerLaQuestionDeStyle", "GENRE_HORS_DU_GROUPE"],
    },
    {
      motif: "Aide de lecture du modèle de composant, des variables ou de la complétude du relevé, appelée par les contrôles.",
      noms: ["axeDePropriete", "axesDesProprietes", "epaisseurSeVoit", "familleDeChampSansEffet", "champSansEffetDuLayerVivant", "axesDuReleve", "axesDuReleveParEtapes", "candidatsDeModele", "cheminComplet", "cheminDansLaCollection", "cheminDeLaVariable", "canoniqueDuSegment", "clesDesTokensDeCouleurAttendus", "clesDesTokensDeTailleAttendus", "clesDesCandidatsDeRepliDeLAncienneLibrary", "clesDesVariablesDeLayoutDesAliasDeComposant", "remplacantDeLAlias", "collectionDuCatalogue", "collectionsDeReference", "constatsDeModele", "fractionDeLOpacite", "estDuComposant", "estUnTokenDuComposantLibre", "variablesDuComposantLibre", "choixDeCollectionsApplicable", "collectionDeLUnite", "estUnTokenDuComposantHote", "estUnInterrupteur", "styleADesChampsEnDur", "styleADesLiaisonsAJuger", "grouperLesCouches", "layersVisiblesDuVariant", "lectureComplete", "lectureManquee", "nomDAxeEnAnglais", "nomDansFigma", "peintureVisible", "preparerLesTokens", "proprietesDeComposantDuChamp", "proposerLaPropagation", "proposerLesCorrections", "constatDePieceInterne", "estUnePieceInterne", "contexteEtabli", "couleursDeLaPieceSansHote", "proprietaireDesTokens", "proposerLesCorrectionsParEtapes", "rolesDesProprietes", "sansLaCascadeDesVariants", "segmentDAxe", "tokensDuComposant", "tokensDuComposantParEtapes", "variableDuCatalogue", "modeDuDossier", "variableParCheminComplet", "variablesParCheminComplet"],
    },
    {
      motif: "Aide de lecture des layers du relevé, appelée par le catalogue et la prélecture d'Architect.",
      noms: ["calquesDuReleve", "calquesPropresDuReleve", "couleurAGarder", "couleurARelire", "etatDeLaPeintureDInstance"],
    },
    {
      motif: "Index des emplacements peints sous les instances de l'hôte, sorte de leur pièce et couverture de leur lecture, appelés par la Préparation et le retour de préparation d'Architect.",
      noms: ["emplacementsDuReleve", "sorteDeLEmplacement", "couvertureDesEmplacements"],
    },
    {
      motif: "Jugement des couleurs du maître d'une pièce, appelé par l'analyse d'Architect et par l'Exporter ; la page montre ses constats par leur code C87.",
      noms: ["constatsDesCouleursDesPieces", "verdictDeLaCouleur", "DOSSIER_DES_COMPOSANTS_UCM"],
    },
    {
      motif: "Jugement des couleurs qu'une instance de pièce ou de dépendance porte, appelé par l'analyse d'Architect ; la page montre ses constats par leur code C88.",
      noms: ["constatsDesCouleursDInstance", "peintureDInstanceChangee", "peinturesAttenduesDeLaDependance", "instanceAComparerAuMaitre", "correctionDeCouleurDIcone", "emplacementDUnC92", "emplacementDUneIcone", "sansLesConstatsDesIconesCorrigees", "cheminDuCalquePeint"],
    },
    {
      motif: "Lecture d'une proposition de correction portée par un constat, appelée par les lecteurs des constats ; la page montre les constats par leurs codes.",
      noms: ["constatPorteUneProposition", "sansLaProposition"],
    },
    {
      motif: "Conversion d'un `tokens.json` en catalogue, appelée par `ucm check` avant les contrôles que la page montre par leurs codes, et règle qui y tait l'absence qu'un export filtré explique.",
      noms: ["catalogueDepuisTokens", "constatExpliqueParLExport"],
    },
    {
      motif: "Borne, seuil ou liste interne d'un contrôle d'Architect, sans intérêt pour le lecteur de la page.",
      noms: ["ALIAS_MINIMUM_DU_MODE_SUIVI", "BORNE_DE_COMBINAISONS", "CANDIDATES_LISTEES_AU_PLUS", "CONTRASTE_LISIBLE", "CONTRASTE_PERDU", "PART_DES_MODES_SUIVIS", "INDICE_CRAN_SANS_SENS", "PROFONDEUR_D_ALIAS", "SEUILS_D_ACCESSIBILITE"],
    },
    {
      motif: "Phrase d'un constat (quoi, conséquence, geste) et textes dont elle se compose, lus par les plugins ; la page montre les constats par leur code, pas leur rédaction.",
      noms: ["FAIT_DE_LA_MENTION_DU_LAYER", "GESTES_DE_STRUCTURE", "MOTIF_DE_CITATION", "SCOPES_DE_FIGMA", "TEXTES_DES_CONSTATS", "TEXTES_DU_VOCABULAIRE", "calqueDe", "champPeint", "citationDeMention", "constatDuGroupe", "duLayerCite", "enListe", "familleDuChamp", "lireLaMentionDuLayer", "morceauxDePhrase", "nomsDesVariants", "phraseDInformation", "phraseDeConstat", "scopeDeFigma", "sorteDuToken"],
    },
  ],
  "dossiers de docs/notes/Recherches/": [
    {
      motif: "Le hub est abandonné : la page ne renvoie pas à son sujet de recherche.",
      noms: ["Hub UCM"],
    },
  ],
};

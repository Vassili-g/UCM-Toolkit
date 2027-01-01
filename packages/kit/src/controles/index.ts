/** Porte des faits et des résultats portables des contrôles de composants, dont la reconnaissance des tokens en structure libre. */
export type { CalquesPropres, CauseDeNonLu, CouvertureDesEmplacements, DestinationDEcriture, EmplacementDuReleve, EtatDeCouverture, InstanceNonLue, MaitreDeLEmplacement, NonLuSousInstance, EmplacementInventorie, ReleveDeComposant, VariantLu, LayerLu, PeintureLue, LiaisonLue, WrapperLu, PeintureDInstance, PeintureEtLiaison } from './releve.js';
export { calquesDuReleve, calquesPropresDuReleve, couleurAGarder, couleurARelire, couvertureDesEmplacements, emplacementsDuReleve, lectureComplete, lectureManquee, layersVisiblesDuVariant, peintureVisible } from './releve.js';
export type { CatalogueDeReference, CollectionDuCatalogue, CouleurDeLaPiece, CouleurResolue, ExclusionsDeLExport, FonctionDuComposant, LibrariesActives, MotDeValeur, MotsDesVariants, OpaciteDeValeur, ValeurDeMode, VariableDuCatalogue } from './catalogue.js';
export { variantesLibresAConfigurer } from './nommage.js';
export type { ChampDeFonction, PiecePlacee } from './fonctionDuComposant.js';
export { CHAMPS_DE_LA_FONCTION, cleDeLaPiecePlacee, fonctionAConfigurer, fonctionAvecLaCouleur, fonctionAvecLaReponse, lireLaFonction, piecesPlacees } from './fonctionDuComposant.js';
export { avecLeMotDeLaValeur, avecLePremierMotDeLaValeur, motsDeLaValeur, reponseDesMots } from './catalogue.js';
export { cheminComplet, cheminDansLaCollection, cheminDeLaVariable, collectionsDeReference, fractionDeLOpacite, nomDansFigma, variableDuCatalogue, variableParCheminComplet, variablesParCheminComplet, collectionDuCatalogue } from './catalogue.js';
export type { CibleDeSaisie, Constat, Correction, CreationDeVariable, Question, ValeurSaisie } from './constat.js';
export { constatPorteUneProposition, lireLesModesDAlias, sansLaProposition } from './constat.js';
export type { CandidatDeStyle, ChampDeStyleEnDur, CleDeChampDeStyle, CouleurDeStyle, EffetLu, EntreeDesStyles, LiaisonDeStyle, StyleDeTexteLu, StyleDOmbreLu, StyleLocalLu, ValeurDeStyle } from './styles.js';
export { controlerLesStyles, corrigerLaQuestionDeStyle, GENRE_HORS_DU_GROUPE, styleADesChampsEnDur, styleADesLiaisonsAJuger } from './styles.js';
export type { TypeDAlerte } from '../referentiel/signaux.js';
export type { CodeDeConstat } from './codes.js';
export { CODES_DES_CONSTATS, CONSTATS_DES_REGLES_D_USAGE, CONSTATS_DE_LA_STRUCTURE_LIBRE } from './codes.js';
export type { ContexteDePhrase, DetailDePhrase, InformationDePhrase, LiaisonDuVariantAffiche, LieuDePhrase, LigneDeModele, ModeleDePhrase, PhraseDeConstat } from './phrasesDesConstats.js';
export {
  calqueDe, champPeint, constatDuGroupe, familleDuChamp, FAIT_DE_LA_MENTION_DU_LAYER, lireLaMentionDuLayer, morceauxDePhrase, nomsDesVariants, phraseDeConstat,
  phraseDInformation, sorteDuToken,
} from './phrasesDesConstats.js';
export { citationDeMention, duLayerCite, enListe, GESTES_DE_STRUCTURE, MOTIF_DE_CITATION, SCOPES_DE_FIGMA, scopeDeFigma, TEXTES_DES_CONSTATS } from './textesDesConstats.js';
export type { NiveauWcag, VueDeContraste } from './accessibilite.js';
export type { CouleursDeLaPiece, EmplacementIncertain, FondDeLOccurrence, OccurrenceDeContraste, PoseDeLOccurrence, RepeintDeLOccurrence } from './contrasteDesPieces.js';
export {
  controlerLAccessibilite, controlerLAccessibiliteParEtapes, controlerLeContrasteDeLaPiece, controlerLeContrasteDeLaPieceParEtapes, BORNE_DE_COMBINAISONS, SEUILS_D_ACCESSIBILITE,
  CIBLE_MINIMALE_PX, CIBLE_TACTILE_PX, TEXTE_MINIMAL_PX,
} from './accessibilite.js';
export { PROFONDEUR_D_ALIAS } from '../emplois/couleur.js';
export { adapterLesExpositionsIcones, controlerLaTypographie, controlerLaTypographieParEtapes } from './typographie.js';
export { axeDePropriete, estUnInterrupteur, nomDAxeEnAnglais, axesDesProprietes, axesDuReleve, axesDuReleveParEtapes, rolesDesProprietes, tokensDuComposant, tokensDuComposantParEtapes, segmentDAxe, controlerNommage, controlerNommageParEtapes, estDuComposant, estUnTokenDuComposantLibre, variablesDuComposantLibre, choixDeCollectionsApplicable, collectionDeLUnite, estUnTokenDuComposantHote, estUnePieceInterne } from './nommage.js';
export type { AxeDuComposant, TokenDuComposant } from './nommage.js';
export { controlerLeNommageDesCalques, validerUnNomDeCalque } from './nommageDesCalques.js';
export type { OptionsDuNommageDesCalques, RefusDeNom, VerdictDeNom } from './nommageDesCalques.js';
export { cheminDuCalquePeint, controlerMapping, controlerMappingParEtapes } from './mapping.js';
export { controlerCouches, controlerCouchesParEtapes } from './couche.js';
export { champSansEffetDuLayerVivant, epaisseurSeVoit, familleDeChampSansEffet, type DessinVivant, type FamilleDeChampSansEffet } from './liaisonsSansEffet.js';
export { clesDesVariablesDeLayoutDesAliasDeComposant, controlerLesAliasDesComposants, remplacantDeLAlias } from './remplacantDAlias.js';
export type { CouleurDePieceJugee, OccurrenceAffichante, QuestionDeVerdict, VerdictDeCouleur } from './couleursDesPieces.js';
export type { ContexteDHote, ContexteEtabli, ContexteSansHote, CorrespondanceDuMaitre, HoteDuContexte, LimitesDeLectureDuContexte, OccurrenceDuContexte, StatutDuContexteDHote } from './contexteDHote.js';
export { contexteEtabli, couleursDeLaPieceSansHote, proprietaireDesTokens } from './contexteDHote.js';
export { constatsDesCouleursDesPieces, DOSSIER_DES_COMPOSANTS_UCM, verdictDeLaCouleur } from './couleursDesPieces.js';
export { constatsDesCouleursDInstance, correctionDeCouleurDIcone, emplacementDUnC92, emplacementDUneIcone, etatDeLaPeintureDInstance, instanceAComparerAuMaitre, peintureDInstanceChangee, peinturesAttenduesDeLaDependance, sansLesConstatsDesIconesCorrigees } from './couleursDansLesInstances.js';
export { controlerOublis, controlerOublisParEtapes, constatDePieceInterne, sansLaCascadeDesVariants } from './oublis.js';
export { preparerLesTokens, sorteDeLEmplacement } from './preparation.js';
export type { EmplacementPrepare, MaitrePrepare, VerdictDeMaitre, PreparationDesTokens, SorteDePiece, VerdictDEmplacement, CollectionEnDouble, VariableAPreparer, ViseDePreparation, LieuDePreparation, ReponsesDePreparation, TailleSansCible, CouleurSansCible, NomRefuse, OptionsDeLaPreparation } from './preparation.js';
export { clesDesTokensDeCouleurAttendus, clesDesTokensDeTailleAttendus, proposerLesCorrections, proposerLesCorrectionsParEtapes, proprietesDeComposantDuChamp } from './corrections.js';
export { clesDesCandidatsDeRepliDeLAncienneLibrary } from './ancienneLibrary.js';
export { candidatsDeModele, constatsDeModele, proposerLaPropagation, type CandidatDeModele, type SorteDeModele } from './propagation.js';
export { controlerLeTheme, controlerLeThemeParEtapes, controlerLesModes } from './theme.js';
export { modeDuDossier } from './modeDuDossier.js';
export { aliasCocheParDefaut, blancheDansUnMode, cheminDeLAlias, composantDeLAlias, etatDuDefaut, GENRES_D_ALIAS, rangerLesAlias, type CarteDAlias, type DefautDAlias, type EtatDeDefaut } from './cartesDAlias.js';
export { SOUS_DOSSIERS_COMMUNS_MINIMUM, composantDuChemin, rangDuComposant, dossiersDeComposantsAProposer, lireLesDossiersDeComposants, texteDesDossiersDeComposants, type DossierDeComposants, type DossierDeComposantsPropose } from './dossiersDeComposants.js';
export { lireLesValeursParMode, type ValeurParMode, CONTRASTE_LISIBLE, CONTRASTE_PERDU, lireLesContrastes, lireLesRendus, poserLesEffetsDAlias, type LigneDeContraste, type PaireComparee, type PaireVue, type RenduDeMode } from './lisibilite.js';
export { ALIAS_MINIMUM_DU_MODE_SUIVI, PART_DES_MODES_SUIVIS, controlerLesModesCroises } from './modesCroises.js';
export { CANDIDATES_LISTEES_AU_PLUS, dossiersHorsRegle, choisirUnDossier, compterLesVariablesSignalees, dossiersDesQuestionsDAlias, lireLesCiblesDAlias, regrouperLesReglesDAlias, controlerLesAliasAttendus, corrigerLaQuestionDAlias, corrigerVersUneVariable, lireLesReglesDAlias, reglesDAliasProposees, texteDesReglesDAlias, type RegleDAlias, type RegleProposee } from './aliasEntreCollections.js';
export { REGLE_DU_RENOMMAGE_DE_DOSSIER, corrigerLaQuestionDeDossier, GRAPPE_MAXIMALE, RECOUVREMENT_MINIMUM, VARIABLES_MINIMUM_PAR_GROUPE, ajouterUneException, choisirPourUnePaire, controlerLesPairesDeGroupes, estUnEcartGarde, lireLesChoixDePaires, pairesDeGroupesAProposer, retirerUneException, texteDesChoixDePaires, type ChoixDeLaPaire, type ChoixDePaire, type PaireProposee } from './pairesDeGroupes.js';
export { controlerLesCouleursConfondues } from './couleursConfondues.js';
export { CHAMPS_DE_JEU, SANS_CHOIX_DE_JEUX, ajouterUneExceptionDeJeu, cocherLesEspaces, cocherUnChamp, compterLesChamps, compterLesEspaces, controlerLesCouleursTransparentes, controlerLesEspaces, controlerLesJeuxDeStyles, jeuxDeStyles, jeuxProposes, lireLeChoixDesJeux, modesDesDossiersProposes, retirerUneExceptionDeJeu, texteDuChoixDesJeux, type AssociationDeMode, type ChampDeJeu, type ChoixDesJeux, type CompteDeChamp, type ExceptionDeConfusion, type ExceptionDeJeu, type ExceptionDeStyle, type ExceptionDEspace, type JeuDeStyles, type JeuPropose } from './jeuxDeStyles.js';
export { controlerLaStructure, controlerLaStructureParEtapes, controlerLeCatalogue, controlerLesAliasesManquants, controlerLesGenresPhysiques } from './structure.js';
export { corrigerLaQuestionDeNom, sansLesNomsDejaJuges } from './vocabulaireDuCatalogue.js';
export { TEXTES_DU_VOCABULAIRE } from './textesDesConstats.js';
export { canoniqueDuSegment, controlerLIntegriteUcm, INDICE_CRAN_SANS_SENS, corrigerLaQuestionDeLien, grouperLesCouches } from './integrite.js';
export { catalogueDepuisTokens } from './projection-dtcg.js';
export { constatExpliqueParLExport } from './exclusionsDeLExport.js';
export type { BilanDeConversion, ConversionDeTokens } from './projection-dtcg.js';
export type { GroupeDeCouche, OptionsDIntegrite } from './integrite.js';

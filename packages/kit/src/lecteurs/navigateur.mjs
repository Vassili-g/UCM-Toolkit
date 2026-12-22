/**
 * La porte des lecteurs qui ne dépendent ni de Node ni d'Ajv : un plugin
 * Figma ou une page web les embarque sans `node:fs`. Elle republie, sous les
 * mêmes noms, les fonctions de `@ucm-kit/core/lecteurs` dont aucun import ne
 * touche au disque ; ouvrir un fichier, chercher des contrats dans un dossier
 * et valider par le JSON Schema restent dans la porte Node.
 *
 * `tests/porteNavigateur.test.mjs` tient la liste dans les deux sens : rien
 * de pur n'en manque, rien de ce qui lit le disque n'y entre.
 */
export { VERSION_CONTRAT_MINIMALE, VERSION_CONTRAT_MAXIMALE, verdictDeVersion } from "./version-contrat.mjs";
export { champsInvalidesDuContrat, clesRepeteesDuTexte, memeForme, refusDesPieces, pertesDEtatAttendues, axesAtteignables, variantesDeLaPerteRegroupee, versionAuMoins } from "./validation-contrat.mjs";
export { composesDesPieces, refusDuGrapheDesContrats, validerGrapheDesContrats } from "./validation-graphe-contrats.mjs";
export { cheminsRefusesDesEchantillonsDePieces, validerAdressesDEchantillons } from "./validation-echantillons.mjs";
export { contratDeLaPiece, resoudreSource, presenceDuTexte, joindreNodeIds, fondDesPeintures, resoudreOccurrence, resoudreVueDuVariant, CHAMPS_DE_BOITE, refusDeLaPileDesPieces, slotDuProprietaire, PROFONDEUR_MAXIMALE_DES_PIECES, vueExacteDuVariant, compositionsExactesDuVariant, projectionDeReference, slotAuChemin, nomFigmaDuVariant, nodeIdDeLiaison, messagesDExport } from "./variant-views.mjs";
export { sansEchantillon, collecterReferences } from "./references-token.mjs";
export { erreursTypesTypographiques } from "./typography-token-types.mjs";
export { indexerTokensDtcg, nomsCssDesTokens, refusDesNomsCss, cheminDeReference, referencesAbsentes } from "./tokens-dtcg.mjs";
export { comparerAuTokenPublie } from "./comparaison-dtcg.mjs";
export { BORNE_DES_CYCLES, axesDeTokens, axesDuContrat, conesDesAxes, contextesDesAxes, contextesDeVerification, cyclesActifs, entreeAliasOpacite, valeurDansLeContexte } from "./modes-tokens.mjs";
export { tokensFinaux } from "./sorties-tokens.mjs";
export { valeurDeSortie } from "./valeurs-de-sortie.mjs";
export { fichiersDeSortie } from "./fichiers-de-sortie.mjs";
export { CARACTERISTIQUES, CHAMPS, SANS_AIDE, caracteristiquesDuContrat } from "./caracteristiques.mjs";
export { avertissementsCorrigeables, TITRE_AVERTISSEMENTS, sectionAvertissementsExport, resumeTerminalAvertissements } from "./avertissements-export.mjs";
export { libelleNombre, rendreDiagnostic } from "./diagnostic-markdown.mjs";
export { bilanEstBloquant, enteteDuVerdict, verdictDeLaDemande, ETATS_DE_COMPOSANT, TEXTES_DES_ETATS } from "./verdict-bilan.mjs";
export { sectionTokensManquants, resumeTerminalTokensManquants, referencesNonExportees, causeDeLaCollection, gestesDesCollections } from "./diagnostic-tokens.mjs";
export { constatsDesContrastes, sectionContrastes, resumeTerminalContrastes } from "./diagnostic-contrastes.mjs";
export { pariteEnEcart, ecartsIdentifiesDeParite, aUnEcartDeParite, dependancesAttendues, sectionEcartsDeParite, resumeTerminalEcartsDeParite } from "./diagnostic-parite.mjs";
export { CHEMIN_DES_DEROGATIONS, lireDerogations, appliquerDerogations, coordonneesDuGenre, commandeDeDerogation, ajouterDerogation } from "./derogations.mjs";
export { repartirEchecs, diagnosticEchecsDeTests, resumeTerminalEchecsDeTests } from "./diagnostic-tests.mjs";
export { copieDeDonnees, possede } from "./donnees-du-sandbox.mjs";

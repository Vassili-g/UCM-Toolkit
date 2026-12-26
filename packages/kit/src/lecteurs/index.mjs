/**
 * Porte publique unique des lecteurs Node (`ajv`, `node:fs`). Le sous-chemin
 * `format`, sans dépendance de runtime, reste importable dans Figma et le
 * navigateur. Cette porte expose le contenu du rapport, jamais sa publication.
 */

/** Retrouver les contrats d'un dossier. */
export { trouverContrats } from "./trouver-contrats.mjs";

/**
 * Où vit l'implémentation et si elle existe. La comparaison dépend de la stack
 * et reste dans l'adaptateur ; le motif par défaut appartient au format.
 */
export {
  identifiantDuContrat,
  cheminImplementation,
  etatDeLImplementation,
  implementationPresente,
} from "./implementation.mjs";

/**
 * Juge le code d'un fichier contre le contrat, `tokens.json` et les
 * dérogations. Le juge intérieur (`preparerControleDepuis`) et les listes
 * restent dans leur module.
 */
export { preparerControle } from "./controle-du-code.mjs";

/**
 * Ouvre `ucm.config.json` sur disque ; sa grammaire reste dans `format` pour
 * que le plugin Figma utilise la même autorité.
 */
export { lireConfiguration, lireDerogationsDuDepot, lireJsonDuDepot } from "./configuration.mjs";

/** La version : ce que ce paquet sait lire, et le sens d'un écart. */
export {
  VERSION_CONTRAT_MINIMALE,
  VERSION_CONTRAT_MAXIMALE,
  verdictDeVersion,
} from "./version-contrat.mjs";

/** La forme d'un contrat, et son graphe de composition. */
export { champsInvalidesDuContrat, clesRepeteesDuTexte, memeForme, refusDesPieces, pertesDEtatAttendues, axesAtteignables, variantesDeLaPerteRegroupee, versionAuMoins } from "./validation-contrat.mjs";
export { composesDesPieces, refusDuGrapheDesContrats, validerGrapheDesContrats } from "./validation-graphe-contrats.mjs";
export { cheminsRefusesDesEchantillonsDePieces, validerAdressesDEchantillons } from "./validation-echantillons.mjs";

/** La vue exacte d'un variant, telle que le contrat la décrit. */
export {
  contratDeLaPiece,
  resoudreSource,
  presenceDuTexte,
  joindreNodeIds,
  fondDesPeintures,
  resoudreOccurrence,
  resoudreVueDuVariant,
  CHAMPS_DE_BOITE,
  refusDeLaPileDesPieces,
  slotDuProprietaire,
  PROFONDEUR_MAXIMALE_DES_PIECES,
  vueExacteDuVariant,
  compositionsExactesDuVariant,
  projectionDeReference,
  slotAuChemin,
  nomFigmaDuVariant,
  nodeIdDeLiaison,
  messagesDExport,
} from "./variant-views.mjs";

/**
 * Relève les références d'un contrat. Leur syntaxe reste définie dans
 * `@ucm-kit/core/format`, sans second export concurrent ici.
 */
export { sansEchantillon, collecterReferences } from "./references-token.mjs";
export { erreursTypesTypographiques } from "./typography-token-types.mjs";

/** Ce que le fichier de tokens DTCG contient, et donc ce qui existe. */
export {
  indexerTokensDtcg,
  nomsCssDesTokens,
  refusDesNomsCss,
  cheminDeReference,
  referencesAbsentes,
} from "./tokens-dtcg.mjs";

/** Une valeur Figma face à la valeur qu'un token publié porte, selon son `$type`. */
export { comparerAuTokenPublie } from "./comparaison-dtcg.mjs";

/** Les axes de modes du fichier de tokens, sans CSS. */
export {
  BORNE_DES_CYCLES,
  axesDeTokens,
  axesDuContrat,
  conesDesAxes,
  contextesDesAxes,
  contextesDeVerification,
  cyclesActifs,
  valeurDansLeContexte,
  entreeAliasOpacite,
} from "./modes-tokens.mjs";

/** Les sorties de l'Exporter : valeurs finales sans référence, puis leur écriture. */
export { tokensFinaux } from "./sorties-tokens.mjs";
export { valeurDeSortie } from "./valeurs-de-sortie.mjs";
export { fichiersDeSortie } from "./fichiers-de-sortie.mjs";

/** Copie et lecture de données JSON sans `structuredClone` ni `Object.hasOwn`, absents du sandbox de Figma. */
export { copieDeDonnees, possede } from "./donnees-du-sandbox.mjs";

/** Les caractéristiques d'un contrat, qui décident des aides à imprimer. */
export {
  CARACTERISTIQUES,
  CHAMPS,
  SANS_AIDE,
  caracteristiquesDuContrat,
} from "./caracteristiques.mjs";

/** Ce que l'export n'a pas su décrire, et comment le dire. */
export {
  avertissementsCorrigeables,
  TITRE_AVERTISSEMENTS,
  sectionAvertissementsExport,
  resumeTerminalAvertissements,
} from "./avertissements-export.mjs";

/** Le JSON Schema publié, pour l'éditeur et les tests d'accord. */
export {
  CHEMIN_DU_SCHEMA,
  lireLeSchema,
  versionDuSchema,
  valideurDeSchema,
} from "./schema-contrat.mjs";

/** Le rendu markdown d'un diagnostic. */
export { libelleNombre, rendreDiagnostic } from "./diagnostic-markdown.mjs";

/**
 * Le contrôle d'un repository entier, et le rapport qu'un designer en lit.
 *
 * `controlerRepository` n'écrit rien et ne sort d'aucun processus : il rend
 * `{ bilans, fautifs, rapport, terminal, bloquant }`. `ADAPTATEUR_VIDE` est le
 * noyau seul : il dit où une implémentation devrait être et si elle y est, et
 * ne prétend jamais avoir lu du code.
 */
export {
  ADAPTATEUR_VIDE,
  MARQUEUR_RAPPORT,
  MARQUEUR_SANS_OBJET,
  controlerRepository,
  rapportAvecSection,
} from "./controle-repository.mjs";

/** Quel commentaire d'une demande de fusion le rapport remplace, et si ce rapport ne demande aucun geste. */
export { rapportPrecedent, rapportSansObjet } from "./rapport-precedent.mjs";

/** Ce qui refuse une fusion, et le titre que ce refus mérite. */
export { bilanEstBloquant, enteteDuVerdict, verdictDeLaDemande, ETATS_DE_COMPOSANT, TEXTES_DES_ETATS } from "./verdict-bilan.mjs";

/** Ce que la demande de fusion touche : ses états informatifs, et si elle concerne UCM. */
export { perimetreDeLaDemande, genreDeLaDemande } from "./perimetre-rapport.mjs";

/** Les références qu'un contrat cite et que la source de tokens ne porte pas. */
export {
  sectionTokensManquants,
  resumeTerminalTokensManquants,
  referencesNonExportees,
  causeDeLaCollection,
  gestesDesCollections,
} from "./diagnostic-tokens.mjs";

/** Les couleurs d'un contrat sous leur seuil de contraste contre leur fond. */
export {
  constatsDesContrastes,
  sectionContrastes,
  resumeTerminalContrastes,
} from "./diagnostic-contrastes.mjs";

/**
 * L'architecture de `tokens.json` jugée par les contrôles d'UCM Architect : une
 * information qui ne bloque jamais.
 */
export {
  constatsDeLArchitecture,
  sectionArchitecture,
  resumeTerminalArchitecture,
} from "./diagnostic-architecture.mjs";

/**
 * L'écart contrat ↔ code : le juger et le dire.
 *
 * Le mesurer reste chez l'adaptateur ; décider si le relevé qu'il rend
 * porte un écart ne demande que la forme de ce relevé.
 */
export {
  pariteEnEcart,
  ecartsIdentifiesDeParite,
  aUnEcartDeParite,
  dependancesAttendues,
  sectionEcartsDeParite,
  resumeTerminalEcartsDeParite,
} from "./diagnostic-parite.mjs";

/**
 * Les dérogations d'un repository : lire `.ucm/derogations.json` (texte donné,
 * jamais un chemin), le valider et l'appliquer à des écarts identifiés.
 */
export {
  CHEMIN_DES_DEROGATIONS,
  lireDerogations,
  appliquerDerogations,
  coordonneesDuGenre,
  commandeDeDerogation,
  ajouterDerogation,
} from "./derogations.mjs";

/**
 * Ce que le designer doit lire d'une suite de tests en échec.
 *
 * Lire du TAP, reconnaître un fichier de test, distinguer une assertion d'une
 * erreur d'exécution : autant de questions de stack, qui restent chez
 * l'adaptateur. Ce module n'écrit que le diagnostic.
 */
export {
  repartirEchecs,
  diagnosticEchecsDeTests,
  resumeTerminalEchecsDeTests,
} from "./diagnostic-tests.mjs";

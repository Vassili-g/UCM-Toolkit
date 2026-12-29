/**
 * Le format de contrat, et rien d'autre.
 *
 * Ce sous-chemin ne dépend de rien : ni de Node, ni de Figma, ni d'un paquet
 * tiers. Deux clients l'exigent.
 *
 * 1. Le plugin est bundlé pour le sandbox Figma, où `node:fs` n'existe pas.
 *    Un seul `import` de Node ici casserait le bundle, et l'erreur
 *    n'apparaîtrait qu'au chargement du plugin dans Figma : après le build,
 *    après la CI.
 * 2. Le Playground consomme la même projection depuis du code navigateur,
 *    passé par Vite.
 *
 * Les lecteurs du format (validateurs, rapport, résolution de vues) vivent
 * ailleurs dans ce paquet : ils utilisent `ajv` et `node:fs`, et n'ont donc
 * rien à faire dans un bundle de plugin.
 *
 * Ce que ce module publie est exactement ce dont les deux côtés ont besoin
 * pour parler du même format : sa forme, sa version, les trois règles de
 * nommage qui font qu'un même objet porte le même nom partout (vers le token,
 * vers le code, vers la variable CSS), la forme d'une référence de token,
 * celle que le moteur pose et que le validateur exige, la grammaire de
 * `ucm.config.json`, que la CI ouvre sur un disque et que le plugin lit par
 * l'API GitHub, et la question « ces deux contrats décrivent-ils le même
 * composant ? », que le producteur pose avant d'écrire et qu'un lecteur pourra
 * poser après.
 */
/*
 * Les extensions `.js` sont obligatoires, pas décoratives : `tsc` recopie le
 * spécificateur tel quel, et Node en ESM refuse un import relatif sans
 * extension. Sans elles, le paquet fonctionne chez qui passe par un bundler ou
 * par `tsx` (donc dans tout ce repository) et casse net chez le premier
 * consommateur qui l'exécute avec Node. `paquetPublie.test.mjs` le vérifie.
 */
export type * from './types.js';
export { CONTRACT_VERSION, versionDeContrat } from './version.js';
export { CODE_APPARIEMENT_AMBIGU, CODE_PERTE_PORTABLE, CODE_SELECTION_NON_UNIQUE } from './codes-de-diagnostic.js';
export {
  EXTENSION_ALIAS_OPACITE_TOKENS,
  EXTENSION_AXE_TOKENS,
  EXTENSION_AXES_TOKENS,
  EXTENSION_ID_TOKENS,
  EXTENSION_STYLE_FIGMA,
  GROUPE_STYLES_TOKENS,
  EXTENSION_MODES_TOKENS,
  EXTENSION_SELECTION_TOKENS,
  EXTENSION_SURCHARGES_TOKENS,
  EXTENSION_VERSION_TOKENS,
  IDS_PAR_COLLECTION_DE_SELECTION,
  MODE_DE_BASE,
  TOKENS_FORMAT_VERSION,
  VERSIONS_DE_TOKENS_LUES,
  etatDuFormatDeTokens,
  fractionDOpaciteDeFigma,
  fractionDOpaciteSelonVersion,
  prefixeReserveAuxStyles,
  valeurDuToken,
} from './tokens.js';
export type {
  AliasOpaciteDeToken,
  ArretDeDegrade,
  ChampDeToken,
  AxeDeTokens,
  CollectionDeLaSelection,
  CouleurDeToken,
  CourbeDeToken,
  DimensionDeToken,
  DocumentDeTokens,
  DureeDeToken,
  EtatDuFormatDeTokens,
  ExtensionsDuDocument,
  ExtensionDeStyleFigma,
  FamilleDeToken,
  GroupeDeTokens,
  LibraryDeLaSelection,
  OmbreDeToken,
  RefusDeValeur,
  SelectionDeTokens,
  TokenDeDocument,
  TypographieDeToken,
  ValeurDeToken,
} from './tokens.js';
export {
  PREFIXE_DES_INTERMEDIAIRES,
  attributDeMode,
  axeDesExtensions,
  codeIdentifier,
  ecritureDeLaDesactivation,
  estUneValeurDesactivee,
  nomFigmaReconstruit,
  normalizeName,
  sansSuffixeDePropriete,
  normalizePropValue,
  sansAccent,
  tokenCssVariable,
} from './names.js';
export { casseEnCss, chasseDuStyle, estStyleItalique, nomsDeGraisseConnus, poidsDeGraisse } from './typography.js';
export {
  identifiantsDeRoles,
  kindDeNature,
  natureDuRole,
  natureDuRoleDuContrat,
  roleDeRendu,
  tableDesRolesDeRendu,
} from './roles-de-rendu.js';
export type { IdentifiantDeRole, NatureDeRole, RoleDeRendu } from './roles-de-rendu.js';
export { courbeDeToken, dureeDeToken, espaceDuProfil } from './valeurs-figma.js';
export type { CauseSansCourbe, EspaceColorimetrique } from './valeurs-figma.js';
export {
  REFERENCE_DE_PREMIER_NIVEAU,
  TOKEN_REFERENCE,
  cheminDeReference,
  isTokenReference,
  referencesDtcgDansValeur,
  resoudreReferencesDtcg,
  referencesDansUnTexte,
  refPath,
  toRef,
} from './references.js';
export type { ResolutionDeReferencesDtcg } from './references.js';
export { comparerIdentiteDeContrat, identiteDeContrat } from './identite.js';
export type { ArbitreIdentite, IdentiteDeContrat, VerdictIdentite } from './identite.js';
export {
  NOM_CONFIGURATION,
  MOTIF_IMPLEMENTATION_PAR_DEFAUT,
  CONFIGURATION_PAR_DEFAUT,
  champsInvalidesDeLaConfiguration,
  configurationDepuisJson,
  estCheminDuRepository,
  jsonSansBom,
  sansBom,
  VALEURS_DE_SORTIE,
} from './configuration.js';
export type { ConfigurationRepository, ReglageDeSortieConfigure } from './configuration.js';
export { cheminCitable, prefixeDeCollection, joinTokenPath } from './chemins-de-tokens.js';
export { deciderAxesDesCollections } from './axes-de-collections.js';
export type { CollectionPourAxe, AxeDeCollectionDecide, ConflitDAxes, OptionsDesAxes } from './axes-de-collections.js';

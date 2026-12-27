/**
 * Les responsabilités des produits UCM et l'adresse de la recette partagée dans Figma.
 *
 * La forme et la version de chaque donnée partagée sont dans la porte `@ucm-kit/core/protocoles` (`src/protocoles/`), qui importe ces adresses et les republie.
 *
 * Après une modification : relancer `npm test`, régénérer la vue illustrée (`generer-donnees-referentiel.ts`) (elle en tire les produits), et changer la version du kit.
 */
import type { Langues } from './termes.js';

export const CLES_PARTAGEES_DE_PALETTES = { variables: 'variables', palette: 'palette', cle: 'cle' } as const;
export const ESPACE_ARCHITECT = 'ucm_architect';
/** Les données propres à Architect restent distinctes des règles de nommage du même espace. */
export const CLES_D_ARCHITECT = {
  ignorer: 'ignorer',
  justificationsDesIgnores: 'justifications-des-ignores',
  libraryChoisie: 'library-choisie',
  /** Les noms des collections de tokens de composant que le designer coche en structure libre : un tableau JSON de textes (P46, 3.3). */
  collectionsDuComposant: 'collections-du-composant',
  /** Les choix propres, par clé stable du jeu ou du composant autonome. */
  collectionsParComposant: 'collections-par-composant',
  /** Les règles d'alias entre collections que le designer coche en structure libre : un tableau JSON de `{ source, cible, type }` (P46, 5.7-C). */
  reglesDAlias: 'regles-d-alias',
  /** Les choix du designer sur les paires de groupes d'une collection (« Comparer », « Indépendants ») et les écarts qu'il garde : un tableau JSON de `{ collection, a, b, choix, exceptions }` (P46, 5.7-D). */
  pairesDeGroupes: 'paires-de-groupes',
  /** Les choix du designer sur les jeux de styles et les textes des variables : un objet JSON `{ champs, espaces, exceptions }` (P46, 5.14). */
  jeuxDeStyles: 'jeux-de-styles',
  /** Les dossiers de variables que le designer coche comme dossiers de composants : un tableau JSON de `{ collection, dossier }`, vide quand il ne réunit pas par composant (P58, 11.9). */
  dossiersDeComposants: 'dossiers-de-composants',
  reglesDUsage: 'regles-d-usage',
  niveauDeContraste: 'niveau-de-contraste',
  cleDuFichierDesTokens: 'cle-du-fichier-des-tokens',
  preparations: 'preparations',
  sceauValidation: 'sceau-validation',
} as const;

/** L'adresse partagée survit à un changement d'identifiant du plugin Palettes. */
export const ESPACE_PARTAGE = 'ucm_palettes';
/**
 * La marque que Palettes range à la racine de `ESPACE_PARTAGE` : dans ce fichier, il nomme ses variables selon les règles
 * d'UCM Architect. UCM Architect la lit pour cesser de protéger les variables de Palettes.
 */
export const CLE_NOMMAGE_DE_PALETTES = 'nommage';
/** La déclaration de l'architecture du fichier, rangée par Architect à la racine de `ESPACE_ARCHITECT`. */
export const CLE_ARCHITECTURE_DU_FICHIER = 'architecture';
export type ArchitectureDuFichier = 'absente' | 'ucm' | 'libre' | 'illisible' | 'future';

/** Classe la déclaration sans convertir une version future ni remplacer une valeur illisible. */
export function lireLArchitectureDuFichier(texte: string): ArchitectureDuFichier {
  if (texte === '') return 'absente';
  let brut: unknown;
  try { brut = JSON.parse(texte); } catch { return 'illisible'; }
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return 'illisible';
  const declaration = brut as Record<string, unknown>;
  if (typeof declaration.version === 'number' && Number.isInteger(declaration.version) && declaration.version > 1) return 'future';
  if (declaration.version !== 1 || typeof declaration.ucm !== 'boolean') return 'illisible';
  return declaration.ucm ? 'ucm' : 'libre';
}

/** Une déclaration illisible ou future se juge comme une structure UCM, la lecture la plus stricte : seules `absente` et `libre` en dispensent. */
export function jugeeCommeUcm(architecture: ArchitectureDuFichier): boolean {
  return architecture === 'ucm' || architecture === 'illisible' || architecture === 'future';
}

/** La racine d'un document Figma, réduite à la lecture de ses données partagées. */
export interface RacineDuDocument {
  getSharedPluginData(espace: string, cle: string): string;
}

/** La déclaration que la racine du document porte, classée par `lireLArchitectureDuFichier`. */
export function architectureDuDocument(racine: RacineDuDocument): ArchitectureDuFichier {
  return lireLArchitectureDuFichier(racine.getSharedPluginData(ESPACE_ARCHITECT, CLE_ARCHITECTURE_DU_FICHIER));
}

/** Vrai seulement quand le document déclare `ucm` : le mode structure UCM, seul à admettre les écritures et le sceau d'Architect. */
export function documentEnUcmComplet(racine: RacineDuDocument): boolean {
  return architectureDuDocument(racine) === 'ucm';
}

export function texteDeLArchitectureDuFichier(ucm: boolean): string {
  return JSON.stringify({ version: 1, ucm });
}
export const CLE_RECETTE = 'recette';

export type DonneeDeProduit = 'composants' | 'variables' | 'recette' | 'planches' | 'regles-usage' | 'regles-de-nommage' | 'architecture-du-fichier' | 'contrats' | 'tokens-dtcg' | 'configuration' | 'implementation' | 'rapports' | 'css' | 'types' | 'couleurs' | 'sources-plugin' | 'bundle-plugin' | 'conventions' | 'noms-collections' | 'noms-variables' | 'noms-proprietes' | 'valeurs-proprietes';
export type DestinationDeProduit = 'document-figma' | 'donnees-partagees-figma' | 'repository' | 'memoire' | 'distribution-plugin';
export type SortieDeProduit = { readonly donnees: readonly DonneeDeProduit[]; readonly destination: DestinationDeProduit };
export type Produit = {
  readonly id: 'exporter' | 'palettes' | 'kit' | 'cli' | 'adapter-typescript' | 'couleur' | 'socle' | 'architect';
  readonly libelle: Langues;
  readonly definition: Langues;
  readonly lit: readonly DonneeDeProduit[];
  readonly ecrit: readonly SortieDeProduit[];
  readonly execution: 'figma' | 'pur' | 'node' | 'pur-et-node';
};

export const PRODUITS: readonly Produit[] = [
  {
    id: 'exporter', libelle: { fr: 'UCM Exporter', en: 'UCM Exporter' },
    definition: { fr: 'Publie les contrats de composants et les tokens DTCG ; seule la création des règles d’usage écrit dans Figma.', en: 'Publishes component contracts and DTCG tokens; only usage rule creation writes to Figma.' },
    lit: ['composants', 'variables', 'regles-usage', 'configuration'], execution: 'figma',
    ecrit: [{ donnees: ['contrats', 'tokens-dtcg'], destination: 'repository' }, { donnees: ['regles-usage'], destination: 'document-figma' }],
  },
  {
    id: 'palettes', libelle: { fr: 'UCM Palettes', en: 'UCM Palettes' },
    definition: { fr: 'Calcule les palettes et écrit leur recette, leurs variables primitives et leurs planches dans Figma.', en: 'Computes palettes and writes their recipe, primitive variables and boards to Figma.' },
    lit: ['recette', 'variables', 'planches', 'regles-de-nommage', 'architecture-du-fichier'], execution: 'figma',
    ecrit: [{ donnees: ['recette', 'variables'], destination: 'donnees-partagees-figma' }, { donnees: ['variables', 'planches'], destination: 'document-figma' }],
  },
  {
    id: 'kit', libelle: { fr: 'UCM Kit', en: 'UCM Kit' },
    definition: { fr: 'Définit le format et les lecteurs : format, emplois et référentiel sont purs ; les lecteurs complets emploient Node.', en: 'Defines the format and readers: format, color usage and reference data are pure; full readers use Node.' },
    lit: ['contrats', 'tokens-dtcg', 'configuration', 'implementation'], execution: 'pur-et-node',
    ecrit: [{ donnees: ['rapports'], destination: 'memoire' }],
  },
  {
    id: 'cli', libelle: { fr: 'UCM CLI', en: 'UCM CLI' },
    definition: { fr: 'Installe la configuration manquante, contrôle le repository et produit le CSS des tokens.', en: 'Installs missing configuration, checks the repository and produces token CSS.' },
    lit: ['contrats', 'tokens-dtcg', 'configuration', 'implementation', 'rapports'], execution: 'node',
    ecrit: [{ donnees: ['configuration', 'rapports', 'css'], destination: 'repository' }],
  },
  {
    id: 'adapter-typescript', libelle: { fr: 'Adaptateur TypeScript UCM', en: 'UCM TypeScript adapter' },
    definition: { fr: 'Contrôle la parité TS et TSX avec les contrats et dérive les types de leurs variantes.', en: 'Checks TS and TSX parity with contracts and derives their variant types.' },
    lit: ['contrats', 'implementation'], execution: 'node',
    ecrit: [{ donnees: ['types'], destination: 'repository' }, { donnees: ['rapports'], destination: 'memoire' }],
  },
  {
    id: 'couleur', libelle: { fr: 'UCM Couleur', en: 'UCM Color' },
    definition: { fr: 'Calcule les couleurs et les garanties des palettes sans dépendre de Figma ni du DOM.', en: 'Computes palette colors and guarantees without depending on Figma or the DOM.' },
    lit: ['recette', 'couleurs'], execution: 'pur', ecrit: [{ donnees: ['couleurs'], destination: 'memoire' }],
  },
  {
    id: 'socle', libelle: { fr: 'Socle des plugins UCM', en: 'UCM plugin foundation' },
    definition: { fr: 'Fournit les composants d’interface et la construction des distributions des plugins.', en: 'Provides UI components and builds plugin distributions.' },
    lit: ['sources-plugin'], execution: 'pur-et-node', ecrit: [{ donnees: ['bundle-plugin'], destination: 'distribution-plugin' }],
  },
  {
    id: 'architect', libelle: { fr: 'UCM Architect', en: 'UCM Architect' },
    definition: { fr: 'Présente les variables, les composants et la recette des palettes ; contrôle leur architecture et normalise les noms de collections et de variables.', en: 'Displays variables, components and the palette recipe; checks their architecture and normalizes collection and variable names.' },
    lit: ['variables', 'composants', 'recette', 'noms-collections', 'noms-variables', 'regles-de-nommage'], execution: 'figma',
    ecrit: [{ donnees: ['noms-collections', 'noms-variables', 'variables', 'composants'], destination: 'document-figma' }, { donnees: ['regles-de-nommage', 'architecture-du-fichier'], destination: 'donnees-partagees-figma' }],
  },
];

/**
 * Écrit les corrections de structure du mode Tokens : les scopes d'une variable (sorte `scope`, `apres.nom` vide pour un ensemble
 * vide), la cible d'alias d'un mode (sorte `alias-de-mode`), la création d'alias dans `theme`, `brands` et `utility` et le renommage C94 (sorte `variable`). Défait
 * aussi, par le journal de structure, ce que ces écritures et les créations de variables ont fait.
 *
 * Les scopes, créations et renommages hors dossier de paire exigent une déclaration UCM, relue au début du lot et avant chaque écriture (`non-ucm` sinon). Les alias de mode
 * s'écrivent aussi en structure libre. Chaque correction relit ensuite ce
 * que l'analyse avait lu : la variable existe (`objet-change`), elle porte encore le nom que l'analyse a lu (`objet-change` ; l'appelant
 * donne ces noms dans `nomsLus`, et sans lui le nom de l'analyse n'est pas vérifié), ses scopes ou l'alias du mode sont ceux de `aRelire.avant`
 * (`fait-faux`), la variable visée se trouve parmi les variables locales ou s'importe par clé (`cible-introuvable` sinon). Un renommage entre la lecture et
 * l'écriture saute donc la correction : les scopes et la cible de l'alias viennent du rôle de l'ancien nom, et la relecture qui suit
 * propose la correction de nouveau si elle tient encore. Une écriture de Figma qui lève saute la correction (`erreur`) ; les autres
 * s'écrivent. Un lot avec un alias ou une création relit les collections et les variables locales après les attentes de planification. Chaque plan de scope ou d'alias vérifie sans
 * attente le nom et l'état d'avant, opacité comprise (`objet-change` pour l'objet ou le nom, `fait-faux` pour la valeur), puis écrit.
 *
 * Une création relit la collection (locale, de rôle `theme`, `brands` ou `utility`, qui porte les modes visés : `objet-change` sinon) puis le nom. Une
 * variable de ce nom qui est une couleur et vise déjà les mêmes cibles dans chaque mode saute la correction en `deja-la` ; une
 * autre variable de ce nom la saute en `existe-divergente`. Aucune écriture dans ces deux cas : un second Appliquer ne double rien.
 *
 * Le journal de structure est rangé avant la première écriture, sur les écritures prévues : s'il ne tient pas, rien ne s'écrit
 * (`journal-impossible`). Une variable à créer n'a pas encore d'identifiant : le journal prévu en garde la place avec `ID_A_CREER`.
 * Une fois les écritures faites, il est réécrit avec ce qui a changé et les identifiants réels des variables créées ; si cette
 * réécriture échoue, le journal prévu reste et l'Historique ne défait pas les variables créées : le résultat en rend les noms
 * (`sansAnnulation`) et l'écran les dit au designer. Sans écriture, le journal
 * précédent reste. Un lot pose un seul point d'annulation, après toutes les écritures.
 *
 * L'annulation remet les noms par un lot synchrone et les autres lignes dans l'ordre inverse de leur écriture. Une ligne dont l'objet a
 * changé depuis est sautée et reste au journal. Une variable créée n'est supprimée que si elle garde les valeurs de sa création, si aucune autre variable
 * du fichier ne la vise en alias et qu'aucun layer ni aucun style du fichier ne lui est lié ; les usages des autres fichiers échappent au plugin (`LIMITE_DES_USAGES`).
 * Une cible importée reste abonnée au fichier après annulation ; le journal garde le remplacement de l'alias, sans ligne de création pour cet import.
 *
 * Une fusion (E4.4, `fusionnerLesVariables`) réunit des variables du même rôle dans une palette : chaque token et chaque layer du fichier
 * qui visaient une variable retirée visent la variable gardée, puis la variable retirée devient un alias de la gardée dans chaque mode
 * et porte la marque `a-retirer` (données partagées de la variable). Rien n'est supprimé : les autres fichiers qui emploient la library
 * gardent leur liaison, et la variable retirée donne la couleur de la gardée. Le journal prévoit toutes les lignes avant la première
 * écriture ; une écriture que Figma refuse en cours de route laisse la fusion `erreur`, ses lignes faites au journal, et un nouvel
 * essai finit le reste. Un emplacement d'un layer qu'on ne sait pas réécrire refuse la fusion entière (`non-pris-en-charge`).
 *
 * Une liaison de style (C96, sorte `liaison` dont la cible porte `style`) relie un champ d'un style local de texte ou d'ombre à la variable
 * locale que la correction propose. Elle s'écrit aussi hors UCM, où `scope` et les écritures `variable` hors dossier de paire sautent `non-ucm`. Un alias qui remplace la valeur
 * saisie d'un mode (`aRelire.valeurSaisie`, règles d'alias de la Configuration, P46 5.7-C) exige la valeur de l'analyse (`fait-faux` sinon) et une cible
 * de même type (`cible-introuvable` sinon). La ligne `valeur-saisie` du journal garde la valeur d'avant. Un texte sans espace au bord
 * (C63, `texte-avec-espace`) est une correction `alias-de-mode` sans cible, dont `apres.valeur` est un texte : la variable doit être de type STRING
 * et porter encore `aRelire.valeurSaisie` (`fait-faux` sinon), et la ligne `valeur-de-mode` du journal, marquée `texte`, garde le texte d'avant. Chaque
 * correction relit le style (`getStyleByIdAsync` : absent, `objet-change`), la variable que le champ lie (`aRelire.avant` : autre,
 * `objet-change`) et la variable proposée parmi les variables locales (absente, distante ou d'un autre type que le champ : `objet-change`).
 * Un texte écrit par `setBoundVariable` du style, une ombre par `setBoundVariableForEffect` sur l'effet visé, puis `style.effects` réécrit.
 * La ligne `liaison-de-style` du journal garde les variables d'avant et d'après, dans le même lot et le même point d'annulation.
 * Les styles de texte chargent leur police avant la dernière relecture. Une famille ou un style de police saisis chargent aussi la
 * police proposée. L'Historique suit la même règle ; un refus de chargement saute `erreur` sans écrire.
 * C63 réutilise cette liaison pour les jeux de styles. Une valeur saisie est relue avec son unité (`fait-faux` si elle change).
 * La ligne `valeur-de-style` écrit la valeur des autres jeux et garde l'état précédent, valeur ou liaison, pour l'Historique.
 *
 * Une cible d'alias distante se lit par son identifiant de copie, sinon s'importe par clé avant la dernière relecture de l'état d'avant.
 */
import { REGLE_DU_RENOMMAGE_DE_DOSSIER } from '@ucm-kit/core/controles';
import type { Correction, ValeurSaisie } from '@ucm-kit/core/controles';
import { CIBLES_DES_COLLECTIONS, COLLECTIONS_SANS_PORTEE, ESPACE_ARCHITECT, architectureDuDocument, collectionUcmReconnue, documentEnUcmComplet } from '@ucm-kit/core/referentiel';
import { cleDeBibliotheque } from 'ucm-plugin-socle/src/identifiantsDeLibrary';

import { COUCHE_DES_COULEURS } from '../preparations';
import { pendantUneEcriture } from '../sandbox/acquisition';
import {
  CLE_JOURNAL_DE_STRUCTURE, estLeJournalDeStructureCourant, gardeSesValeurs, identifiantDeLot, lireLeJournalDeStructure, nettoyerLeJournalDeStructure, rangerLeJournalDeStructure, retirer, valeursParMode,
  type LigneDeStructure, type OpaciteDeJournal, type PortDeRegles,
} from './journal';
import { creerPortDeRegles, renommerLesVariablesLocales, reglesFuturesDuStockage } from './noms';
import { creerUneVariableAliasee, lireUneCouleurComposee, memeOpacite, opaciteDeFigma, type CollectionEcrivable } from './variables';

export type MotifDeStructureSaute =
  | 'objet-change' | 'fait-faux' | 'cible-introuvable' | 'erreur' | 'non-ucm' | 'journal-impossible' | 'deja-la' | 'existe-divergente' | 'regles-futures';

export interface StructureSautee { readonly id: string; readonly motif: MotifDeStructureSaute }

export interface ResultatDEcritureDeStructure {
  /** Les identifiants des corrections écrites. */
  readonly ecrites: string[];
  readonly sautees: StructureSautee[];
  /** Les noms des variables créées que l'Historique ne pourra pas défaire, faute de journal réécrit ; vide sinon. */
  readonly sansAnnulation: string[];
}

/** Une variable locale telle que l'écriture la lit et l'écrit. */
export interface VariableEcrivable {
  readonly id: string;
  readonly key: string;
  name: string;
  readonly remote?: boolean;
  readonly resolvedType: string;
  readonly variableCollectionId?: string;
  scopes: string[];
  readonly valuesByMode: Readonly<Record<string, unknown>>;
  setValueForMode(mode: string, valeur: unknown): void;
  remove(): void;
  getSharedPluginData?(espace: string, cle: string): string;
  setSharedPluginData?(espace: string, cle: string, valeur: string): void;
}

/** Un nœud tel que la recherche d'usages le lit, et la fusion le réécrit. */
export interface NoeudDUsage {
  readonly id: string;
  readonly name?: string;
  readonly type?: string;
  readonly boundVariables?: unknown;
  fills?: unknown;
  strokes?: unknown;
  effects?: unknown;
  getStyledTextSegments?(champs: string[]): ReadonlyArray<{ start?: number; end?: number; boundVariables?: unknown; fills?: unknown }>;
  setBoundVariable?(champ: string, variable: unknown): void;
  setRangeFills?(debut: number, fin: number, peintures: unknown[]): void;
}

/** Un style local de texte ou d'effet tel que l'écriture de C96 le lit et l'écrit. */
export interface StyleEcrivable {
  fontName?: { family: string; style: string };
  fontSize?: number;
  lineHeight?: { unit: 'PIXELS' | 'PERCENT'; value: number } | { unit: 'AUTO' };
  letterSpacing?: { unit: 'PIXELS' | 'PERCENT'; value: number };
  paragraphSpacing?: number;
  paragraphIndent?: number;
  readonly id: string;
  readonly name: string;
  readonly removed?: boolean;
  /** Les liaisons d'un style de texte, par champ. */
  readonly boundVariables?: unknown;
  /** Les effets d'un style d'ombre, chacun avec ses propres liaisons. */
  effects?: readonly unknown[];
  setBoundVariable?(champ: string, variable: unknown): void;
}

/** Ce que l'écriture demande à Figma : les doubles des tests le remplacent. */
/** Un style local tel que la recherche des usages d'une variable le lit : ses liaisons, et celles de ses peintures, effets ou grilles. */
export interface StyleDUsage {
  readonly boundVariables?: unknown;
  readonly paints?: unknown;
  readonly effects?: unknown;
  readonly layoutGrids?: unknown;
}

export interface ApiDeStructure {
  loadFontAsync(police: { family: string; style: string }): Promise<void>;
  readonly root: {
    getSharedPluginData(espace: string, cle: string): string;
    findAll(filtre: (noeud: NoeudDUsage) => boolean): readonly NoeudDUsage[];
  };
  loadAllPagesAsync(): Promise<void>;
  getNodeByIdAsync?(id: string): Promise<NoeudDUsage | null>;
  getStyleByIdAsync?(id: string): Promise<StyleEcrivable | null>;
  getLocalPaintStylesAsync?(): Promise<readonly StyleDUsage[]>;
  getLocalTextStylesAsync?(): Promise<readonly StyleDUsage[]>;
  getLocalEffectStylesAsync?(): Promise<readonly StyleDUsage[]>;
  getLocalGridStylesAsync?(): Promise<readonly StyleDUsage[]>;
  readonly variables: {
    getLocalVariablesAsync(): Promise<readonly VariableEcrivable[]>;
    getVariableByIdAsync(id: string): Promise<VariableEcrivable | null>;
    importVariableByKeyAsync(cle: string): Promise<VariableEcrivable>;
    getLocalVariableCollectionsAsync(): Promise<readonly CollectionEcrivable[]>;
    createVariable(nom: string, collection: CollectionEcrivable, type: string): VariableEcrivable;
    createVariableAlias(variable: VariableEcrivable): unknown;
    setBoundVariableForPaint?(peinture: unknown, champ: 'color', variable: object): unknown;
    setBoundVariableForEffect?(effet: unknown, champ: string, variable: object | null): unknown;
  };
  commitUndo(): void;
}

export interface OptionsDeStructure {
  readonly api?: ApiDeStructure;
  readonly stockage?: PortDeRegles;
  /** Heure du journal ; l'heure courante par défaut. */
  readonly heure?: () => string;
  /** Identifiant de lot, sans `:` ; un identifiant neuf à chaque appel par défaut. */
  readonly lot?: () => string;
  /**
   * Le nom que chaque correction de scope ou d'alias de mode a lu sur sa variable, par identifiant de correction. Donné, il est
   * exigé : une correction absente de la table, ou dont la variable porte un autre nom, saute en `objet-change`.
   */
  readonly nomsLus?: ReadonlyMap<string, string>;
  /**
   * L'appelant pose lui-même le point d'annulation : `ecrireLaStructure` ne le pose pas. Un lot qui écrit aussi des liaisons ou des règles
   * (Appliquer du panneau Composant) le met ainsi après toutes ses écritures, pour qu'un seul Ctrl+Z les défasse. Le journal de structure
   * ne change pas. Les autres appelants (mode Tokens) gardent le point d'`ecrireLaStructure`.
   */
  readonly sansPointDAnnulation?: true;
}

const apiDeFigma = (): ApiDeStructure => figma as unknown as ApiDeStructure;
const heureActuelle = (): string => new Date().toISOString();

/** Ce que le plugin ne voit pas d'une variable créée : dit au designer quand une création est défaite ou sautée. */
export const LIMITE_DES_USAGES = 'Le plugin ne voit pas les usages dans d’autres fichiers.';

const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> => typeof valeur === 'object' && valeur !== null;

/** L'identifiant visé par un alias exact (`type` et `id` seuls) ; `null` sinon, couleur composée comprise. */
function aliasExact(valeur: unknown): string | null {
  if (!estUnObjet(valeur) || valeur.type !== 'VARIABLE_ALIAS' || typeof valeur.id !== 'string') return null;
  return Object.keys(valeur).every((cle) => cle === 'type' || cle === 'id') ? valeur.id : null;
}

/** La variable que la valeur d'un mode vise : l'alias exact, ou l'alias de `color` d'une couleur composée ; `null` sinon. */
const cibleDeLaValeur = (valeur: unknown): string | null => aliasExact(valeur) ?? lireUneCouleurComposee(valeur)?.cible ?? null;

/** La variable FLOAT que l'opacité aliasée d'une couleur composée vise ; `null` pour un nombre ou une valeur qui n'est pas composée. */
const opaciteVisee = (valeur: unknown): string | null => {
  const opacite = lireUneCouleurComposee(valeur)?.opacite;
  return opacite !== undefined && typeof opacite === 'object' ? opacite.alias : null;
};

/**
 * Vrai quand la valeur lue est l'état que la ligne a gardé pour `cible` : un alias simple sans `opacite`, une couleur composée à cette
 * couleur et à cette opacité avec `opacite`. Une valeur composée n'est donc jamais un alias simple, ni l'inverse.
 */
function porte(valeur: unknown, cible: string | null, opacite: OpaciteDeJournal | undefined): boolean {
  if (opacite === undefined) return aliasExact(valeur) === cible;
  const composee = lireUneCouleurComposee(valeur);
  return composee !== null && composee.cible === cible && memeOpacite(composee.opacite, opacite);
}

/** La valeur que l'annulation remet : l'alias simple d'avant, ou la couleur composée avec l'opacité d'avant. */
const valeurDAvant = (avant: string, opacite: OpaciteDeJournal | undefined): unknown =>
  (opacite === undefined ? { type: 'VARIABLE_ALIAS', id: avant } : { color: { type: 'VARIABLE_ALIAS', id: avant }, opacity: opaciteDeFigma(opacite) });

/** Vrai quand `valeur` porte, à n'importe quelle profondeur, un alias vers `id`. */
function contientUnAlias(valeur: unknown, id: string, profondeur = 0): boolean {
  if (!estUnObjet(valeur) || profondeur > 8) return false;
  if (valeur.type === 'VARIABLE_ALIAS' && valeur.id === id) return true;
  return Object.values(valeur).some((enfant) => contientUnAlias(enfant, id, profondeur + 1));
}

/** Ajoute à `ids` chaque variable que `valeur` vise par un alias, à la profondeur que lit `contientUnAlias`. */
function ajouterLesAlias(valeur: unknown, ids: Set<string>, profondeur = 0): void {
  if (!estUnObjet(valeur) || profondeur > 8) return;
  if (valeur.type === 'VARIABLE_ALIAS' && typeof valeur.id === 'string') ids.add(valeur.id);
  for (const enfant of Object.values(valeur)) ajouterLesAlias(enfant, ids, profondeur + 1);
}

/** Vrai quand le mode porte encore la valeur que l'analyse y a lue : couleur à l'octet près, nombre, texte ou booléen. */
function memeValeurSaisie(lue: unknown, saisie: ValeurSaisie): boolean {
  if (typeof saisie !== 'object') return lue === saisie;
  if (!estUnObjet(lue) || typeof lue.r !== 'number' || typeof lue.g !== 'number' || typeof lue.b !== 'number') return false;
  const proche = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
  return proche(lue.r, saisie.r) && proche(lue.g, saisie.g) && proche(lue.b, saisie.b) && proche(typeof lue.a === 'number' ? lue.a : 1, saisie.a ?? 1);
}

/** Les trois formes que journalise une correction `alias-de-mode`, aussi annulables hors UCM. */
const estUneLigneDAliasDeMode = (ligne: LigneDeStructure): boolean => ligne.sorte === 'alias-de-mode' || ligne.sorte === 'valeur-saisie' || ligne.sorte === 'valeur-de-mode';

const memeEnsemble = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && [...a].sort().join(',') === [...b].sort().join(',');
const listeDeScopes = (texte: string): string[] => (texte === '' ? [] : texte.split(','));

function trouverLaVariable(locales: readonly VariableEcrivable[], cle: string | undefined, importee?: VariableEcrivable): VariableEcrivable | undefined {
  if (!cle) return undefined;
  return locales.find((variable) => variable.key === cle) ?? locales.find((variable) => variable.id === cle)
    ?? (importee?.key === cle || importee?.id === cle ? importee : undefined);
}

/** Les cibles distantes lues par un lot, par identité : chaque lecture attend Figma. */
type CiblesImportees = Map<string, Promise<VariableEcrivable | undefined>>;

/** Une copie connue se lit par identifiant. Seule une clé publiée s'importe et abonne sa cible au fichier. */
async function trouverOuImporterLaCible(api: ApiDeStructure, locales: readonly VariableEcrivable[], cle: string | undefined, importees: CiblesImportees): Promise<VariableEcrivable | undefined> {
  const locale = trouverLaVariable(locales, cle);
  if (locale || !cle) return locale;
  const importer = async (): Promise<VariableEcrivable | undefined> => {
    try {
      const importee = cleDeBibliotheque(cle) !== null
        ? await api.variables.getVariableByIdAsync(cle)
        : await api.variables.importVariableByKeyAsync(cle);
      return importee?.key === cle || importee?.id === cle ? importee : undefined;
    } catch {
      return undefined;
    }
  };
  const connue = importees.get(cle) ?? importer();
  importees.set(cle, connue);
  return connue;
}

/** L'identifiant que le journal prévu garde pour une variable pas encore créée ; il a la forme d'un identifiant de Figma. */
const ID_A_CREER = 'VariableID:0000:00000';

interface Plan {
  readonly police?: { family: string; style: string };
  readonly correction: Correction;
  readonly cibleImportee?: VariableEcrivable;
  /** Le style que planifie une liaison de style (C96) : la relecture et l'écriture le lisent à nouveau. */
  readonly style?: StyleEcrivable;
  readonly ids?: readonly string[];
  /** Écrit, et rend la ligne du journal avec les identifiants réels : `ligne` elle-même quand rien n'était à découvrir. */
  readonly ecrire: (locales: readonly VariableEcrivable[]) => LigneDeStructure;
  /** La ligne prévue, rangée avant la première écriture. */
  readonly ligne: LigneDeStructure;
}

/** Seul le renommage déclaré du dossier ouvre cette écriture en structure libre. */
function renommageDeDossier(correction: Correction): boolean {
  return correction.sorte === 'variable' && !correction.creation && correction.aRelire.regle === REGLE_DU_RENOMMAGE_DE_DOSSIER;
}
function dossierAdmis(api: ApiDeStructure, regle: string | undefined): boolean {
  const architecture = architectureDuDocument(api.root);
  return regle === REGLE_DU_RENOMMAGE_DE_DOSSIER && (architecture === 'libre' || architecture === 'absente');
}

/** La dernière relecture suit les attentes de Figma ; la validation et l'écriture du plan ne se séparent par aucune attente. */
function relireSansAttendre(plan: Plan, locales: readonly VariableEcrivable[], collections: readonly CollectionEcrivable[], api: ApiDeStructure, policesDuLot: PolicesParStyle): Plan | MotifDeStructureSaute {
  const { ligne } = plan;
  if (ligne.sorte === 'liaison-de-style' || ligne.sorte === 'valeur-de-style') {
    if (plan.police && !memePolice(plan.style?.fontName, policesDuLot.get(ligne.variable) ?? plan.police)) return 'fait-faux';
    const relu = plan.style === undefined ? 'objet-change' : relireUneLiaisonDeStyle(plan.style, locales, plan.correction);
    return typeof relu === 'string' ? relu : plan;
  }
  if (!estUneLigneDAliasDeMode(ligne) && !documentEnUcmComplet(api.root)) return 'non-ucm';
  if (ligne.sorte === 'creation') {
    const relu = planifierUneCreation(api, collections, locales, plan.correction);
    return typeof relu === 'string' ? relu : { ...relu, ids: plan.ids };
  }
  const variable = trouverLaVariable(locales, ligne.variable);
  if (!variable || variable.remote || variable.name !== ligne.nom) return 'objet-change';
  if (ligne.sorte === 'scopes') return memeEnsemble(variable.scopes, ligne.avant) ? plan : 'fait-faux';
  if (ligne.sorte === 'valeur-saisie') {
    const cible = trouverLaVariable(locales, ligne.apres, plan.cibleImportee);
    if (!cible || cible.resolvedType !== variable.resolvedType) return 'cible-introuvable';
    return memeValeurSaisie(variable.valuesByMode[ligne.mode], ligne.avant) ? plan : 'fait-faux';
  }
  if (ligne.sorte === 'alias-de-mode' || ligne.sorte === 'valeur-de-mode') {
    if (ligne.sorte === 'alias-de-mode') {
      const cible = trouverLaVariable(locales, ligne.apres, plan.cibleImportee);
      if (!cible) return 'cible-introuvable';
    }
    const identique = ligne.sorte === 'valeur-de-mode' && ligne.texte === true
      ? variable.valuesByMode[ligne.mode] === ligne.avant
      : ligne.avant === null
        ? !(ligne.mode in variable.valuesByMode)
        : porte(variable.valuesByMode[ligne.mode], ligne.avant, ligne.opacite);
    return identique ? plan : 'fait-faux';
  }
  return plan;
}

function planifierUneCreation(
  api: ApiDeStructure, collections: readonly CollectionEcrivable[], locales: readonly VariableEcrivable[], correction: Correction,
): Plan | MotifDeStructureSaute {
  const { creation } = correction;
  if (!creation) return 'objet-change';
  const collection = collections.find((candidate) => candidate.id === creation.collection);
  const role = collection && collectionUcmReconnue(collection.name);
  if (!collection || collection.remote || (role !== COUCHE_DES_COULEURS && !(role && CIBLES_DES_COLLECTIONS[COUCHE_DES_COULEURS].includes(role))) || creation.type !== 'COLOR') return 'objet-change';
  if (role && (COLLECTIONS_SANS_PORTEE as readonly string[]).includes(role) && creation.scopes.length !== 0) return 'objet-change';
  const modes = Object.keys(creation.alias);
  if (modes.length === 0 || !modes.every((mode) => collection.modes.some(({ modeId }) => modeId === mode))) return 'objet-change';
  const cibles = new Map(modes.map((mode) => [mode, trouverLaVariable(locales, creation.alias[mode]?.cle)] as const));
  const existante = locales.find((variable) => variable.name === creation.nom && variable.variableCollectionId === collection.id);
  if (existante) {
    const identique = existante.resolvedType === creation.type && modes.every((mode) => {
      const cible = cibles.get(mode);
      return cible !== undefined && aliasExact(existante.valuesByMode[mode]) === cible.id;
    });
    return identique ? 'deja-la' : 'existe-divergente';
  }
  const visees: Record<string, VariableEcrivable> = {};
  for (const [mode, cible] of cibles) {
    if (!cible || cible.remote || cible.resolvedType !== 'COLOR') return 'cible-introuvable';
    if (role !== COUCHE_DES_COULEURS && collectionUcmReconnue(collections.find(({ id }) => id === cible.variableCollectionId)?.name ?? '') !== 'primitives') return 'cible-introuvable';
    visees[mode] = cible;
  }
  return {
    correction,
    ecrire: () => {
      const creee = creerUneVariableAliasee(api, collection, creation.nom, visees, creation.scopes);
      return { sorte: 'creation', variable: creee.id, nom: creee.name, collection: collection.id, valeurs: valeursParMode(creee) };
    },
    ligne: { sorte: 'creation', variable: ID_A_CREER, nom: creation.nom, collection: collection.id },
  };
}

// Les liaisons de style (C96)

const estUnObjetLie = (valeur: unknown): valeur is Record<string, unknown> => typeof valeur === 'object' && valeur !== null;

/** Le type que la variable liée à ce champ de style doit avoir : une couleur, une chaîne pour la police et son style, un nombre pour le reste. */
const typeDuChampDeStyle = (champ: string): string => (champ === 'color' ? 'COLOR' : champ === 'fontFamily' || champ === 'fontStyle' ? 'STRING' : 'FLOAT');

type ValeurDeStyleEcrite = NonNullable<Correction['apres']['valeurDeStyle']>;

const memePolice = (a: StyleEcrivable['fontName'], b: StyleEcrivable['fontName']): boolean => a?.family === b?.family && a?.style === b?.style;

/** La police d'un style après les corrections déjà passées du même lot, par identifiant de style. */
type PolicesParStyle = Map<string, NonNullable<StyleEcrivable['fontName']>>;

const estUnChampDePolice = (champ: string | undefined): boolean => champ === 'fontFamily' || champ === 'fontStyle' || champ === 'fontWeight';

/**
 * Les chargements précèdent la dernière relecture ; le nom de police est gardé pour refuser un changement pendant cette attente. `prevues`
 * porte la police que les corrections précédentes du lot donnent au style : la famille puis la graisse d'un même style chargent la police finale.
 */
async function chargerLaPoliceDuStyle(api: ApiDeStructure, style: StyleEcrivable, champ: string, valeur?: ValeurDeStyleEcrite, prevues?: PolicesParStyle): Promise<StyleEcrivable['fontName']> {
  if (!style.fontName) return undefined;
  const police = { ...style.fontName };
  await api.loadFontAsync(police);
  if (typeof valeur === 'string' && estUnChampDePolice(champ)) {
    const visee = { ...(prevues?.get(style.id) ?? police), [champ === 'fontFamily' ? 'family' : 'style']: valeur };
    await api.loadFontAsync(visee);
    prevues?.set(style.id, visee);
  }
  return police;
}

function valeurDuStyle(style: StyleEcrivable, champ: string): ValeurDeStyleEcrite | undefined {
  if (champ === 'fontFamily') return style.fontName?.family;
  if (champ === 'fontStyle' || champ === 'fontWeight') return style.fontName?.style;
  if (champ === 'fontSize' || champ === 'lineHeight' || champ === 'letterSpacing' || champ === 'paragraphSpacing' || champ === 'paragraphIndent') return style[champ];
  return undefined;
}

function memeValeurDeStyle(a: unknown, b: unknown): boolean {
  if (estUnObjetLie(a) && estUnObjetLie(b)) return a.unit === b.unit && a.value === b.value;
  return a === b;
}

function ecrireLaValeurDuStyle(style: StyleEcrivable, champ: string, valeur: ValeurDeStyleEcrite): void {
  if (estUnChampDePolice(champ)) {
    if (!style.fontName || typeof valeur !== 'string') throw new Error('Style illisible');
    style.fontName = { ...style.fontName, [champ === 'fontFamily' ? 'family' : 'style']: valeur };
  } else if (champ === 'fontSize' || champ === 'paragraphSpacing' || champ === 'paragraphIndent') {
    if (typeof valeur !== 'number') throw new Error('Style illisible');
    style[champ] = valeur;
  } else if (champ === 'lineHeight' && typeof valeur === 'object') style.lineHeight = { ...valeur };
  else if (champ === 'letterSpacing' && typeof valeur === 'object' && valeur.unit !== 'AUTO') style.letterSpacing = { ...valeur };
  else throw new Error('Style illisible');
}

/** L'identifiant de la variable que le champ du style lie, sur le style de texte ou sur l'effet de rang `indice` (à partir de 1) ; `null` sans liaison, `undefined` sans effet de ce rang. */
function liaisonDuChampDeStyle(style: StyleEcrivable, champ: string, indice: number | undefined): string | null | undefined {
  let liaisons: unknown = style.boundVariables;
  if (indice !== undefined) {
    const effet = Array.isArray(style.effects) ? style.effects[indice - 1] : undefined;
    if (!estUnObjetLie(effet)) return undefined;
    liaisons = effet.boundVariables;
  }
  const lie = estUnObjetLie(liaisons) ? liaisons[champ] ?? (champ === 'fontStyle' ? liaisons.fontWeight : champ === 'fontWeight' ? liaisons.fontStyle : undefined) : undefined;
  return estUnObjetLie(lie) && typeof lie.id === 'string' ? lie.id : null;
}

/** La relecture d'une liaison de style juste avant l'écriture : la variable proposée si tout tient, `objet-change` sinon. */
function relireUneLiaisonDeStyle(style: StyleEcrivable, locales: readonly VariableEcrivable[], correction: Correction): VariableEcrivable | undefined | MotifDeStructureSaute {
  const { champ, indice } = correction.cible;
  const avant = correction.aRelire.avant;
  if (style.removed === true || !champ) return 'objet-change';
  if (liaisonDuChampDeStyle(style, champ, indice) !== avant || (avant === null && (correction.aRelire.valeurDeStyle === undefined || !memeValeurDeStyle(valeurDuStyle(style, champ), correction.aRelire.valeurDeStyle)))) return correction.aRelire.regle === 'C63' ? 'fait-faux' : 'objet-change';
  if (correction.apres.valeurDeStyle !== undefined) return undefined;
  const variable = trouverLaVariable(locales, correction.apres.cle);
  return !variable || variable.remote || variable.resolvedType !== typeDuChampDeStyle(champ) ? 'objet-change' : variable;
}

/**
 * L'effet lié à `variable`, avec son spread d'avant : `setBoundVariableForEffect` peut rendre l'ombre avec un spread à 0, quel que soit le
 * champ lié. Seule la liaison du spread lui-même garde la valeur que Figma rend.
 */
function lierUnEffet(api: ApiDeStructure, effet: unknown, champ: string, variable: object | null): unknown {
  if (!api.variables.setBoundVariableForEffect) throw new Error('Cette version de Figma ne lie pas un effet.');
  const lie = api.variables.setBoundVariableForEffect(effet, champ, variable);
  const { spread } = effet as { spread?: number };
  return spread === undefined || (champ === 'spread' && variable) ? lie : { ...(lie as object), spread };
}

/** Lie le champ du style à `variable` : `setBoundVariable` pour un texte, l'effet visé réécrit dans une copie des effets pour une ombre. */
function lierLeChampDeStyle(api: ApiDeStructure, style: StyleEcrivable, champ: string, indice: number | undefined, variable: object | null): void {
  if (indice === undefined) {
    if (typeof style.setBoundVariable !== 'function') throw new Error('Style illisible');
    style.setBoundVariable(champ, variable);
    return;
  }
  if (!api.variables.setBoundVariableForEffect || !Array.isArray(style.effects)) throw new Error('Style illisible');
  const copie = [...style.effects];
  copie[indice - 1] = lierUnEffet(api, copie[indice - 1], champ, variable);
  style.effects = copie;
}

async function planifierUneLiaisonDeStyle(api: ApiDeStructure, locales: readonly VariableEcrivable[], correction: Correction, prevues: PolicesParStyle): Promise<Plan | MotifDeStructureSaute> {
  const { style: id, champ, indice } = correction.cible;
  if (!id || !champ) return 'objet-change';
  const style = api.getStyleByIdAsync ? await api.getStyleByIdAsync(id) : null;
  if (!style) return 'objet-change';
  const variable = relireUneLiaisonDeStyle(style, locales, correction);
  if (typeof variable === 'string') return variable;
  const base = { variable: style.id, nom: style.name, champ, avant: correction.aRelire.avant, ...(correction.aRelire.valeurDeStyle === undefined ? {} : { valeurAvant: correction.aRelire.valeurDeStyle }) };
  const valeur = correction.apres.valeurDeStyle;
  const police = await chargerLaPoliceDuStyle(api, style, champ, valeur, prevues);
  const ligne: LigneDeStructure = valeur === undefined
    ? { ...base, sorte: 'liaison-de-style', ...(indice === undefined ? {} : { indice }), apres: variable!.id }
    : { ...base, sorte: 'valeur-de-style', apres: valeur };
  return {
    correction, style, ligne, police,
    ecrire: (fraiches) => {
      if (valeur === undefined) lierLeChampDeStyle(api, style, champ, indice, trouverLaVariable(fraiches, correction.apres.cle) ?? variable!);
      else {
        if (correction.aRelire.avant !== null) lierLeChampDeStyle(api, style, champ, indice, null);
        ecrireLaValeurDuStyle(style, champ, valeur);
      }
      return ligne;
    },
  };
}

/** Vrai pour une liaison de style (C96) : la sorte `liaison` dont la cible est un style, jamais un layer. */
export const estUneLiaisonDeStyle = (correction: Correction): boolean => correction.sorte === 'liaison' && correction.cible.style !== undefined;

async function planifier(
  api: ApiDeStructure, collections: readonly CollectionEcrivable[], locales: readonly VariableEcrivable[], correction: Correction, importees: CiblesImportees,
  nomsLus: ReadonlyMap<string, string> | undefined,
): Promise<Plan | MotifDeStructureSaute> {
  if (correction.sorte === 'variable' && correction.creation) return planifierUneCreation(api, collections, locales, correction);
  const variable = trouverLaVariable(locales, correction.cible.variable);
  if (!variable || variable.remote) return 'objet-change';
  if (nomsLus && nomsLus.get(correction.id) !== variable.name) return 'objet-change';
  const nom = variable.name;
  if (correction.sorte === 'variable') {
    if (nom !== correction.aRelire.avant || nom !== correction.avant) return 'objet-change';
    const ligne: LigneDeStructure = { sorte: 'nom', variable: variable.id, nom, apres: correction.apres.nom, ...(renommageDeDossier(correction) ? { regle: REGLE_DU_RENOMMAGE_DE_DOSSIER } : {}) };
    // Les noms d'un lot s'écrivent ensemble, par `renommerLesVariablesLocales`.
    return { correction, ligne, ecrire: () => {
      throw new Error('Un nom s’écrit avec son lot');
    } };
  }
  if (correction.sorte === 'scope') {
    const lus = [...variable.scopes];
    if (!memeEnsemble(lus, listeDeScopes(correction.aRelire.avant ?? ''))) return 'fait-faux';
    const apres = listeDeScopes(correction.apres.nom);
    const ligne: LigneDeStructure = { sorte: 'scopes', variable: variable.id, nom: variable.name, avant: lus, apres };
    return { correction, ecrire: (fraiches) => { trouverLaVariable(fraiches, ligne.variable)!.scopes = [...apres]; return ligne; }, ligne };
  }
  const mode = correction.cible.mode;
  if (!mode || (!(mode in variable.valuesByMode) && !collections.find(({ id }) => id === variable.variableCollectionId)?.modes.some(({ modeId }) => modeId === mode))) return 'objet-change';
  const texte = correction.apres.cle === undefined ? correction.apres.valeur : undefined;
  if (typeof texte === 'string') {
    const lu = variable.valuesByMode[mode];
    if (texte === '' || variable.resolvedType !== 'STRING' || typeof lu !== 'string' || lu !== correction.aRelire.valeurSaisie) return 'fait-faux';
    const ligne: LigneDeStructure = { sorte: 'valeur-de-mode', variable: variable.id, nom, mode, avant: lu, apres: texte, texte: true };
    return { correction, ecrire: (fraiches) => { trouverLaVariable(fraiches, ligne.variable)!.setValueForMode(mode, texte); return ligne; }, ligne };
  }
  if (correction.aRelire.valeurSaisie !== undefined) {
    const saisie = correction.aRelire.valeurSaisie;
    if (!(mode in variable.valuesByMode) || !memeValeurSaisie(variable.valuesByMode[mode], saisie)) return 'fait-faux';
    const visee = await trouverOuImporterLaCible(api, locales, correction.apres.cle, importees);
    if (!visee || visee.resolvedType !== variable.resolvedType) return 'cible-introuvable';
    const cibleImportee = locales.includes(visee) ? undefined : visee;
    const ligne: LigneDeStructure = { sorte: 'valeur-saisie', variable: variable.id, nom, mode, avant: saisie, apres: visee.id };
    return {
      correction, cibleImportee,
      ecrire: (fraiches) => {
        const alias = api.variables.createVariableAlias(trouverLaVariable(fraiches, ligne.apres, cibleImportee)!);
        trouverLaVariable(fraiches, ligne.variable)!.setValueForMode(mode, alias);
        return ligne;
      },
      ligne,
    };
  }
  const absent = !(mode in variable.valuesByMode);
  const composee = lireUneCouleurComposee(variable.valuesByMode[mode]);
  const avant = composee ? composee.cible : aliasExact(variable.valuesByMode[mode]);
  // Une couleur composée garde son opacité : seule la cible de `color` change, et le journal remet les deux à l'annulation.
  const opacite = composee?.opacite;
  const avecOpacite = opacite === undefined ? {} : { opacite };
  if (avant === null && !(absent && correction.aRelire.avant === null)) return 'fait-faux';
  const visee = locales.find((candidate) => candidate.id === avant) ?? (avant ? await api.variables.getVariableByIdAsync(avant).catch(() => null) : null);
  const cleAvant = correction.aRelire.avant === avant ? avant : (visee?.key || avant);
  if (cleAvant !== correction.aRelire.avant) return 'fait-faux';
  // Sans variable cible, la correction pose la valeur `apres.valeur` en dur à la place de l'alias.
  const enDur = correction.apres.cle === undefined ? correction.apres.valeur : undefined;
  if (typeof enDur === 'number' && avant !== null && Number.isFinite(enDur)) {
    const ligne: LigneDeStructure = { sorte: 'valeur-de-mode', variable: variable.id, nom, mode, avant, apres: enDur, ...avecOpacite };
    return { correction, ecrire: (fraiches) => { trouverLaVariable(fraiches, ligne.variable)!.setValueForMode(mode, enDur); return ligne; }, ligne };
  }
  const cible = await trouverOuImporterLaCible(api, locales, correction.apres.cle, importees);
  if (!cible) return 'cible-introuvable';
  const cibleImportee = locales.includes(cible) ? undefined : cible;
  const ligne: LigneDeStructure = { sorte: 'alias-de-mode', variable: variable.id, nom, mode, avant, apres: cible.id, ...avecOpacite };
  return {
    correction, cibleImportee,
    ecrire: (fraiches) => {
      const alias = api.variables.createVariableAlias(trouverLaVariable(fraiches, ligne.apres, cibleImportee)!);
      trouverLaVariable(fraiches, ligne.variable)!.setValueForMode(mode, opacite === undefined ? alias : { color: alias, opacity: opaciteDeFigma(opacite) });
      return ligne;
    },
    ligne,
  };
}

/**
 * Applique les corrections de sorte `scope`, `alias-de-mode` et `variable`, une à la fois, avec le journal et un seul point d'annulation
 * (sauf `sansPointDAnnulation`, où l'appelant le pose). Les autres sortes sont ignorées.
 */
export function ecrireLaStructure(corrections: readonly Correction[], options: OptionsDeStructure = {}): Promise<ResultatDEcritureDeStructure> {
  return pendantUneEcriture(() => ecrireLesCorrections(corrections, options));
}

async function ecrireLesCorrections(corrections: readonly Correction[], options: OptionsDeStructure): Promise<ResultatDEcritureDeStructure> {
  const importees: CiblesImportees = new Map();
  const api = options.api ?? apiDeFigma();
  const deVariables = corrections.filter((correction) => correction.sorte === 'scope' || correction.sorte === 'alias-de-mode' || correction.sorte === 'variable');
  const deStyles = corrections.filter(estUneLiaisonDeStyle);
  const ecrites: string[] = [];
  if (deVariables.length === 0 && deStyles.length === 0) return { ecrites, sautees: [], sansAnnulation: [] };
  // Hors UCM, seul le renommage déclaré du dossier de paire rejoint les alias de mode.
  const ucm = documentEnUcmComplet(api.root);
  const admise = (c: Correction): boolean => c.sorte === 'alias-de-mode' || (renommageDeDossier(c) && dossierAdmis(api, c.aRelire.regle));
  const nonUcm = ucm ? [] : deVariables.filter(c => !admise(c)).map(({ id }): StructureSautee => ({ id, motif: 'non-ucm' }));
  const aEcrire = ucm ? deVariables : deVariables.filter(admise);
  const sautees: StructureSautee[] = [...nonUcm];
  if (aEcrire.length === 0 && deStyles.length === 0) return { ecrites, sautees, sansAnnulation: [] };
  const stockage = options.stockage ?? creerPortDeRegles(figma);
  const nouveauLot = options.lot ?? identifiantDeLot;
  const heure = (options.heure ?? heureActuelle)();

  const plans: Plan[] = [];
  let locales: readonly VariableEcrivable[];
  let collections: readonly CollectionEcrivable[] = [];
  try {
    locales = await api.variables.getLocalVariablesAsync();
    collections = aEcrire.some(({ sorte }) => sorte === 'variable' || sorte === 'alias-de-mode') ? await api.variables.getLocalVariableCollectionsAsync() : [];
    // Deux réponses de marque peuvent créer le même nom, chacune dans un mode : une seule variable reçoit les alias cochés.
    const creations = new Map<string, Correction[]>();
    for (const correction of aEcrire) {
      if (!correction.creation) continue;
      const cle = JSON.stringify([correction.creation.collection, correction.creation.nom]);
      creations.set(cle, [...(creations.get(cle) ?? []), correction]);
    }
    const vues = new Set<string>();
    for (const initiale of aEcrire) {
      let correction = initiale;
      let ids = [correction.id];
      if (correction.creation) {
        const cle = JSON.stringify([correction.creation.collection, correction.creation.nom]);
        if (vues.has(cle)) continue;
        vues.add(cle);
        const groupe = creations.get(cle)!;
        ids = groupe.map(({ id }) => id);
        const alias = { ...correction.creation.alias };
        const conflit = groupe.some(({ creation }) => !creation || creation.type !== correction.creation!.type || !memeEnsemble(creation.scopes, correction.creation!.scopes) || Object.entries(creation.alias).some(([mode, cible]) => {
          if (alias[mode] && alias[mode].cle !== cible.cle) return true;
          alias[mode] = cible;
          return false;
        }));
        if (conflit) { sautees.push(...ids.map((id) => ({ id, motif: 'objet-change' as const }))); continue; }
        correction = { ...correction, creation: { ...correction.creation, alias } };
      }
      let plan: Plan | MotifDeStructureSaute;
      try { plan = await planifier(api, collections, locales, correction, importees, options.nomsLus); } catch { plan = 'erreur'; }
      if (typeof plan === 'string') sautees.push(...ids.map((id) => ({ id, motif: plan as MotifDeStructureSaute })));
      else plans.push({ ...plan, ids });
    }
    // La police change en dernier : taille et interligne s'écrivent sous la police déjà chargée du style.
    const prevues: PolicesParStyle = new Map();
    for (const correction of [...deStyles].sort((a, b) => Number(estUnChampDePolice(a.cible.champ)) - Number(estUnChampDePolice(b.cible.champ)))) {
      let plan: Plan | MotifDeStructureSaute;
      try { plan = await planifierUneLiaisonDeStyle(api, locales, correction, prevues); } catch { plan = 'erreur'; }
      if (typeof plan === 'string') sautees.push({ id: correction.id, motif: plan });
      else plans.push({ ...plan, ids: [correction.id] });
    }
  } catch {
    return { ecrites, sautees: [...nonUcm, ...[...aEcrire, ...deStyles].map(({ id }): StructureSautee => ({ id, motif: 'erreur' }))], sansAnnulation: [] };
  }
  if (plans.length === 0) return { ecrites, sautees, sansAnnulation: [] };

  try {
    if (aEcrire.some(({ sorte }) => sorte === 'variable' || sorte === 'alias-de-mode')) collections = await api.variables.getLocalVariableCollectionsAsync();
    if (plans.some(({ ligne }) => ligne.sorte === 'alias-de-mode' || ligne.sorte === 'valeur-de-mode' || ligne.sorte === 'valeur-saisie' || ligne.sorte === 'creation' || ligne.sorte === 'nom' || ligne.sorte === 'liaison-de-style' || ligne.sorte === 'valeur-de-style')) locales = await api.variables.getLocalVariablesAsync();
  } catch {
    return { ecrites, sautees: [...sautees, ...plans.flatMap(({ correction, ids }) => (ids ?? [correction.id]).map((id) => ({ id, motif: 'erreur' as const })))], sansAnnulation: [] };
  }
  const prevu = rangerLeJournalDeStructure(stockage, { heure, lignes: plans.map(({ ligne }) => ligne) }, nouveauLot());
  if (!prevu) return { ecrites, sautees: [...sautees, ...plans.flatMap(({ correction, ids }) => (ids ?? [correction.id]).map((id) => ({ id, motif: 'journal-impossible' as const })))], sansAnnulation: [] };

  const faites: LigneDeStructure[] = [];
  const policesDuLot: PolicesParStyle = new Map();
  for (const plan of plans) {
    if (plan.ligne.sorte === 'nom') continue;
    try {
      const relu = relireSansAttendre(plan, locales, collections, api, policesDuLot);
      if (typeof relu === 'string') {
        sautees.push(...(plan.ids ?? [plan.correction.id]).map((id) => ({ id, motif: relu })));
        continue;
      }
      const ligne = relu.ecrire(locales);
      if (relu.style?.fontName) policesDuLot.set(relu.style.id, { ...relu.style.fontName });
      ecrites.push(...(plan.ids ?? [plan.correction.id]));
      faites.push(ligne);
    } catch {
      sautees.push(...(plan.ids ?? [plan.correction.id]).map((id) => ({ id, motif: 'erreur' as const })));
    }
  }
  // Les noms passent après les autres écritures, qui relisent le nom de l'analyse ; l'annulation les rend en premier.
  const noms = plans.filter((plan): plan is Plan & { ligne: Extract<LigneDeStructure, { sorte: 'nom' }> } => plan.ligne.sorte === 'nom');
  if (noms.length > 0) {
    const admis = noms.filter(plan => documentEnUcmComplet(api.root) || (renommageDeDossier(plan.correction) && dossierAdmis(api, plan.ligne.regle)));
    const demandes = admis.flatMap(plan => {
      const variable = trouverLaVariable(locales, plan.ligne.variable);
      return variable ? [{ variable, ancienNom: plan.ligne.nom, nouveauNom: plan.ligne.apres }] : [];
    });
    let renommes: ReadonlySet<string> | null = null;
    try { renommes = renommerLesVariablesLocales(demandes, locales, collections, api); } catch { /* Le motif `erreur` le dit pour chaque nom. */ }
    const reglesFutures = reglesFuturesDuStockage(stockage).length > 0;
    for (const plan of noms) {
      const ids = plan.ids ?? [plan.correction.id];
      // Une seconde correction du même nom est écartée comme doublon : seule la première demande est écrite.
      if (renommes?.has(plan.ligne.variable) && admis.find(p => p.ligne.variable === plan.ligne.variable) === plan) { faites.push(plan.ligne); ecrites.push(...ids); }
      else sautees.push(...ids.map(id => ({ id, motif: !admis.includes(plan) ? 'non-ucm' as const : renommes === null ? 'erreur' as const : reglesFutures ? 'regles-futures' as const : 'objet-change' as const })));
    }
  }
  if (faites.length === 0) {
    retirer(stockage, prevu);
    return { ecrites, sautees, sansAnnulation: [] };
  }
  // Si la réécriture échoue, le journal prévu reste valide : l'annulation reconnaît une ligne jamais écrite à son état d'avant.
  const identiques = faites.length === plans.length && plans.every(({ ligne }) => faites.includes(ligne));
  const reecrit = identiques ? undefined : rangerLeJournalDeStructure(stockage, { heure, lignes: faites }, nouveauLot());
  const sansAnnulation = identiques || reecrit ? [] : faites.flatMap((ligne) => (ligne.sorte === 'creation' ? [ligne.nom] : []));
  nettoyerLeJournalDeStructure(stockage, (reecrit ?? prevu).cles);
  if (!options.sansPointDAnnulation) {
    try {
      api.commitUndo();
    } catch {
      // Les écritures sont faites : un point d'annulation refusé ne les retire pas.
    }
  }
  return { ecrites, sautees, sansAnnulation };
}

// La fusion

/** La clé des données partagées d'une variable que la fusion a retirée de l'usage : sa valeur dit la variable gardée. */
export const CLE_A_RETIRER = 'a-retirer';

export type MotifDeFusionSaute = MotifDeStructureSaute | 'non-pris-en-charge';

/** Une variable de la fusion telle que la lecture l'a vue : sa clé, et le nom que l'analyse lui a lu. */
export interface VariableDeFusion { readonly cle: string; readonly nom: string }

export interface DemandeDeFusion {
  readonly garde: VariableDeFusion;
  readonly autres: readonly VariableDeFusion[];
}

export interface ResultatDeFusion {
  /** Vrai quand chaque variable retirée est un alias de la gardée, marquée, et que tous les tokens et layers sont reliés. */
  readonly ecrite: boolean;
  /** Pourquoi la fusion n'est pas écrite en entier. */
  readonly motif?: MotifDeFusionSaute;
  /** Vrai quand une écriture a eu lieu, même sans fusion complète : l'analyse d'un composant se périme. */
  readonly touchee: boolean;
  /** Les alias de tokens et les liens de layers écrits. */
  readonly tokens: number;
  readonly layers: number;
}

const peintureLiee = (peinture: unknown): string | null => (estUnObjet(peinture) && estUnObjet(peinture.boundVariables) ? aliasExact(peinture.boundVariables.color) : null);

/**
 * Les emplacements d'un nœud lié à la variable `id`. Un emplacement se réécrit : `champ:<champ>` (champ numérique), `fills:<rang>` et
 * `strokes:<rang>` (peinture), `effets:<rang>:<champ>`, `plage:<début>-<fin>:<rang>` (peinture d'une plage de texte). `autre:…` est lié
 * à un endroit que la fusion ne sait pas réécrire.
 */
function emplacementsLies(noeud: NoeudDUsage, id: string): string[] {
  const liste: string[] = [];
  const lies = noeud.boundVariables;
  if (estUnObjet(lies)) {
    for (const [champ, valeur] of Object.entries(lies)) {
      if (champ === 'fills' || champ === 'strokes' || champ === 'effects') continue;
      if (aliasExact(valeur) === id) liste.push(`champ:${champ}`);
      else if (contientUnAlias(valeur, id)) liste.push(`autre:${champ}`);
    }
  }
  for (const nom of ['fills', 'strokes'] as const) {
    const peintures = noeud[nom];
    if (!Array.isArray(peintures)) continue;
    peintures.forEach((peinture, rang) => {
      if (peintureLiee(peinture) === id) liste.push(`${nom}:${rang}`);
      else if (contientUnAlias(peinture, id)) liste.push(`autre:${nom}:${rang}`);
    });
  }
  if (Array.isArray(noeud.effects)) {
    noeud.effects.forEach((effet, rang) => {
      const effetLie = estUnObjet(effet) && estUnObjet(effet.boundVariables) ? effet.boundVariables : {};
      for (const [champ, valeur] of Object.entries(effetLie)) {
        if (aliasExact(valeur) === id) liste.push(`effets:${rang}:${champ}`);
        else if (contientUnAlias(valeur, id)) liste.push(`autre:effets:${rang}:${champ}`);
      }
    });
  }
  if (noeud.type === 'TEXT' && typeof noeud.getStyledTextSegments === 'function') {
    for (const segment of noeud.getStyledTextSegments(['boundVariables', 'fills'])) {
      // Un champ de plage (taille, police…) lié à la variable ne se réécrit pas : la fusion entière se refuse.
      if (estUnObjet(segment.boundVariables)) {
        for (const [champ, valeur] of Object.entries(segment.boundVariables)) {
          if (contientUnAlias(valeur, id)) liste.push(`autre:plage:${segment.start}-${segment.end}:${champ}`);
        }
      }
      if (!Array.isArray(segment.fills)) continue;
      segment.fills.forEach((peinture, rang) => {
        if (peintureLiee(peinture) === id) liste.push(`plage:${segment.start}-${segment.end}:${rang}`);
        else if (contientUnAlias(peinture, id)) liste.push(`autre:plage:${segment.start}-${segment.end}:${rang}`);
      });
    }
  }
  return liste;
}

/** Les variables que le nœud lie en un endroit quelconque. Chaque champ du nœud se lit une fois, quel que soit le nombre de variables cherchées. */
function variablesLiees(noeud: NoeudDUsage): Set<string> {
  const ids = new Set<string>();
  for (const valeur of [noeud.boundVariables, noeud.fills, noeud.strokes, noeud.effects]) ajouterLesAlias(valeur, ids);
  if (noeud.type !== 'TEXT' || typeof noeud.getStyledTextSegments !== 'function') return ids;
  for (const segment of noeud.getStyledTextSegments(['boundVariables', 'fills'])) {
    ajouterLesAlias(segment.boundVariables, ids);
    ajouterLesAlias(segment.fills, ids);
  }
  return ids;
}

/** Lie `emplacement` du nœud à `variable`. Lève si Figma refuse ou si le nœud ne sait pas porter cette liaison. */
function relier(api: ApiDeStructure, noeud: NoeudDUsage, emplacement: string, variable: VariableEcrivable): void {
  const [sorte, a = '', b = ''] = emplacement.split(':');
  if (sorte === 'champ') {
    if (!noeud.setBoundVariable) throw new Error('Ce layer ne se lie pas à une variable.');
    noeud.setBoundVariable(a, variable);
    return;
  }
  if (sorte === 'fills' || sorte === 'strokes') {
    const peintures = noeud[sorte];
    if (!Array.isArray(peintures) || !api.variables.setBoundVariableForPaint) throw new Error('Ce layer ne lie pas une peinture.');
    const copie = [...peintures];
    copie[Number(a)] = api.variables.setBoundVariableForPaint(copie[Number(a)], 'color', variable);
    noeud[sorte] = copie;
    return;
  }
  if (sorte === 'effets') {
    if (!Array.isArray(noeud.effects) || !api.variables.setBoundVariableForEffect) throw new Error('Ce layer ne lie pas un effet.');
    const copie = [...noeud.effects];
    copie[Number(a)] = lierUnEffet(api, copie[Number(a)], b, variable);
    noeud.effects = copie;
    return;
  }
  if (sorte === 'plage') {
    const [debut, fin] = a.split('-').map(Number);
    const segment = noeud.getStyledTextSegments?.(['fills']).find((candidat) => candidat.start === debut && candidat.end === fin);
    if (!segment || !Array.isArray(segment.fills) || !noeud.setRangeFills || !api.variables.setBoundVariableForPaint) throw new Error('Ce layer ne lie pas une plage de texte.');
    const copie = [...segment.fills];
    copie[Number(b)] = api.variables.setBoundVariableForPaint(copie[Number(b)], 'color', variable);
    noeud.setRangeFills(debut, fin, copie);
    return;
  }
  throw new Error('Emplacement inconnu.');
}

/** La couleur composée que le mode porte au moment d'écrire ; lève quand elle n'y est plus. */
function lireLaComposee(variable: VariableEcrivable, mode: string): NonNullable<ReturnType<typeof lireUneCouleurComposee>> {
  const composee = lireUneCouleurComposee(variable.valuesByMode[mode]);
  if (!composee) throw new Error('Cette valeur n’est plus une couleur composée.');
  return composee;
}

interface EtapeDeFusion { readonly ligne: LigneDeStructure; readonly ecrire: () => void; readonly sorte: 'token' | 'layer' | 'variable' | 'marque' }

/**
 * Fusionne `autres` dans `garde`. Relit tout avant d'écrire : les variables existent, portent le nom lu, sont locales, de même collection
 * et de même type ; aucune ne vise la gardée par un alias qui ferait une boucle ; chaque valeur d'une variable retirée est un alias
 * exact (une valeur directe ne se journalise pas). Le fichier entier se parcourt pour trouver les layers liés : un parcours qui lève
 * refuse la fusion (`erreur`), car un usage inconnu resterait lié à une variable retirée.
 */
export function fusionnerLesVariables(demande: DemandeDeFusion, options: OptionsDeStructure = {}): Promise<ResultatDeFusion> {
  return pendantUneEcriture(() => fusionner(demande, options));
}

async function fusionner(demande: DemandeDeFusion, options: OptionsDeStructure): Promise<ResultatDeFusion> {
  const api = options.api ?? apiDeFigma();
  const sans = (motif: MotifDeFusionSaute): ResultatDeFusion => ({ ecrite: false, motif, touchee: false, tokens: 0, layers: 0 });
  if (!documentEnUcmComplet(api.root)) return sans('non-ucm');
  const stockage = options.stockage ?? creerPortDeRegles(figma);
  const nouveauLot = options.lot ?? identifiantDeLot;
  const heure = (options.heure ?? heureActuelle)();

  let locales: readonly VariableEcrivable[];
  try {
    await api.loadAllPagesAsync();
    locales = await api.variables.getLocalVariablesAsync();
  } catch { return sans('erreur'); }
  if (!documentEnUcmComplet(api.root)) return sans('non-ucm');
  const garde = trouverLaVariable(locales, demande.garde.cle);
  const retirees = demande.autres.map(({ cle }) => trouverLaVariable(locales, cle));
  if (!garde || garde.remote || demande.autres.length === 0 || retirees.some((variable) => !variable || variable.remote)) return sans('objet-change');
  const aRetirer = retirees as VariableEcrivable[];
  if (garde.name !== demande.garde.nom || aRetirer.some((variable, rang) => variable.name !== demande.autres[rang]!.nom)) return sans('objet-change');
  if (aRetirer.some((variable) => variable.id === garde.id || variable.variableCollectionId !== garde.variableCollectionId || variable.resolvedType !== garde.resolvedType)) return sans('objet-change');
  if (!api.variables.setBoundVariableForPaint || !api.variables.setBoundVariableForEffect) return sans('non-pris-en-charge');
  const ids = new Set(aRetirer.map(({ id }) => id));
  // La gardée qui atteint une variable retirée, directement ou par une chaîne d'alias, ferait une boucle avec l'alias de la retirée.
  const parId = new Map(locales.map((variable) => [variable.id, variable]));
  const atteintes = new Set([garde.id]);
  for (const id of atteintes) {
    for (const valeur of Object.values(parId.get(id)?.valuesByMode ?? {})) {
      for (const vise of [cibleDeLaValeur(valeur), opaciteVisee(valeur)]) if (vise !== null) atteintes.add(vise);
    }
  }
  if ([...ids].some((id) => atteintes.has(id))) return sans('fait-faux');
  if (aRetirer.some((variable) => Object.values(variable.valuesByMode).some((valeur) => aliasExact(valeur) === null))) return sans('fait-faux');

  let noeuds: readonly NoeudDUsage[];
  try {
    noeuds = api.root.findAll((noeud) => [...variablesLiees(noeud)].some((id) => ids.has(id)));
  } catch { return sans('erreur'); }

  const etapes: EtapeDeFusion[] = [];
  const alias = api.variables.createVariableAlias(garde);
  // 1. Les tokens du fichier qui visaient une variable retirée.
  for (const variable of locales) {
    if (ids.has(variable.id) || variable.id === garde.id || variable.remote) continue;
    for (const [mode, valeur] of Object.entries(variable.valuesByMode)) {
      const composee = lireUneCouleurComposee(valeur);
      if (composee) {
        // Une couleur composée garde ce qui ne vise pas une variable retirée : l'écriture relit la valeur du mode pour ne rien défaire de l'étape voisine.
        if (composee.cible !== null && ids.has(composee.cible)) {
          etapes.push({
            sorte: 'token', ligne: { sorte: 'alias-de-mode', variable: variable.id, nom: variable.name, mode, avant: composee.cible, apres: garde.id, opacite: composee.opacite },
            ecrire: () => variable.setValueForMode(mode, { color: alias, opacity: opaciteDeFigma(lireLaComposee(variable, mode).opacite) }),
          });
        }
        const opaciteAliasee = opaciteVisee(valeur);
        if (opaciteAliasee !== null && ids.has(opaciteAliasee)) {
          etapes.push({
            sorte: 'token', ligne: { sorte: 'opacite-de-mode', variable: variable.id, nom: variable.name, mode, avant: opaciteAliasee, apres: garde.id },
            ecrire: () => variable.setValueForMode(mode, { color: lireLaComposee(variable, mode).couleur, opacity: alias }),
          });
        }
        continue;
      }
      const vise = aliasExact(valeur);
      if (vise === null || !ids.has(vise)) continue;
      etapes.push({ sorte: 'token', ligne: { sorte: 'alias-de-mode', variable: variable.id, nom: variable.name, mode, avant: vise, apres: garde.id }, ecrire: () => variable.setValueForMode(mode, alias) });
    }
  }
  // 2. Les layers.
  for (const noeud of noeuds) {
    for (const retiree of aRetirer) {
      for (const emplacement of emplacementsLies(noeud, retiree.id)) {
        if (emplacement.startsWith('autre:')) return sans('non-pris-en-charge');
        etapes.push({ sorte: 'layer', ligne: { sorte: 'lien-de-layer', variable: noeud.id, nom: noeud.name ?? '', emplacement, avant: retiree.id, apres: garde.id }, ecrire: () => relier(api, noeud, emplacement, garde) });
      }
    }
  }
  // 3. Chaque variable retirée devient un alias de la gardée dans chaque mode, puis porte la marque.
  for (const retiree of aRetirer) {
    for (const [mode, valeur] of Object.entries(retiree.valuesByMode)) {
      const avant = aliasExact(valeur)!;
      if (avant === garde.id) continue;
      etapes.push({ sorte: 'variable', ligne: { sorte: 'alias-de-mode', variable: retiree.id, nom: retiree.name, mode, avant, apres: garde.id }, ecrire: () => retiree.setValueForMode(mode, alias) });
    }
    const marque = JSON.stringify({ garde: garde.key });
    const marqueDAvant = retiree.getSharedPluginData?.(ESPACE_ARCHITECT, CLE_A_RETIRER) ?? '';
    if (marqueDAvant !== marque) {
      etapes.push({
        sorte: 'marque', ligne: { sorte: 'marque', variable: retiree.id, nom: retiree.name, ...(marqueDAvant ? { avant: marqueDAvant } : {}) },
        ecrire: () => {
          if (!retiree.setSharedPluginData) throw new Error('Cette variable ne porte pas de données partagées.');
          retiree.setSharedPluginData(ESPACE_ARCHITECT, CLE_A_RETIRER, marque);
        },
      });
    }
  }
  if (etapes.length === 0) return sans('deja-la');

  const prevu = rangerLeJournalDeStructure(stockage, { heure, lignes: etapes.map(({ ligne }) => ligne) }, nouveauLot());
  if (!prevu) return sans('journal-impossible');

  const faites: EtapeDeFusion[] = [];
  let ratees = 0;
  for (const etape of etapes) {
    try {
      etape.ecrire();
      faites.push(etape);
    } catch {
      ratees += 1;
    }
  }
  if (faites.length === 0) {
    retirer(stockage, prevu);
    return { ecrite: false, motif: 'erreur', touchee: false, tokens: 0, layers: 0 };
  }
  // Si la réécriture échoue, le journal prévu reste valide : l'annulation reconnaît une ligne jamais écrite à son état d'avant.
  const reecrit = ratees === 0 ? undefined : rangerLeJournalDeStructure(stockage, { heure, lignes: faites.map(({ ligne }) => ligne) }, nouveauLot());
  nettoyerLeJournalDeStructure(stockage, (reecrit ?? prevu).cles);
  try {
    api.commitUndo();
  } catch {
    // Les écritures sont faites : un point d'annulation refusé ne les retire pas.
  }
  const compte = (sorte: EtapeDeFusion['sorte']): number => faites.filter((etape) => etape.sorte === sorte).length;
  return { ecrite: ratees === 0, ...(ratees === 0 ? {} : { motif: 'erreur' as const }), touchee: true, tokens: compte('token'), layers: compte('layer') };
}

// L'annulation

export type MotifDAnnulationSaute = 'objet-change' | 'usage-ajoute' | 'usage-illisible' | 'erreur' | 'regles-futures';

export interface LigneDAnnulationSautee { readonly variable: string; readonly sorte: LigneDeStructure['sorte']; readonly motif: MotifDAnnulationSaute }

export interface ResultatDeLAnnulationDeStructure {
  /** `absent` : aucun journal ; `illisible` : il existe mais ne se lit pas, et reste tel quel. */
  readonly journal: 'lu' | 'absent' | 'illisible';
  /** Les lignes remises à leur état d'avant. */
  readonly defaites: number;
  readonly sautees: LigneDAnnulationSautee[];
  /** Les lignes que le journal garde, pour une annulation suivante. */
  readonly restantes: number;
  /** Vrai quand le journal porte une création : les usages d'autres fichiers ne se voient pas (`LIMITE_DES_USAGES`). */
  readonly limiteDesUsages: boolean;
}

type SortDeLaLigne = 'defaite' | 'retablie' | MotifDAnnulationSaute;

/**
 * Ce que le retrait d'une variable créée relit du fichier : les variables locales, celles que chacune vise, et les variables liées à un
 * layer. Des lignes `creation` qui se suivent partagent cette lecture : le retrait de l'une n'ajoute aucun usage aux autres. Toute autre
 * ligne défaite change les usages, et la lecture suivante recommence.
 */
interface UsagesDuFichier {
  readonly variables: Map<string, VariableEcrivable>;
  readonly visees: Map<string, Set<string>>;
  /** Les variables qu'un style local lie. */
  readonly styles: ReadonlySet<string>;
  /** `null` tant qu'aucune variable présente n'a demandé le parcours des layers. */
  liees: Set<string> | null;
}

interface LectureDesUsages {
  courante: UsagesDuFichier | null;
  /** Les variables locales, relues seulement après le retrait d'une variable créée : Figma garde les autres à jour. */
  locales: readonly VariableEcrivable[] | null;
}

/** Les styles locaux de peinture, de texte, d'effet et de grille. Lève si une famille ne se lit pas. */
const lireLesStyles = async (api: ApiDeStructure) => (await Promise.all([
  api.getLocalPaintStylesAsync?.(), api.getLocalTextStylesAsync?.(), api.getLocalEffectStylesAsync?.(), api.getLocalGridStylesAsync?.(),
])).flatMap((famille) => famille ?? []);

/** Les variables que ces styles lient maintenant. */
function variablesDesStyles(styles: Awaited<ReturnType<typeof lireLesStyles>>): Set<string> {
  const liees = new Set<string>();
  for (const style of styles) {
    for (const valeur of [style.boundVariables, style.paints, style.effects, style.layoutGrids]) ajouterLesAlias(valeur, liees);
  }
  return liees;
}

/** Les variables locales, celles que chacune vise et celles que les styles lient. Les liaisons des styles se lisent après la dernière attente. */
async function lireLesVariables(api: ApiDeStructure, styles: Awaited<ReturnType<typeof lireLesStyles>>): Promise<UsagesDuFichier> {
  const locales = await api.variables.getLocalVariablesAsync();
  const visees = new Map<string, Set<string>>();
  for (const variable of locales) {
    const ids = new Set<string>();
    for (const valeur of Object.values(variable.valuesByMode)) ajouterLesAlias(valeur, ids);
    visees.set(variable.id, ids);
  }
  return { variables: new Map(locales.map((variable) => [variable.id, variable])), visees, styles: variablesDesStyles(styles), liees: null };
}

/** Les variables liées à un layer du fichier, en un seul parcours. Lève si le fichier ne se parcourt pas. */
function lireLesVariablesDesLayers(api: ApiDeStructure): Set<string> {
  const liees = new Set<string>();
  api.root.findAll((noeud) => {
    for (const id of variablesLiees(noeud)) liees.add(id);
    return false;
  });
  return liees;
}

/** Retire une variable créée que rien n'emploie. */
async function defaireUneCreation(api: ApiDeStructure, ligne: Extract<LigneDeStructure, { sorte: 'creation' }>, journalCourant: () => boolean, lecture: LectureDesUsages): Promise<SortDeLaLigne> {
  if (!lecture.courante) {
    let styles: Awaited<ReturnType<typeof lireLesStyles>>;
    try {
      await api.loadAllPagesAsync();
      styles = await lireLesStyles(api);
    } catch { return 'usage-illisible'; }
    if (!journalCourant()) return 'objet-change';
    lecture.courante = await lireLesVariables(api, styles);
  }
  const usages = lecture.courante;
  if (!journalCourant() || !documentEnUcmComplet(api.root)) return 'objet-change';
  const variable = usages.variables.get(ligne.variable);
  if (!variable) return 'retablie';
  if (variable.remote || variable.name !== ligne.nom || variable.variableCollectionId !== ligne.collection) return 'objet-change';
  if (ligne.valeurs && !gardeSesValeurs(variable, ligne.valeurs)) return 'objet-change';
  if ([...usages.visees].some(([id, visees]) => id !== variable.id && visees.has(variable.id))) return 'usage-ajoute';
  if (usages.styles.has(variable.id)) return 'usage-ajoute';
  try { usages.liees ??= lireLesVariablesDesLayers(api); } catch { return 'usage-illisible'; }
  if (usages.liees.has(variable.id)) return 'usage-ajoute';
  variable.remove();
  usages.variables.delete(ligne.variable);
  usages.visees.delete(ligne.variable);
  return 'defaite';
}

/** Remet dans le champ du style la variable liée avant ; une autre variable, un style ou une variable disparus laissent la ligne au journal. */
async function defaireUneLiaisonDeStyle(api: ApiDeStructure, ligne: Extract<LigneDeStructure, { sorte: 'liaison-de-style' }>, journalCourant: () => boolean): Promise<SortDeLaLigne> {
  const style = api.getStyleByIdAsync ? await api.getStyleByIdAsync(ligne.variable) : null;
  const avant = ligne.avant === null ? null : await api.variables.getVariableByIdAsync(ligne.avant).catch(() => null);
  if (!journalCourant() || !style || style.removed === true || (ligne.avant !== null && !avant)) return 'objet-change';
  const police = await chargerLaPoliceDuStyle(api, style, ligne.champ, ligne.valeurAvant);
  if (!journalCourant() || Boolean(style.removed) || !memePolice(style.fontName, police)) return 'objet-change';
  const lue = liaisonDuChampDeStyle(style, ligne.champ, ligne.indice);
  if (lue === ligne.avant && (ligne.avant !== null || memeValeurDeStyle(valeurDuStyle(style, ligne.champ), ligne.valeurAvant))) return 'retablie';
  if (lue !== ligne.apres) return 'objet-change';
  lierLeChampDeStyle(api, style, ligne.champ, ligne.indice, avant);
  if (ligne.avant === null && ligne.valeurAvant !== undefined) ecrireLaValeurDuStyle(style, ligne.champ, ligne.valeurAvant);
  return 'defaite';
}

async function defaireLaLigne(api: ApiDeStructure, ligne: Exclude<LigneDeStructure, { sorte: 'nom' }>, journalCourant: () => boolean, lecture: LectureDesUsages): Promise<SortDeLaLigne> {
  if (ligne.sorte === 'creation') {
    lecture.locales = null;
    return defaireUneCreation(api, ligne, journalCourant, lecture);
  }
  lecture.courante = null;
  if (ligne.sorte === 'valeur-de-style') {
    const style = await api.getStyleByIdAsync?.(ligne.variable);
    const avant = ligne.avant === null ? null : await api.variables.getVariableByIdAsync(ligne.avant).catch(() => null);
    if (!journalCourant() || !style || style.removed || (ligne.avant !== null && !avant)) return 'objet-change';
    const police = await chargerLaPoliceDuStyle(api, style, ligne.champ, ligne.valeurAvant);
    if (!journalCourant() || Boolean(style.removed) || !memePolice(style.fontName, police)) return 'objet-change';
    const liee = liaisonDuChampDeStyle(style, ligne.champ, undefined);
    if (liee === ligne.avant && (liee !== null || memeValeurDeStyle(valeurDuStyle(style, ligne.champ), ligne.valeurAvant))) return 'retablie';
    if (liee !== null || !memeValeurDeStyle(valeurDuStyle(style, ligne.champ), ligne.apres)) return 'objet-change';
    if (avant) lierLeChampDeStyle(api, style, ligne.champ, undefined, avant);
    else if (ligne.valeurAvant !== undefined) ecrireLaValeurDuStyle(style, ligne.champ, ligne.valeurAvant);
    return 'defaite';
  }
  if (ligne.sorte === 'liaison-de-style') return defaireUneLiaisonDeStyle(api, ligne, journalCourant);
  const noeud = ligne.sorte === 'lien-de-layer' ? await api.getNodeByIdAsync?.(ligne.variable) : undefined;
  if (!journalCourant()) return 'objet-change';
  const locales = lecture.locales ??= await api.variables.getLocalVariablesAsync();
  if (!journalCourant() || (!estUneLigneDAliasDeMode(ligne) && !documentEnUcmComplet(api.root))) return 'objet-change';
  const variable = locales.find((candidate) => candidate.id === ligne.variable);
  if (ligne.sorte === 'lien-de-layer') {
    const avant = locales.find((candidate) => candidate.id === ligne.avant);
    if (!noeud || !avant) return 'objet-change';
    if (emplacementsLies(noeud, ligne.avant).includes(ligne.emplacement)) return 'retablie';
    if (!emplacementsLies(noeud, ligne.apres).includes(ligne.emplacement)) return 'objet-change';
    relier(api, noeud, ligne.emplacement, avant);
    return 'defaite';
  }
  if (ligne.sorte === 'marque') {
    if (!variable || variable.remote || !variable.getSharedPluginData || !variable.setSharedPluginData) return 'objet-change';
    if (variable.getSharedPluginData(ESPACE_ARCHITECT, CLE_A_RETIRER) === (ligne.avant ?? '')) return 'retablie';
    variable.setSharedPluginData(ESPACE_ARCHITECT, CLE_A_RETIRER, ligne.avant ?? '');
    return 'defaite';
  }
  if (!variable || variable.remote) return 'objet-change';
  if (ligne.sorte === 'scopes') {
    if (memeEnsemble(variable.scopes, ligne.avant)) return 'retablie';
    if (!memeEnsemble(variable.scopes, ligne.apres)) return 'objet-change';
    variable.scopes = [...ligne.avant];
    return 'defaite';
  }
  if (ligne.sorte === 'valeur-saisie') {
    const lue = variable.valuesByMode[ligne.mode];
    if (memeValeurSaisie(lue, ligne.avant)) return 'retablie';
    if (aliasExact(lue) !== ligne.apres) return 'objet-change';
    variable.setValueForMode(ligne.mode, ligne.avant);
    return 'defaite';
  }
  if (ligne.sorte === 'valeur-de-mode') {
    const lue = variable.valuesByMode[ligne.mode];
    if (ligne.texte === true) {
      if (lue === ligne.avant) return 'retablie';
      if (lue !== ligne.apres) return 'objet-change';
      variable.setValueForMode(ligne.mode, ligne.avant);
      return 'defaite';
    }
    if (porte(lue, ligne.avant, ligne.opacite)) return 'retablie';
    if (lue !== ligne.apres) return 'objet-change';
    variable.setValueForMode(ligne.mode, valeurDAvant(ligne.avant, ligne.opacite));
    return 'defaite';
  }
  if (ligne.sorte === 'opacite-de-mode') {
    const lue = lireUneCouleurComposee(variable.valuesByMode[ligne.mode]);
    const visee = lue !== null && typeof lue.opacite === 'object' ? lue.opacite.alias : null;
    if (visee === ligne.avant) return 'retablie';
    if (lue === null || visee !== ligne.apres) return 'objet-change';
    variable.setValueForMode(ligne.mode, { color: lue.couleur, opacity: { type: 'VARIABLE_ALIAS', id: ligne.avant } });
    return 'defaite';
  }
  if (!(ligne.mode in variable.valuesByMode)) return ligne.avant === null ? 'retablie' : 'objet-change';
  const lue = variable.valuesByMode[ligne.mode];
  if (porte(lue, ligne.avant, ligne.opacite)) return 'retablie';
  // Après l'écriture, la valeur est composée à la même opacité (correction, fusion) ou un alias simple (remplacement par une préparation).
  if (!porte(lue, ligne.apres, ligne.opacite) && aliasExact(lue) !== ligne.apres) return 'objet-change';
  // Figma ne permet pas d'effacer la valeur d'un mode local ; le journal conserve le lien et son absence initiale.
  if (ligne.avant === null) return 'erreur';
  variable.setValueForMode(ligne.mode, valeurDAvant(ligne.avant, ligne.opacite));
  return 'defaite';
}

/**
 * Défait le dernier lot du journal de structure, dans l'ordre inverse de son écriture. Une ligne dont l'objet a changé depuis, ou
 * dont la variable créée a gagné un usage, est sautée et reste au journal ; une ligne déjà rétablie en part. Le journal n'est
 * effacé que quand toutes ses lignes sont réglées. Un journal illisible n'est pas touché.
 */
export function annulerLeDernierLotDeStructure(options: OptionsDeStructure = {}): Promise<ResultatDeLAnnulationDeStructure> {
  return pendantUneEcriture(() => defaireLeDernierLot(options));
}

async function defaireLeDernierLot(options: OptionsDeStructure): Promise<ResultatDeLAnnulationDeStructure> {
  const api = options.api ?? apiDeFigma();
  const stockage = options.stockage ?? creerPortDeRegles(figma);
  const reference = stockage.lire(CLE_JOURNAL_DE_STRUCTURE);
  const journalCourant = (): boolean => estLeJournalDeStructureCourant(stockage, reference);
  const journal = lireLeJournalDeStructure(stockage);
  if (!journal) return { journal: stockage.lire(CLE_JOURNAL_DE_STRUCTURE) ? 'illisible' : 'absent', defaites: 0, sautees: [], restantes: 0, limiteDesUsages: false };

  const sautees: LigneDAnnulationSautee[] = [];
  const restantes: LigneDeStructure[] = [];
  let defaites = 0;
  const lecture: LectureDesUsages = { courante: null, locales: null };
  const noms = journal.lignes.filter((ligne): ligne is Extract<LigneDeStructure, { sorte: 'nom' }> => ligne.sorte === 'nom');
  if (noms.length) {
    try {
      const locales = await api.variables.getLocalVariablesAsync();
      const collections = await api.variables.getLocalVariableCollectionsAsync();
      const admises = noms.filter(ligne => journalCourant() && (documentEnUcmComplet(api.root) || dossierAdmis(api, ligne.regle)));
      const demandes = admises.flatMap(ligne => {
        const variable = trouverLaVariable(locales, ligne.variable);
        return variable ? [{ variable, ancienNom: ligne.apres, nouveauNom: ligne.nom }] : [];
      });
      const renommes = renommerLesVariablesLocales(demandes, locales, collections, api);
      for (const ligne of noms) {
        const variable = trouverLaVariable(locales, ligne.variable);
        if (renommes.has(ligne.variable)) defaites++;
        else if (!admises.includes(ligne) || variable?.name !== ligne.nom) {
          sautees.push({ variable: ligne.variable, sorte: 'nom', motif: admises.includes(ligne) && reglesFuturesDuStockage(stockage).length > 0 ? 'regles-futures' : 'objet-change' });
          restantes.push(ligne);
        }
      }
    } catch {
      for (const ligne of noms) { sautees.push({ variable: ligne.variable, sorte: 'nom', motif: 'erreur' }); restantes.push(ligne); }
    }
  }
  for (const ligne of [...journal.lignes].reverse()) {
    if (ligne.sorte === 'nom') continue;
    let sort: SortDeLaLigne;
    try { sort = await defaireLaLigne(api, ligne, journalCourant, lecture); } catch { sort = 'erreur'; }
    if (sort === 'defaite') defaites += 1;
    else if (sort !== 'retablie') {
      sautees.push({ variable: ligne.sorte === 'lien-de-layer' && ligne.nom !== '' ? ligne.nom : ligne.variable, sorte: ligne.sorte, motif: sort });
      restantes.unshift(ligne);
    }
  }
  if (restantes.length === 0) {
    nettoyerLeJournalDeStructure(stockage, new Set(), reference);
  } else if (restantes.length !== journal.lignes.length) {
    const lot = rangerLeJournalDeStructure(stockage, { heure: journal.heure, lignes: restantes }, (options.lot ?? identifiantDeLot)(), reference);
    if (lot) nettoyerLeJournalDeStructure(stockage, lot.cles);
  }
  if (defaites > 0) {
    try {
      api.commitUndo();
    } catch {
      // Les écritures sont faites : un point d'annulation refusé ne les retire pas.
    }
  }
  return { journal: 'lu', defaites, sautees, restantes: restantes.length, limiteDesUsages: journal.lignes.some((ligne) => ligne.sorte === 'creation') };
}

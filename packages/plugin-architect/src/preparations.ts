/**
 * Les préparations de tokens : leur forme, le texte qu'on échange, leur rangement dans `figma.clientStorage` et les liaisons
 * qu'elles proposent au retour dans le fichier des composants. Rien ici ne touche au document.
 *
 * Le texte échangé est un JSON `{ format: 'ucm-preparation', version: 1, id, source, creeLe, variables, regles }`. Il se valide
 * dans cet ordre : le format, la version (une version supérieure est refusée comme `future`), puis chaque champ. Un champ de plus
 * que ceux de la forme est ignoré ; `indice` est facultatif dans un layer, et le texte ne le porte que s'il existe.
 *
 * Le rangement est une liste sous `CLE_DES_PREPARATIONS`, relue et réécrite entière. Les mutations d'un même port passent
 * dans une file ; entre plusieurs instances du plugin, le dernier écrit l'emporte.
 * Une préparation se retrouve par son `id`. Les états des variables (`etats`) sont ceux du dernier essai de création : ils ne
 * font pas partie du texte échangé, et le fichier des tokens reste la seule vérité d'une reprise.
 */
import { couleurAGarder, couleurARelire, couvertureDesEmplacements, emplacementsDuReleve, sorteDeLEmplacement, type CouvertureDesEmplacements, type Correction, type EmplacementDuReleve, type PreparationDesTokens, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { CIBLES_DES_COLLECTIONS, CIBLES_DES_COULEURS_DE_COMPOSANT, CLES_D_ARCHITECT, ESPACE_ARCHITECT, formeDuChemin, type Collection } from '@ucm-kit/core/referentiel';

import type { RegleRecue } from './messages/nomenclature';

/** La couche qui lie le plus de couches : celle du composant, destination d'une préparation. */
export const COUCHE_DES_COMPOSANTS: Collection = (Object.keys(CIBLES_DES_COLLECTIONS) as Collection[]).sort((a, b) => CIBLES_DES_COLLECTIONS[b].length - CIBLES_DES_COLLECTIONS[a].length)[0];
/** La couche que visent les couleurs d'un composant. */
export const COUCHE_DES_COULEURS: Collection = CIBLES_DES_COULEURS_DE_COMPOSANT[0];
/** La couche que visent les tailles d'un composant : la cible du composant qui n'est ni celle des couleurs ni la typographie. */
export const COUCHE_DES_TAILLES: Collection = CIBLES_DES_COLLECTIONS[COUCHE_DES_COMPOSANTS].find((couche) => couche !== COUCHE_DES_COULEURS && couche !== 'typography') ?? COUCHE_DES_COULEURS;

export const CLE_DES_PREPARATIONS = `${ESPACE_ARCHITECT}.${CLES_D_ARCHITECT.preparations}`;
export const FORMAT_DE_PREPARATION = 'ucm-preparation';
export const VERSION_DE_PREPARATION = 1;
/** Au-delà, le texte n'est pas lu : une préparation réelle tient très en dessous. */
export const LONGUEUR_MAXIMALE_DU_TEXTE = 2_000_000;

export interface SourceDePreparation {
  readonly fichier: string;
  readonly cleDuFichier: string | null;
  readonly jeu: { readonly cle: string; readonly nom: string };
}

export interface LayerPrepare {
  readonly id: string;
  readonly variant: string;
  readonly champ: string;
  readonly indice?: number;
  /** La clé de la variable que le layer lie déjà hors du composant (C80, C86) : la liaison au nouveau token la remplace. */
  readonly liee?: string;
  /**
   * Un emplacement d'instance (P31, 3.21) : l'identifiant du layer d'instance de l'hôte qui pose la pièce. `id` est alors le calque peint sous cette
   * instance, que `Appliquer` écrit dans l'instance, jamais dans le composant principal.
   */
  readonly instance?: string;
  /** La plage de texte que le lieu vise. */
  readonly plage?: { readonly debut: number; readonly fin: number };
  /** Le designer a déclaré la pièce neutre : la reconnaissance ne l'établissait pas, et le retour ne la reclasse pas. */
  readonly declaree?: true;
  /**
   * Un emplacement du maître local d'un wrapper (P31, 3.22) : la clé du wrapper (`cleDuMaitre`). `variant` est un variant du wrapper et `instance` l'instance qu'il pose.
   * Le retour ne le lit que si `PreparationRangee.maitres` déclare ce wrapper propre à l'hôte.
   */
  readonly maitre?: string;
}

/** Le designer a déclaré le wrapper `cle` propre à l'hôte `hote` (clé du jeu de variants de l'hôte) : sa réponse à « appartient-il seulement à ce composant ? ». */
export interface MaitreDeclare {
  readonly cle: string;
  readonly hote: string;
}

export interface VariablePreparee {
  /** Le chemin complet, `components/composant/…` : Figma écrit la variable sans sa collection (`composant/…`). */
  readonly nom: string;
  readonly type: 'COLOR' | 'FLOAT';
  /** Le chemin complet de la variable visée (`theme/…`, `layout/…`), par nom de mode de `components`. */
  readonly cibles: Readonly<Record<string, string>>;
  readonly layers: readonly LayerPrepare[];
}

export interface ReglePreparee {
  readonly ancien: string;
  readonly nouveau: string;
  readonly composant: string;
}

export type EtatDeVariable = 'a-creer' | 'existe-identique' | 'existe-divergente' | 'creee' | 'echec';
export const ETATS_DE_VARIABLE: readonly EtatDeVariable[] = ['a-creer', 'existe-identique', 'existe-divergente', 'creee', 'echec'];

export interface PreparationRangee {
  readonly id: string;
  readonly source: SourceDePreparation;
  readonly creeLe: string;
  readonly variables: readonly VariablePreparee[];
  readonly regles: readonly ReglePreparee[];
  /** Les wrappers que le designer a déclarés propres à l'hôte (P31, 3.22). Absent ou vide : aucun maître ne s'écrit. Seule source de la destination d'une écriture dans un maître. */
  readonly maitres?: readonly MaitreDeclare[];
  /** L'état de chaque variable, par nom, au dernier essai de création ; absent avant le premier. */
  readonly etats?: Readonly<Record<string, EtatDeVariable>>;
}

// L'identifiant

/** `prep-<horodatage>-<aléa>`, en base 36. */
export function identifiantDePreparation(maintenant: number = Date.now(), hasard: () => number = Math.random): string {
  return `prep-${maintenant.toString(36)}-${Math.floor(hasard() * 36 ** 6).toString(36).padStart(6, '0')}`;
}

// Le texte échangé

export type MotifDeTexteRefuse = 'illisible' | 'format' | 'future' | 'champ-faux' | 'rangement-impossible';

export type LectureDuTexte =
  | { readonly lue: true; readonly preparation: PreparationRangee }
  | { readonly lue: false; readonly motif: MotifDeTexteRefuse; readonly champ?: string };

type Objet = Readonly<Record<string, unknown>>;
const estObjet = (valeur: unknown): valeur is Objet => typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
const estTexte = (valeur: unknown): valeur is string => typeof valeur === 'string' && valeur !== '';

/** Le texte échangé d'une préparation : sans les états, dans l'ordre des champs de la forme. */
export function texteDeLaPreparation(preparation: PreparationRangee): string {
  const { id, source, creeLe, variables, regles, maitres } = preparation;
  return JSON.stringify({ format: FORMAT_DE_PREPARATION, version: VERSION_DE_PREPARATION, id, source, creeLe, variables, regles, ...(maitres && maitres.length > 0 ? { maitres } : {}) }, null, 2);
}

const faux = (champ: string): LectureDuTexte => ({ lue: false, motif: 'champ-faux', champ });

function lireLesLayers(brut: unknown, champ: string): LayerPrepare[] | string {
  if (!Array.isArray(brut)) return champ;
  const layers: LayerPrepare[] = [];
  for (let rang = 0; rang < brut.length; rang++) {
    const layer: unknown = brut[rang];
    if (!estObjet(layer) || !estTexte(layer.id) || !estTexte(layer.variant) || !estTexte(layer.champ)) return `${champ}[${rang}]`;
    if (layer.indice !== undefined && !(Number.isInteger(layer.indice) && (layer.indice as number) >= 0)) return `${champ}[${rang}].indice`;
    if (layer.liee !== undefined && !estTexte(layer.liee)) return `${champ}[${rang}].liee`;
    if (layer.instance !== undefined && !estTexte(layer.instance)) return `${champ}[${rang}].instance`;
    if (layer.declaree !== undefined && layer.declaree !== true) return `${champ}[${rang}].declaree`;
    if (layer.maitre !== undefined && !estTexte(layer.maitre)) return `${champ}[${rang}].maitre`;
    const plage = layer.plage;
    if (plage !== undefined && !(estObjet(plage) && Number.isInteger(plage.debut) && Number.isInteger(plage.fin) && (plage.debut as number) >= 0 && (plage.fin as number) > (plage.debut as number))) return `${champ}[${rang}].plage`;
    layers.push({
      id: layer.id, variant: layer.variant, champ: layer.champ, ...(layer.indice === undefined ? {} : { indice: layer.indice as number }), ...(layer.liee === undefined ? {} : { liee: layer.liee as string }),
      ...(layer.instance === undefined ? {} : { instance: layer.instance as string }),
      ...(plage === undefined ? {} : { plage: { debut: (plage as { debut: number }).debut, fin: (plage as { fin: number }).fin } }),
      ...(layer.declaree === undefined ? {} : { declaree: true as const }),
      ...(layer.maitre === undefined ? {} : { maitre: layer.maitre as string }),
    });
  }
  return layers;
}

function lireLesVariables(brut: unknown): VariablePreparee[] | string {
  if (!Array.isArray(brut)) return 'variables';
  const vues = new Set<string>();
  const variables: VariablePreparee[] = [];
  for (let rang = 0; rang < brut.length; rang++) {
    const champ = `variables[${rang}]`;
    const variable: unknown = brut[rang];
    if (!estObjet(variable)) return champ;
    if (!estTexte(variable.nom) || !variable.nom.startsWith('components/') || variable.nom.endsWith('/') || vues.has(variable.nom)) return `${champ}.nom`;
    if (variable.type !== 'COLOR' && variable.type !== 'FLOAT') return `${champ}.type`;
    if (!estObjet(variable.cibles)) return `${champ}.cibles`;
    const modes = Object.entries(variable.cibles);
    if (modes.length === 0 || modes.some(([mode, cible]) => mode === '' || !estTexte(cible))) return `${champ}.cibles`;
    const layers = lireLesLayers(variable.layers, `${champ}.layers`);
    if (typeof layers === 'string') return layers;
    vues.add(variable.nom);
    variables.push({ nom: variable.nom, type: variable.type, cibles: Object.fromEntries(modes) as Record<string, string>, layers });
  }
  return variables;
}

function lireLesRegles(brut: unknown): ReglePreparee[] | string {
  if (!Array.isArray(brut)) return 'regles';
  const regles: ReglePreparee[] = [];
  for (let rang = 0; rang < brut.length; rang++) {
    const regle: unknown = brut[rang];
    if (!estObjet(regle) || !estTexte(regle.ancien) || !estTexte(regle.nouveau) || !estTexte(regle.composant)) return `regles[${rang}]`;
    regles.push({ ancien: regle.ancien, nouveau: regle.nouveau, composant: regle.composant });
  }
  return regles;
}

function lireLesMaitres(brut: unknown): MaitreDeclare[] | string {
  if (brut === undefined) return [];
  if (!Array.isArray(brut)) return 'maitres';
  const maitres: MaitreDeclare[] = [];
  for (let rang = 0; rang < brut.length; rang++) {
    const maitre: unknown = brut[rang];
    if (!estObjet(maitre) || !estTexte(maitre.cle) || !estTexte(maitre.hote)) return `maitres[${rang}]`;
    maitres.push({ cle: maitre.cle, hote: maitre.hote });
  }
  return maitres;
}

/** Lit le texte échangé : une préparation, ou le motif du refus et, pour un champ faux, son chemin. */
export function lireLeTexte(texte: string): LectureDuTexte {
  if (typeof texte !== 'string' || texte.length > LONGUEUR_MAXIMALE_DU_TEXTE) return { lue: false, motif: 'illisible' };
  let brut: unknown;
  try { brut = JSON.parse(texte); } catch { return { lue: false, motif: 'illisible' }; }
  if (!estObjet(brut) || brut.format !== FORMAT_DE_PREPARATION) return { lue: false, motif: 'format' };
  if (!Number.isInteger(brut.version) || (brut.version as number) < 1) return faux('version');
  if ((brut.version as number) > VERSION_DE_PREPARATION) return { lue: false, motif: 'future' };
  if (!estTexte(brut.id)) return faux('id');
  const { source } = brut;
  if (!estObjet(source)) return faux('source');
  if (typeof source.fichier !== 'string') return faux('source.fichier');
  if (source.cleDuFichier !== null && !estTexte(source.cleDuFichier)) return faux('source.cleDuFichier');
  if (!estObjet(source.jeu) || !estTexte(source.jeu.cle)) return faux('source.jeu.cle');
  if (!estTexte(source.jeu.nom)) return faux('source.jeu.nom');
  if (!estTexte(brut.creeLe) || Number.isNaN(Date.parse(brut.creeLe))) return faux('creeLe');
  const variables = lireLesVariables(brut.variables);
  if (typeof variables === 'string') return faux(variables);
  const regles = lireLesRegles(brut.regles);
  if (typeof regles === 'string') return faux(regles);
  const maitres = lireLesMaitres(brut.maitres);
  if (typeof maitres === 'string') return faux(maitres);
  return {
    lue: true,
    preparation: {
      id: brut.id, creeLe: brut.creeLe, variables, regles, ...(maitres.length > 0 ? { maitres } : {}),
      source: { fichier: source.fichier, cleDuFichier: source.cleDuFichier as string | null, jeu: { cle: source.jeu.cle, nom: source.jeu.nom } },
    },
  };
}

// Du plan à la préparation

/**
 * Les variables d'un plan sans question restante, chacune avec la cible qu'elle vise dans chaque mode de `components`. Rend `null`
 * tant qu'une variable attend une réponse ou vise rien, et quand le plan est vide.
 */
export function preparationDuPlan(
  plan: PreparationDesTokens, contexte: { id: string; creeLe: string; source: SourceDePreparation; modes: readonly string[] },
): PreparationRangee | null {
  // Une collection en double dans le catalogue bloque le rangement, même sans question ouverte (P31, 3.31).
  if (plan.variables.length === 0 || plan.questions.length > 0 || (plan.collectionsEnDouble?.length ?? 0) > 0 || plan.variables.some((variable) => variable.vise === null || variable.attend.length > 0)) return null;
  const modes = contexte.modes.length > 0 ? contexte.modes : ['Mode 1'];
  const variables = plan.variables.map((variable): VariablePreparee => ({
    nom: variable.nom,
    type: variable.type,
    cibles: Object.fromEntries(modes.map((mode) => [mode, variable.vise!.nom])),
    layers: variable.concerne.map((lieu) => ({
      id: lieu.layer, variant: lieu.variant, champ: lieu.champ, ...(lieu.indice === undefined ? {} : { indice: lieu.indice }), ...(lieu.liee === undefined ? {} : { liee: lieu.liee }),
      ...(lieu.instance === undefined ? {} : { instance: lieu.instance }), ...(lieu.plage === undefined ? {} : { plage: lieu.plage }), ...(lieu.declaree === undefined ? {} : { declaree: true as const }),
      ...(lieu.maitre === undefined ? {} : { maitre: lieu.maitre }),
    })),
  }));
  // Une déclaration ne se garde que pour un wrapper que la préparation écrit, avec la clé de l'hôte qui l'a posée.
  const ecrits = new Set(variables.flatMap(({ layers }) => layers.flatMap(({ maitre }) => (maitre === undefined ? [] : [maitre]))));
  const maitres = (plan.maitres ?? []).filter(({ cle, verdict }) => verdict === 'propre' && ecrits.has(cle)).map(({ cle }): MaitreDeclare => ({ cle, hote: contexte.source.jeu.cle }));
  return { id: contexte.id, source: contexte.source, creeLe: contexte.creeLe, variables, regles: [], ...(maitres.length > 0 ? { maitres } : {}) };
}

// Le rangement

/** Ce que le rangement demande à `figma.clientStorage`. */
export interface PortDeStockage {
  getAsync(cle: string): Promise<unknown>;
  setAsync(cle: string, valeur: unknown): Promise<void>;
}

function lireUneEntreeRangee(brut: unknown): PreparationRangee | null {
  if (!estObjet(brut)) return null;
  const { etats, ...texte } = brut;
  const lue = lireLeTexte(JSON.stringify({ format: FORMAT_DE_PREPARATION, version: VERSION_DE_PREPARATION, ...texte }));
  if (!lue.lue) return null;
  if (!estObjet(etats)) return lue.preparation;
  const gardes = Object.entries(etats).filter(([nom, etat]) => lue.preparation.variables.some((variable) => variable.nom === nom) && ETATS_DE_VARIABLE.includes(etat as EtatDeVariable));
  return { ...lue.preparation, etats: Object.fromEntries(gardes) as Record<string, EtatDeVariable> };
}

/** Les préparations rangées, les plus récentes d'abord. Une entrée illisible est écartée ; un stockage qui lève rend une liste vide. */
export async function lireLesPreparations(stockage: PortDeStockage): Promise<PreparationRangee[]> {
  return preparationsLues(await lireLesEntrees(stockage) ?? []);
}

/** Une entrée telle qu'elle est rangée, et sa lecture ; `lue` est nul pour une entrée illisible ou d'une version plus récente. */
interface EntreeRangee {
  readonly brut: unknown;
  readonly lue: PreparationRangee | null;
}

/**
 * Les entrées rangées, `null` quand le stockage lève ou ne tient pas une liste : une réécriture ne part jamais d'une lecture en échec.
 * Une réécriture remet chaque `brut` qu'elle ne change pas, sinon elle effacerait l'entrée d'une version plus récente.
 */
async function lireLesEntrees(stockage: PortDeStockage): Promise<EntreeRangee[] | null> {
  let brut: unknown;
  try { brut = await stockage.getAsync(CLE_DES_PREPARATIONS); } catch { return null; }
  if (brut === undefined || brut === null) return [];
  return Array.isArray(brut) ? brut.map((entree: unknown) => ({ brut: entree, lue: lireUneEntreeRangee(entree) })) : null;
}

/** Les préparations lisibles, sans doublon d'`id`, les plus récentes d'abord. */
function preparationsLues(entrees: readonly EntreeRangee[]): PreparationRangee[] {
  const vues = new Set<string>();
  const liste: PreparationRangee[] = [];
  for (const { lue: preparation } of entrees) {
    if (preparation && !vues.has(preparation.id)) { vues.add(preparation.id); liste.push(preparation); }
  }
  return liste.sort((a, b) => Date.parse(b.creeLe) - Date.parse(a.creeLe));
}

const mutations = new WeakMap<PortDeStockage, Promise<boolean>>();

function mettreEnFile(stockage: PortDeStockage, mutation: () => Promise<boolean>): Promise<boolean> {
  const precedente = mutations.get(stockage) ?? Promise.resolve(true);
  const suivante = precedente.then(mutation, mutation);
  mutations.set(stockage, suivante);
  return suivante;
}

async function ecrireLaListe(stockage: PortDeStockage, liste: readonly unknown[]): Promise<boolean> {
  try {
    await stockage.setAsync(CLE_DES_PREPARATIONS, liste.map((entree) => (estObjet(entree) ? { ...entree } : entree)));
    return true;
  } catch {
    return false;
  }
}

/** Réécrit la liste entière après les mutations en cours. `false` quand le stockage refuse. */
export function ecrireLesPreparations(stockage: PortDeStockage, liste: readonly PreparationRangee[]): Promise<boolean> {
  return mettreEnFile(stockage, () => ecrireLaListe(stockage, liste));
}

/** Range une préparation : celle de même `id` est remplacée, les autres restent. `false` sans rien écrire quand la liste ne se lit pas. */
export function rangerUnePreparation(stockage: PortDeStockage, preparation: PreparationRangee): Promise<boolean> {
  return mettreEnFile(stockage, async () => {
    const entrees = await lireLesEntrees(stockage);
    if (entrees === null) return false;
    return ecrireLaListe(stockage, [preparation, ...entrees.filter(({ lue }) => lue?.id !== preparation.id).map(({ brut }) => brut)]);
  });
}

/** Range les états seulement si la préparation relue est encore celle de la création. */
export function rangerLesEtatsDePreparation(stockage: PortDeStockage, avant: PreparationRangee, etats: PreparationRangee['etats']): Promise<boolean> {
  return mettreEnFile(stockage, async () => {
    const entrees = await lireLesEntrees(stockage) ?? [];
    const courante = preparationsLues(entrees).find((preparation) => preparation.id === avant.id);
    if (!courante || JSON.stringify(courante) !== JSON.stringify(avant)) return false;
    return ecrireLaListe(stockage, entrees.map(({ brut, lue }) => lue?.id === avant.id ? { ...(brut as object), etats } : brut));
  });
}

/** Retire la préparation `id` ; `false` quand elle n'est pas rangée ou que le stockage refuse. */
export function retirerUnePreparation(stockage: PortDeStockage, id: string): Promise<boolean> {
  return mettreEnFile(stockage, async () => {
    const entrees = await lireLesEntrees(stockage) ?? [];
    if (!entrees.some(({ lue }) => lue?.id === id)) return false;
    return ecrireLaListe(stockage, entrees.filter(({ lue }) => lue?.id !== id).map(({ brut }) => brut));
  });
}

export async function trouverUnePreparation(stockage: PortDeStockage, id: string): Promise<PreparationRangee | null> {
  return (await lireLesPreparations(stockage)).find((preparation) => preparation.id === id) ?? null;
}

// Le retour au composant

export interface LiaisonEnAttente {
  readonly variable: string;
  readonly layer: string;
  /** Le nom du layer dans le relevé : la lecture du composant ne porte que les layers du variant affiché. */
  readonly nomDuLayer: string;
  readonly variant: string;
  readonly champ: string;
  /** Présent quand plusieurs variables publiées portent ce chemin (à la casse près, ou dans deux collections) : aucune n'est liée, le designer garde la bonne dans Figma. */
  readonly ambigue?: true;
  /** Avec `ambigue` : les clés de toutes les variables candidates, rangées par clé. */
  readonly cles?: readonly string[];
}

export interface LiaisonsDeLaPreparation {
  /** Les liaisons que la library publiée permet déjà, une par peinture, plage ou valeur à lier. */
  readonly corrections: Correction[];
  /** Les liaisons dont la variable n'est pas dans la library, ou y a deux candidates (`ambigue`) : leur ligne n'a pas de case. */
  readonly enAttente: LiaisonEnAttente[];
  /** Les entrées dont le layer ou le variant a disparu du composant, ou dont le champ est déjà lié. */
  readonly ecartees: number;
  /** Ce que la lecture a couvert des emplacements (P31, 3.24) : les instances non lues restent inconnues, jamais comptées comme reliées. */
  readonly couverture: CouvertureDesEmplacements;
}

const REGLE_DE_LIAISON = 'La variable a été préparée pour ce layer.';
const REGLE_D_EMPLACEMENT = 'La variable a été préparée pour ce calque de l’instance : elle se pose dans l’instance, le composant principal ne change pas.';

const memePlage = (a: { debut: number; fin: number } | undefined, b: { debut: number; fin: number } | undefined): boolean => a?.debut === b?.debut && a?.fin === b?.fin;

/**
 * L'emplacement d'instance que le lieu désigne, relu dans l'index du relevé : même variant, même occurrence, même calque, même champ, même indice, même plage.
 * Le lieu ne vaut que si l'emplacement s'écrit encore comme à la préparation : axes lus, peinture lue, sorte neutre (ou déclarée neutre par le designer),
 * et liaison que le lieu cite (`liee`) ou absente. Un lieu de maître (`lieu.maitre`) ne vaut que pour un emplacement du même wrapper, que l'index ne porte que déclaré propre à l'hôte.
 */
function emplacementDuLieu(index: readonly EmplacementDuReleve[], variant: string, lieu: LayerPrepare): EmplacementDuReleve | null {
  const trouve = index.find((candidat) => candidat.variant.id === variant && candidat.occurrence.id === lieu.instance && candidat.calque.id === lieu.id
    && candidat.champ === lieu.champ && candidat.indice === (lieu.indice ?? 0) && memePlage(candidat.plage, lieu.plage) && candidat.maitre?.cle === lieu.maitre);
  if (!trouve || trouve.axesIllisibles || trouve.etat === 'inconnue' || trouve.calque.id === trouve.occurrence.id) return null;
  const sorte = sorteDeLEmplacement(trouve);
  if (sorte !== 'neutre' && !(sorte === 'indeterminee' && lieu.declaree === true)) return null;
  const { liaison } = trouve.emplacement.posee;
  if (liaison === null ? lieu.liee !== undefined : liaison.illisible === true || liaison.variable.cle !== lieu.liee) return null;
  return trouve;
}

/**
 * Les liaisons du retour dans le fichier des composants. `publiees` donne les clés des variables de `components` que la library
 * publiée porte, par chemin réel ; la variable se cherche par la forme de son chemin, quelle que soit la casse écrite, et la correction
 * garde sa clé et son chemin réel (`apres.cle`, `apres.nom`), pas le chemin que la préparation a écrit.
 * Deux clés pour une forme : aucune liaison, une entrée `ambigue` qui les nomme. Un champ déjà lié n'est pas proposé de nouveau.
 */
export function liaisonsDeLaPreparation(preparation: PreparationRangee, releve: ReleveDeComposant, publiees: ReadonlyMap<string, readonly string[]>): LiaisonsDeLaPreparation {
  const corrections: Correction[] = [];
  const enAttente: LiaisonEnAttente[] = [];
  let ecartees = 0;
  // La préparation écrit ses chemins sous leur forme reconnue (`components/text-field/…`) ; la library garde la casse du designer.
  const parForme = new Map<string, Map<string, string>>();
  for (const [chemin, cles] of publiees) {
    const forme = formeDuChemin(chemin);
    const memes = parForme.get(forme) ?? new Map<string, string>();
    for (const cle of cles) memes.set(cle, chemin);
    parForme.set(forme, memes);
  }
  // L'index ne lit le maître d'un wrapper que déclaré propre à l'hôte de cette préparation : sans déclaration relue ici, ses lieux sont écartés (P31, 3.22).
  const hote = preparation.source.jeu.cle;
  const declares = new Set((preparation.maitres ?? []).filter((declaration) => declaration.hote === hote).map(({ cle }) => cle));
  const index = emplacementsDuReleve(releve, declares);
  /** Une préparation rangée avant la plage des lieux nomme deux fois le même texte. */
  const posees = new Set<string>();
  for (const variable of preparation.variables) {
    const candidates = parForme.get(formeDuChemin(variable.nom));
    // Deux clés pour une même forme : aucune n'est choisie, car la liaison pointerait peut-être la mauvaise variable.
    const ambigue = candidates !== undefined && candidates.size > 1;
    const [retenue] = candidates !== undefined && !ambigue ? [...candidates] : [];
    const cle = retenue?.[0];
    const nomReel = retenue?.[1] ?? variable.nom;
    const cles = ambigue && candidates ? [...candidates.keys()].sort() : undefined;
    for (const lieu of variable.layers) {
      if (lieu.instance !== undefined) {
        // Un emplacement d'instance : le calque peint n'est pas un layer du variant, l'index du relevé le porte avec sa destination.
        const emplacement = emplacementDuLieu(index, lieu.variant, lieu);
        if (!emplacement) { ecartees += 1; continue; }
        if (cle === undefined) {
          enAttente.push({ variable: variable.nom, layer: lieu.id, nomDuLayer: emplacement.occurrence.nom, variant: lieu.variant, champ: lieu.champ, ...(cles ? { ambigue: true as const, cles } : {}) });
          continue;
        }
        const { destination } = emplacement;
        const { liaison } = emplacement.emplacement.posee;
        const suite = `${destination.champ}:${destination.indice}${destination.plage ? `:${destination.plage.debut}-${destination.plage.fin}` : ''}`;
        const avant = liaison ? liaison.variable.nom : null;
        corrections.push({
          id: `preparation:${preparation.id}:${destination.layer}:${suite}`, sorte: 'liaison',
          cible: { layer: destination.layer, champ: destination.champ, indice: destination.indice, ...(destination.plage ? { plage: destination.plage } : {}), ...(liaison ? { variable: liaison.variable.cle } : {}) },
          avant, apres: { cle, nom: nomReel },
          aRelire: {
            ...(liaison ? {} : couleurAGarder(emplacement.emplacement.posee.peinture)), axes: emplacement.variant.valeurs, regle: REGLE_D_EMPLACEMENT, avant, proprietaire: emplacement.variant.id, occurrence: emplacement.occurrence.id,
            ...(emplacement.maitre ? { maitre: { preparation: preparation.id, cle: emplacement.maitre.cle, hote } } : {}),
          },
        });
        continue;
      }
      const variant = releve.variants.find((candidat) => candidat.id === lieu.variant);
      const layer = variant?.layers.find((candidat) => candidat.id === lieu.id);
      if (!variant || !layer) { ecartees += 1; continue; }
      const cibles: Correction['cible'][] = [];
      let avant: string | null = null;
      if (lieu.liee !== undefined) {
        // Une taille que le layer lie déjà hors du composant (C80, C86) : la liaison au token préparé remplace celle-là. Déjà remplacée, elle n'est plus proposée.
        const liaison = layer.liaisons.find((candidate) => !candidate.plage && candidate.champ === lieu.champ && candidate.variable.cle === lieu.liee);
        if (liaison) {
          cibles.push({ layer: liaison.surcharge?.id ?? layer.id, champ: lieu.champ, variable: liaison.variable.cle });
          avant = liaison.variable.nom;
        }
      } else if (lieu.champ === 'fills' || lieu.champ === 'strokes') {
        const aLier = (peinture: { champ: string; indice: number; type: string; visible: boolean }): boolean =>
          peinture.champ === lieu.champ && peinture.visible && peinture.type === 'SOLID' && (lieu.indice === undefined || peinture.indice === lieu.indice);
        if (layer.type === 'TEXT' && lieu.champ === 'fills') {
          const plages = layer.texte?.plages ?? [];
          // La plage du lieu désigne la peinture à lier. Un texte retouché depuis n'a plus cette plage : toutes ses plages restent candidates.
          const visees = lieu.plage === undefined ? [] : plages.filter((plage) => memePlage(plage, lieu.plage));
          for (const plage of visees.length > 0 ? visees : plages) {
            for (const peinture of plage.peintures.filter(aLier)) {
              if (!plage.liaisons.some((liaison) => liaison.champ === 'fills' && (liaison.indice ?? 0) === peinture.indice)) {
                cibles.push({ layer: layer.id, champ: 'fills', indice: peinture.indice, plage: { debut: plage.debut, fin: plage.fin } });
              }
            }
          }
        } else {
          for (const peinture of layer.peintures.filter(aLier)) {
            if (!layer.liaisons.some((liaison) => !liaison.plage && liaison.champ === peinture.champ && (liaison.indice ?? 0) === peinture.indice)) {
              cibles.push({ layer: layer.id, champ: peinture.champ, indice: peinture.indice });
            }
          }
        }
      } else if (layer.valeursEnDur.some((dure) => dure.champ === lieu.champ) && !layer.liaisons.some((liaison) => liaison.champ === lieu.champ)) {
        cibles.push({ layer: layer.id, champ: lieu.champ });
      }
      if (cibles.length === 0) { ecartees += 1; continue; }
      for (const cible of cibles) {
        if (cle === undefined) {
          enAttente.push({ variable: variable.nom, layer: layer.id, nomDuLayer: layer.nom, variant: variant.id, champ: lieu.champ, ...(cles ? { ambigue: true as const, cles } : {}) });
          continue;
        }
        const suite = `${cible.champ}${cible.indice === undefined ? '' : `:${cible.indice}`}${cible.plage ? `:${cible.plage.debut}-${cible.plage.fin}` : ''}`;
        const id = `preparation:${preparation.id}:${layer.id}:${suite}`;
        if (posees.has(id)) continue;
        posees.add(id);
        corrections.push({
          id, sorte: 'liaison', cible, avant, apres: { cle, nom: nomReel },
          aRelire: { ...(avant === null ? couleurARelire(layer, cible.champ ?? '', cible.indice, cible.plage) : {}), axes: variant.valeurs, regle: REGLE_DE_LIAISON, avant },
        });
      }
    }
  }
  return { corrections, enAttente, ecartees, couverture: couvertureDesEmplacements(releve, declares) };
}

// Les règles reçues

/**
 * Les règles d'une préparation, avec le nom réel qui les illustre : une variable de la préparation qui porte le terme voulu
 * (`nouveau`) comme segment, et le même nom avec le terme retiré (`ancien`). Sans telle variable, un nom de couleur du composant en tient lieu.
 */
export function reglesRecuesDeLaPreparation(preparation: PreparationRangee): RegleRecue[] {
  return preparation.regles.filter((regle) => regle.ancien !== regle.nouveau).map((regle) => {
    const nom = preparation.variables.find((variable) => variable.nom.split('/').includes(regle.nouveau))?.nom
      ?? `components/${regle.composant}/color/${regle.nouveau}/background`;
    return { ...regle, exemple: { ancien: nom.split('/').map((segment) => (segment === regle.nouveau ? regle.ancien : segment)).join('/'), nouveau: nom } };
  });
}

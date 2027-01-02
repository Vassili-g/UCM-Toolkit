/**
 * Écrit les corrections de sorte `liaison` : lier un champ, une peinture ou une
 * plage de texte d'un layer à une variable, et pose le point d'annulation d'un
 * lot. Écrit aussi celles de sorte `delier` (C93) : retirer la liaison d'une
 * épaisseur de contour ou d'un rayon qui ne dessine rien (`ecrireLesLiaisonsSansEffet`).
 *
 * Hors UCM, seules les sortes que `ecrireLeLot` admet s'écrivent ; les autres sautent `non-ucm`. Chaque correction relit ce que
 * l'analyse avait lu : le layer existe (`objet-change`), les valeurs de son
 * variant sont celles de `aRelire.axes` (`objet-change`), la liaison du champ
 * porte le nom de `aRelire.avant` et, quand la correction donne `cible.variable`, la clé de cette variable (`fait-faux` : une autre variable
 * de même nom, liée depuis l'analyse, ou une clé qui ne se lit pas, n'est pas celle que l'analyse a lue), un champ numérique garde la
 * valeur de `aRelire.valeur` quand elle est donnée (`fait-faux`), une peinture sans liaison garde la couleur de `aRelire.couleur` (`fait-faux`), la peinture
 * de l'indice existe (`objet-change`) et est unie (`fait-faux`), la variable
 * cible se trouve (`cible-introuvable`). Une écriture de Figma qui lève saute la correction
 * (`erreur`) ; les autres s'écrivent. Une correction d'emplacement d'instance (P31, 3.21) relit aussi `aRelire.occurrence` et `aRelire.proprietaire`
 * (`objet-change`) : le calque doit toujours descendre de l'instance de l'occurrence, que porte le variant de l'hôte. Le composant principal de la pièce n'en descend pas, donc
 * il ne s'écrit jamais ; l'identifiant du calque (`I<instance>;<calque>`) désigne le calque de l'instance, et Figma y enregistre une surcharge. Une correction `delier` relit en plus le dessin du layer (`champSansEffetDuLayerVivant`) après sa dernière
 * attente : un layer qui dessine désormais avec le champ garde sa liaison (`objet-change`).
 *
 * Une correction dans le maître d'un wrapper (P31, 3.22, `aRelire.maitre`) relit en plus la déclaration dans la préparation rangée (`figma.clientStorage`) : la préparation existe
 * encore, elle déclare ce wrapper propre à cet hôte, et la clé de l'hôte est celle qu'elle porte (`objet-change`). Le composant du wrapper doit être local : `remote` vaut faux sur le
 * variant qui porte le calque, et n'est pas vrai sur son jeu (`maitre-distant`) ; une valeur qui manque saute aussi. Sans déclaration relue, rien ne s'écrit dans le maître.
 *
 * Une copie de library se lit par son identifiant. Une clé publiée se cherche parmi les variables locales, puis
 * s'importe par `importVariableByKeyAsync`, une fois par clé et par lot.
 *
 * `ecrireLesLiaisons` ne pose aucun point d'annulation ; `ecrireLeLot` en pose un
 * seul, après les liaisons et les règles, pour qu'un Ctrl+Z défasse le lot. Il en pose un aussi quand une écriture interrompue a pu laisser
 * une mutation (`peutAvoirEcrit`), et aucun quand l'interruption établit qu'il ne reste rien.
 *
 * Une liaison relit le layer, puis attend la variable cible (recherche locale ou import), puis relit le layer une dernière fois sans rien
 * attendre avant d'écrire : un remplissage ajouté ou une liaison posée par le designer pendant l'import ne s'efface pas.
 * L'objet de la variable liée reste disponible pour relire son nom et sa clé après l'import.
 */
import { ecrireLesExpositions } from './expositions';
import { champSansEffetDuLayerVivant, type Correction, type DessinVivant } from '@ucm-kit/core/controles';
import { lireLesReglesDUsage } from './configuration';
import { documentEnUcmComplet } from '@ucm-kit/core/referentiel';
import type { Annonce } from 'ucm-plugin-socle/src/composant/annonce';
import type { ModeleDeRegles } from 'ucm-plugin-socle/src/composant/template/modele';
import { cleDeBibliotheque } from 'ucm-plugin-socle/src/identifiantsDeLibrary';

import { trouverUnePreparation, type PortDeStockage, type PreparationRangee } from '../preparations';
import { ecrireLesNomsDeCalques, type ApiDeNomsDeCalques } from './noms-de-calques';
import { ecrireLesTextesModifiables, type ApiDeTextesModifiables } from './textes-modifiables';
import { deplacerLesMotsDesValeursRenommees, ecrireLesMotsDeVariantes, type ApiDeMotsDeVariantes } from './mots-de-variantes';
import { ecrireLesNomsDeValeurs, type ApiDeNomsDeValeurs } from './noms-de-valeurs';
import { ecrireLesRegles } from './regles';
import type { BlocDeReglesEcrit, PortDEcritureDesRegles, ReglesSautees, ResultatDEcritureDesRegles } from './regles';

/** `sous-instance` et `maitre-distant` : un nom de calque ne s'écrit ni sous une instance ni dans un maître de library (`noms-de-calques.ts`). */
export type MotifDeLiaisonSaute = 'objet-change' | 'fait-faux' | 'cible-introuvable' | 'erreur' | 'non-ucm' | 'sous-instance' | 'maitre-distant' | 'propriete-existante';

export interface LiaisonSautee { readonly id: string; readonly motif: MotifDeLiaisonSaute }

export interface ResultatDEcritureDesLiaisons {
  /** Les identifiants des corrections écrites. */
  readonly ecrites: string[];
  readonly sautees: LiaisonSautee[];
}

/** Un layer tel que l'écriture le lit et l'écrit. Les champs numériques se lisent par leur nom. */
export interface LayerEcrivable {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly parent: LayerEcrivable | null;
  readonly removed?: boolean;
  /** `remote` d'un composant ou d'un jeu de variants : vrai pour un composant de library. */
  readonly remote?: boolean;
  readonly boundVariables?: unknown;
  fills?: unknown;
  strokes?: unknown;
  setBoundVariable?(champ: string, variable: unknown): void;
  getStyledTextSegments?(champs: string[]): ReadonlyArray<{ start: number; end: number; fills?: unknown }>;
  setRangeFills?(debut: number, fin: number, peintures: unknown[]): void;
}

/** Ce que l'écriture demande à Figma : les doubles des tests le remplacent. */
export interface ApiDeLiaisons {
  readonly root: { getSharedPluginData(espace: string, cle: string): string };
  /** Le rangement des préparations : une correction dans un maître y relit sa déclaration. Absent : aucune déclaration ne se relit, et ces corrections sautent. */
  readonly clientStorage?: PortDeStockage;
  getNodeByIdAsync(id: string): Promise<LayerEcrivable | null>;
  readonly variables: {
    getVariableByIdAsync(id: string): Promise<{ readonly id?: string; readonly name: string; readonly key?: string } | null>;
    getLocalVariablesAsync(): Promise<ReadonlyArray<{ readonly id?: string; readonly key: string }>>;
    importVariableByKeyAsync(cle: string): Promise<object>;
    setBoundVariableForPaint(peinture: unknown, champ: 'color', variable: object): unknown;
  };
  commitUndo(): void;
}

const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> => typeof valeur === 'object' && valeur !== null;
const apiDeFigma = (): ApiDeLiaisons => figma as unknown as ApiDeLiaisons;

/** Les valeurs du variant qui porte le layer : `variantProperties`, sinon son nom `Propriété=Valeur, …`. `null` hors de tout variant. */
function valeursDuVariant(layer: LayerEcrivable): Record<string, string> | null {
  for (let courant: LayerEcrivable | null = layer; courant; courant = courant.parent) {
    if (courant.type !== 'COMPONENT' || courant.parent?.type !== 'COMPONENT_SET') continue;
    const propres = (courant as unknown as { variantProperties?: unknown }).variantProperties;
    if (estUnObjet(propres)) return Object.fromEntries(Object.entries(propres).map(([nom, valeur]) => [nom, String(valeur)]));
    return Object.fromEntries(courant.name.split(',').flatMap((morceau) => {
      const coupe = morceau.indexOf('=');
      return coupe < 0 ? [] : [[morceau.slice(0, coupe).trim(), morceau.slice(coupe + 1).trim()]];
    }));
  }
  return null;
}

/**
 * Un emplacement d'instance s'écrit seulement sous l'occurrence que l'analyse a lue, dans le variant qu'elle a lu : celui de l'hôte, ou celui du wrapper que
 * `aRelire.maitre` désigne. Sans garde dans la correction, le calque n'est pas un emplacement d'instance et rien n'est vérifié ici. Un maître de wrapper doit de plus
 * être un composant local, que Figma dit par `remote` : un composant de library, ou dont la lecture ne le dit pas, ne s'écrit pas.
 */
function motifDEmplacement(layer: LayerEcrivable, correction: Correction): MotifDeLiaisonSaute | null {
  const { occurrence, proprietaire, maitre } = correction.aRelire;
  if (occurrence === undefined && proprietaire === undefined && maitre === undefined) return null;
  let sousLOccurrence = false;
  let variant: LayerEcrivable | null = null;
  const vus = new Set<LayerEcrivable>();
  for (let courant = layer.parent; courant && !vus.has(courant); courant = courant.parent) {
    vus.add(courant);
    if (courant.type === 'INSTANCE' && courant.id === occurrence) sousLOccurrence = true;
    if (courant.type === 'COMPONENT') { variant = courant; break; }
  }
  if (!((occurrence === undefined || sousLOccurrence) && (proprietaire === undefined || variant?.id === proprietaire))) return 'objet-change';
  if (maitre === undefined) return null;
  return variant?.remote === false && variant.parent?.remote !== true ? null : 'maitre-distant';
}

/** La déclaration que la correction cite, relue dans la préparation rangée : la préparation existe, déclare ce wrapper propre à cet hôte, et vient de cet hôte. */
async function declarationRelue(api: ApiDeLiaisons, correction: Correction, lues: Map<string, Promise<PreparationRangee | null>>): Promise<boolean> {
  const { maitre } = correction.aRelire;
  if (maitre === undefined) return true;
  const { clientStorage } = api;
  if (!clientStorage) return false;
  if (!lues.has(maitre.preparation)) lues.set(maitre.preparation, trouverUnePreparation(clientStorage, maitre.preparation).catch(() => null));
  const preparation = await lues.get(maitre.preparation)!;
  return preparation !== null && preparation.source.jeu.cle === maitre.hote
    && (preparation.maitres ?? []).some((declaration) => declaration.cle === maitre.cle && declaration.hote === maitre.hote);
}

function axesEgaux(axes: Readonly<Record<string, string>>, valeurs: Record<string, string> | null): boolean {
  if (valeurs === null) return Object.keys(axes).length === 0;
  const cles = Object.keys(axes);
  return cles.length === Object.keys(valeurs).length && cles.every((cle) => valeurs[cle] === axes[cle]);
}

type VariableLiee = { readonly id?: string; readonly name: string; readonly key?: string };

/** L'objet vivant de la variable que lie `alias` ; `null` sans liaison, `undefined` quand la variable liée ne se lit pas. */
async function variableLiee(api: ApiDeLiaisons, alias: unknown): Promise<VariableLiee | null | undefined> {
  if (!estUnObjet(alias) || alias.type !== 'VARIABLE_ALIAS' || typeof alias.id !== 'string') return null;
  try {
    const lue = await api.variables.getVariableByIdAsync(alias.id);
    return lue ?? undefined;
  } catch {
    return undefined;
  }
}

/** Une autre variable de même nom, ou une clé illisible, ne remplace pas celle que l'analyse a lue. */
function liaisonConforme(liee: VariableLiee | null | undefined, correction: Correction): boolean {
  return (liee === null ? null : liee?.name) === correction.aRelire.avant
    && (correction.cible.variable === undefined || !liee || liee.key === correction.cible.variable || liee.id === correction.cible.variable);
}

/** Ce qu'une correction cible, relu dans le document : une valeur numérique, une peinture ou une plage de texte. */
type Cible =
  | { readonly genre: 'nombre'; readonly champ: string; readonly valeur: number; readonly liaison: unknown }
  | { readonly genre: 'peinture'; readonly champ: 'fills' | 'strokes'; readonly indice: number; readonly peintures: unknown[]; readonly liaison: unknown }
  | { readonly genre: 'texte'; readonly debut: number; readonly fin: number; readonly indice: number; readonly peintures: unknown[]; readonly liaison: unknown };

type Lecture = { readonly cible: Cible } | { readonly saute: 'objet-change' | 'fait-faux' };

const liaisonDeLaPeinture = (peinture: unknown): unknown => (estUnObjet(peinture) && estUnObjet(peinture.boundVariables) ? peinture.boundVariables.color : undefined);

type CouleurLue = { readonly r: number; readonly g: number; readonly b: number };

const couleurDeLaPeinture = (cible: Cible): CouleurLue | null => {
  const peinture = cible.genre === 'nombre' ? null : cible.peintures[cible.indice];
  return estUnObjet(peinture) && estUnObjet(peinture.color) ? peinture.color as unknown as CouleurLue : null;
};

/** Faux quand une peinture sans liaison ne porte plus la couleur `attendue` : le token retenu pour elle changerait un autre rendu. */
function couleurConforme(cible: Cible, attendue: CouleurLue | null | undefined): boolean {
  const lue = couleurDeLaPeinture(cible);
  if (!attendue || !lue || identifiantDeLaLiaison(cible.liaison) !== null) return true;
  return (['r', 'g', 'b'] as const).every((canal) => Math.abs(lue[canal] - attendue[canal]) < 1e-4);
}

function lireLaCible(layer: LayerEcrivable, cible: Correction['cible']): Lecture {
  const champ = cible.champ ?? '';
  if (cible.plage) {
    if (layer.type !== 'TEXT' || !layer.getStyledTextSegments) return { saute: 'objet-change' };
    const { debut, fin } = cible.plage;
    const segment = layer.getStyledTextSegments(['fills']).find((lu) => lu.start === debut && lu.end === fin);
    if (!segment) return { saute: 'objet-change' };
    const indice = cible.indice ?? 0;
    if (champ !== 'fills' || !Array.isArray(segment.fills)) return { saute: 'fait-faux' };
    const peinture = segment.fills[indice];
    if (peinture === undefined) return { saute: 'objet-change' };
    if (!estUnObjet(peinture) || peinture.type !== 'SOLID') return { saute: 'fait-faux' };
    return { cible: { genre: 'texte', debut, fin, indice, peintures: [...segment.fills], liaison: liaisonDeLaPeinture(peinture) } };
  }
  if (champ === 'fills' || champ === 'strokes') {
    const liste = layer[champ];
    if (cible.indice === undefined || !Array.isArray(liste)) return { saute: 'fait-faux' };
    const peinture = liste[cible.indice];
    if (peinture === undefined) return { saute: 'objet-change' };
    if (!estUnObjet(peinture) || peinture.type !== 'SOLID') return { saute: 'fait-faux' };
    return { cible: { genre: 'peinture', champ, indice: cible.indice, peintures: [...liste], liaison: liaisonDeLaPeinture(peinture) } };
  }
  const valeur = (layer as unknown as Record<string, unknown>)[champ];
  if (typeof valeur !== 'number') return { saute: 'fait-faux' };
  return { cible: { genre: 'nombre', champ, valeur, liaison: estUnObjet(layer.boundVariables) ? layer.boundVariables[champ] : undefined } };
}

/** Le layer et la cible relus, ou le motif de l'écart entre la correction et le document. */
async function relire(
  api: ApiDeLiaisons, correction: Correction, declarations: Map<string, Promise<PreparationRangee | null>> = new Map(),
): Promise<{ layer: LayerEcrivable; cible: Cible; liee: VariableLiee | null | undefined } | MotifDeLiaisonSaute> {
  const identifiant = correction.cible.layer;
  const layer = identifiant ? await api.getNodeByIdAsync(identifiant).catch(() => null) : null;
  if (!layer || layer.removed) return 'objet-change';
  const { axes } = correction.aRelire;
  if (axes && !axesEgaux(axes, valeursDuVariant(layer))) return 'objet-change';
  if (!await declarationRelue(api, correction, declarations)) return 'objet-change';
  const emplacement = motifDEmplacement(layer, correction);
  if (emplacement !== null) return emplacement;
  const lue = lireLaCible(layer, correction.cible);
  if ('saute' in lue) return lue.saute;
  // La valeur que l'analyse a lue a changé : lier un token choisi pour elle changerait un autre rendu.
  if (lue.cible.genre === 'nombre' && correction.aRelire.valeur !== undefined && lue.cible.valeur !== correction.aRelire.valeur) return 'fait-faux';
  if (!couleurConforme(lue.cible, correction.aRelire.couleur)) return 'fait-faux';
  const liee = await variableLiee(api, lue.cible.liaison);
  if (!liaisonConforme(liee, correction)) return 'fait-faux';
  return { layer, cible: lue.cible, liee };
}

/**
 * Le point d'annulation que l'orchestrateur du lot pose quand des écritures de structure n'ont pas été fermées par `ecrireLeLot`.
 * Un refus de Figma ne retire pas les écritures déjà faites.
 */
export function poserLePointDAnnulation(api: Pick<ApiDeLiaisons, 'commitUndo'> = apiDeFigma()): void {
  try {
    api.commitUndo();
  } catch {
    // Les écritures sont faites : un point d'annulation refusé ne les retire pas.
  }
}

/** L'identifiant de la variable qu'une liaison lit, `null` sans liaison. */
const identifiantDeLaLiaison = (alias: unknown): string | null => (estUnObjet(alias) && alias.type === 'VARIABLE_ALIAS' && typeof alias.id === 'string' ? alias.id : null);

/**
 * Relit de façon synchrone ce que `relire` a validé : le layer existe, son variant et sa cible sont ceux que `relire` a vus, et la liaison
 * du champ est encore celle dont `relire` a contrôlé le nom et la clé. Relit ces deux champs sur la variable conservée.
 * Rend la cible fraîche, avec le tableau de peintures actuel, ou le motif du saut.
 */
function relireSansAttendre(api: ApiDeLiaisons, layer: LayerEcrivable, correction: Correction, lue: Cible, liee: VariableLiee | null | undefined): Cible | MotifDeLiaisonSaute {
  if (layer.removed) return 'objet-change';
  const { axes } = correction.aRelire;
  if (axes && !axesEgaux(axes, valeursDuVariant(layer))) return 'objet-change';
  const emplacement = motifDEmplacement(layer, correction);
  if (emplacement !== null) return emplacement;
  const fraiche = lireLaCible(layer, correction.cible);
  if ('saute' in fraiche) return fraiche.saute;
  if (fraiche.cible.genre === 'nombre' && correction.aRelire.valeur !== undefined && fraiche.cible.valeur !== correction.aRelire.valeur) return 'fait-faux';
  if (identifiantDeLaLiaison(fraiche.cible.liaison) !== identifiantDeLaLiaison(lue.liaison)) return 'fait-faux';
  if (!couleurConforme(fraiche.cible, correction.aRelire.couleur ?? couleurDeLaPeinture(lue))) return 'fait-faux';
  if (!liaisonConforme(liee, correction)) return 'fait-faux';
  return fraiche.cible;
}

/**
 * Applique les corrections de sorte `liaison`, une à la fois, sans point
 * d'annulation. Les autres sortes sont ignorées. Aucune garde de déclaration : une liaison s'écrit aussi hors structure UCM
 * (P46), où la correction vient d'une analyse qui ne garde que les constats de la structure libre.
 */
export async function ecrireLesLiaisons(corrections: readonly Correction[], api: ApiDeLiaisons = apiDeFigma()): Promise<ResultatDEcritureDesLiaisons> {
  const ecrites: string[] = [];
  const sautees: LiaisonSautee[] = [];
  const aEcrire = corrections.filter((correction) => correction.sorte === 'liaison');
  if (aEcrire.length === 0) return { ecrites, sautees };

  let locales: ReturnType<ApiDeLiaisons['variables']['getLocalVariablesAsync']> | null = null;
  const cibles = new Map<string, Promise<object | null>>();
  const declarations = new Map<string, Promise<PreparationRangee | null>>();
  const chercher = async (cle: string): Promise<object | null> => {
    try {
      if (cleDeBibliotheque(cle) !== null) return await api.variables.getVariableByIdAsync(cle);
      locales ??= api.variables.getLocalVariablesAsync();
      const locale = (await locales).find((variable) => variable.key === cle || variable.id === cle);
      return locale ?? (await api.variables.importVariableByKeyAsync(cle));
    } catch {
      return null;
    }
  };

  for (const correction of aEcrire) {
    const saute = (motif: MotifDeLiaisonSaute): void => { sautees.push({ id: correction.id, motif }); };
    try {
      const relu = await relire(api, correction, declarations);
      if (typeof relu === 'string') { saute(relu); continue; }
      const cle = correction.apres.cle;
      if (!cle) { saute('cible-introuvable'); continue; }
      if (!cibles.has(cle)) cibles.set(cle, chercher(cle));
      const variable = await cibles.get(cle);
      if (!variable) { saute('cible-introuvable'); continue; }
      // L'import et la lecture de la variable liée ont attendu Figma : le designer a pu changer le layer. La dernière relecture se fait
      // sans attente, et c'est elle, non la première, qui fournit le tableau de peintures à réécrire.
      const derniere = relireSansAttendre(api, relu.layer, correction, relu.cible, relu.liee);
      if (typeof derniere === 'string') { saute(derniere); continue; }
      ecrire(api, relu.layer, derniere, variable);
      ecrites.push(correction.id);
    } catch {
      saute('erreur');
    }
  }
  return { ecrites, sautees };
}

function ecrire(api: ApiDeLiaisons, layer: LayerEcrivable, cible: Cible, variable: object): void {
  if (cible.genre === 'nombre') {
    if (!layer.setBoundVariable) throw new Error('Ce layer ne se lie pas à une variable.');
    layer.setBoundVariable(cible.champ, variable);
    return;
  }
  const copie = [...cible.peintures];
  copie[cible.indice] = api.variables.setBoundVariableForPaint(cible.peintures[cible.indice], 'color', variable);
  if (cible.genre === 'texte') {
    if (!layer.setRangeFills) throw new Error('Ce layer ne lie pas une plage de texte.');
    layer.setRangeFills(cible.debut, cible.fin, copie);
  } else if (cible.champ === 'fills') {
    layer.fills = copie;
  } else {
    layer.strokes = copie;
  }
}

/** Les champs numériques que `delier` écrit : le layer porte une valeur, et la liaison retirée la laisse telle quelle. */
const estUnNombre = (valeur: unknown): valeur is number => typeof valeur === 'number';

/**
 * Applique les corrections de sorte `delier` (C93), une à la fois : la variable encore liée au champ doit être celle de `cible.variable`
 * (sinon `objet-change`), la liaison se retire, puis la valeur de `apres.valeur` s'écrit quand la correction en porte une (un rayon revient
 * à 0). Une épaisseur garde la valeur que la variable lui donnait. Sans point d'annulation.
 */
export async function ecrireLesLiaisonsSansEffet(corrections: readonly Correction[], api: ApiDeLiaisons = apiDeFigma()): Promise<ResultatDEcritureDesLiaisons> {
  const ecrites: string[] = [];
  const sautees: LiaisonSautee[] = [];
  const aEcrire = corrections.filter((correction) => correction.sorte === 'delier');
  if (aEcrire.length === 0) return { ecrites, sautees };
  for (const correction of aEcrire) {
    const saute = (motif: MotifDeLiaisonSaute): void => { sautees.push({ id: correction.id, motif }); };
    try {
      const { layer: identifiant, champ, variable } = correction.cible;
      const layer = identifiant ? await api.getNodeByIdAsync(identifiant).catch(() => null) : null;
      if (!layer || layer.removed || !champ || !variable) { saute('objet-change'); continue; }
      const { axes } = correction.aRelire;
      if (axes && !axesEgaux(axes, valeursDuVariant(layer))) { saute('objet-change'); continue; }
      const lue = (layer as unknown as Record<string, unknown>)[champ];
      if (!estUnNombre(lue) || !layer.setBoundVariable) { saute('fait-faux'); continue; }
      const alias = estUnObjet(layer.boundVariables) ? layer.boundVariables[champ] : undefined;
      const liee = estUnObjet(alias) && alias.type === 'VARIABLE_ALIAS' && typeof alias.id === 'string' ? await api.variables.getVariableByIdAsync(alias.id).catch(() => null) : null;
      // La variable encore liée n'est pas celle que l'analyse a lue : un autre rendu dépend de ce champ.
      if (liee?.key !== variable) { saute('objet-change'); continue; }
      // La lecture de la variable liée a attendu Figma : le designer a pu rendre le dessin visible, ou changer la liaison. La dernière relecture
      // et les écritures se suivent sans attente. Un layer que le dessin ne dit plus « sans effet » garde sa liaison et son rayon (D-T2-2).
      if (layer.removed || (axes && !axesEgaux(axes, valeursDuVariant(layer)))) { saute('objet-change'); continue; }
      const aliasFrais = estUnObjet(layer.boundVariables) ? layer.boundVariables[champ] : undefined;
      if (identifiantDeLaLiaison(aliasFrais) !== identifiantDeLaLiaison(alias) || !estUnNombre((layer as unknown as Record<string, unknown>)[champ])) { saute('objet-change'); continue; }
      if (!champSansEffetDuLayerVivant(layer as unknown as DessinVivant, champ)) { saute('objet-change'); continue; }
      layer.setBoundVariable(champ, null);
      if (correction.apres.valeur !== undefined) (layer as unknown as Record<string, unknown>)[champ] = correction.apres.valeur;
      ecrites.push(correction.id);
    } catch {
      saute('erreur');
    }
  }
  return { ecrites, sautees };
}

/** Le résultat d'un lot : liaisons et règles ensemble. */
export interface ResultatDUnLot {
  readonly ecrites: string[];
  readonly sautees: ReadonlyArray<LiaisonSautee | ReglesSautees>;
  /** Voir `ResultatDEcritureDesRegles.peutAvoirEcrit` : aucune correction n'est écrite, mais l'analyse affichée ne vaut plus. */
  readonly peutAvoirEcrit?: true;
  /** Le nombre de calques que les corrections `nom-de-calque` ont renommés ; absent hors de ces corrections. */
  readonly calques?: number;
  /** Les blocs de règles écrits ; absent quand aucun ne l'est. */
  readonly blocs?: readonly BlocDeReglesEcrit[];
}

/** Ce que le lot reçoit en plus des corrections : de quoi écrire les règles. */
export interface OptionsDuLot {
  readonly annoncer?: Annonce;
  readonly modeles?: ReadonlyMap<string, ModeleDeRegles>;
  readonly portDeRegles?: PortDEcritureDesRegles;
}

/**
 * Écrit les corrections de sorte `liaison`, `delier`, `regles`, `nom-de-valeur`, `mot-de-variante` puis `nom-de-calque`, et
 * pose un seul point d'annulation après toutes les écritures. Sans écriture,
 * aucun point. Les noms passent en dernier : une liaison relit les
 * valeurs du variant, que le renommage change.
 */
export async function ecrireLeLot(corrections: readonly Correction[], options: OptionsDuLot = {}, api: ApiDeLiaisons = apiDeFigma()): Promise<ResultatDUnLot> {
  // Hors UCM, Architect écrit les liaisons et leur retrait sans effet (P46), et le nom d'un calque, qui ne touche aucun token (recherche P37, section 6) : `ecrireLesNomsDeCalques`
  // ne lit pas la déclaration du fichier. La case du fichier autorise les règles ; les noms de valeur et les expositions restent refusés `non-ucm`.
  const horsUcm = !documentEnUcmComplet(api.root);
  const reglesPermises = !horsUcm || lireLesReglesDUsage(api);
  const visees = horsUcm ? corrections.filter((correction) => (!reglesPermises && correction.sorte === 'regles') || correction.sorte === 'nom-de-valeur' || correction.sorte === 'exposition-instance') : [];
  const liaisons = await ecrireLesLiaisons(corrections, api);
  const deliees = await ecrireLesLiaisonsSansEffet(corrections, api);
  const regles: ResultatDEcritureDesRegles = !reglesPermises ? { ecrites: [], sautees: [] } : await ecrireLesRegles(corrections, options.annoncer, options.modeles, options.portDeRegles);
  const noms = horsUcm ? { ecrites: [] as string[], sautees: [] as LiaisonSautee[], peutAvoirEcrit: undefined } : await ecrireLesNomsDeValeurs(corrections, api as unknown as ApiDeNomsDeValeurs);
  // Un mot de variante (C32, P55) range un choix du composant sans toucher à un token : il vaut dans les deux structures.
  const renommees = corrections.filter(({ id }) => noms.ecrites.includes(id));
  await deplacerLesMotsDesValeursRenommees(renommees, api as unknown as ApiDeMotsDeVariantes);
  const mots = await ecrireLesMotsDeVariantes(corrections, api as unknown as ApiDeMotsDeVariantes, renommees);
  const calques = await ecrireLesNomsDeCalques(corrections, api as unknown as ApiDeNomsDeCalques);
  const expositions = horsUcm ? { ecrites: [] as string[], sautees: [] as LiaisonSautee[], peutAvoirEcrit: undefined } : await ecrireLesExpositions(corrections, api);
  // Une propriété de texte (C104, P57) ne touche aucun token : elle vaut dans les deux structures. Elle passe après les noms, qu'elle relit.
  const textes = await ecrireLesTextesModifiables(corrections, api as unknown as ApiDeTextesModifiables);
  const ecrites = [...expositions.ecrites, ...liaisons.ecrites, ...deliees.ecrites, ...regles.ecrites, ...noms.ecrites, ...mots.ecrites, ...calques.ecrites, ...textes.ecrites];
  // Une création de règles interrompue qui a pu laisser un bloc, ou un renommage interrompu, ferme aussi son lot : sans point, le reste partagerait la frontière de l'écriture suivante.
  if (ecrites.length > 0 || expositions.peutAvoirEcrit || noms.peutAvoirEcrit || calques.peutAvoirEcrit || regles.peutAvoirEcrit || textes.peutAvoirEcrit) {
    try {
      api.commitUndo();
    } catch {
      // Les écritures sont faites : un point d'annulation refusé ne les retire pas.
    }
  }
  return {
    ecrites, sautees: [...visees.map(({ id }) => ({ id, motif: 'non-ucm' as const })), ...liaisons.sautees, ...deliees.sautees, ...regles.sautees, ...noms.sautees, ...mots.sautees, ...calques.sautees, ...expositions.sautees, ...textes.sautees],
    ...(regles.peutAvoirEcrit || noms.peutAvoirEcrit || calques.peutAvoirEcrit || expositions.peutAvoirEcrit || textes.peutAvoirEcrit ? { peutAvoirEcrit: true as const } : {}), ...(calques.calques > 0 ? { calques: calques.calques } : {}), ...(regles.blocs === undefined ? {} : { blocs: regles.blocs }),
  };
}

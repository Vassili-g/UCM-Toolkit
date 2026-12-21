/**
 * C95 relève les champs en dur des styles locaux. C96 propose de remplacer leurs liaisons périmées par l'unique variable locale de même nom lu.
 *
 * Le contrôle lit des styles déjà copiés hors de Figma (`StyleLocalLu`) et le catalogue du fichier. C95 rend un constat par style, qui
 * porte un champ par valeur en dur et, pour chaque champ, toutes les variables de même valeur avec leur collection et leurs modes. Un
 * style dont chaque champ est lié ne rend aucun C95. Une variable de même valeur n'est pas une proposition : C95 ne porte ni
 * correction ni question, et la liaison se fait dans Figma (décision 1.4, une valeur identique ne prouve pas qu'une variable convient).
 *
 * En structure libre, un style dont un champ n'a aucune variable de même valeur est « à vérifier » pour tout le constat ;
 * les champs qui ont des candidats gardent leur liste. Un style dont chaque champ a un candidat reste « à corriger ».
 *
 * Le référentiel (`architecture.ts`) définit les champs en dur, comme pour l'Exporter. Un flou de calque ou d'arrière-plan n'est pas une ombre.
 *
 * Un interligne ou un espacement des lettres en pourcentage garde son pourcentage ; `mesure` donne sa mesure en pixels
 * (taille × pourcentage), sur laquelle les variables se cherchent.
 *
 * Les candidats d'un champ se classent par scope : d'abord les variables dont le scope admet le champ, puis celles à tous les scopes
 * ou sans scope lu, puis les autres. Aucun nom n'est lu.
 *
 * Le mode d'une valeur vient de la variable, jamais du dossier du style : une variable est candidate pour chaque mode dont la valeur
 * égale celle du champ, et ses `modes` les nomment.
 */
import { poidsDeGraisse } from '../format/typography.js';
import { hexaDeFigma, PROFONDEUR_D_ALIAS } from '../emplois/couleur.js';
import { CHAMPS_DES_STYLES, champsEnDurDuStyle } from '../referentiel/architecture.js';
import { nomSansCasseNiFamille } from './ancienneLibrary.js';
import { cheminDeLaVariable, collectionParCle, variableDuCatalogue, variableParCle, type CatalogueDeReference, type VariableDuCatalogue } from './catalogue.js';
import { rangDeLaPorteeDeStyle } from './portees.js';
import { CHAMPS_DE_JEU, correctionDuJeu, jeuxDeStyles, valeurDuChamp, type ChoixDesJeux } from './jeuxDeStyles.js';
import { candidatDeLongueur, EGALITE_EN_PIXELS, modeDeLaCible } from './candidatsDeLongueur.js';
import type { Constat } from './constat.js';
import { memeCouleur } from './gardeDuDessin.js';

/** Une couleur de Figma en composantes de 0 à 1. */
export interface CouleurDeStyle { readonly r: number; readonly g: number; readonly b: number; readonly a?: number }

/** La variable que lie un champ de style. `null` : Figma n'a pas rendu la variable ou sa collection. */
export interface LiaisonDeStyle {
  readonly champ: string;
  readonly variable: {
    readonly id: string;
    readonly cle: string;
    readonly nom: string;
    readonly collection: string;
    readonly type: 'FLOAT' | 'STRING' | 'COLOR' | 'BOOLEAN';
    readonly distante: boolean;
  } | null;
}

/** Un style de texte tel que Figma le range. `liees` nomme les champs liés à une variable, avec les noms de `boundVariables`. */
export interface StyleDeTexteLu {
  readonly sorte: 'texte';
  readonly id: string;
  readonly nom: string;
  readonly famille?: string;
  /** Le nom du style de police (`Bold`, `Regular`). */
  readonly graisse?: string;
  readonly taille?: number;
  readonly interligne?: { readonly unite: 'PIXELS' | 'PERCENT' | 'AUTO'; readonly valeur?: number };
  readonly espacement?: { readonly unite: 'PIXELS' | 'PERCENT'; readonly valeur: number };
  readonly espacementDesParagraphes?: number;
  readonly retraitDesParagraphes?: number;
  readonly liees: readonly string[];
  readonly liaisons?: readonly LiaisonDeStyle[];
}

export interface EffetLu {
  /** `DROP_SHADOW`, `INNER_SHADOW`, `LAYER_BLUR` ou `BACKGROUND_BLUR`. */
  readonly type: string;
  readonly couleur?: CouleurDeStyle;
  readonly x?: number;
  readonly y?: number;
  readonly flou?: number;
  readonly etalement?: number;
  readonly liees: readonly string[];
  readonly liaisons?: readonly LiaisonDeStyle[];
}

/** Un style d'effet. */
export interface StyleDOmbreLu {
  readonly sorte: 'ombre';
  readonly id: string;
  readonly nom: string;
  readonly effets: readonly EffetLu[];
}

export type StyleLocalLu = StyleDeTexteLu | StyleDOmbreLu;

export type CleDeChampDeStyle =
  | 'famille' | 'graisse' | 'taille' | 'interligne' | 'espacement' | 'espacement-des-paragraphes' | 'retrait-des-paragraphes'
  | 'couleur' | 'decalage-x' | 'decalage-y' | 'flou' | 'etalement';

export type ValeurDeStyle =
  | { readonly nombre: number; readonly unite: 'px' | '%' }
  | { readonly couleur: string }
  | { readonly texte: string };

export interface CandidatDeStyle {
  /** La clé de la variable dans le catalogue. */
  readonly cle: string;
  /** Le nom de la variable dans sa collection, tel que Figma l'écrit. */
  readonly nom: string;
  readonly collection: string;
  /** Les modes dont la valeur égale celle du champ, dans l'ordre de la collection. Jamais déduits du dossier du style. */
  readonly modes: readonly { readonly id: string; readonly nom: string }[];
  /** La valeur de la variable dans ces modes. Une mesure en pixels pour un champ en pourcentage. */
  readonly valeur: ValeurDeStyle;
}

export interface ChampDeStyleEnDur {
  readonly cle: CleDeChampDeStyle;
  /** Le rang de l'ombre (à partir de 1) quand le style en porte plusieurs ; absent sinon. */
  readonly effet?: number;
  readonly valeur: ValeurDeStyle;
  /** La mesure en pixels d'un champ en pourcentage, quand elle sert à chercher des variables. */
  readonly mesure?: number;
  /** Les variables de même valeur, classées par scope puis dans l'ordre du catalogue ; vide quand aucune n'a la même valeur. */
  readonly candidats: readonly CandidatDeStyle[];
}

/** Un champ en dur avant la recherche des variables : ce qu'il faut chercher. */
interface ChampACherche {
  readonly cle: CleDeChampDeStyle;
  readonly effet?: number;
  readonly valeur: ValeurDeStyle;
  readonly recherche: Recherche;
}

type Recherche =
  | { readonly sorte: 'longueur'; readonly pixels: number }
  | { readonly sorte: 'couleur'; readonly couleur: CouleurDeStyle }
  | { readonly sorte: 'texte'; readonly texte: string }
  | { readonly sorte: 'graisse'; readonly nom: string };

const px = (nombre: number): ValeurDeStyle => ({ nombre, unite: 'px' });
const estNombre = (valeur: unknown): valeur is number => typeof valeur === 'number' && Number.isFinite(valeur);
export const memeLongueur = (a: number, b: number): boolean => Math.abs(a - b) <= EGALITE_EN_PIXELS + 1e-9;

/** La mesure en pixels d'une longueur de style : un pourcentage se mesure sur la taille du style, `NaN` quand elle manque. */
export const pixelsDeLaLongueur = (unite: 'PIXELS' | 'PERCENT', valeur: number, taille: number | undefined): number =>
  (unite === 'PIXELS' ? valeur : estNombre(taille) ? (taille * valeur) / 100 : Number.NaN);

/** Une valeur en pixels ou en pourcentage : le pourcentage garde sa valeur et cherche sur sa mesure en pixels. */
function champDeLongueur(cle: CleDeChampDeStyle, unite: 'PIXELS' | 'PERCENT', valeur: number, taille: number | undefined, effet?: number): ChampACherche | null {
  const rang = effet === undefined ? {} : { effet };
  return { cle, ...rang, valeur: unite === 'PIXELS' ? px(valeur) : { nombre: valeur, unite: '%' }, recherche: { sorte: 'longueur', pixels: pixelsDeLaLongueur(unite, valeur, taille) } };
}

function champsEnDurDuTexte(style: StyleDeTexteLu, champLie?: string): ChampACherche[] {
  const mesure = (valeur: StyleDeTexteLu['interligne'] | StyleDeTexteLu['espacement']) =>
    valeur && { unit: valeur.unite, value: valeur.valeur };
  const valeurs = {
    fontFamily: style.famille, fontStyle: style.graisse, fontSize: style.taille,
    lineHeight: mesure(style.interligne), letterSpacing: mesure(style.espacement),
    paragraphSpacing: style.espacementDesParagraphes, paragraphIndent: style.retraitDesParagraphes,
  };
  const champs: ChampACherche[] = [];
  const ordre = Object.keys(valeurs);
  const enDur = (champLie === undefined ? champsEnDurDuStyle('texte', valeurs, style.liees)
    : CHAMPS_DES_STYLES.texte.filter(definition => definition.liaisons.includes(champLie) && valeurs[definition.champ] !== undefined))
    .sort((a, b) => ordre.indexOf(a.champ) - ordre.indexOf(b.champ));
  for (const { champ } of enDur) {
    switch (champ) {
      case 'fontFamily':
        champs.push({ cle: 'famille', valeur: { texte: style.famille! }, recherche: { sorte: 'texte', texte: style.famille! } });
        break;
      case 'fontStyle':
        champs.push({ cle: 'graisse', valeur: { texte: style.graisse! }, recherche: { sorte: 'graisse', nom: style.graisse! } });
        break;
      case 'fontSize':
        champs.push({ cle: 'taille', valeur: px(style.taille!), recherche: { sorte: 'longueur', pixels: style.taille! } });
        break;
      case 'lineHeight':
      case 'letterSpacing': {
        const valeur = valeurs[champ]!;
        const longueur = valeur.unit === 'AUTO' ? null : champDeLongueur(champ === 'lineHeight' ? 'interligne' : 'espacement', valeur.unit, valeur.value!, style.taille);
        if (longueur) champs.push(longueur);
        break;
      }
      case 'paragraphSpacing':
      case 'paragraphIndent': {
        const valeur = valeurs[champ]!;
        champs.push({ cle: champ === 'paragraphSpacing' ? 'espacement-des-paragraphes' : 'retrait-des-paragraphes', valeur: px(valeur), recherche: { sorte: 'longueur', pixels: valeur } });
        break;
      }
    }
  }
  return champs;
}

const EST_UNE_OMBRE = (effet: EffetLu): boolean => effet.type === 'DROP_SHADOW' || effet.type === 'INNER_SHADOW';

function champsEnDurDeLOmbre(style: StyleDOmbreLu, champLie?: string): ChampACherche[] {
  const ombres = style.effets.filter(EST_UNE_OMBRE);
  const champs: ChampACherche[] = [];
  ombres.forEach((effet, rang) => {
    const numero = champLie !== undefined || ombres.length > 1 ? { effet: rang + 1 } : {};
    const valeurs = { color: effet.couleur, offsetX: effet.x, offsetY: effet.y, radius: effet.flou, spread: effet.etalement ?? 0 };
    const definitions = champLie === undefined ? champsEnDurDuStyle('ombre', valeurs, effet.liees)
      : CHAMPS_DES_STYLES.ombre.filter(definition => definition.liaisons.includes(champLie) && valeurs[definition.champ] !== undefined);
    for (const { champ } of definitions) {
      if (champ === 'color') {
        champs.push({ cle: 'couleur', ...numero, valeur: { couleur: hexaDeFigma(effet.couleur!, { alpha: true }) }, recherche: { sorte: 'couleur', couleur: effet.couleur! } });
      } else {
        const cle = ({ offsetX: 'decalage-x', offsetY: 'decalage-y', radius: 'flou', spread: 'etalement' } as const)[champ];
        const valeur = valeurs[champ]!;
        champs.push({ cle, ...numero, valeur: px(valeur), recherche: { sorte: 'longueur', pixels: valeur } });
      }
    }
  });
  return champs;
}

const champsEnDur = (style: StyleLocalLu): ChampACherche[] => (style.sorte === 'texte' ? champsEnDurDuTexte(style) : champsEnDurDeLOmbre(style));

/** Vrai quand au moins un champ du style est écrit en dur : sans lui, la recherche des variables n'a pas lieu. */
export const styleADesChampsEnDur = (style: StyleLocalLu): boolean => champsEnDur(style).length > 0;

const variableLocale = (variable: VariableDuCatalogue): boolean => variable.distante !== true;

const estLocaleDuCatalogue = (catalogue: CatalogueDeReference, liee: NonNullable<LiaisonDeStyle['variable']>): boolean =>
  catalogue.variables.some(variable => variableLocale(variable) && (variable.cle === liee.cle || variable.cle === liee.id));

/** Ce que la lecture des styles doit faire lire : une liaison illisible, distante, ou absente du catalogue donné. */
function liaisonALire(liaison: LiaisonDeStyle, catalogue: CatalogueDeReference | null): boolean {
  const liee = liaison.variable;
  return liee === null || liee.distante || (catalogue !== null && !estLocaleDuCatalogue(catalogue, liee));
}

/**
 * C96 juge une liaison illisible, une variable non distante absente du catalogue, ou une variable distante dont une collection locale porte
 * le nom lu. Un style lié à une library dont le fichier n'a aucune collection de ce nom est le montage normal d'un fichier consommateur :
 * rien ne se juge. Sans catalogue, seule la liaison illisible se juge.
 */
function liaisonAJuger(liaison: LiaisonDeStyle, catalogue: CatalogueDeReference | null, lireNom: (nom: string) => string): boolean {
  const liee = liaison.variable;
  if (liee === null) return true;
  if (catalogue === null || estLocaleDuCatalogue(catalogue, liee)) return false;
  if (!liee.distante) return true;
  const collection = lireNom(liee.collection);
  return catalogue.variables.some(variable => variableLocale(variable) && lireNom(collectionParCle(catalogue, variable.collection)?.nom ?? '') === collection);
}

function liaisonsDuStyle(style: StyleLocalLu): { liaison: LiaisonDeStyle; effet?: number }[] {
  return style.sorte === 'texte' ? (style.liaisons ?? []).map(liaison => ({ liaison }))
    : style.effets.flatMap((effet, indice) => EST_UNE_OMBRE(effet) ? (effet.liaisons ?? []).map(liaison => ({ liaison, effet: indice + 1 })) : []);
}

/** Vrai quand une liaison du style demande la lecture du catalogue pour C96 ; avec un catalogue, les liaisons locales connues sont écartées. */
export const styleADesLiaisonsAJuger = (style: StyleLocalLu, catalogue: CatalogueDeReference | null = null): boolean =>
  liaisonsDuStyle(style).some(({ liaison }) => liaisonALire(liaison, catalogue));

// ---------- Les variables de même valeur ----------

interface VariablesParType {
  readonly longueurs: readonly { variable: VariableDuCatalogue; parMode: Readonly<Record<string, number | undefined>> }[];
  readonly couleurs: readonly { variable: VariableDuCatalogue; parMode: Readonly<Record<string, CouleurDeStyle | undefined>> }[];
  readonly textes: readonly { variable: VariableDuCatalogue; parMode: Readonly<Record<string, string | undefined>> }[];
}

const indexParCatalogue = new WeakMap<CatalogueDeReference, { variables: readonly VariableDuCatalogue[]; nombre: number; index: VariablesParType }>();

/**
 * La valeur d'une variable dans chaque mode, alias suivis. Un alias se lit dans le mode de la collection visée qui lui répond
 * (`modeDeLaCible`), sinon la cible doit avoir la même valeur dans tous ses modes. Une valeur qui n'est pas du type attendu est
 * `undefined`. La résolution des longueurs, elle, est celle de `candidatDeLongueur`.
 */
export function valeursParMode<T>(
  catalogue: CatalogueDeReference, variable: VariableDuCatalogue, lire: (valeur: unknown, opacite: number) => T | undefined, egal: (a: T, b: T) => boolean,
  profondeur = 0, vus: ReadonlySet<string> = new Set(), appliquerOpacite: (valeur: T, opacite: number) => T = (valeur) => valeur,
): Record<string, T | undefined> {
  const resultat: Record<string, T | undefined> = {};
  if (profondeur > PROFONDEUR_D_ALIAS || vus.has(variable.cle)) return resultat;
  const suivis = new Set(vus).add(variable.cle);
  for (const [mode, entree] of Object.entries(variable.valeurs ?? {})) {
    const opacite = entree.opacite === undefined ? 1 : 'fraction' in entree.opacite ? entree.opacite.fraction : Number.NaN;
    if (Number.isNaN(opacite)) { resultat[mode] = undefined; continue; }
    if ('valeur' in entree) { resultat[mode] = lire(entree.valeur, opacite); continue; }
    const cible = variableDuCatalogue(catalogue, entree.alias);
    if (cible === undefined || cible === 'absente') { resultat[mode] = undefined; continue; }
    const valeursCibles = valeursParMode(catalogue, cible, lire, egal, profondeur + 1, suivis, appliquerOpacite);
    const nomDuMode = collectionParCle(catalogue, variable.collection)?.modes.find((candidat) => candidat.id === mode)?.nom ?? mode;
    const modeCible = modeDeLaCible(catalogue, cible, mode, nomDuMode);
    if (modeCible && modeCible.id in valeursCibles) { resultat[mode] = valeursCibles[modeCible.id] === undefined ? undefined : appliquerOpacite(valeursCibles[modeCible.id]!, opacite); continue; }
    const valeurs = Object.values(valeursCibles).map((valeur) => valeur === undefined ? undefined : appliquerOpacite(valeur, opacite));
    const premiere = valeurs[0];
    resultat[mode] = premiere !== undefined && valeurs.every((valeur) => valeur !== undefined && egal(valeur, premiere)) ? premiere : undefined;
  }
  return resultat;
}

export const lireUneCouleur = (valeur: unknown, opacite: number): CouleurDeStyle | undefined => {
  const c = valeur as Partial<CouleurDeStyle> | null;
  if (!c || typeof c !== 'object' || !estNombre(c.r) || !estNombre(c.g) || !estNombre(c.b)) return undefined;
  return { r: c.r, g: c.g, b: c.b, a: (estNombre(c.a) ? c.a : 1) * opacite };
};
const lireUnTexte = (valeur: unknown): string | undefined => (typeof valeur === 'string' ? valeur : undefined);

function variablesParType(catalogue: CatalogueDeReference): VariablesParType {
  const connu = indexParCatalogue.get(catalogue);
  if (connu && connu.variables === catalogue.variables && connu.nombre === catalogue.variables.length) return connu.index;
  const presentes = catalogue.variables.filter((variable) => variable.etat === 'presente' && variable.valeurs !== undefined);
  const index: VariablesParType = {
    longueurs: presentes.filter(({ type }) => type === 'FLOAT').map((variable) => ({ variable, parMode: candidatDeLongueur(catalogue, variable).parMode })),
    couleurs: presentes.filter(({ type }) => type === 'COLOR').map((variable) => ({ variable, parMode: valeursParMode(catalogue, variable, lireUneCouleur, memeCouleur) })),
    textes: presentes.filter(({ type }) => type === 'STRING').map((variable) => ({ variable, parMode: valeursParMode(catalogue, variable, lireUnTexte, (a, b) => a === b) })),
  };
  indexParCatalogue.set(catalogue, { variables: catalogue.variables, nombre: catalogue.variables.length, index });
  return index;
}

function candidat<T>(
  catalogue: CatalogueDeReference, variable: VariableDuCatalogue, parMode: Readonly<Record<string, T | undefined>>, egale: (valeur: T) => boolean, valeur: ValeurDeStyle,
): CandidatDeStyle | null {
  const collection = collectionParCle(catalogue, variable.collection);
  const identifiants = Object.entries(parMode).filter(([, lue]) => lue !== undefined && egale(lue)).map(([mode]) => mode);
  if (identifiants.length === 0) return null;
  const modes = collection?.modes.filter(({ id }) => identifiants.includes(id)) ?? identifiants.map((id) => ({ id, nom: id }));
  const nom = collection ? cheminDeLaVariable(variable.nom, collection).join('/') : variable.nom;
  return { cle: variable.cle, nom, collection: collection?.nom ?? variable.collection, modes, valeur };
}

function candidatsDuChamp(catalogue: CatalogueDeReference, champ: ChampACherche): CandidatDeStyle[] {
  const { recherche } = champ;
  const index = variablesParType(catalogue);
  const trouves: (CandidatDeStyle | null)[] = [];
  if (recherche.sorte === 'longueur') {
    if (Number.isNaN(recherche.pixels)) return [];
    for (const { variable, parMode } of index.longueurs) trouves.push(candidat(catalogue, variable, parMode, (lue) => memeLongueur(lue, recherche.pixels), px(recherche.pixels)));
  } else if (recherche.sorte === 'couleur') {
    for (const { variable, parMode } of index.couleurs) {
      trouves.push(candidat(catalogue, variable, parMode, (lue) => memeCouleur(lue, recherche.couleur), { couleur: hexaDeFigma(recherche.couleur, { alpha: true }) }));
    }
  } else if (recherche.sorte === 'texte') {
    for (const { variable, parMode } of index.textes) trouves.push(candidat(catalogue, variable, parMode, (lue) => lue === recherche.texte, { texte: recherche.texte }));
  } else {
    // Une graisse se lie à une chaîne (le nom du style de police) ou à un nombre (son poids) : les deux valent le même champ.
    const poids = poidsDeGraisse(recherche.nom);
    for (const { variable, parMode } of index.textes) trouves.push(candidat(catalogue, variable, parMode, (lue) => lue === recherche.nom, { texte: recherche.nom }));
    if (poids !== null) {
      for (const { variable, parMode } of index.longueurs) trouves.push(candidat(catalogue, variable, parMode, (lue) => lue === poids, { texte: String(poids) }));
    }
  }
  // Le tri est stable : dans un rang, l'ordre du catalogue reste. Aucun candidat n'est retiré.
  return trouves.filter((trouve): trouve is CandidatDeStyle => trouve !== null)
    .map((trouve, ordre) => ({ trouve, ordre, rang: rangDeLaPorteeDeStyle(variableParCle(catalogue, trouve.cle)?.scopes, champ.cle) }))
    .sort((a, b) => a.rang - b.rang || a.ordre - b.ordre).map(({ trouve }) => trouve);
}

function valeurLisible(valeur: ValeurDeStyle): string {
  if ('nombre' in valeur) return `${valeur.nombre}${valeur.unite}`;
  return 'couleur' in valeur ? valeur.couleur : valeur.texte;
}

function champDeLaLiaison(style: StyleLocalLu, liaison: LiaisonDeStyle, effet?: number): ChampACherche | undefined {
  const champ = style.sorte === 'texte' ? champsEnDurDuTexte(style, liaison.champ)[0]
    : champsEnDurDeLOmbre({ ...style, effets: [style.effets[effet! - 1]] }, liaison.champ)[0];
  if (!champ) return undefined;
  const recherche = champ.recherche;
  if (recherche.sorte === 'longueur' && !estNombre(recherche.pixels)) return undefined;
  return champ;
}

function valeurDuCandidat(catalogue: CatalogueDeReference, variable: VariableDuCatalogue, mode: string | undefined, champ: ChampACherche | undefined): ValeurDeStyle | undefined {
  if (mode === undefined) return undefined;
  const index = variablesParType(catalogue);
  if (variable.type === 'FLOAT') {
    const nombre = index.longueurs.find(entree => entree.variable === variable)?.parMode[mode];
    return nombre === undefined ? undefined : champ?.recherche.sorte === 'graisse' ? { texte: String(nombre) } : px(nombre);
  }
  if (variable.type === 'STRING') {
    const texte = index.textes.find(entree => entree.variable === variable)?.parMode[mode];
    return texte === undefined ? undefined : { texte };
  }
  const couleur = index.couleurs.find(entree => entree.variable === variable)?.parMode[mode];
  return couleur === undefined ? undefined : { couleur: hexaDeFigma(couleur, { alpha: true }) };
}

function constatsDesLiaisons(style: StyleLocalLu, catalogue: CatalogueDeReference | null, architecture: EntreeDesStyles['architecture']): Constat[] {
  const lireNom = architecture === 'libre' ? (nom: string) => nom : nomSansCasseNiFamille;
  return liaisonsDuStyle(style).filter(({ liaison }) => liaisonAJuger(liaison, catalogue, lireNom)).map(({ liaison, effet }): Constat => {
    const liee = liaison.variable;
    const candidats = liee === null || catalogue === null ? [] : catalogue.variables.filter(variable => {
      const collection = collectionParCle(catalogue, variable.collection);
      return variableLocale(variable) && variable.type === liee.type && collection !== undefined
        && lireNom(collection.nom) === lireNom(liee.collection) && lireNom(variable.nom) === lireNom(liee.nom);
    });
    const id = `C96:${style.id}:${liaison.champ}${effet === undefined ? '' : `:${effet}`}`;
    const champ = champDeLaLiaison(style, liaison, effet);
    const constat: Constat = {
      id, code: 'C96', type: 'corriger', famille: 'tokens', variants: [], layers: [],
      faits: { genre: 'style-lie-a-une-variable-perimee', style: style.nom, sorte: style.sorte, champ: liaison.champ,
        ...(effet === undefined ? {} : { effet }), ...(liee === null ? {} : { variable: liee.nom, collection: liee.collection }),
        candidats: candidats.length, ...(champ === undefined ? {} : { avant: valeurLisible(champ.valeur) }),
      },
    };
    if (candidats.length !== 1 || catalogue === null || liee === null) return constat;
    const cible = candidats[0];
    const collection = collectionParCle(catalogue, cible.collection)!;
    const mode = collection.modeParDefaut ?? collection.modes[0]?.id;
    const egales = champ !== undefined && candidatsDuChamp(catalogue, champ).some(candidat => candidat.cle === cible.cle && candidat.modes.some(({ id: identifiant }) => identifiant === mode));
    const apres = valeurDuCandidat(catalogue, cible, mode, champ);
    constat.faits.valeurs = egales ? 'egales' : 'differentes';
    if (apres !== undefined) constat.faits.apres = valeurLisible(apres);
    constat.correction = {
      id, sorte: 'liaison', cible: { style: style.id, champ: liaison.champ, ...(effet === undefined ? {} : { indice: effet }) },
      avant: liee.nom, apres: { cle: cible.cle, nom: cible.nom, collection: collection.nom }, aRelire: { regle: 'C96', avant: liee.id },
    };
    return constat;
  });
}

// ---------- Le contrôle ----------

export interface EntreeDesStyles {
  readonly choixDesJeux?: ChoixDesJeux;
  readonly styles: readonly StyleLocalLu[];
  /** Sans catalogue (lecture refusée), aucun champ n'a de candidat. */
  readonly catalogue: CatalogueDeReference | null;
  /** Dit si la publication des valeurs en dur est refusée (`ucm`) ou seulement signalée (`libre`). */
  readonly architecture: 'ucm' | 'libre';
}

/** Les C95 des champs en dur, puis les C96 des liaisons périmées, dans l'ordre des styles donnés. */
export function controlerLesStyles({ styles, catalogue, architecture, choixDesJeux }: EntreeDesStyles): Constat[] {
  const constats: Constat[] = [];
  for (const style of styles) {
    const champs = champsEnDur(style);
    if (champs.length === 0) continue;
    const champsDeStyle = champs.map((champ): ChampDeStyleEnDur => ({
      cle: champ.cle,
      ...(champ.effet === undefined ? {} : { effet: champ.effet }),
      valeur: champ.valeur,
      ...('nombre' in champ.valeur && champ.valeur.unite === '%' && champ.recherche.sorte === 'longueur' && !Number.isNaN(champ.recherche.pixels) ? { mesure: champ.recherche.pixels } : {}),
      candidats: catalogue === null ? [] : candidatsDuChamp(catalogue, champ),
    }));
    // En structure libre, un champ sans aucune variable de même valeur n'a rien à corriger : le constat est à vérifier. Sans catalogue
    // lu, l'absence de candidat ne prouve rien et le constat reste à corriger.
    const sansCandidat = architecture === 'libre' && catalogue !== null && champsDeStyle.some(({ candidats }) => candidats.length === 0);
    constats.push({
      id: `C95:${style.id}`,
      code: 'C95',
      type: sansCandidat ? 'verifier' : 'corriger',
      famille: 'tokens',
      variants: [],
      layers: [],
      faits: { genre: 'style-en-dur', style: style.nom, sorte: style.sorte, architecture, champs: champs.length },
      champsDeStyle,
    });
  }
  const jeux = architecture === 'libre' && catalogue && choixDesJeux ? constatsDesModes(styles, catalogue, choixDesJeux) : [];
  const couverts = new Set(jeux.map(c => String(c.faits.styleId)));
  return [...constats.filter(c => !couverts.has(c.id.slice('C95:'.length))), ...jeux, ...styles.flatMap(style => constatsDesLiaisons(style, catalogue, architecture))];
}

/** R6 compare les valeurs dans les seuls modes déclarés, puis filtre les scopes sans lire les noms. */
function constatsDesModes(styles: readonly StyleLocalLu[], catalogue: CatalogueDeReference, choix: ChoixDesJeux): Constat[] {
  return jeuxDeStyles(styles).flatMap(jeu => {
    const associations = jeu.dossiers.map(dossier => choix.modesDesDossiers?.find(a => a.dossier === dossier));
    const collection = associations[0]?.collection;
    if (!collection || associations.some(a => !a || a.collection !== collection || !collectionParCle(catalogue, collection)?.modes.some(m => m.id === a.mode))) return [];
    const champs = jeu.styles.map(style => champsEnDur(style));
    const parChamp = CHAMPS_DE_JEU.map(({ cle }) => {
      const presents = champs.map(liste => liste.find(c => c.cle === cle));
      if (presents.some(c => !c)) return { cle, candidats: [] as CandidatDeStyle[] };
      const candidats = presents.map((champ, i) => candidatsDuChamp(catalogue, champ!).filter(c =>
        variableParCle(catalogue, c.cle)?.collection === collection && c.modes.some(m => m.id === associations[i]!.mode)
        && rangDeLaPorteeDeStyle(variableParCle(catalogue, c.cle)?.scopes, cle) < 2));
      return { cle, candidats: candidats[0].filter(c => candidats.every(liste => liste.some(autre => autre.cle === c.cle))) };
    });
    if (!parChamp.some(c => c.candidats.length)) return [];
    return jeu.styles.flatMap((style, i) => champs[i].map((champ): Constat => {
      const candidats = parChamp.find(c => c.cle === champ.cle)?.candidats ?? [];
      const id = `C63:${style.id}:style-du-mode:${champ.cle}`;
      const cle = champ.cle as (typeof CHAMPS_DE_JEU)[number]['cle'];
      const avant = valeurDuChamp(style, cle);
      const cible = candidats.length === 1 ? candidats[0] : undefined;
      const correction = cible && avant ? correctionDuJeu(id, style, style, cle, avant, { nature: 'lie', cle: cible.cle, valeur: cible.nom }) : undefined;
      if (correction && cle === 'graisse' && variableParCle(catalogue, cible!.cle)?.type === 'FLOAT') correction.cible.champ = 'fontWeight';
      return {
        id, code: 'C63', type: candidats.length === 1 ? 'corriger' : 'verifier', famille: 'tokens', variants: [], layers: [],
        faits: { genre: 'style-du-mode', jeu: jeu.nom, style: style.nom, styleId: style.id, sorte: 'texte', champ: CHAMPS_DE_JEU.find(c => c.cle === cle)!.champ,
          collection: collectionParCle(catalogue, collection)!.nom, mode: collectionParCle(catalogue, collection)!.modes.find(m => m.id === associations[i]!.mode)!.nom, avant: valeurLisible(champ.valeur), candidats: candidats.length,
          variables: candidats.map(c => c.nom).join(', ') },
        champsDeStyle: [{ cle: champ.cle, valeur: champ.valeur, candidats }],
        ...(candidats.length > 1 ? { question: { id, candidats: candidats.map(({ cle, nom, collection }) => ({ cle, nom, collection })) } } : {}),
        ...(correction && cible ? { correction: { ...correction, apres: { cle: cible.cle, nom: cible.nom, collection: cible.collection } } } : {}),
      };
    }));
  });
}

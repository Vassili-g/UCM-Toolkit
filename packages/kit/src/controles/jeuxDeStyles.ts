/**
 * Les jeux de styles et les textes des variables en structure libre (P46, 5.14, déclaration E). Une library hors UCM range souvent les
 * mêmes styles de texte dans plusieurs dossiers, un par écran (`Bureau/Titre/Grand`, `Mobile/Titre/Grand`) : `jeuxDeStyles` les réunit
 * en jeux, le designer coche les champs qui restent identiques dans chaque jeu (`ChoixDesJeux.champs`), et `controlerLesJeuxDeStyles`
 * rend un C63 `style-hors-du-jeu` par style dont un champ coché diffère. Sans case cochée, rien ne se juge.
 *
 * Formation (mesurée le 18 décembre sur une library de 108 styles de texte) : pour chaque rang de dossier (ni le dernier segment du nom,
 * ni un segment que tous les styles partagent), la clé d'un style est son nom sans ce segment ; deux styles de même clé forment un jeu.
 * Le rang qui couvre le plus de styles l'emporte (à égalité, le plus proche de la racine) et un style n'entre que dans un jeu. Un style
 * sans dossier, un style seul et un style d'ombre n'entrent dans aucun jeu.
 *
 * Un champ se compare par sa variable quand il est lié (la clé de la variable), sinon par sa valeur. Deux pourcentages se comparent
 * entre eux, car les styles d'un jeu changent de taille ; un pourcentage face à des pixels suit l'égalité de C95 (`memeLongueur`,
 * `pixelsDeLaLongueur`). Un champ lié dans un style et en dur dans un autre diffère ; un champ dont la variable ne se
 * lit pas ne juge pas son jeu. Quand plus de la moitié des styles d'un jeu ont la même valeur, seuls les autres styles reçoivent une
 * carte ; sinon aucun côté n'est juste et chaque style reçoit la sienne.
 *
 * La règle des espaces (`ChoixDesJeux.espaces`) rend un C63 `texte-avec-espace` par variable STRING du fichier dont un mode commence ou
 * finit par une espace (une variable de library ne se juge pas ici). Le constat liste ses modes et porte une correction par mode : le
 * texte sans espace au bord, le seul candidat. Un texte fait d'espaces n'a pas de correction, car la retirer le viderait. Les exceptions se
 * rangent dans le choix : un style et un champ, ou une variable et un mode. Un écart de jeu reçoit la valeur ou la variable des autres
 * styles quand ils sont tous d'accord, et sa correction change le rendu : elle arrive décochée. Le retrait d'une espace ne change que
 * l'espace signalée : elle arrive cochée.
 */
import type { StyleDeTexteLu, StyleLocalLu } from './styles.js';
import { memeLongueur, pixelsDeLaLongueur, lireUneCouleur, valeursParMode } from './styles.js';
import { CHAMPS_DES_STYLES } from '../referentiel/architecture.js';
import { collectionParCle, type CatalogueDeReference, type VariableDuCatalogue } from './catalogue.js';
import type { Constat, Correction } from './constat.js';
import { cheminDe, FAIT_GARDE } from './pairesDeGroupes.js';
import { modeDuDossier } from './modeDuDossier.js';

type ChampDuReferentiel = (typeof CHAMPS_DES_STYLES.texte)[number]['champ'];

/** Les champs qu'une case de jeu peut cocher, dans l'ordre de l'écran. */
const ORDRE_DES_CHAMPS = ['famille', 'graisse', 'taille', 'interligne', 'espacement', 'espacement-des-paragraphes', 'retrait-des-paragraphes'] as const;

export type ChampDeJeu = (typeof ORDRE_DES_CHAMPS)[number];

/** La clé de jeu de chaque champ de texte du référentiel : ajouter un champ à `CHAMPS_DES_STYLES` ne compile qu'une fois sa clé donnée ici. */
const CLE_DU_CHAMP = {
  fontFamily: 'famille', fontStyle: 'graisse', fontSize: 'taille', lineHeight: 'interligne', letterSpacing: 'espacement',
  paragraphSpacing: 'espacement-des-paragraphes', paragraphIndent: 'retrait-des-paragraphes',
} as const satisfies Readonly<Record<ChampDuReferentiel, ChampDeJeu>>;

/** Une case par champ de style de texte que `CHAMPS_DES_STYLES` connaît, avec le champ qu'elle lit. */
export const CHAMPS_DE_JEU: readonly { readonly cle: ChampDeJeu; readonly champ: ChampDuReferentiel }[] = ORDRE_DES_CHAMPS.map((cle) => ({
  cle, champ: (Object.keys(CLE_DU_CHAMP) as ChampDuReferentiel[]).find((champ) => CLE_DU_CHAMP[champ] === cle)!,
}));

const CLES_DES_CHAMPS: readonly string[] = CHAMPS_DE_JEU.map(({ cle }) => cle);

/** Un écart que le designer garde sur un style : le champ coché de ce style diffère des autres styles de son jeu. */
export interface ExceptionDeStyle { readonly style: string; readonly champ: ChampDeJeu }
/** Un écart que le designer garde sur un texte : `variable` est le nom entier (collection comprise), `mode` le nom du mode. */
export interface ExceptionDEspace { readonly variable: string; readonly mode: string }
/** Des couleurs confondues que le designer garde : `confondues` est le chemin du dossier (collection comprise), `mode` le mode où elles se confondent. */
export interface ExceptionDeConfusion { readonly confondues: string; readonly mode: string }
export type ExceptionDeJeu = ExceptionDeStyle | ExceptionDEspace | ExceptionDeConfusion | { readonly transparente: string };

/** Le choix rangé à la racine du document : une seule liste de champs pour toute la library. */
export interface ChoixDesJeux {
  readonly modesDesDossiers?: readonly { readonly dossier: string; readonly collection: string; readonly mode: string }[];
  readonly champs: readonly ChampDeJeu[];
  readonly espaces: boolean;
  readonly exceptions: readonly ExceptionDeJeu[];
}

export const SANS_CHOIX_DE_JEUX: ChoixDesJeux = { champs: [], espaces: false, exceptions: [] };

/** Un jeu : le nom commun, les dossiers qui le portent (dans l'ordre des styles) et ses styles. */
export interface JeuDeStyles {
  readonly nom: string;
  readonly rang: number;
  readonly dossiers: readonly string[];
  readonly styles: readonly StyleDeTexteLu[];
}

/** Un jeu que l'écran montre. */
export interface JeuPropose {
  readonly nom: string;
  readonly dossiers: readonly string[];
  readonly nombre: number;
  /** Les exceptions rangées pour les styles du jeu. */
  readonly gardees: number;
}

/** Le nombre de jeux où un champ est identique, et où il diffère ; un champ illisible dans un style ne compte dans aucun des deux. */
export interface CompteDeChamp { readonly cle: ChampDeJeu; readonly identiques: number; readonly differents: number; readonly sur: number }

const estUneException = (exception: ExceptionDeJeu): exception is ExceptionDeStyle => 'style' in exception;

// ---------- La formation ----------

export function jeuxDeStyles(styles: readonly StyleLocalLu[]): JeuDeStyles[] {
  const textes = styles.filter((style): style is StyleDeTexteLu => style.sorte === 'texte').map((style) => ({ style, segments: style.nom.split('/') }));
  const profondeur = Math.max(0, ...textes.map(({ segments }) => segments.length));
  let retenus: JeuDeStyles[] = [];
  let couverture = 0;
  for (let rang = 0; rang < profondeur - 1; rang += 1) {
    if (textes.every(({ segments }) => segments[rang] !== undefined && segments[rang] === textes[0].segments[rang])) continue;
    const parCle = new Map<string, { dossiers: string[]; styles: StyleDeTexteLu[] }>();
    for (const { style, segments } of textes) {
      if (segments.length - 1 <= rang) continue;
      const cle = segments.filter((_, place) => place !== rang).join('/');
      const jeu = parCle.get(cle) ?? { dossiers: [], styles: [] };
      parCle.set(cle, jeu);
      jeu.dossiers.push(segments[rang]);
      jeu.styles.push(style);
    }
    const jeux = [...parCle].filter(([, jeu]) => new Set(jeu.dossiers).size >= 2).map(([nom, jeu]): JeuDeStyles => ({ nom, rang, dossiers: jeu.dossiers, styles: jeu.styles }));
    const couvre = jeux.reduce((somme, jeu) => somme + jeu.styles.length, 0);
    if (couvre > couverture) { retenus = jeux; couverture = couvre; }
  }
  return retenus;
}

// ---------- L'association des dossiers aux modes ----------

export type AssociationDeMode = NonNullable<ChoixDesJeux['modesDesDossiers']>[number];

/** Ce que la proposition lit d'un catalogue : la Configuration, qui n'a que les collections et leurs modes, l'appelle aussi. */
export interface CollectionsAAssocier { readonly collections: readonly Pick<CatalogueDeReference['collections'][number], 'cle' | 'modes' | 'etat'>[] }

/**
 * L'association que le choix n'a pas rangée : la collection dont les modes portent le nom du plus grand nombre de dossiers (à égalité, la
 * première du catalogue), et le mode de même nom de chacun de ces dossiers. Vide quand aucun mode ne porte le nom d'un dossier.
 */
export function modesDesDossiersProposes(catalogue: CollectionsAAssocier, dossiers: readonly string[]): AssociationDeMode[] {
  const uniques = [...new Set(dossiers)];
  let retenues: AssociationDeMode[] = [];
  for (const collection of catalogue.collections.filter(({ etat }) => etat === 'lue')) {
    const proposees = uniques.flatMap((dossier) => {
      const mode = modeDuDossier(collection.modes, dossier);
      return mode ? [{ dossier, collection: collection.cle, mode: mode.id }] : [];
    });
    if (proposees.length > retenues.length) retenues = proposees;
  }
  return retenues;
}

/** L'association en vigueur : celle que le choix range, même vide, sinon la proposition. */
export const associationsEnVigueur = (catalogue: CatalogueDeReference, jeux: readonly JeuDeStyles[], choix: ChoixDesJeux): readonly AssociationDeMode[] =>
  choix.modesDesDossiers ?? modesDesDossiersProposes(catalogue, jeux.flatMap((jeu) => jeu.dossiers));

// ---------- La comparaison d'un champ ----------

type ValeurDeChamp =
  | { readonly nature: 'lie'; readonly cle: string; readonly valeur: string }
  | { readonly nature: 'texte'; readonly valeur: string }
  | { readonly nature: 'px'; readonly valeur: number }
  | { readonly nature: '%'; readonly valeur: number; readonly pixels: number }
  | { readonly nature: 'auto'; readonly valeur: '' };

const definitionDuChamp = (cle: ChampDeJeu) => {
  const { champ } = CHAMPS_DE_JEU.find((entree) => entree.cle === cle)!;
  return CHAMPS_DES_STYLES.texte.find((definition) => definition.champ === champ)!;
};

function longueur(unite: 'PIXELS' | 'PERCENT', valeur: number, taille: number | undefined): ValeurDeChamp {
  return unite === 'PIXELS' ? { nature: 'px', valeur } : { nature: '%', valeur, pixels: pixelsDeLaLongueur(unite, valeur, taille) };
}

/** Deux pourcentages se comparent entre eux : -2 % reste -2 % sur des tailles différentes. Un pourcentage face à des pixels se mesure sur la taille du style. */
function memesLongueurs(a: ValeurDeChamp & { nature: 'px' | '%' }, b: ValeurDeChamp & { nature: 'px' | '%' }): boolean {
  if (a.nature === '%' && b.nature === '%') return Math.abs(a.valeur - b.valeur) < 1e-6;
  const pixels = (valeur: typeof a) => (valeur.nature === '%' ? valeur.pixels : valeur.valeur);
  return memeLongueur(pixels(a), pixels(b));
}

/** La valeur d'un champ d'un style, `null` quand elle ne se lit pas (variable illisible, taille absente). */
export function valeurDuChamp(style: StyleDeTexteLu, cle: ChampDeJeu): ValeurDeChamp | null {
  const { liaisons } = definitionDuChamp(cle);
  const liaison = style.liaisons?.find(({ champ }) => (liaisons as readonly string[]).includes(champ));
  if (liaison !== undefined || liaisons.some((champ) => style.liees.includes(champ))) {
    const variable = liaison?.variable;
    return variable === undefined || variable === null ? null : { nature: 'lie', cle: variable.cle, valeur: `${variable.collection}/${variable.nom}` };
  }
  switch (cle) {
    case 'famille': return { nature: 'texte', valeur: style.famille ?? '' };
    case 'graisse': return { nature: 'texte', valeur: style.graisse ?? '' };
    case 'taille': return style.taille === undefined ? null : { nature: 'px', valeur: style.taille };
    case 'interligne': return style.interligne === undefined || style.interligne.unite === 'AUTO' ? { nature: 'auto', valeur: '' } : longueur(style.interligne.unite, style.interligne.valeur ?? 0, style.taille);
    case 'espacement': return style.espacement === undefined ? { nature: 'px', valeur: 0 } : longueur(style.espacement.unite, style.espacement.valeur, style.taille);
    case 'espacement-des-paragraphes': return { nature: 'px', valeur: style.espacementDesParagraphes ?? 0 };
    case 'retrait-des-paragraphes': return { nature: 'px', valeur: style.retraitDesParagraphes ?? 0 };
  }
}

function memeValeur(a: ValeurDeChamp, b: ValeurDeChamp): boolean {
  if ((a.nature === 'px' || a.nature === '%') && (b.nature === 'px' || b.nature === '%')) return memesLongueurs(a, b);
  if (a.nature !== b.nature) return false;
  if (a.nature === 'lie') return a.cle === (b as typeof a).cle;
  return a.valeur === b.valeur;
}

function valeurAEcrire(valeur: ValeurDeChamp): Correction['apres']['valeurDeStyle'] {
  if (valeur.nature === 'lie') return undefined;
  if (valeur.nature === 'auto') return { unit: 'AUTO' };
  if (valeur.nature === 'texte') return valeur.valeur;
  return { unit: valeur.nature === '%' ? 'PERCENT' : 'PIXELS', value: valeur.valeur };
}

/** Prépare la liaison ou la valeur d'un champ, avec la garde de relecture commune aux écarts de jeu et à R6. */
export function correctionDuJeu(id: string, style: StyleDeTexteLu, modele: StyleDeTexteLu, cle: ChampDeJeu, avant: ValeurDeChamp, apres: ValeurDeChamp): Correction {
  const definition = definitionDuChamp(cle);
  const liaison = style.liaisons?.find(({ champ }) => (definition.liaisons as readonly string[]).includes(champ));
  const cible = modele.liaisons?.find(({ champ }) => (definition.liaisons as readonly string[]).includes(champ));
  const champ = liaison?.champ ?? cible?.champ ?? definition.champ;
  const valeur = (v: ValeurDeChamp) => (cle === 'taille' || cle === 'espacement-des-paragraphes' || cle === 'retrait-des-paragraphes') && v.nature === 'px' ? v.valeur : valeurAEcrire(v);
  return {
    id, sorte: 'liaison', cible: { style: style.id, champ }, avant: String(avant.valeur),
    apres: { nom: String(apres.valeur), ...(apres.nature === 'lie' ? { cle: apres.cle } : { valeurDeStyle: valeur(apres) }) },
    aRelire: { regle: 'C63', avant: liaison?.variable?.id ?? null, ...(avant.nature === 'lie' ? {} : { valeurDeStyle: valeur(avant) }) },
  };
}

/** Les valeurs d'un champ pour les styles d'un jeu, ou `null` quand l'une ne se lit pas. */
function valeursDuJeu(jeu: JeuDeStyles, cle: ChampDeJeu): ValeurDeChamp[] | null {
  const valeurs = jeu.styles.map((style) => valeurDuChamp(style, cle));
  return valeurs.every((valeur): valeur is ValeurDeChamp => valeur !== null) ? valeurs : null;
}

/** Chaque paire se compare : l'égalité d'un pourcentage et de pixels n'est pas transitive, et l'ordre des styles ne change pas le verdict. */
const tousPareils = (valeurs: readonly ValeurDeChamp[]): boolean => valeurs.every((valeur, rang) => valeurs.slice(rang + 1).every((autre) => memeValeur(valeur, autre)));

/**
 * Les rangs du seul groupe de styles égaux deux à deux qui couvre plus de la moitié du jeu ; `null` sans groupe, ou avec deux groupes
 * concurrents (des pixels égaux à deux pourcentages qui diffèrent) : aucun côté n'est alors juste.
 */
function groupeMajoritaire(valeurs: readonly ValeurDeChamp[]): Set<number> | null {
  const groupes = valeurs.map((valeur) => valeurs.flatMap((autre, place) => (memeValeur(autre, valeur) ? [place] : [])))
    .filter((places) => places.length * 2 > valeurs.length && tousPareils(places.map((place) => valeurs[place]!)));
  return new Set(groupes.map((places) => places.join(','))).size === 1 ? new Set(groupes[0]) : null;
}

export function compterLesChamps(jeux: readonly JeuDeStyles[]): CompteDeChamp[] {
  return CHAMPS_DE_JEU.map(({ cle }) => {
    const lues = jeux.flatMap((jeu) => { const valeurs = valeursDuJeu(jeu, cle); return valeurs === null ? [] : [valeurs]; });
    const identiques = lues.filter(tousPareils).length;
    return { cle, identiques, differents: lues.length - identiques, sur: lues.length };
  });
}

export function jeuxProposes(jeux: readonly JeuDeStyles[], choix: ChoixDesJeux): JeuPropose[] {
  return jeux.map((jeu) => ({
    nom: jeu.nom, dossiers: jeu.dossiers, nombre: jeu.styles.length,
    gardees: choix.exceptions.filter((exception) => estUneException(exception) && jeu.styles.some(({ nom }) => nom === exception.style)).length,
  }));
}

// ---------- Les constats ----------

/**
 * Les champs qui se jugent sans case cochée : un nom de style annonce la police et le style de police (`Titre/Gras`), donc ils ne changent
 * pas d'un écran à l'autre. La taille, l'interligne et les espacements changent souvent exprès : ils attendent la case.
 */
export const CHAMPS_JUGES_D_OFFICE: readonly ChampDeJeu[] = ['famille', 'graisse'];
/** La part des jeux d'accord sur un champ, et leur nombre, pour qu'un style isolé se juge sans case cochée. */
export const PART_DES_JEUX_D_ACCORD = 0.9;
export const JEUX_MINIMUM_D_OFFICE = 10;
/** Le nombre de styles d'un jeu à partir duquel un seul style différent est isolé : à deux, aucun côté n'est le bon. */
const STYLES_MINIMUM_D_OFFICE = 3;

/** Le rang du seul style qui diffère de tous les autres, eux-mêmes d'accord ; -1 sinon. */
function rangDuStyleIsole(valeurs: readonly ValeurDeChamp[]): number {
  if (valeurs.length < STYLES_MINIMUM_D_OFFICE) return -1;
  return valeurs.findIndex((_, rang) => tousPareils(valeurs.filter((_autre, place) => place !== rang)));
}

/** Vrai quand la library garde ce champ identique dans presque tous ses jeux. Un jeu dont l'écart est gardé compte comme d'accord. */
function champSuiviParLesJeux(jeux: readonly JeuDeStyles[], cle: ChampDeJeu, choix: ChoixDesJeux): boolean {
  const lus = jeux.flatMap((jeu) => { const valeurs = valeursDuJeu(jeu, cle); return valeurs === null ? [] : [{ jeu, valeurs }]; });
  const dAccord = lus.filter(({ jeu, valeurs }) => tousPareils(valeurs) || jeu.styles.some(({ nom }) => estGardee(choix, nom, cle))).length;
  return dAccord >= JEUX_MINIMUM_D_OFFICE && dAccord / lus.length >= PART_DES_JEUX_D_ACCORD;
}

const estGardee = (choix: ChoixDesJeux, style: string, champ: ChampDeJeu): boolean => choix.exceptions.some((exception) => estUneException(exception) && exception.style === style && exception.champ === champ);

/**
 * Les dossiers se comparent avec tous leurs styles, y compris ceux sans correspondant dans les autres dossiers. Un champ en dur de même valeur
 * dans chaque dossier ne les distingue pas (un espacement des paragraphes à 0 reste en dur). Un dossier sans aucun champ lié n'est pas jugé :
 * le mode du cadre n'y choisit rien.
 */
function controlerLesJeuxIdentiques(styles: readonly StyleLocalLu[], jeux: readonly JeuDeStyles[], choix: ChoixDesJeux, catalogue?: CatalogueDeReference | null): Constat[] {
  if (jeux.length === 0) return [];
  const rang = jeux[0].rang;
  const dossiers = [...new Set(jeux.flatMap(jeu => jeu.dossiers))];
  const parSignature = new Map<string, { dossiers: string[]; nombre: number }>();
  for (const dossier of dossiers) {
    const duDossier = styles.filter((style): style is StyleDeTexteLu => style.sorte === 'texte' && style.nom.split('/').length > rang + 1 && style.nom.split('/')[rang] === dossier);
    const empreintes: string[] = [];
    let lies = 0;
    for (const style of duDossier) {
      const valeurs = CHAMPS_DE_JEU.map(({ cle }) => valeurDuChamp(style, cle));
      if (valeurs.some(valeur => valeur === null)) break;
      lies += valeurs.filter(valeur => valeur!.nature === 'lie').length;
      const nom = style.nom.split('/').filter((_, place) => place !== rang).join('/');
      empreintes.push(JSON.stringify([nom, valeurs.map(valeur => (valeur?.nature === 'lie' ? ['lie', valeur.cle] : [valeur?.nature, valeur?.valeur]))]));
    }
    if (empreintes.length !== duDossier.length || lies === 0) continue;
    const signature = JSON.stringify(empreintes.sort());
    const groupe = parSignature.get(signature) ?? { dossiers: [], nombre: duDossier.length };
    groupe.dossiers.push(dossier);
    parSignature.set(signature, groupe);
  }
  const associations = catalogue ? associationsEnVigueur(catalogue, jeux, choix) : [];
  return [...parSignature.values()].filter(groupe => groupe.dossiers.length >= 2).map(groupe => {
    const aGarder = groupe.dossiers.find(dossier => associations.some(association => {
      if (association.dossier !== dossier || !catalogue) return false;
      const collection = collectionParCle(catalogue, association.collection);
      return collection?.etat === 'lue' && association.mode === (collection.modeParDefaut ?? collection.modes[0]?.id);
    })) ?? groupe.dossiers[0];
    return {
      id: `C63:jeux-identiques:${[...groupe.dossiers].sort().join(',')}`, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
      faits: { genre: 'jeux-identiques', jeux: groupe.dossiers.join('\n'), nombreDeJeux: groupe.dossiers.length, nombreDeStyles: groupe.nombre, aGarder },
    };
  });
}

/**
 * Les C63 `style-hors-du-jeu` : un par style dont un champ coché diffère, dans l'ordre des jeux, des champs puis des styles. Avec `gardes`,
 * un écart dont l'exception est rangée est rendu aussi, marqué `garde: 'oui'` ; sans lui, une exception retire la carte.
 */
export function controlerLesJeuxDeStyles(styles: readonly StyleLocalLu[], choix: ChoixDesJeux, architecture: 'ucm' | 'libre' = 'libre', options: { readonly gardes?: boolean; readonly catalogue?: CatalogueDeReference | null } = {}): Constat[] {
  if (architecture !== 'libre') return [];
  const constats: Constat[] = [];
  const jeux = jeuxDeStyles(styles);
  const dOffice = CHAMPS_JUGES_D_OFFICE.filter((cle) => !choix.champs.includes(cle) && champSuiviParLesJeux(jeux, cle, choix));
  for (const jeu of jeux) {
    for (const { cle } of CHAMPS_DE_JEU.filter((champ) => choix.champs.includes(champ.cle) || dOffice.includes(champ.cle))) {
      const valeurs = valeursDuJeu(jeu, cle);
      if (valeurs === null || tousPareils(valeurs) || (dOffice.includes(cle) && rangDuStyleIsole(valeurs) === -1)) continue;
      const majorite = groupeMajoritaire(valeurs);
      jeu.styles.forEach((style, rang) => {
        if (majorite?.has(rang)) return;
        const gardee = estGardee(choix, style.nom, cle);
        if (gardee && options.gardes !== true) return;
        const autres = valeurs.filter((_, place) => place !== rang);
        const dAccord = tousPareils(autres);
        constats.push({
          id: `C63:${style.id}:style-hors-du-jeu:${cle}`, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
          faits: {
            genre: 'style-hors-du-jeu', style: style.nom, jeu: jeu.nom, champ: cle, nature: valeurs[rang].nature, valeur: valeurs[rang].valeur, autresDAccord: dAccord ? 'oui' : 'non',
            ...(dAccord ? { natureDesAutres: autres[0].nature, valeurDesAutres: autres[0].valeur } : {}), ...(gardee ? FAIT_GARDE : {}),
          },
          ...(dAccord ? { correction: correctionDuJeu(`C63:${style.id}:style-hors-du-jeu:${cle}`, style, jeu.styles.find((_, place) => place !== rang)!, cle, valeurs[rang], autres[0]) } : {}),
        });
      });
    }
  }
  return choix.champs.length === 0 ? constats : [...constats, ...controlerLesJeuxIdentiques(styles, jeux, choix, options.catalogue)];
}

// ---------- Les textes des variables ----------

const ESPACE_AU_BORD = /^\p{Zs}|\p{Zs}$/u;

/** Les valeurs de texte à juger : une par variable STRING du fichier et par mode, avec le nom entier de la variable et le nom du mode. */
function textesDuFichier(catalogue: CatalogueDeReference): { variable: VariableDuCatalogue; modeId: string; mode: string; texte: string }[] {
  return catalogue.variables.flatMap((variable) => {
    if (variable.type !== 'STRING' || variable.etat !== 'presente' || variable.distante === true) return [];
    const modes = collectionParCle(catalogue, variable.collection)?.modes ?? [];
    return modes.flatMap(({ id, nom }) => {
      const valeur = variable.valeurs?.[id];
      return valeur !== undefined && 'valeur' in valeur && typeof valeur.valeur === 'string' ? [{ variable, modeId: id, mode: nom, texte: valeur.valeur }] : [];
    });
  });
}

/** Le nombre de valeurs de texte qui commencent ou finissent par une espace, exceptions comprises. */
export const compterLesEspaces = (catalogue: CatalogueDeReference): number => textesDuFichier(catalogue).filter(({ texte }) => ESPACE_AU_BORD.test(texte)).length;

/** Le texte sans les séparateurs \p{Zs} du début et de la fin. */
const sansEspaceAuBord = (texte: string): string => texte.replace(/^\p{Zs}+|\p{Zs}+$/gu, '');

/**
 * Les C63 `texte-avec-espace` : un par variable, dans l'ordre du catalogue, avec ses modes dans l'ordre de la collection. Une correction par
 * mode retire l'espace. `variable` est le nom que Figma donne à la variable (l'écriture le relit) et `chemin` son nom entier, que l'exception range. `gardes` : un second constat par variable, marqué gardé, pour les modes dont l'exception est rangée (jamais de correction).
 */
export function controlerLesEspaces(catalogue: CatalogueDeReference, choix: ChoixDesJeux, options: { readonly gardes?: boolean } = {}): Constat[] {
  if (catalogue.architecture !== 'libre' || !choix.espaces) return [];
  const parVariable = new Map<string, { variable: VariableDuCatalogue; textes: ReturnType<typeof textesDuFichier> }>();
  for (const texte of textesDuFichier(catalogue).filter((lu) => ESPACE_AU_BORD.test(lu.texte))) {
    const deLaVariable = parVariable.get(texte.variable.cle) ?? { variable: texte.variable, textes: [] };
    deLaVariable.textes.push(texte);
    parVariable.set(texte.variable.cle, deLaVariable);
  }
  return [...parVariable.values()].flatMap(({ variable, textes }) => {
    const nom = cheminDe(catalogue, variable);
    const estGardee = ({ mode }: { mode: string }): boolean => choix.exceptions.some((exception) => !estUneException(exception) && 'variable' in exception && exception.variable === nom && exception.mode === mode);
    const constat = (lus: typeof textes, gardee: boolean): Constat => {
      const id = `C63:${variable.cle}:texte-avec-espace${gardee ? ':garde' : ''}`;
      const corrections: Correction[] = gardee ? [] : lus.flatMap(({ modeId, mode, texte }): Correction[] => {
        const sans = sansEspaceAuBord(texte);
        return sans === '' ? [] : [{
          id: `${id}:${modeId}`, sorte: 'alias-de-mode', cible: { variable: variable.cle, mode: modeId }, avant: null,
          apres: { nom: sans, valeur: sans },
          aRelire: { axes: { mode }, regle: 'Le texte de ce mode, sans l’espace du début ni de la fin.', avant: null, valeurSaisie: texte },
        }];
      });
      return {
        id, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [],
        faits: {
          genre: 'texte-avec-espace', variable: variable.nom, chemin: nom, cle: variable.cle, modes: lus.map(({ mode }) => mode).join(', '), ...(lus.some(({ mode }) => mode.includes(', ')) ? { nomsDesModes: lus.map(({ mode }) => mode).join('\n') } : {}), idsDesModes: lus.map(({ modeId }) => modeId).join('\n'), nombreDeModes: lus.length,
          debut: lus.some(({ texte }) => /^\p{Zs}/u.test(texte)) ? 'oui' : 'non', fin: lus.some(({ texte }) => /\p{Zs}$/u.test(texte)) ? 'oui' : 'non', ...(gardee ? FAIT_GARDE : {}),
        },
        ...(corrections.length === 0 ? {} : { corrections }),
      };
    };
    const aFaire = textes.filter((lu) => !estGardee(lu));
    const gardes = textes.filter(estGardee);
    return [...(aFaire.length === 0 ? [] : [constat(aFaire, false)]), ...(gardes.length === 0 || options.gardes !== true ? [] : [constat(gardes, true)])];
  });
}

// ---------- Le rangement ----------

/** La clé d'une exception, en tableau JSON : un nom qui contient « : » ne rejoint pas la clé d'une autre exception. */
const cleDeLException = (exception: ExceptionDeJeu): string => JSON.stringify('transparente' in exception ? ['transparente', exception.transparente]
  : 'confondues' in exception ? ['confondues', exception.confondues, exception.mode]
    : estUneException(exception) ? ['style', exception.style, exception.champ] : ['variable', exception.variable, exception.mode]);

/** Lit un choix rangé en JSON : une forme invalide est écartée, les champs gardent l'ordre de l'écran, les exceptions sont uniques et triées. */
export function lireLeChoixDesJeux(brut: unknown): ChoixDesJeux {
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return SANS_CHOIX_DE_JEUX;
  const { champs, espaces, exceptions, modesDesDossiers } = brut as Record<string, unknown>;
  const associations = new Map<string, { dossier: string; collection: string; mode: string }>();
  for (const entree of Array.isArray(modesDesDossiers) ? modesDesDossiers : []) {
    if (!entree || typeof entree !== 'object') continue;
    const { dossier, collection, mode } = entree as Record<string, unknown>;
    if (typeof dossier === 'string' && dossier && typeof collection === 'string' && collection && typeof mode === 'string' && mode) associations.set(dossier, { dossier, collection, mode });
  }
  const coches = Array.isArray(champs) ? champs.filter((champ): champ is ChampDeJeu => typeof champ === 'string' && CLES_DES_CHAMPS.includes(champ)) : [];
  const vues = new Map<string, ExceptionDeJeu>();
  for (const entree of Array.isArray(exceptions) ? exceptions : []) {
    if (!entree || typeof entree !== 'object') continue;
    const { style, champ, variable, mode, transparente, confondues } = entree as Record<string, unknown>;
    const exception: ExceptionDeJeu | null = typeof transparente === 'string' && transparente !== '' ? { transparente }
      : typeof confondues === 'string' && confondues !== '' && typeof mode === 'string' && mode !== '' ? { confondues, mode }
      : typeof style === 'string' && style !== '' && typeof champ === 'string' && CLES_DES_CHAMPS.includes(champ) ? { style, champ: champ as ChampDeJeu }
      : typeof variable === 'string' && variable !== '' && typeof mode === 'string' && mode !== '' ? { variable, mode } : null;
    if (exception !== null) vues.set(cleDeLException(exception), exception);
  }
  return {
    champs: CHAMPS_DE_JEU.map(({ cle }) => cle).filter((cle) => coches.includes(cle)), espaces: espaces === true,
    exceptions: [...vues.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, exception]) => exception),
    ...(Array.isArray(modesDesDossiers) ? { modesDesDossiers: [...associations.values()].sort((a, b) => a.dossier.localeCompare(b.dossier)) } : {}),
  };
}

/** La forme que la Configuration range à la racine du document : un objet JSON, vide quand rien n'est choisi. */
export function texteDuChoixDesJeux(choix: ChoixDesJeux): string {
  const lu = lireLeChoixDesJeux(choix);
  return lu.champs.length === 0 && !lu.espaces && lu.exceptions.length === 0 && lu.modesDesDossiers === undefined ? '' : JSON.stringify(lu);
}

/** Coche ou décoche un champ ; ses exceptions restent rangées. */
export const cocherUnChamp = (choix: ChoixDesJeux, champ: ChampDeJeu, coche: boolean): ChoixDesJeux =>
  lireLeChoixDesJeux({ ...choix, champs: coche ? [...choix.champs, champ] : choix.champs.filter((autre) => autre !== champ) });

/** Coche ou décoche la règle des espaces ; ses exceptions restent rangées. */
export const cocherLesEspaces = (choix: ChoixDesJeux, coche: boolean): ChoixDesJeux => lireLeChoixDesJeux({ ...choix, espaces: coche });

/** Range une exception quand sa règle est cochée (le champ, ou les espaces) ou se juge sans case ; sinon le choix ne change pas. */
export function ajouterUneExceptionDeJeu(choix: ChoixDesJeux, exception: ExceptionDeJeu): ChoixDesJeux {
  const active = 'transparente' in exception || 'confondues' in exception ? true
    : estUneException(exception) ? choix.champs.includes(exception.champ) || CHAMPS_JUGES_D_OFFICE.includes(exception.champ) : choix.espaces;
  return active ? lireLeChoixDesJeux({ ...choix, exceptions: [...choix.exceptions, exception] }) : choix;
}

/** Retire une exception du choix : la carte de l'écart revient. Une exception inconnue ne change rien. */
export function retirerUneExceptionDeJeu(choix: ChoixDesJeux, exception: ExceptionDeJeu): ChoixDesJeux {
  const cle = cleDeLException(exception);
  return lireLeChoixDesJeux({ ...choix, exceptions: choix.exceptions.filter((autre) => cleDeLException(autre) !== cle) });
}

/** Les couleurs invisibles dans chaque mode, sans déclaration en structure libre. */
export function controlerLesCouleursTransparentes(catalogue: CatalogueDeReference, choix: ChoixDesJeux = SANS_CHOIX_DE_JEUX, options: { readonly gardes?: boolean } = {}): Constat[] {
  if (catalogue.architecture !== 'libre') return [];
  const transparentes = catalogue.variables.filter((variable) => {
    if (variable.etat !== 'presente' || variable.type !== 'COLOR') return false;
    const collection = collectionParCle(catalogue, variable.collection);
    if (!collection || collection.etat !== 'lue' || collection.modes.length === 0) return false;
    const valeurs = valeursParMode(catalogue, variable, lireUneCouleur, (a, b) => a.a === b.a, 0, new Set(), (couleur, opacite) => ({ ...couleur, a: (couleur.a ?? 1) * opacite }));
    if (!collection.modes.every(({ id }) => valeurs[id]?.a === 0)) return false;
    return true;
  });
  const parCle = new Map(transparentes.map(variable => [variable.cle, variable]));
  const cibles = new Map(transparentes.map(variable => [variable.cle,
    [...new Set(Object.values(variable.valeurs ?? {}).flatMap(entree => 'alias' in entree && parCle.has(entree.alias) ? [entree.alias] : []))],
  ]));
  const origines = transparentes.filter(variable => !Object.values(variable.valeurs ?? {}).every(entree => 'alias' in entree && parCle.has(entree.alias)));
  return origines.flatMap((variable): Constat[] => {
    const cite = (cle: string, vus = new Set<string>()): boolean => {
      if (vus.has(cle)) return false;
      vus.add(cle);
      return (cibles.get(cle) ?? []).some(cible => cible === variable.cle || cite(cible, vus));
    };
    const citee = transparentes.filter(autre => autre.cle !== variable.cle && cite(autre.cle)).length;
    const collection = collectionParCle(catalogue, variable.collection)!;
    const nom = cheminDe(catalogue, variable);
    const gardee = choix.exceptions.some(exception => 'transparente' in exception && exception.transparente === nom);
    if (gardee && !options.gardes) return [];
    return [{ id: `C63:${variable.cle}:couleur-transparente`, code: 'C63', type: 'verifier', famille: 'liaisons', variants: [], layers: [], faits: {
      genre: 'couleur-transparente', variable: nom, cle: variable.cle, modes: collection.modes.length, citee, ...(gardee ? FAIT_GARDE : {}),
    } }];
  });
}

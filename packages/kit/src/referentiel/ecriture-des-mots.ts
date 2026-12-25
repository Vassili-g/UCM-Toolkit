/** Découpage et écriture des segments employés par les deux moteurs de normalisation. */
import { COLLECTIONS, FORMES_ANCIENNES_DES_COLLECTIONS, REGISTRE_PALETTES_COMPOSANT, REGISTRES_ARCHITECTURE } from './architecture.js';
import {
  CATEGORIES_DE_NOM, CONVENTION_DE_SEGMENT_DE_TOKEN, CONVENTION_DE_VALEUR_DE_VARIANT,
  type Casse, type CategorieDeNom, type NomANormaliser, type Separateur,
} from './conventions.js';
import type { NatureDeSegment } from './natures.js';
import type { ConventionDetectee } from './normalisation.js';
import { decouperUnBloc, FRONTIERE_D_UN_SIGLE, TERMES_COMPOSES, termeOuVarianteConnu } from './termes-connus.js';
import { REGISTRE_ETATS, REGISTRE_TAILLES, REGISTRES, TAILLES_DE_VARIANT } from './vocabulaire.js';

/**
 * Pose un `\0` à chaque passage de casse. Un sigle au pluriel reste un mot (`APIs`, `IDs`), comme une taille écrite en capitales
 * (`2XL`, `3XS`), que le registre écrit `2xl`.
 */
export function frontieres(segment: string): string {
  return segment.replace(FRONTIERE_D_UN_SIGLE, '$1\0$2')
    .replace(/(\p{Ll}\p{M}*|\p{N}(?!X+[SL](?!\p{L})))(\p{Lu})/gu, '$1\0$2');
}

const termesDecomposables = [...REGISTRES, ...REGISTRES_ARCHITECTURE].flatMap((registre) => registre.termes).map((terme) => terme.id);
const decompositions = new Map([...termesDecomposables, ...COLLECTIONS, ...Object.keys(FORMES_ANCIENNES_DES_COLLECTIONS)].flatMap((terme) => {
  const mots = frontieres(terme).split(/[-_\s\0]+/u);
  return mots.length > 1 ? [[mots.join('').toLowerCase(), mots] as const] : [];
}));

/** Le mot qui écrit le signe moins d'un nombre : `-4` s'écrit `negative-4` (Atlassian : `space.negative.100`). */
export const MOT_DU_NOMBRE_NEGATIF = 'negative';

/**
 * Le nombre que `segment` écrit en négatif, sans son signe (`4` pour `-4`, `0.5` pour `-0.5`) ; `undefined` quand le segment ne commence pas
 * par un signe moins suivi d'un chiffre. Un tiret ailleurs reste un séparateur (`space-4`). Seule règle du signe : le découpage, l'écriture
 * du segment d'un token et la normalisation la lisent, car le découpage sur les tirets perdrait ce signe (`sizing/-4` deviendrait `sizing/4`).
 */
export function nombreNegatif(segment: string): string | undefined {
  return /^-\.?\d/u.test(segment) ? segment.slice(1) : undefined;
}

/** Les segments déjà découpés : les contrôles d'un composant découpent les mêmes noms des milliers de fois, et le résultat ne dépend que du segment. */
const DECOUPAGES_MEMORISES_MAX = 20_000;
const decoupages = new Map<string, readonly string[]>();

/**
 * Découpe un segment. Une forme soudée que le registre connaît (`fontfamily`) se coupe où qu'elle soit : seule (`fontfamily`) ou jointe
 * à d'autres mots (`fontfamily-thin`), sans quoi le renommage vers `font-family` ne la reconnaîtrait que seule (E14, S5). Un autre mot
 * soudé se coupe quand chaque morceau est un terme connu ou une faute proche (`textsucccess` donne `text`, `succcess`), comme les
 * questions le découpent ; un morceau inconnu garde le bloc entier (`scalewrap`). Le tableau rendu est une copie, que l'appelant peut modifier.
 */
export function decouperSegment(segment: string): string[] {
  const connus = decoupages.get(segment);
  if (connus) return [...connus];
  const mots = calculerLeDecoupage(segment);
  if (decoupages.size >= DECOUPAGES_MEMORISES_MAX) decoupages.clear();
  decoupages.set(segment, mots);
  return [...mots];
}

function calculerLeDecoupage(segment: string): string[] {
  const nombre = nombreNegatif(segment);
  if (nombre !== undefined) return [MOT_DU_NOMBRE_NEGATIF, ...decouperSegment(nombre)];
  return frontieres(segment).split(/[-_\s\0]+/u).filter(Boolean).flatMap((mot) => {
    const decomposition = decompositions.get(mot.toLowerCase());
    if (!decomposition) return trancherUnBlocSoude(mot);
    let debut = 0;
    return decomposition.map((morceau) => {
      const tranche = mot.slice(debut, debut + morceau.length);
      debut += morceau.length;
      return tranche;
    });
  });
}

/** Coupe un mot soudé en tranches du mot d'origine quand chaque morceau est connu (`textdefault`). Les questions et le renommage voient ainsi les mêmes mots. */
function trancherUnBlocSoude(mot: string): string[] {
  if (!/^\p{L}+$/u.test(mot)) return [mot];
  const morceaux = decouperUnBloc(mot);
  if (morceaux.length < 2 || morceaux.join('') !== mot) return [mot];
  let debut = 0;
  return morceaux.map((morceau) => mot.slice(debut, (debut += morceau.length)));
}

/**
 * Termes de plusieurs mots, en minuscules et joints par `-` : les propriétés composées, les identifiants et les formes tolérées des registres,
 * dont les valeurs du thème (`foreground-main`).
 */
const termesDePlusieursMots = new Set([
  ...TERMES_COMPOSES,
  ...[...REGISTRES, ...REGISTRES_ARCHITECTURE].flatMap((registre) => registre.termes)
    .flatMap((terme) => [terme.id, ...(terme.toleres ?? [])])
    .map((forme) => decouperSegment(forme).map((mot) => mot.toLowerCase()))
    .filter((mots) => mots.length > 1).map((mots) => mots.join('-')),
]);
const MOTS_DU_PLUS_LONG_TERME = Math.max(...[...termesDePlusieursMots].map((terme) => terme.split('-').length));

/** Les blocs d'un segment, en plages de mots : les séparateurs explicites (`-`, `_`, espace) les coupent, la casse et les mots soudés non. */
function blocsDuSegment(segment: string, mots: readonly string[]): (readonly [number, number])[] {
  const blocs: [number, number][] = [];
  let position = 0;
  let debut = 0;
  for (let rang = 0; rang < mots.length; rang++) {
    const place = segment.indexOf(mots[rang], position);
    if (place < 0) return [[0, mots.length]];
    if (rang > debut && /[-_\s]/u.test(segment.slice(position, place))) {
      blocs.push([debut, rang]);
      debut = rang;
    }
    position = place + mots[rang].length;
  }
  blocs.push([debut, mots.length]);
  return blocs;
}

/**
 * Plages `[début, fin[` des termes d'un segment découpé par `decouperSegment`, qui couvrent tous ses mots.
 * Un segment qui a une nature (composant, palette) est un seul terme. Sinon, bloc par bloc (un bloc va d'un séparateur explicite
 * à l'autre) : un bloc de plusieurs mots dont un mot est inconnu et qui n'est pas lui-même un terme de plusieurs mots reste entier,
 * car c'est un nom propre (`TileLinksWrap`) ; c'est ce qu'un nom de groupe devient une fois qu'il n'est plus un nom de composant.
 * Pour les autres blocs, une suite de mots qui forme un terme de plusieurs mots (`line-height`, `border-radius`, même de part et d'autre
 * d'un séparateur) est un terme, la plus longue d'abord ; tout autre mot est un terme à lui seul, pour que `primaryBg` reste deux termes.
 */
export function termesDuSegment(segment: string, mots: readonly string[], nature: NatureDeSegment | null): readonly (readonly [number, number])[] {
  if (mots.length === 0) return [];
  if (nature) return [[0, mots.length]];
  const minuscules = mots.map((mot) => mot.toLowerCase());
  const debuts = new Map<number, number>();
  const prises = new Set<number>();
  for (const [debut, fin] of blocsDuSegment(segment, mots)) {
    if (fin - debut < 2) continue;
    const bloc = minuscules.slice(debut, fin);
    if (termesDePlusieursMots.has(bloc.join('-')) || bloc.every(termeOuVarianteConnu)) continue;
    debuts.set(debut, fin - debut);
    for (let rang = debut; rang < fin; rang++) prises.add(rang);
  }
  for (let longueur = Math.min(MOTS_DU_PLUS_LONG_TERME, mots.length); longueur >= 2; longueur--) {
    for (let debut = 0; debut + longueur <= mots.length; debut++) {
      if (!termesDePlusieursMots.has(minuscules.slice(debut, debut + longueur).join('-'))) continue;
      let libre = true;
      for (let rang = debut; rang < debut + longueur; rang++) if (prises.has(rang)) libre = false;
      if (!libre) continue;
      for (let rang = debut; rang < debut + longueur; rang++) prises.add(rang);
      debuts.set(debut, longueur);
    }
  }
  const plages: [number, number][] = [];
  for (let rang = 0; rang < mots.length;) {
    const fin = rang + (debuts.get(rang) ?? 1);
    plages.push([rang, fin]);
    rang = fin;
  }
  return plages;
}

export function capitale(mot: string): string {
  return mot.replace(/^./u, (lettre) => lettre.toUpperCase());
}

export function motsAvecCasse(mots: readonly string[], casse: Casse): string[] {
  if (casse === 'inchangee') return [...mots];
  return mots.map((mot, rang) => {
    const minuscule = mot.toLowerCase();
    return casse === 'PascalCase' || (casse === 'initiale' && rang === 0) || (casse === 'camelCase' && rang > 0)
      ? capitale(minuscule) : minuscule;
  });
}

/** Écrit les lettres de `mots` à la place de celles de `segment`, séparateurs gardés ; `undefined` quand un mot a changé, à la casse près. */
function ecrireSurPlace(segment: string, mots: readonly string[]): string | undefined {
  const avant = segment.replace(/[-_\s]+/gu, '');
  const apres = mots.join('');
  if (avant.length !== apres.length || avant.toLowerCase() !== apres.toLowerCase()) return undefined;
  let rang = 0;
  return segment.replace(/[^-_\s]+/gu, (bloc) => apres.slice(rang, (rang += bloc.length)));
}

/**
 * Le segment écrit avec `mots` et `separateur`. Un tiret bas de tête marque un élément privé : il ne sépare pas deux mots, et il reste
 * quel que soit le séparateur.
 */
export function assembler(segment: string, mots: readonly string[], separateur: Separateur): string {
  const tete = /^_+/u.exec(segment)?.[0] ?? '';
  if (separateur === 'inchange') {
    // Le signe moins n'est pas un séparateur : il devient le mot `negative`, séparé du nombre par un tiret, les séparateurs du nombre restent.
    const nombre = nombreNegatif(segment);
    if (nombre !== undefined && mots[0]?.toLowerCase() === MOT_DU_NOMBRE_NEGATIF) return `${mots[0]}-${assembler(nombre, mots.slice(1), 'inchange')}`;
    // Le découpage d'une forme soudée ajoute des mots sans rien remplacer : l'écriture garde les séparateurs du segment. Un remplacement qui
    // change le nombre de mots reprend le premier séparateur du segment, ou soude les mots s'il n'en a pas.
    if (frontieres(segment).split(/[-_\s\0]+/u).filter(Boolean).length !== mots.length) {
      return ecrireSurPlace(segment, mots) ?? tete + mots.join(/[-_\s]/u.exec(segment.slice(tete.length))?.[0] ?? '');
    }
    let rang = 0;
    return frontieres(segment).replace(/[^-_\s\0]+/gu, () => mots[rang++] ?? '').replace(/\0/g, '');
  }
  const jonction = { tiret: '-', 'tiret-bas': '_', espace: ' ', soude: '', camelCase: '' }[separateur];
  return tete + mots.join(jonction);
}

/** Les rôles dont une valeur de variant a une écriture décidée : la taille, la palette d'un composant et l'état. */
export type RoleDeValeur = 'taille' | 'palette' | 'etat';

/** Ce que le kit sait d'une valeur de variant qui écrit un terme connu. */
export interface EcritureDeVariant {
  /** L'identifiant du terme du registre que la valeur écrit (`xl`). */
  readonly terme: string;
  /** L'écriture du variant : mots entiers, une majuscule à chaque mot (`Extra Large`), selon `CONVENTION_DE_VALEUR_DE_VARIANT`. */
  readonly variant: string;
  /** Le segment du token qui écrit le terme : son identifiant (`xl`). */
  readonly token: string;
  /**
   * Vrai quand la valeur n'est pas déjà `variant` à la casse près : une abréviation (`S`, `sm`, `XL`) ou un synonyme (`Middle`, `Error`)
   * se corrige vers `variant`. Faux pour `small`, `SMALL` ou `extra large` : un terme connu ne reçoit aucun constat de casse.
   */
  readonly correction: boolean;
}

/** La valeur ramenée à la forme qu'on compare : mots de `decouperSegment`, en minuscules, joints par `-`. */
function formeDeValeur(valeur: string): string {
  return decouperSegment(valeur).map((mot) => mot.toLowerCase()).join('-');
}

function ecrireLeVariant(mots: readonly string[]): string {
  const { casse, separateur } = CONVENTION_DE_VALEUR_DE_VARIANT;
  return assembler('', motsAvecCasse(mots, casse), separateur);
}

let variantsConnus: Readonly<Record<RoleDeValeur, ReadonlyMap<string, EcritureDeVariant>>> | undefined;

/** Construit à la première demande : les registres sont fixes après le chargement. L'écriture du variant passe avant ses variantes, qui ne la remplacent pas. */
function indexDesVariants(): Readonly<Record<RoleDeValeur, ReadonlyMap<string, EcritureDeVariant>>> {
  if (variantsConnus) return variantsConnus;
  const index: Record<RoleDeValeur, Map<string, EcritureDeVariant>> = { taille: new Map(), palette: new Map(), etat: new Map() };
  const ajouter = (role: RoleDeValeur, ecrit: string, ecriture: EcritureDeVariant): void => {
    const forme = formeDeValeur(ecrit);
    if (forme && !index[role].has(forme)) index[role].set(forme, ecriture);
  };
  for (const terme of REGISTRE_TAILLES.termes) {
    const entree = TAILLES_DE_VARIANT[terme.id];
    if (!entree) continue;
    const ecriture = { terme: terme.id, variant: entree.variant, token: terme.id };
    ajouter('taille', entree.variant, { ...ecriture, correction: false });
    for (const forme of [terme.id, ...(terme.toleres ?? []), ...entree.abregees]) ajouter('taille', forme, { ...ecriture, correction: true });
  }
  for (const terme of REGISTRE_PALETTES_COMPOSANT.termes) {
    const ecriture = { terme: terme.id, variant: ecrireLeVariant(decouperSegment(terme.id)), token: terme.id };
    ajouter('palette', ecriture.variant, { ...ecriture, correction: false });
    for (const forme of terme.toleres ?? []) ajouter('palette', forme, { ...ecriture, correction: true });
  }
  // Une forme tolérée d'état se reconnaît sans correction : seules la taille et la palette ont une décision écrite.
  for (const terme of REGISTRE_ETATS.termes) {
    const ecriture = { terme: terme.id, variant: ecrireLeVariant(decouperSegment(terme.id)), token: terme.id, correction: false };
    for (const forme of [terme.id, ...(terme.toleres ?? [])]) ajouter('etat', forme, ecriture);
  }
  variantsConnus = index;
  return index;
}

/**
 * Le terme qu'une valeur de variant écrit, et comment le variant et le token l'écrivent ; `undefined` pour une valeur sans terme connu
 * dans ce rôle. Le rôle décide : `M` est une taille, pas une palette.
 */
export function ecritureDuVariant(role: RoleDeValeur, valeur: string): EcritureDeVariant | undefined {
  return indexDesVariants()[role].get(formeDeValeur(valeur));
}

/**
 * Le segment qu'un token écrit pour une valeur de variant : l'identifiant du terme connu dans `role` (`Small` donne `sm`), sinon la valeur en
 * minuscules, ses mots joints par un tiret, où le point et la barre deviennent un tiret aussi (`16/9` donne `16-9`, `1.5` donne `1-5`).
 * Un nombre négatif prend le mot `negative` (`-4` donne `negative-4`, `-0.5` donne `negative-0-5`).
 */
export function segmentDeToken(valeur: string, role?: RoleDeValeur): string {
  const connue = role ? ecritureDuVariant(role, valeur) : undefined;
  if (connue) return connue.token;
  const { casse, separateur } = CONVENTION_DE_SEGMENT_DE_TOKEN;
  const nombre = nombreNegatif(valeur);
  const mots = (nombre ?? valeur).split(/[\s./_-]+/u).filter(Boolean);
  return assembler('', motsAvecCasse(nombre === undefined ? mots : [MOT_DU_NOMBRE_NEGATIF, ...mots], casse), separateur);
}

export function categorieDuSegment(nom: NomANormaliser, rang: number): CategorieDeNom {
  return nom.categoriesDesSegments?.[rang] ?? nom.categorie;
}

function dominante<T extends string>(comptes: Record<T, number>): T | null {
  let gagnant: T | null = null;
  for (const valeur of Object.keys(comptes) as T[]) {
    if (comptes[valeur] > 0 && (gagnant === null || comptes[valeur] > comptes[gagnant])) gagnant = valeur;
  }
  return gagnant;
}

interface VotesDUnSegment {
  /** Les casses qui rendent le segment tel qu'il est écrit. */
  readonly casses: ReadonlySet<Casse>;
  readonly separateurs: readonly Separateur[];
}

const CASSES_VOTEES: readonly Casse[] = ['minuscules', 'initiale', 'camelCase', 'PascalCase'];
/** Gardés comme `decoupages` : ils ne dépendent que du segment, et chaque plan d'une palette relit tous les noms du fichier. */
const votesMemorises = new Map<string, VotesDUnSegment | null>();

/** Ce que le segment dit d'une convention ; `null` sans lettre, ou pour un nombre négatif (`-4px`), dont le tiret est un signe. */
function votesDuSegment(segment: string): VotesDUnSegment | null {
  const connus = votesMemorises.get(segment);
  if (connus !== undefined) return connus;
  const votes = calculerLesVotes(segment);
  if (votesMemorises.size >= DECOUPAGES_MEMORISES_MAX) votesMemorises.clear();
  votesMemorises.set(segment, votes);
  return votes;
}

function calculerLesVotes(segment: string): VotesDUnSegment | null {
  if (!/\p{L}/u.test(segment) || nombreNegatif(segment) !== undefined) return null;
  const mots = decouperSegment(segment);
  const avecFrontieres = frontieres(segment);
  const separateurs: Separateur[] = [];
  if (segment.includes('-')) separateurs.push('tiret');
  if (segment.includes('_')) separateurs.push('tiret-bas');
  if (/\s/u.test(segment)) separateurs.push('espace');
  if (avecFrontieres.includes('\0')) separateurs.push('camelCase');
  if (!/[-_\s\0]/u.test(avecFrontieres) && mots.length > 1) separateurs.push('soude');
  return { casses: new Set(CASSES_VOTEES.filter((casse) => assembler(segment, motsAvecCasse(mots, casse), 'inchange') === segment)), separateurs };
}

/** Accumule les votes par nom pour que la préparation du lexique puisse céder entre deux lots. */
export function commencerDetectionDesConventions(): {
  ajouter(nom: NomANormaliser): void;
  resultat(): Record<CategorieDeNom, ConventionDetectee>;
} {
  const comptes = Object.fromEntries(CATEGORIES_DE_NOM.map((categorie) => [categorie, {
    casse: { minuscules: 0, initiale: 0, camelCase: 0, PascalCase: 0, inchangee: 0 },
    separateur: { tiret: 0, 'tiret-bas': 0, soude: 0, camelCase: 0, espace: 0, inchange: 0 },
    total: 0,
  }])) as Record<CategorieDeNom, {
    casse: Record<Casse, number>; separateur: Record<Separateur, number>; total: number;
  }>;
  return {
    ajouter(nom) {
      const parCategorie = new Map<CategorieDeNom, string[]>();
      nom.nom.split('/').forEach((segment, rang) => {
        const categorie = categorieDuSegment(nom, rang);
        const segments = parCategorie.get(categorie) ?? [];
        segments.push(segment);
        parCategorie.set(categorie, segments);
      });
      for (const [categorie, tous] of parCategorie) {
        const compte = comptes[categorie];
        compte.total++;
        const votes = tous.flatMap((segment) => votesDuSegment(segment) ?? []);
        const compatibles = CASSES_VOTEES.filter((casse) => votes.every(({ casses }) => casses.has(casse)));
        if (compatibles.length === 1) compte.casse[compatibles[0]]++;
        const separateurs = new Set(votes.flatMap((vote) => vote.separateurs));
        if (separateurs.size === 1) compte.separateur[[...separateurs][0]]++;
      }
    },
    resultat() {
      return Object.fromEntries(CATEGORIES_DE_NOM.map((categorie) => {
        const compte = comptes[categorie];
        const casse = dominante<Casse>(compte.casse);
        const separateur = dominante<Separateur>(compte.separateur);
        return [categorie, {
          dominante: casse && separateur ? { casse, separateur } : null,
          casse, separateur, comptes: { casse: compte.casse, separateur: compte.separateur }, total: compte.total,
        }];
      })) as Record<CategorieDeNom, ConventionDetectee>;
    },
  };
}

const ETAPES_MAXIMALES_D_UNE_ECRITURE = 3;

/**
 * Reprend l'écriture jusqu'à ce que sa relecture ne la change plus. Un mot qui ne commence pas par une lettre (`(orientation:`) reçoit une
 * majuscule que la relecture en camelCase ne voit pas : `@media (orientation: landscape)` devient `@media(orientation:Landscape)`, lu comme
 * un seul mot, que le second passage met en minuscules. Sans cette reprise, le renommage n'est pas idempotent (N-01).
 */
export function ecritureStable(segment: string, ecrit: string, choix: { readonly casse: Casse; readonly separateur: Separateur } | undefined): string {
  if (ecrit === segment) return ecrit;
  const casse = choix?.casse ?? 'inchangee', separateur = choix?.separateur ?? 'inchange';
  let stable = ecrit;
  for (let etape = 0; etape < ETAPES_MAXIMALES_D_UNE_ECRITURE; etape++) {
    const suivant = assembler(stable, motsAvecCasse(decouperSegment(stable), casse), separateur);
    if (suivant === stable) break;
    stable = suivant;
  }
  return stable;
}

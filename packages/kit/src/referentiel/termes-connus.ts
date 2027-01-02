/** Termes connus du kit et découpage des segments gardé par ce vocabulaire, pour la détection des questions. */
import { REGISTRES_ARCHITECTURE, REGISTRES_COMPOSANTS } from './architecture.js';
import { ABREVIATIONS, REGISTRES, SYNONYMES_COURANTS } from './vocabulaire.js';

/** Avant la dernière capitale d'un sigle suivie d'un mot (`HTTPServer`), jamais avant le `s` de son pluriel (`APIs`). Se remplace par `$1\0$2`. */
export const FRONTIERE_D_UN_SIGLE = /(\p{Lu})(\p{Lu}(?!s(?!\p{Ll}))\p{Ll})/gu;

/** Propriétés CSS usuelles, et `stroke-weight` (terme validé de l'épaisseur du contour) : un segment qui en forme une reste un seul mot. */
export const TERMES_COMPOSES: readonly string[] = [
  'line-height', 'font-size', 'font-weight', 'font-family', 'font-style', 'letter-spacing', 'border-radius', 'border-width', 'stroke-width', 'stroke-weight',
  'max-width', 'min-width', 'max-height', 'min-height', 'z-index', 'box-shadow', 'text-align', 'text-transform', 'text-decoration',
];
/** Mots courants des fichiers de tokens, connus pour le découpage sans appartenir à un registre. */
const MOTS_COURANTS = ['text', 'surface', 'search', 'spacing', 'gap', 'filter'];

const composesSoudes = new Map(TERMES_COMPOSES.map((terme) => [terme.replace(/-/g, ''), terme]));
const LONGUEUR_MINIMALE_D_UN_MORCEAU = 3;
const LONGUEUR_MINIMALE_D_UNE_FAUTE = 5;
const LONGUEUR_MAXIMALE_D_UN_BLOC = 40;

const termesConnus = new Set<string>([
  ...[...REGISTRES, ...REGISTRES_ARCHITECTURE].flatMap((registre) => registre.termes.flatMap((terme) => [terme.id, ...(terme.toleres ?? [])])),
  ...SYNONYMES_COURANTS.flat(),
  ...Object.entries(ABREVIATIONS).flat(),
  ...TERMES_COMPOSES,
  ...MOTS_COURANTS,
].map((terme) => terme.toLowerCase()));
const termesPourFautes = [...termesConnus].filter((terme) => terme.length >= LONGUEUR_MINIMALE_D_UNE_FAUTE && !terme.includes('-'));

/** Vrai si `a` et `b` diffèrent d'une seule lettre ajoutée, retirée ou remplacée. */
export function distanceUn(a: string, b: string): boolean {
  const x = [...a], y = [...b];
  if (Math.abs(x.length - y.length) > 1 || a === b) return false;
  let i = 0, j = 0, ecarts = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) { i++; j++; continue; }
    if (++ecarts > 1) return false;
    if (x.length >= y.length) i++;
    if (y.length >= x.length) j++;
  }
  return ecarts + Number(i < x.length || j < y.length) === 1;
}

/** Comme `distanceUn`, avec l'échange de deux lettres voisines (`bordre` pour `border`). */
export function distanceUnOuEchange(a: string, b: string): boolean {
  if (distanceUn(a, b)) return true;
  const x = [...a], y = [...b];
  if (x.length !== y.length || a === b) return false;
  const ecarts = x.flatMap((lettre, rang) => lettre === y[rang] ? [] : [rang]);
  return ecarts.length === 2 && ecarts[1] === ecarts[0] + 1 && x[ecarts[0]] === y[ecarts[1]] && x[ecarts[1]] === y[ecarts[0]];
}

/** Vrai si `a` et `b` sont à deux éditions exactement (lettre ajoutée, retirée, remplacée, ou échange de deux voisines). */
export function distanceDeux(a: string, b: string): boolean {
  const x = [...a], y = [...b];
  if (Math.abs(x.length - y.length) > 2 || a === b) return false;
  const d: number[][] = Array.from({ length: x.length + 1 }, (_, i) => [i, ...new Array<number>(y.length).fill(0)]);
  for (let j = 1; j <= y.length; j++) d[0][j] = j;
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + Number(x[i - 1] !== y[j - 1]));
    if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[x.length][y.length] === 2;
}

export function termeConnu(mot: string): boolean {
  return termesConnus.has(mot.toLowerCase());
}

/** Ce que les mots à une ou deux éditions d'un terme connu partagent : un mot auquel on retire jusqu'à deux lettres. */
function retraits(mot: string, fois: number): Set<string> {
  let courants = new Set<string>([mot]);
  const tous = new Set<string>([mot]);
  for (let tour = 0; tour < fois; tour++) {
    const suivants = new Set<string>();
    for (const courant of courants) {
      const lettres = [...courant];
      for (let rang = 0; rang < lettres.length; rang++) suivants.add(lettres.slice(0, rang).concat(lettres.slice(rang + 1)).join(''));
    }
    for (const suivant of suivants) tous.add(suivant);
    courants = suivants;
  }
  return tous;
}

/**
 * Le chercheur des voisins d'un mot (`distanceUnOuEchange`) parmi `mots`, rendus dans l'ordre de la liste, sans le mot lui-même. Deux
 * voisins partagent un mot auquel il manque une lettre au plus : seuls ceux qui en partagent un se comparent. L'index se construit à la
 * première recherche.
 */
export function chercheurDeVoisins(mots: Iterable<string>): (mot: string) => string[] {
  let liste: readonly string[] = [];
  let index: Map<string, number[]> | undefined;
  return (mot) => {
    if (!index) {
      index = new Map();
      liste = [...mots];
      for (const [rang, connu] of liste.entries()) for (const retrait of retraits(connu, 1)) {
        const rangs = index.get(retrait);
        if (rangs) rangs.push(rang); else index.set(retrait, [rang]);
      }
    }
    const rangs = new Set<number>();
    for (const retrait of retraits(mot, 1)) for (const rang of index.get(retrait) ?? []) rangs.add(rang);
    return [...rangs].sort((a, b) => a - b).map((rang) => liste[rang]).filter((autre) => autre !== mot && distanceUnOuEchange(mot, autre));
  };
}

type IndexDesRetraits = Map<string, string[]>;
const indexDesRetraits = new Map<number, IndexDesRetraits>();
/** Les termes des registres de composant (`padding`, `width`, `height`, `gap`) ne servent pas au découpage, mais une faute les vise (E-04). */
const termesDeComposant = new Set(REGISTRES_COMPOSANTS.flatMap((registre) => registre.termes.map((terme) => terme.id.toLowerCase())));
/** Les termes de plusieurs mots écrits sans séparateur : `fontstyle` pour `font-style`, `paddingx` pour `padding-x`. */
const formesSoudees = new Map([...termesConnus, ...termesDeComposant].filter((terme) => /^\p{L}+(-\p{L}+)+$/u.test(terme)).map((terme) => [terme.replace(/-/g, ''), terme] as const));
const termesDeReference = [...new Set([...termesConnus, ...termesDeComposant, ...formesSoudees.keys()])].filter((terme) => /^\p{L}{3,}$/u.test(terme));

/** Les termes de plusieurs mots, joints par un trait d'union (`focus-ring`, `border-radius`, `padding-x`) : ceux dont le pluriel est une question (E16.5). */
export function termesCompose(): ReadonlySet<string> {
  return new Set(formesSoudees.values());
}

const LONGUEUR_MINIMALE_D_UN_TERME_COLLE = 3;
const termesSimplesPourLeDecoupage = new Set([...termesConnus, ...termesDeComposant].filter((terme) => terme.length >= LONGUEUR_MINIMALE_D_UN_TERME_COLLE && /^\p{L}+$/u.test(terme)));
/**
 * E16.8, Q-E14-2 : coupe un mot collé en termes exacts du kit quand l'un d'eux au moins est un terme de composant (`paddingwidth` : `padding`,
 * `width`). `decouperPourQuestions` garde ces termes hors de son découpage, pour que le renommage ne les sépare pas ; la question de mot collé les lit.
 * Rend le découpage au plus petit nombre de morceaux, ou `undefined` quand le mot ne se coupe pas ainsi.
 */
export function decouperEnTermesAvecUnTermeDeComposant(mot: string): string[] | undefined {
  const decoupe = decouperEnTermesExacts(mot);
  return decoupe?.some(termeDeComposant) ? decoupe : undefined;
}

/** Le même découpage sans exiger de terme de composant : la mesure de la convention d'un fichier (P58 1.5) compte tout mot collé qui se coupe en termes exacts. */
export function decouperEnTermesExacts(mot: string): string[] | undefined {
  const minuscule = mot.toLowerCase();
  if (minuscule.length < LONGUEUR_MINIMALE_D_UN_TERME_COLLE * 2 || minuscule.length > LONGUEUR_MAXIMALE_D_UN_BLOC) return undefined;
  const solutions = new Map<number, string[] | null>();
  function depuis(debut: number): string[] | null {
    if (debut === minuscule.length) return [];
    if (solutions.has(debut)) return solutions.get(debut)!;
    let meilleur: string[] | null = null;
    for (let fin = debut + LONGUEUR_MINIMALE_D_UN_TERME_COLLE; fin <= minuscule.length; fin++) {
      const morceau = minuscule.slice(debut, fin);
      if (!termesSimplesPourLeDecoupage.has(morceau)) continue;
      const suite = depuis(fin);
      if (suite && (!meilleur || suite.length + 1 < meilleur.length)) meilleur = [morceau, ...suite];
    }
    solutions.set(debut, meilleur);
    return meilleur;
  }
  const decoupe = depuis(0);
  return decoupe && decoupe.length > 1 ? decoupe : undefined;
}

/** Le terme à tirets dont `terme` est la forme soudée (`font-style` pour `fontstyle`), ou `terme` quand il n'en est pas une. */
export function termeAvecSesTirets(terme: string): string {
  return formesSoudees.get(terme.toLowerCase()) ?? terme;
}

/** Vrai pour un terme d'un registre de composant : `padding` n'est pas une faute, et `paddng` en est une (E-04). */
export function termeDeComposant(mot: string): boolean {
  return termesDeComposant.has(mot.toLowerCase());
}

/** Vrai pour un terme de plusieurs mots écrit sans séparateur : une autre écriture du terme, jamais une faute de l'un de ses mots (S9). */
export function termeSoude(mot: string): boolean {
  return formesSoudees.has(mot.toLowerCase());
}

function indexer(fois: 1 | 2): IndexDesRetraits {
  let index = indexDesRetraits.get(fois);
  if (!index) {
    index = new Map();
    for (const terme of termesDeReference) for (const cle of retraits(terme, fois)) {
      const groupe = index.get(cle) ?? [];
      groupe.push(terme);
      index.set(cle, groupe);
    }
    indexDesRetraits.set(fois, index);
  }
  return index;
}

const proches = new Map<string, readonly string[]>();

function chercher(mot: string, fois: 1 | 2, juste: (terme: string) => boolean): readonly string[] {
  const cle = `${fois}|${mot}`;
  let trouves = proches.get(cle);
  if (!trouves) {
    const index = indexer(fois);
    const candidats = new Set<string>();
    for (const retrait of retraits(mot, fois)) for (const terme of index.get(retrait) ?? []) candidats.add(terme);
    trouves = [...candidats].filter(juste).sort();
    proches.set(cle, trouves);
  }
  return trouves;
}

/** Les termes connus, sans trait d'union, à une lettre ajoutée, retirée, remplacée ou à un échange de deux voisines du mot. */
export function termesAUneLettre(mot: string): readonly string[] {
  const minuscule = mot.toLowerCase();
  return chercher(minuscule, 1, (terme) => distanceUnOuEchange(minuscule, terme));
}

/** Les termes connus de deux lettres à une lettre d'un mot de trois lettres (`bg` pour `bgg`) : l'index des termes de trois lettres au moins ne les voit pas (E17.1). */
export function termesDeDeuxLettresAUneLettre(mot: string): readonly string[] {
  const minuscule = mot.toLowerCase();
  if ([...minuscule].length !== 3) return [];
  return [...termesConnus].filter((terme) => [...terme].length === 2 && distanceUn(minuscule, terme)).sort();
}

/** Les termes connus, sans trait d'union, à deux éditions exactement du mot. Un échange de deux voisines compte pour une. */
export function termesADeuxLettres(mot: string): readonly string[] {
  const minuscule = mot.toLowerCase();
  return chercher(minuscule, 2, (terme) => distanceDeux(minuscule, terme));
}

const formes = new Map<string, boolean>();
const fautes = new Map<string, boolean>();

/** Pluriel ou terminaison -ed/-d/-ing d'un terme connu. */
function formeConnue(mot: string): boolean {
  let resultat = formes.get(mot);
  if (resultat === undefined) {
    resultat = ['ed', 'd', 'ing', 's', 'es'].some((fin) => mot.endsWith(fin) && mot.length > fin.length + 1 && termesConnus.has(mot.slice(0, -fin.length)));
    formes.set(mot, resultat);
  }
  return resultat;
}

/** Faute à une lettre près (échange compris) d'un terme connu d'au moins cinq lettres, de même initiale. */
function fauteConnue(mot: string): boolean {
  if (mot.length < LONGUEUR_MINIMALE_D_UNE_FAUTE) return false;
  let resultat = fautes.get(mot);
  if (resultat === undefined) {
    resultat = termesPourFautes.some((terme) => terme[0] === mot[0] && distanceUnOuEchange(mot, terme));
    fautes.set(mot, resultat);
  }
  return resultat;
}

/** Pluriel, terminaison -ed/-d/-ing ou faute à une lettre près d'un terme connu. */
export function varianteConnue(mot: string): boolean {
  const minuscule = mot.toLowerCase();
  return formeConnue(minuscule) || fauteConnue(minuscule);
}

/** Terme connu, ou pluriel et terminaison d'un terme connu : un morceau « exact » du découpage. */
export function termeOuFormeConnu(mot: string): boolean {
  const minuscule = mot.toLowerCase();
  return termesConnus.has(minuscule) || formeConnue(minuscule);
}

const groupesDeSynonymes = [...SYNONYMES_COURANTS.map((groupe) => [...groupe] as string[]),
  ...Object.entries(ABREVIATIONS).map(([court, long]) => [court, long])];

/** Vrai si les deux mots sont synonymes, abréviation l'un de l'autre, ou formes d'un même mot (pluriel, -ed, -ing). Une négation n'en fait pas partie : voir `opposes`. */
export function memeConcept(a: string, b: string): boolean {
  if (groupesDeSynonymes.some((groupe) => groupe.includes(a) && groupe.includes(b))) return true;
  const [court, long] = a.length <= b.length ? [a, b] : [b, a];
  return ['ed', 'd', 'ing', 's', 'es'].some((fin) => long === court + fin);
}

/** Vrai si un mot est la négation de l'autre (`selected` / `unselected`, `active` / `inactive`) : deux états opposés, jamais une fusion. */
export function opposes(a: string, b: string): boolean {
  const [court, long] = a.length <= b.length ? [a, b] : [b, a];
  return ['un', 'non', 'non-', 'in', 'dis'].some((prefixe) => long === prefixe + court);
}

export function termeOuVarianteConnu(mot: string): boolean {
  return termeConnu(mot) || varianteConnue(mot);
}

type Decoupe = { readonly morceaux: readonly string[]; readonly approximatifs: number; readonly exacts: number };

/** Coupe un bloc de lettres en morceaux d'au moins trois lettres, dont un au moins exact et les autres connus ou fautifs. */
export function decouperUnBloc(bloc: string): string[] {
  const minuscule = bloc.toLowerCase();
  if (termeConnu(minuscule) || bloc.length > LONGUEUR_MAXIMALE_D_UN_BLOC || bloc.length < LONGUEUR_MINIMALE_D_UN_MORCEAU * 2) return [bloc];
  const solutions = new Map<number, Decoupe | null>();
  const meilleur = (a: Decoupe, b: Decoupe | null): Decoupe => !b || a.approximatifs < b.approximatifs
    || (a.approximatifs === b.approximatifs && a.morceaux.length < b.morceaux.length) ? a : b;
  function depuis(debut: number): Decoupe | null {
    if (debut === bloc.length) return { morceaux: [], approximatifs: 0, exacts: 0 };
    if (solutions.has(debut)) return solutions.get(debut)!;
    let gagnant: Decoupe | null = null;
    for (let fin = debut + LONGUEUR_MINIMALE_D_UN_MORCEAU; fin <= bloc.length; fin++) {
      const morceau = minuscule.slice(debut, fin);
      const exact = termeConnu(morceau) || formeConnue(morceau);
      if (!exact && !fauteConnue(morceau)) continue;
      const suite = depuis(fin);
      if (suite) gagnant = meilleur({ morceaux: [bloc.slice(debut, fin), ...suite.morceaux],
        approximatifs: suite.approximatifs + Number(!exact), exacts: suite.exacts + Number(exact) }, gagnant);
    }
    solutions.set(debut, gagnant);
    return gagnant;
  }
  const decoupe = depuis(0);
  return decoupe && decoupe.morceaux.length > 1 && decoupe.exacts > 0 ? [...decoupe.morceaux] : [bloc];
}

/**
 * Les mots d'un nom, en minuscules et en lettres seules : le nom est coupé aux non-lettres, aux passages de minuscule à majuscule et aux sigles,
 * puis chaque morceau par `decouperPourQuestions`. Le script de génération des mots connus et la mesure des faux positifs (E15.4) l'appellent.
 */
export function motsDUnNom(nom: string): string[] {
  return nom.split(/[^\p{L}\p{N}]+/u)
    .flatMap((morceau) => morceau.replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1\0$2').replace(FRONTIERE_D_UN_SIGLE, '$1\0$2').split('\0'))
    .filter((morceau) => /^\p{L}+$/u.test(morceau))
    .flatMap((morceau) => decouperPourQuestions(morceau.toLowerCase()))
    .flatMap((mot) => mot.split('-'))
    .filter((mot) => /^[a-z]+$/u.test(mot));
}

/** Recolle un nombre et le `xs` ou `xl` qui le suit : `5xl` est une taille, pas `5` et `xl`. */
function rassemblerLesTailles(morceaux: readonly string[]): string[] {
  const resultat: string[] = [];
  for (const morceau of morceaux) {
    const precedent = resultat[resultat.length - 1];
    if (precedent !== undefined && /^\p{N}+$/u.test(precedent) && /^x[sl]$/iu.test(morceau)) resultat[resultat.length - 1] = precedent + morceau;
    else resultat.push(morceau);
  }
  return resultat;
}

/**
 * Découpe un segment pour la détection des questions. Les séparateurs explicites, les chiffres et les sigles
 * coupent toujours ; la casse et les blocs soudés ne coupent que si chaque morceau est un terme connu
 * ou une faute proche. Un segment qui forme une propriété CSS usuelle devient ce terme composé,
 * et une taille (`5xl`, `2xs`) reste entière.
 */
export function decouperPourQuestions(segment: string): string[] {
  const compose = segment.replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1-$2').split(/[-_\s]+/u).filter(Boolean).join('-').toLowerCase();
  const termeCompose = TERMES_COMPOSES.includes(compose) ? compose : composesSoudes.get(compose.replace(/-/g, ''));
  if (termeCompose) return [termeCompose];
  const blocs = segment.split(/[-_\s]+/u).filter(Boolean)
    .flatMap((bloc) => rassemblerLesTailles(bloc.replace(FRONTIERE_D_UN_SIGLE, '$1\0$2').replace(/(\p{L})(\p{N})|(\p{N})(\p{L})/gu, '$1$3\0$2$4').split('\0')));
  return blocs.flatMap((bloc) => /\p{N}/u.test(bloc) || !/\p{L}/u.test(bloc) ? [bloc] : decouperUnBloc(bloc));
}

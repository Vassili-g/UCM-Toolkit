/**
 * Le rangement des constats d'alias d'un fichier en structure libre (P58, 3.9, 9.5 et étape 11). L'écran du mode Tokens dessine ces cartes
 * et `lisibilite.ts` applique ensemble les corrections d'un même défaut : les deux lisent ce rangement.
 *
 * Un défaut réunit les constats qu'un seul geste règle. Son état dit ce geste : `question` quand la correction change l'écran ou quand le
 * designer choisit une variable, `corriger` sans correction, `correction` quand rien ne change à l'écran.
 *
 * Une carte porte un défaut, ou tous ceux d'un composant quand il en a plusieurs. Le composant vient des dossiers que le designer a cochés
 * (`dossiersDeComposants.ts`). Un composant dont le seul défaut est sans correction ou sans effet rejoint les cartes de sa collection.
 */
import { hexaDeFigma } from '../emplois/couleur.js';
import { lireLesModesDAlias, type Constat } from './constat.js';
import { composantDuChemin, type DossierDeComposants } from './dossiersDeComposants.js';
import { lireUneCouleur } from './styles.js';
import { estUnEcartGarde } from './pairesDeGroupes.js';

export type EtatDeDefaut = 'question' | 'corriger' | 'correction';

export interface DefautDAlias {
  /** L'identifiant du premier constat. */
  readonly id: string;
  readonly etat: EtatDeDefaut;
  readonly constats: readonly Constat[];
}

export interface CarteDAlias {
  readonly id: string;
  /** Le composant dont la carte parle, avec les collections de ses variables ; absent quand elle en réunit plusieurs ou aucun. */
  readonly composant?: { readonly nom: string; readonly collections: readonly string[] };
  readonly defauts: readonly DefautDAlias[];
}

export const GENRES_D_ALIAS: readonly unknown[] = ['alias-attendu', 'alias-entre-groupes', 'mode-croise', 'dossier-hors-regle'];
const RANG_DE_L_ETAT: Readonly<Record<EtatDeDefaut, number>> = { question: 0, corriger: 1, correction: 2 };

/** Une correction d'alias demande confirmation dès qu'un fait retire la preuve du rendu ou de l'usage attendu. */
export function aliasCocheParDefaut(constat: Constat): boolean {
  return constat.faits.parDossierDeMode !== 'oui' && constat.faits.sansVoisineEnRegle !== 'oui' && constat.faits.renduIdentique === 'oui';
}

const texte = (constat: Constat, cle: string): string => String(constat.faits[cle] ?? '');
/** Le dossier de la variable d'un `alias-attendu` ou d'un `mode-croise`, dont le fait `variable` est le nom dans la collection. */
const dossierDeLaCarte = (constat: Constat): string => texte(constat, 'variable').split('/').slice(0, -1).join('/');

/** Vrai quand la correction change une couleur écrite blanche dans un seul mode. La couleur vient de `valeurAvant`, posé avant le premier rangement. */
export function blancheDansUnMode(constat: Constat): boolean {
  const { faits } = constat;
  if (faits.memeQueLesAutresModes !== 'oui' || faits.renduIdentique === 'oui' || lireLesModesDAlias(constat, 'modes').length !== 1 || typeof faits.valeurAvant !== 'string') return false;
  const couleur = lireUneCouleur(JSON.parse(faits.valeurAvant), 1);
  return couleur !== undefined && hexaDeFigma(couleur, { alpha: true }).toUpperCase() === '#FFFFFF';
}

export function etatDuDefaut(constat: Constat): EtatDeDefaut {
  if (constat.question !== undefined || constat.faits.genre === 'dossier-hors-regle') return 'question';
  if ((constat.corrections?.length ?? 0) === 0) return 'corriger';
  return constat.faits.renduIdentique === 'oui' ? 'correction' : 'question';
}

/** Le côté de la paire où est la variable, et son composant : les deux premiers dossiers sous ce côté. */
export function composantDeLAlias(constat: Constat): { cote: string; composant: string } {
  const collection = texte(constat, 'collection');
  const variable = texte(constat, 'variable');
  const cote = [texte(constat, 'groupeA'), texte(constat, 'groupeB')].find((groupe) => variable.startsWith(`${collection}/${groupe}/`)) ?? '';
  const relatif = variable.slice(`${collection}/${cote}/`.length).split('/');
  return { cote, composant: relatif.slice(0, -1).slice(0, 2).join('/') };
}

/** Le chemin de la variable d'un constat d'alias dans sa collection, ou celui de son dossier. */
export function cheminDeLAlias(constat: Constat): string {
  if (constat.faits.genre === 'dossier-hors-regle') return texte(constat, 'dossier');
  const variable = texte(constat, 'variable');
  // Le fait `variable` d'un alias entre groupes commence par la collection, celui des autres alias non.
  return constat.faits.genre === 'alias-entre-groupes' ? variable.slice(texte(constat, 'collection').length + 1) : variable;
}

/** Le composant d'un constat selon les dossiers cochés. */
const composantDuConstat = (constat: Constat, dossiers: readonly DossierDeComposants[]): string | null =>
  composantDuChemin(dossiers, texte(constat, 'collection'), cheminDeLAlias(constat), constat.faits.genre === 'dossier-hors-regle');

/** Vrai quand la variable garde sa carte : le designer y choisit une réponse qui ne vaut que pour elle. */
const seulDansSonDefaut = (constat: Constat): boolean => constat.question !== undefined || constat.faits.sansListe !== undefined || constat.faits.genre === 'dossier-hors-regle';

/** Pourquoi une variable sans correction n'a pas son lien : le titre et le geste d'une carte ne valent que pour une raison. */
function raisonDuLienManquant(constat: Constat): readonly unknown[] {
  const { faits } = constat;
  if (faits.genre === 'alias-entre-groupes') return ['lien-autre-groupe', faits.groupe, faits.autreGroupe];
  if (faits.genre === 'mode-croise') return ['lien-autre-mode'];
  // Une variable saisie dans un mode et liée ailleurs dans un autre se décrit par son lien : elle ne rejoint pas une variable sans aucun lien.
  return [texte(constat, 'modes') !== '', texte(constat, 'modesAilleurs') !== ''];
}

/** Hors composant, seuls les défauts à confirmer gardent leur règle et leurs modes. */
function cleOrdinaire(constat: Constat): string {
  const { faits } = constat;
  const etat = etatDuDefaut(constat);
  // Le nombre de variables de même valeur ne vaut que pour la sienne.
  if (etat === 'corriger' && seulDansSonDefaut(constat)) return constat.id;
  if (etat !== 'question') return JSON.stringify([etat, faits.collection, faits.sorte ?? 'variable',
    ...(etat === 'corriger' ? raisonDuLienManquant(constat) : [])]);
  if (seulDansSonDefaut(constat)) return constat.id;
  if (faits.genre === 'alias-entre-groupes') {
    const { cote, composant } = composantDeLAlias(constat);
    return JSON.stringify(['groupes', etat, faits.collection, faits.groupeA, faits.groupeB, cote, composant]);
  }
  if (faits.genre === 'mode-croise') return JSON.stringify(['croise', etat, faits.collection, faits.cibles, dossierDeLaCarte(constat)]);
  const blanches = blancheDansUnMode(constat);
  return JSON.stringify(['attendu', etat, blanches, faits.collection, faits.sorte, faits.cibles, faits.modes, faits.modesAilleurs, faits.memeQueLesAutresModes]);
}

/** La clé qui réunit les groupes d'un même dossier qu'un `alias-attendu` ne sépare que par ses modes ; `null` hors de ce cas. */
function cleDeDossier(groupe: readonly Constat[]): string | null {
  const [premier] = groupe;
  if (etatDuDefaut(premier) !== 'question' || premier.faits.genre !== 'alias-attendu' || seulDansSonDefaut(premier)) return null;
  const dossier = dossierDeLaCarte(premier);
  if (groupe.some((constat) => dossierDeLaCarte(constat) !== dossier)) return null;
  const { faits } = premier;
  return JSON.stringify([faits.collection, faits.sorte, faits.cibles, dossier, etatDuDefaut(premier), faits.memeQueLesAutresModes, blancheDansUnMode(premier)]);
}

function grouper<T>(elements: readonly T[], cle: (element: T) => string): T[][] {
  const groupes = new Map<string, T[]>();
  for (const element of elements) {
    const lue = cle(element);
    const groupe = groupes.get(lue);
    if (groupe) groupe.push(element); else groupes.set(lue, [element]);
  }
  return [...groupes.values()];
}

/** Les défauts des constats sans composant. */
function defautsOrdinaires(constats: readonly Constat[], rang: ReadonlyMap<string, number>): Constat[][] {
  const seuls: Constat[][] = [];
  const parDossier = new Map<string, Constat[]>();
  for (const groupe of grouper(constats, cleOrdinaire)) {
    const cle = cleDeDossier(groupe);
    if (cle === null) seuls.push(groupe);
    else parDossier.set(cle, [...(parDossier.get(cle) ?? []), ...groupe]);
  }
  return [...seuls, ...[...parDossier.values()].map((reunis) => reunis.sort((a, b) => rang.get(a.id)! - rang.get(b.id)!))];
}

/** La clé d'un défaut dans un composant. Toutes les corrections sans effet à l'écran font un seul défaut, que le designer coche d'un geste. */
function cleDansLeComposant(constat: Constat): string {
  const { faits } = constat;
  if (seulDansSonDefaut(constat)) return constat.id;
  const etat = etatDuDefaut(constat);
  if (etat === 'correction') return JSON.stringify([etat, faits.sorte]);
  if (faits.genre !== 'alias-attendu') return JSON.stringify([faits.genre, etat, faits.collection, faits.groupe, faits.autreGroupe, faits.cibles, faits.sorte]);
  const blanches = blancheDansUnMode(constat);
  return JSON.stringify(['attendu', etat, blanches, faits.collection, faits.sorte, faits.cibles, texte(constat, 'modes') !== '', texte(constat, 'modesAilleurs') !== '',
    ...(etat === 'question' ? [faits.modes, faits.memeQueLesAutresModes] : [])]);
}

/**
 * Les défauts d'un composant. Quand une question reprend dans un mode les liens des autres modes, les variables du même mode dont la couleur
 * ne change pas la rejoignent : le designer répond une fois pour tout le composant. Deux questions ne se réunissent pas ainsi, et celle des
 * couleurs blanches n'attire rien.
 */
function defautsDuComposant(constats: readonly Constat[]): Constat[][] {
  const reprise = (constat: Constat): string | null => (constat.faits.genre === 'alias-attendu' && constat.faits.memeQueLesAutresModes === 'oui' && !seulDansSonDefaut(constat)
    ? JSON.stringify([constat.faits.collection, constat.faits.sorte, constat.faits.cibles, constat.faits.modes, constat.faits.modesAilleurs]) : null);
  const questions = new Map(constats.flatMap((constat) => { const cle = reprise(constat); return cle !== null && etatDuDefaut(constat) === 'question' && !blancheDansUnMode(constat) ? [[cle, cleDansLeComposant(constat)] as const] : []; }));
  return grouper(constats, (constat) => (etatDuDefaut(constat) === 'question' ? undefined : questions.get(reprise(constat) ?? '')) ?? cleDansLeComposant(constat));
}

/** L'état du défaut : une question absorbe les corrections sans effet qui la rejoignent. */
const enDefaut = (constats: readonly Constat[]): DefautDAlias =>
  ({ id: constats[0].id, constats, etat: constats.map(etatDuDefaut).sort((a, b) => RANG_DE_L_ETAT[a] - RANG_DE_L_ETAT[b])[0] });

/** Les cartes d'alias : les questions d'abord, puis ce qui se corrige dans Figma, puis les corrections ; à état égal, les composants d'abord. Un écart gardé n'y est pas. */
export function rangerLesAlias(constats: readonly Constat[], dossiers: readonly DossierDeComposants[] = []): CarteDAlias[] {
  const rang = new Map(constats.map((constat, place) => [constat.id, place] as const));
  const noms = new Map<Constat, string>();
  const libres: Constat[] = [];
  const cartes: CarteDAlias[] = [];
  const concernes = constats.filter((constat) => GENRES_D_ALIAS.includes(constat.faits.genre) && !estUnEcartGarde(constat));
  for (const constat of concernes) {
    const nom = composantDuConstat(constat, dossiers);
    if (nom === null) libres.push(constat); else noms.set(constat, nom);
  }
  const composantDe = (membres: readonly Constat[]): Pick<CarteDAlias, 'composant'> => ({ composant: { nom: noms.get(membres[0])!, collections: [...new Set(membres.map((constat) => texte(constat, 'collection')))] } });
  for (const membres of grouper([...noms.keys()], (constat) => noms.get(constat)!.toLowerCase())) {
    const defauts = defautsDuComposant(membres).map(enDefaut);
    if (defauts.length === 1 && defauts[0].etat !== 'question') { libres.push(...membres); continue; }
    defauts.sort((a, b) => RANG_DE_L_ETAT[a.etat] - RANG_DE_L_ETAT[b.etat] || b.constats.length - a.constats.length);
    cartes.push({ id: membres[0].id, ...composantDe(membres), defauts });
  }
  libres.sort((a, b) => rang.get(a.id)! - rang.get(b.id)!);
  for (const membres of defautsOrdinaires(libres, rang)) {
    const composants = new Set(membres.map((constat) => noms.get(constat)?.toLowerCase()));
    cartes.push({ id: membres[0].id, ...(composants.size === 1 && !composants.has(undefined) ? composantDe(membres) : {}), defauts: [enDefaut(membres)] });
  }
  const place = ({ defauts }: CarteDAlias): number => RANG_DE_L_ETAT[defauts[0].etat] * 2 + (defauts.length > 1 ? 0 : 1);
  return cartes.sort((a, b) => place(a) - place(b) || rang.get(a.id)! - rang.get(b.id)!);
}

/**
 * Le contenu de `tokens.json` que le choix affiché produit, son empreinte et le verdict de 5.1 rejoué dessus ; puis la vérification
 * qui précède chaque publication et chaque téléchargement : empreinte, points bloquants de l'export, garde de l'export filtré.
 * Aucune lecture : la lecture des variables et celle du dépôt sont celles de l'appelant.
 */
import { empreinteDuTexte } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { phraseDe } from 'ucm-plugin-socle/src/composant/contract/localisation';
import type { PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';
import { jugerLeDepot } from '../depot';
import type { EtatDuDepot, LectureDuDepot } from '../depot';
import { cocherUneLibrary, rapprocherLeChoix } from './choix';
import type { EtatDuChoix } from './choix';
import { releverLesCollections } from './collections';
import { TokensExportError, construireLesTokens, construireSansLesPertes, memoireDeLaLecture } from './exportTokens';
import type { LectureDesVariables, TokensExport } from './exportTokens';
import type { ConstatDeCollection } from './collections';
import { constatsDeLaGarde, garderLExportFiltre } from './garde';
import { vueDuChoix } from './vueDuChoix';

/**
 * Un point bloquant de l'export, tel que la carte commune le rend : ce que `verifierLExport` refuse, montré avant le clic. Les `nodeIds` ne
 * partent pas : un point du fichier ne désigne aucun calque.
 */
export type PointBloquant = Pick<PointACorriger, 'famille' | 'titre' | 'impact' | 'action'> & { severite: 'danger'; elements?: string[] };

/**
 * `verdict` est `null` sans dépôt lu (export local, dépôt non lu) : il n'y a rien à juger. `depot` dit lequel des deux, car le pied ne
 * se grise pas pareil. `warnings` : les avertissements non bloquants de l'export, que la carte des tokens montre à vérifier ; les points
 * `danger` en sont absents. `bloquants` : ces points `danger`, que la carte des tokens montre en tête et qui grisent le pied. La garde de
 * l'export filtré ne tourne qu'au clic (`verifierLExport`) : elle construit l'export complet, trop lent pour chaque case cochée.
 */
export type ContenuConstruit =
  | { contenu: string; empreinte: string; verdict: { jumeau: LectureDuDepot['jumeau']; refus: string | null } | null; depot: EtatDuDepot['etat']; erreur: null; warnings: string[]; bloquants: PointBloquant[] }
  | { contenu: null; empreinte: null; verdict: null; depot: EtatDuDepot['etat']; erreur: string; warnings: string[]; bloquants: PointBloquant[] };

export function construireLeContenu(lecture: LectureDesVariables, choix: EtatDuChoix, depot: EtatDuDepot): ContenuConstruit {
  try {
    const sortie = construireLesTokens(lecture, choix);
    const { content, warnings, parties } = sortie;
    return {
      contenu: content,
      empreinte: empreinteDuTexte(content),
      verdict: depot.etat === 'lu' ? jugerLeDepot(depot, { kind: 'tokens', filename: 'tokens.json', content, warnings }) : null,
      depot: depot.etat,
      erreur: null,
      warnings: warnings.filter((phrase) => parties.get(phrase)?.severite !== 'danger'),
      bloquants: pointsDanger(sortie).map(pointBloquant),
    };
  } catch (erreur) {
    if (erreur instanceof TokensExportError) return { contenu: null, empreinte: null, verdict: null, depot: depot.etat, erreur: erreur.message, warnings: [], bloquants: [] };
    throw erreur;
  }
}

/** Le refus quand le fichier ou le choix a changé depuis le contenu annoncé par le pied. */
export const CONTENU_CHANGE = 'Le fichier ou le choix a changé depuis l’affichage. Actualisez dans le plugin avant de publier.';

/**
 * Ce que la vérification rend : le contenu à écrire avec ses avertissements, ou le refus à dire au designer. `points` : les
 * points bloquants que le refus résume, que le sandbox envoie un à un ; vide quand le refus n'en porte pas.
 */
export type ExportVerifie =
  | { ok: true; contenu: string; warnings: string[] }
  | { ok: false; refus: string; points: readonly PointACorriger[] };

/** L'export de référence de la garde : tous les éléments du fichier cochés, chaque library lue comprise. */
function choixComplet(lecture: LectureDesVariables): EtatDuChoix {
  let etat = rapprocherLeChoix(releverLesCollections(lecture), null);
  for (const { key } of etat.libraries) etat = cocherUneLibrary(etat, key, true);
  return etat;
}

const referencesParLecture = new WeakMap<LectureDesVariables, Record<string, unknown>>();
/** Compte les exports de référence construits, pour que les tests prouvent qu'une seconde vérification sur la même lecture n'en reconstruit aucun. */
export const compteursDeLaReference = { construites: 0, verdictsCalcules: 0 };
const verdictsParLecture = new WeakMap<LectureDesVariables, Map<string, ExportVerifie>>();

/**
 * L'export de référence de la garde, gardé par lecture : chaque clic reconstruisait le même fichier complet. Il se construit sans
 * les constats des modes perdus, que `bloquantsDeLExport` ne lit pas (il ne lit que l'arbre, que la garde ne modifie pas). La lecture
 * est neuve à chaque lecture de Figma, donc la mémoire ne survit pas à un changement du fichier.
 */
function referenceDeLaLecture(lecture: LectureDesVariables): Record<string, unknown> {
  const connue = referencesParLecture.get(lecture);
  if (connue) return connue;
  compteursDeLaReference.construites += 1;
  const reference = JSON.parse(construireSansLesPertes(lecture, choixComplet(lecture), false).content);
  referencesParLecture.set(lecture, reference);
  return reference;
}

/**
 * Les clés des variables que les points bloquants nomment, sur la ligne « collection / variable » que le constat des modes perdus
 * écrit. La garde ne compte pas une seconde fois leurs pertes de contexte.
 */
function clesNommees(lecture: LectureDesVariables, points: readonly PointACorriger[]): Set<string> {
  const collections = new Map([...lecture.collections, ...lecture.collectionsDistantes].map(({ id, name }) => [id, name]));
  const parNom = new Map([...lecture.variables, ...lecture.variablesDistantes]
    .map((variable) => [`${collections.get(variable.variableCollectionId) ?? ''} / ${variable.name}`, variable.key]));
  const cles = points.flatMap(({ elements }) => elements ?? []).flatMap((nom) => parNom.get(nom) ?? []);
  return new Set(cles);
}

/** Les points `danger` de l'export : seul filtre de la sévérité, que le contenu construit montre avant le clic et que Publier refuse. */
function pointsDanger(sortie: TokensExport): PointACorriger[] {
  return [...sortie.parties.values()].filter(({ severite }) => severite === 'danger');
}

/** Les points qui refusent la publication au clic : les points `danger`, puis les écarts de la garde avec l'export complet. */
function bloquantsDeLExport(lecture: LectureDesVariables, sortie: TokensExport, complet: Record<string, unknown>): PointACorriger[] {
  const danger = pointsDanger(sortie);
  const ecarts = garderLExportFiltre(JSON.parse(sortie.content), complet, { modesPerdus: clesNommees(lecture, danger) });
  return [...danger, ...constatsDeLaGarde(ecarts)];
}

function pointBloquant({ famille, titre, impact, action, elements }: PointACorriger): PointBloquant {
  return { severite: 'danger', famille, titre, impact, action, ...(elements ? { elements: [...elements] } : {}) };
}

/** Un seul texte pour tous les points qui refusent : le premier en entier, le nombre des autres. */
function refusDesPoints(points: readonly PointACorriger[]): string {
  const autres = points.length - 1;
  const suite = autres === 0 ? '' : ` ${autres === 1 ? '1 autre point bloquant suit' : `${autres} autres points bloquants suivent`}.`;
  return `La publication du fichier de tokens est bloquée. ${phraseDe(points[0])}${suite}`;
}

/**
 * Le refus d'une cible de library que Figma ne rend pas : le premier constat en entier, le nombre des autres.
 */
function refusDesCibles(constats: readonly ConstatDeCollection[]): string {
  const [premier] = constats;
  const { nom, collectionNom } = premier.variables[0];
  const autres = constats.length - 1;
  const suite = autres === 0 ? '' : ` ${autres === 1 ? '1 autre cible illisible suit' : `${autres} autres cibles illisibles suivent`}.`;
  return `La publication du fichier de tokens est bloquée. La variable « ${collectionNom} / ${nom} » utilise une variable de library que Figma ne peut pas lire. Activez cette library dans ce fichier Figma. Actualisez ensuite dans le plugin.${suite}`;
}

/**
 * Reconstruit le contenu du choix depuis une lecture neuve de Figma, puis le refuse s'il n'est pas celui que le pied annonçait
 * (`empreinte`), s'il atteint une cible de library illisible (M15), s'il porte un point bloquant de l'export (`danger`), ou si la garde
 * de 1.17 trouve un écart avec l'export complet du même fichier. Un téléchargement passe par la même vérification que la publication. `construire` n'a qu'un usage : un test y glisse
 * un export altéré, puisque le moteur seul ne produit jamais d'écart.
 */
export function verifierLExport(
  lecture: LectureDesVariables,
  choix: EtatDuChoix,
  empreinte: string | null,
  construire: typeof construireLesTokens = construireLesTokens,
): ExportVerifie {
  if (construire !== construireLesTokens) return calculerLeVerdict(lecture, choix, empreinte, construire);
  // Le verdict ne dépend que de la lecture, du choix et de l'empreinte, refus compris : une relecture de Figma vide la mémoire.
  return memoireDeLaLecture(verdictsParLecture, lecture).garder(JSON.stringify([choix, empreinte]), () => calculerLeVerdict(lecture, choix, empreinte, construire));
}

function calculerLeVerdict(lecture: LectureDesVariables, choix: EtatDuChoix, empreinte: string | null, construire: typeof construireLesTokens): ExportVerifie {
  compteursDeLaReference.verdictsCalcules += 1;
  let sortie: TokensExport;
  let complet: Record<string, unknown>;
  try {
    sortie = construire(lecture, choix);
    if (empreinteDuTexte(sortie.content) !== empreinte) return { ok: false, refus: CONTENU_CHANGE, points: [] };
    // Le paramètre de test contourne la mémoire : l'export altéré qu'il glisse doit servir aussi à la référence.
    complet = construire === construireLesTokens ? referenceDeLaLecture(lecture) : JSON.parse(construire(lecture, choixComplet(lecture)).content);
  } catch (erreur) {
    if (erreur instanceof TokensExportError) return { ok: false, refus: erreur.message, points: [] };
    throw erreur;
  }
  const illisibles = vueDuChoix(lecture, choix).blocages;
  if (illisibles.length > 0) return { ok: false, refus: refusDesCibles(illisibles), points: [] };
  const points = bloquantsDeLExport(lecture, sortie, complet);
  return points.length > 0 ? { ok: false, refus: refusDesPoints(points), points } : { ok: true, contenu: sortie.content, warnings: sortie.warnings };
}

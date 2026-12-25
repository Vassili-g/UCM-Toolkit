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
import { cocherUneLibrary, rapprocherLeChoix, styleChoisi } from './choix';
import { cheminDuStyle, stylesAConstruire } from './stylesComposes';
import type { EtatDuChoix } from './choix';
import { releverLesCollections } from './collections';
import { TokensExportError, construireLesTokens, construireSansLesPertes, memoireDeLaLecture } from './exportTokens';
import type { LectureDesVariables, TokensExport } from './exportTokens';
import type { ConstatDeCollection } from './collections';
import { constatsDeLaGarde, garderAvecLaReference, tableDeReference, type TableDeReference } from './garde';
import { vueDuChoix } from './vueDuChoix';
import { sortiesAffichees, sortiesDuContenu } from './sorties';
import type { SortiesDuContenu, SortiesDuDepot } from './sorties';

/**
 * Un point bloquant de l'export, tel que la carte commune le rend : ce que `verifierLExport` refuse, montré avant le clic. Les `nodeIds` ne
 * partent pas : un point du fichier ne désigne aucun calque.
 */
export type PointBloquant = Pick<PointACorriger, 'famille' | 'titre' | 'impact' | 'action'> & { severite: 'danger'; elements?: string[] };

/** Un constat à vérifier de l'export, tel que la carte commune le rend : la forme d'un `PointBloquant` sans `severite`, donc orange et sans effet sur Publier. */
export type PointAVerifier = Omit<PointBloquant, 'severite'>;

/**
 * `verdict` est `null` sans dépôt lu (export local, dépôt non lu) : il n'y a rien à juger. `depot` dit lequel des deux, car le pied ne
 * se grise pas pareil. `warnings` : les avertissements non bloquants de l'export, que la carte des tokens montre à vérifier ; les points
 * `danger` en sont absents. `bloquants` : ces points `danger`, que la carte des tokens montre en tête et qui grisent le pied. La garde de
 * l'export filtré ne tourne qu'au clic (`verifierLExport`) : elle construit l'export complet, trop lent pour chaque case cochée.
 * `sorties` : le réglage effectif des fichiers pour le code et l'état de chaque fichier ; absent sans dépôt lu. `aVerifier` : les tokens
 * que le kit refuse d'écrire dans ces fichiers, un point par collection et par sorte de refus ; ils ne bloquent pas Publier.
 */
export type ContenuConstruit =
  | { contenu: string; empreinte: string; verdict: { jumeau: LectureDuDepot['jumeau']; refus: string | null } | null; depot: EtatDuDepot['etat']; erreur: null; warnings: string[]; bloquants: PointBloquant[]; aVerifier: PointAVerifier[]; sorties?: SortiesDuContenu }
  | { contenu: null; empreinte: null; verdict: null; depot: EtatDuDepot['etat']; erreur: string; warnings: string[]; bloquants: PointBloquant[]; aVerifier: PointAVerifier[]; sorties?: SortiesDuContenu };

/**
 * `sortis` : les fichiers que la dernière publication de ce dépôt a sortis (`EnvoiRange.sortis`), qui seuls autorisent le retrait d'un `.json`.
 */
export function construireLeContenu(lecture: LectureDesVariables, choix: EtatDuChoix, depot: EtatDuDepot, sortis?: readonly string[]): ContenuConstruit {
  try {
    const sortie = construireLesTokens(lecture, choix);
    const { content, warnings, parties } = sortie;
    const sorties = depot.etat === 'lu' ? sortiesDuContenu(content, depot.sorties, sortis, () => releverLesCollections(lecture).collections) : null;
    return {
      contenu: content,
      empreinte: empreinteDuTexte(content),
      verdict: depot.etat === 'lu' ? jugerLeDepot(depot, { kind: 'tokens', filename: 'tokens.json', content, warnings }) : null,
      depot: depot.etat,
      erreur: null,
      warnings: warnings.filter((phrase) => parties.get(phrase)?.severite !== 'danger'),
      bloquants: [...pointsDanger(sortie), ...(sorties?.points ?? [])].map(pointBloquant),
      aVerifier: (sorties?.refus ?? []).map(pointAVerifier),
      ...(sorties && depot.etat === 'lu' && depot.sorties ? { sorties: sortiesAffichees(depot.sorties, sorties.fichiers, content, depot.path) } : {}),
    };
  } catch (erreur) {
    if (erreur instanceof TokensExportError) return { contenu: null, empreinte: null, verdict: null, depot: depot.etat, erreur: erreur.message, warnings: [], bloquants: [], aVerifier: [] };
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

const referencesParLecture = new WeakMap<LectureDesVariables, TableDeReference>();
/** Compte les exports de référence construits, pour que les tests prouvent qu'une seconde vérification sur la même lecture n'en reconstruit aucun. */
export const compteursDeLaReference = { construites: 0, verdictsCalcules: 0 };
const verdictsParLecture = new WeakMap<LectureDesVariables, Map<string, ExportVerifie>>();

/**
 * L'export de référence de la garde, gardé par lecture : chaque clic reconstruisait le même fichier complet. Il se construit sans
 * les constats des modes perdus, que `bloquantsDeLExport` ne lit pas (il ne lit que l'arbre, que la garde ne modifie pas). La lecture
 * est neuve à chaque lecture de Figma, donc la mémoire ne survit pas à un changement du fichier.
 */
function referenceDeLaLecture(lecture: LectureDesVariables): TableDeReference {
  const connue = referencesParLecture.get(lecture);
  if (connue) return connue;
  compteursDeLaReference.construites += 1;
  const reference = tableDeReference(JSON.parse(construireSansLesPertes(lecture, choixComplet(lecture), false).content));
  referencesParLecture.set(lecture, reference);
  return reference;
}

/** Les points `danger` de l'export : seul filtre de la sévérité, que le contenu construit montre avant le clic et que Publier refuse. */
function pointsDanger(sortie: TokensExport): PointACorriger[] {
  return [...sortie.parties.values()].filter(({ severite }) => severite === 'danger');
}

/** Les points qui refusent la publication au clic : les points `danger`, puis les écarts de la garde avec l'export complet. */
function bloquantsDeLExport(sortie: TokensExport, complet: TableDeReference, lecture: LectureDesVariables, choix: EtatDuChoix | undefined): PointACorriger[] {
  const danger = pointsDanger(sortie);
  const stylesEcartes = new Set(stylesAConstruire(lecture).flatMap(([sorte, styles]) => styles
    .flatMap(({ name }) => styleChoisi(choix, sorte, name) ? [] : [cheminDuStyle(sorte, name)])));
  const ecarts = garderAvecLaReference(JSON.parse(sortie.content), complet, { modesPerdus: sortie.clesAuxModesPerdus, stylesEcartes });
  return [...danger, ...constatsDeLaGarde(ecarts)];
}

function pointBloquant({ famille, titre, impact, action, elements }: PointACorriger): PointBloquant {
  return { severite: 'danger', famille, titre, impact, action, ...(elements ? { elements: [...elements] } : {}) };
}

function pointAVerifier({ famille, titre, impact, action, elements }: PointACorriger): PointAVerifier {
  return { famille, titre, impact, action, ...(elements ? { elements: [...elements] } : {}) };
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
  sorties?: SortiesDuDepot,
): ExportVerifie {
  if (construire !== construireLesTokens) return calculerLeVerdict(lecture, choix, empreinte, construire, sorties);
  // Le verdict ne dépend que de la lecture, du choix, de l'empreinte et du réglage des sorties, refus compris : une relecture de Figma vide la mémoire.
  const cle = JSON.stringify([choix, empreinte, sorties?.reglages ?? null, sorties?.champsInvalides ?? null]);
  return memoireDeLaLecture(verdictsParLecture, lecture).garder(cle, () => calculerLeVerdict(lecture, choix, empreinte, construire, sorties));
}

function calculerLeVerdict(lecture: LectureDesVariables, choix: EtatDuChoix, empreinte: string | null, construire: typeof construireLesTokens, reglees?: SortiesDuDepot): ExportVerifie {
  compteursDeLaReference.verdictsCalcules += 1;
  let sortie: TokensExport;
  let complet: TableDeReference;
  try {
    sortie = construire(lecture, choix);
    if (empreinteDuTexte(sortie.content) !== empreinte) return { ok: false, refus: CONTENU_CHANGE, points: [] };
    // Le paramètre de test contourne la mémoire : l'export altéré qu'il glisse doit servir aussi à la référence.
    complet = construire === construireLesTokens ? referenceDeLaLecture(lecture) : tableDeReference(JSON.parse(construire(lecture, choixComplet(lecture)).content));
  } catch (erreur) {
    if (erreur instanceof TokensExportError) return { ok: false, refus: erreur.message, points: [] };
    throw erreur;
  }
  const illisibles = vueDuChoix(lecture, choix).blocages;
  if (illisibles.length > 0) return { ok: false, refus: refusDesCibles(illisibles), points: [] };
  // Seul le réglage refusé bloque avec les points de l'export : un token que le kit refuse n'empêche que les fichiers pour le code, et `tokens.json` se publie.
  const sorties = sortiesDuContenu(sortie.content, reglees, undefined, () => releverLesCollections(lecture).collections);
  const points = [...bloquantsDeLExport(sortie, complet, lecture, choix), ...(sorties?.points ?? [])];
  return points.length > 0 ? { ok: false, refus: refusDesPoints(points), points } : { ok: true, contenu: sortie.content, warnings: sortie.warnings };
}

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
import { TokensExportError, construireLesTokens } from './exportTokens';
import type { LectureDesVariables, TokensExport } from './exportTokens';
import type { ConstatDeCollection } from './collections';
import { constatsDeLaGarde, garderLExportFiltre } from './garde';
import { vueDuChoix } from './vueDuChoix';

/**
 * `verdict` est `null` sans dépôt lu (export local, dépôt non lu) : il n'y a rien à juger. `depot` dit lequel des deux, car le pied
 * ne se grise pas pareil. `warnings` : les avertissements non bloquants de l'export, que la carte des tokens montre à vérifier ; les
 * points `danger` en sont absents, car ils refusent déjà Publier (`verifierLExport`).
 */
export type ContenuConstruit =
  | { contenu: string; empreinte: string; verdict: { jumeau: LectureDuDepot['jumeau']; refus: string | null } | null; depot: EtatDuDepot['etat']; erreur: null; warnings: string[] }
  | { contenu: null; empreinte: null; verdict: null; depot: EtatDuDepot['etat']; erreur: string; warnings: string[] };

export function construireLeContenu(lecture: LectureDesVariables, choix: EtatDuChoix, depot: EtatDuDepot): ContenuConstruit {
  try {
    const { content, warnings, parties } = construireLesTokens(lecture, choix);
    return {
      contenu: content,
      empreinte: empreinteDuTexte(content),
      verdict: depot.etat === 'lu' ? jugerLeDepot(depot, { kind: 'tokens', filename: 'tokens.json', content, warnings }) : null,
      depot: depot.etat,
      erreur: null,
      warnings: warnings.filter((phrase) => parties.get(phrase)?.severite !== 'danger'),
    };
  } catch (erreur) {
    if (erreur instanceof TokensExportError) return { contenu: null, empreinte: null, verdict: null, depot: depot.etat, erreur: erreur.message, warnings: [] };
    throw erreur;
  }
}

/** Le refus quand le contenu relu n'est plus celui que le pied annonçait : le fichier ou le choix a changé. Texte provisoire (7.1). */
export const CONTENU_CHANGE = 'Le fichier ou le choix a changé depuis l’affichage. Actualisez, puis publiez.';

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

/** Un seul texte pour tous les points qui refusent : le premier en entier, le nombre des autres. */
function refusDesPoints(points: readonly PointACorriger[]): string {
  const autres = points.length - 1;
  const suite = autres === 0 ? '' : ` ${autres === 1 ? '1 autre point bloquant suit' : `${autres} autres points bloquants suivent`}.`;
  return `Le fichier de tokens ne part pas. ${phraseDe(points[0])}${suite}`;
}

/**
 * Le refus d'une cible de library que Figma ne rend pas : le premier constat en entier, le nombre des autres. Texte provisoire
 * (7.1, `_local/p23/TEXTES-HORS-CATALOGUE.txt`) ; l'interface porte déjà le constat complet sur sa carte.
 */
function refusDesCibles(constats: readonly ConstatDeCollection[]): string {
  const [premier] = constats;
  const { nom, collectionNom } = premier.variables[0];
  const autres = constats.length - 1;
  const suite = autres === 0 ? '' : ` ${autres === 1 ? '1 autre cible illisible suit' : `${autres} autres cibles illisibles suivent`}.`;
  return `Le fichier de tokens ne part pas. La variable « ${collectionNom} / ${nom} » atteint une variable de library que Figma ne rend pas. Rendez la library accessible, puis actualisez.${suite}`;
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
  let sortie: TokensExport;
  let complet: Record<string, unknown>;
  try {
    sortie = construire(lecture, choix);
    if (empreinteDuTexte(sortie.content) !== empreinte) return { ok: false, refus: CONTENU_CHANGE, points: [] };
    complet = JSON.parse(construire(lecture, choixComplet(lecture)).content);
  } catch (erreur) {
    if (erreur instanceof TokensExportError) return { ok: false, refus: erreur.message, points: [] };
    throw erreur;
  }
  const illisibles = vueDuChoix(lecture, choix).blocages;
  if (illisibles.length > 0) return { ok: false, refus: refusDesCibles(illisibles), points: [] };
  const bloquants = [...sortie.parties.values()].filter(({ severite }) => severite === 'danger');
  const ecarts = garderLExportFiltre(JSON.parse(sortie.content), complet, { modesPerdus: clesNommees(lecture, bloquants) });
  const points = [...bloquants, ...constatsDeLaGarde(ecarts)];
  return points.length > 0 ? { ok: false, refus: refusDesPoints(points), points } : { ok: true, contenu: sortie.content, warnings: sortie.warnings };
}

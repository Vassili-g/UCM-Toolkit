/**
 * Ce que le tableau de l'explorateur montre pour une carte de noms du mode Tokens (P60, recherche, section 4) : les variables d'un
 * renommage, d'une question ou d'un nom publié, ou une collection.
 *
 * Nomenclature identifie un objet par `JSON.stringify([sorte, identifiant Figma])` (`inventaireDeNoms.ts` du socle). Un identifiant que
 * le relevé ne connaît plus sort de la désignation : le nom ne le remplace jamais.
 */
import type { NomPublie } from '@ucm-kit/core/nommage';
import { decouperSegment } from '@ucm-kit/core/referentiel';
import type { Index } from '../../indexation';
import type { LigneVue, QuestionVue } from '../../messages/nomenclature';
import { emploieUneForme } from '../recherche/requete';
import { INTROUVABLE, desVariables, presente, reunirLesVariables, unDossier, type Issue } from './designation';

function identifiantFigma(identite: string, sorte: 'variable' | 'collection'): string | undefined {
  try {
    const parties: unknown = JSON.parse(identite);
    return Array.isArray(parties) && parties[0] === sorte && typeof parties[1] === 'string' ? parties[1] : undefined;
  } catch {
    return undefined;
  }
}

const lesVariables = (index: Index, ids: readonly string[]): Issue =>
  desVariables(reunirLesVariables(index, ids.filter((id) => index.variables.has(id)).map((id) => presente(index, id))));

const lesIdentifiants = (identites: readonly string[], sorte: 'variable' | 'collection'): string[] =>
  identites.flatMap((identite) => identifiantFigma(identite, sorte) ?? []);

/** La collection que Nomenclature désigne par cette identité. */
export function designationDUneCollection(identite: string, index: Index): Issue {
  const id = identifiantFigma(identite, 'collection');
  return id !== undefined && index.collections.has(id) ? unDossier(id, []) : INTROUVABLE;
}

/**
 * Un groupe de renommages, avec toutes ses pages de lignes : ses variables. Sans ligne de variable, la collection qu'il renomme ; deux
 * collections n'en désignent aucune.
 */
export function designationDesRenommages(lignes: readonly Pick<LigneVue, 'id'>[], index: Index): Issue {
  const identites = lignes.map(({ id }) => id);
  const variables = lesIdentifiants(identites, 'variable');
  if (variables.length > 0) return lesVariables(index, variables);
  const collections = new Set(identites.filter((identite) => identifiantFigma(identite, 'collection') !== undefined));
  return collections.size === 1 ? designationDUneCollection([...collections][0]!, index) : INTROUVABLE;
}

/**
 * Vrai quand le nom écrit un des mots : un segment entier ou un de ses mots (`emploieUneForme`), ou des mots qui se suivent dans un
 * segment tel que le kit le découpe, pour un terme de plusieurs mots (`stress-test` dans `StressTest`).
 */
function ecritUnMot(nom: string, mots: readonly string[]): boolean {
  if (emploieUneForme(nom, mots)) return true;
  const segments = nom.split('/').map((segment) => `-${decouperSegment(segment).join('-').toLowerCase()}-`);
  return mots.some((mot) => segments.some((segment) => segment.includes(`-${mot.toLowerCase()}-`)));
}

/** `analysees` : les collections que Nomenclature analyse (`Bilan.collections`) ; les variables des autres ne comptent pas. */
export function designationDUneQuestion(question: QuestionVue, index: Index, analysees: ReadonlySet<string>): Issue {
  // La clé d'une question de collection est `collection:` suivi de l'identité (`questions.ts` du kit) ; la vue ne la porte pas ailleurs.
  if (question.type === 'collection') return designationDUneCollection(question.cle.slice('collection:'.length), index);
  const termes = question.type === 'paire' ? question.termes : [question.terme];
  // Le mot exact, sans les formes tolérées de `formesDuTerme` : la carte compte les noms qui écrivent ce mot.
  const formes = termes.map(({ mot }) => mot);
  // Nomenclature ne lit que les variables locales des collections qu'elle analyse.
  return lesVariables(index, index.releve.variables
    .filter((variable) => !variable.distante && analysees.has(variable.collection) && ecritUnMot(variable.nom, formes))
    .map(({ id }) => id));
}

export function designationDUnNomPublie({ id }: Pick<NomPublie, 'id'>, index: Index): Issue {
  return lesVariables(index, lesIdentifiants([id], 'variable'));
}

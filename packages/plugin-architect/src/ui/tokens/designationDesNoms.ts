/**
 * Ce que le tableau de l'explorateur montre pour une carte de noms du mode Tokens (P60, recherche, section 4) : les variables d'un
 * renommage, d'une question ou d'un nom publié, ou une collection.
 *
 * Nomenclature identifie un objet par son identité (`inventaireDeNoms.ts` du socle), non par son identifiant Figma. Un identifiant que le
 * relevé ne connaît plus sort de la désignation : le nom ne le remplace jamais.
 */
import type { NomPublie } from '@ucm-kit/core/nommage';
import { identifiantFigma } from 'ucm-plugin-socle/src/inventaireDeNoms';
import type { Index } from '../../indexation';
import type { LigneVue, QuestionVue } from '../../messages/nomenclature';
import { motsDuSegment, suiteDeMots } from '../recherche/requete';
import { INTROUVABLE, desVariables, presente, reunirLesVariables, unDossier, type Issue } from './designation';

const lesVariables = (index: Index, ids: readonly string[]): Issue =>
  desVariables(reunirLesVariables(index, ids.filter((id) => index.variables.has(id)).map((id) => presente(index, id))));

const lesIdentifiants = (identites: readonly string[], sorte: 'variable' | 'collection'): string[] =>
  identites.flatMap((identite) => identifiantFigma(identite, sorte) ?? []);

/** Vrai quand le renommage de cette identité change un nom de la collection, le sien compris : le filtre de l'arbre le retient. */
export function estDansLaCollection(identite: string, collection: string, index: Index | null): boolean {
  if (identifiantFigma(identite, 'collection') === collection) return true;
  const id = identifiantFigma(identite, 'variable');
  return id !== undefined && index?.variables.get(id)?.collection === collection;
}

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

interface NomDecoupe {
  readonly id: string;
  readonly collection: string;
  /** Chaque segment entier et chacun de ses mots, en minuscules. */
  readonly mots: ReadonlySet<string>;
  readonly suites: readonly string[];
}

/** Les noms des variables locales, découpés une fois par relevé : chaque carte de question les relit. */
const nomsDesIndex = new WeakMap<Index, readonly NomDecoupe[]>();

function nomsDecoupes(index: Index): readonly NomDecoupe[] {
  const connus = nomsDesIndex.get(index);
  if (connus) return connus;
  const noms = index.releve.variables.filter(({ distante }) => !distante).map(({ id, collection, nom }): NomDecoupe => {
    const segments = nom.split('/');
    return {
      id, collection, suites: segments.map(suiteDeMots),
      mots: new Set(segments.flatMap((segment) => [segment.toLocaleLowerCase('fr'), ...motsDuSegment(segment)])),
    };
  });
  nomsDesIndex.set(index, noms);
  return noms;
}

/** `analysees` : les collections que Nomenclature analyse (`Bilan.collections`) ; les variables des autres ne comptent pas. */
export function designationDUneQuestion(question: QuestionVue, index: Index, analysees: ReadonlySet<string>): Issue {
  // La clé d'une question de collection est `collection:` suivi de l'identité (`questions.ts` du kit) ; la vue ne la porte pas ailleurs.
  if (question.type === 'collection') return designationDUneCollection(question.cle.slice('collection:'.length), index);
  const termes = question.type === 'paire' ? question.termes : [question.terme];
  // Le mot exact, sans les formes tolérées de `formesDuTerme` : la carte compte les noms qui écrivent ce mot.
  // Un nom l'écrit comme la recherche `terme:` (`emploieUneForme`), ou par un mot que le kit sépare dans un nom soudé.
  const formes = termes.map(({ mot }) => ({ mot: mot.toLocaleLowerCase('fr'), suite: suiteDeMots(mot) }));
  // Nomenclature ne lit que les variables locales des collections qu'elle analyse.
  return lesVariables(index, nomsDecoupes(index)
    .filter(({ collection, mots, suites }) => analysees.has(collection) && formes.some(({ mot, suite }) => mots.has(mot) || suites.some((ecrite) => ecrite.includes(suite))))
    .map(({ id }) => id));
}

export function designationDUnNomPublie({ id }: Pick<NomPublie, 'id'>, index: Index): Issue {
  return lesVariables(index, lesIdentifiants([id], 'variable'));
}

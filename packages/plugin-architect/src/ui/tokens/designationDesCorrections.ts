/**
 * Ce que le tableau de l'explorateur montre pour une carte à cocher ou une carte de style du mode Tokens (P60, recherche, section 4) : les
 * variables où le designer agit, avec les repères et la réunion de `designation.ts`.
 *
 * Une correction désigne la variable qu'elle modifie ou crée, jamais la nouvelle cible d'un alias. Un style désigne les variables que sa
 * carte propose, jamais la variable périmée qu'il lie encore.
 */
import { GENRE_HORS_DU_GROUPE, type Constat, type Correction, type CreationDeVariable } from '@ucm-kit/core/controles';
import type { Index } from '../../indexation';
import {
  INTROUVABLE, SANS_CARTE, STYLE_SANS_VARIABLE, absente, desCles, desVariables, designationDesConstats, modesDuConstat, presente,
  reperesDeCollection, reunirLesVariables, type Issue,
} from './designation';

/** L'union des variables désignées. Sans aucune, `introuvable` l'emporte sur les autres raisons. */
function reunion(index: Index, issues: readonly Issue[]): Issue {
  const variables = issues.flatMap((issue) => (issue.sorte === 'variables' ? issue.variables : []));
  if (variables.length > 0) return { sorte: 'variables', variables: reunirLesVariables(index, variables) };
  return issues.find((issue) => issue.sorte === 'aucune' && issue.raison === 'introuvable') ?? issues[0] ?? SANS_CARTE;
}

// ---------- Les corrections ----------

const laCible = (index: Index, cle: string | undefined, modes: readonly string[] = []): Issue =>
  (cle === undefined ? INTROUVABLE : desCles(index, [cle], () => modes));

/** La variable à créer ; créée depuis l'analyse, elle porte ce nom exact dans sa collection et prend son identifiant. */
function laCreation(index: Index, { collection, nom, type }: CreationDeVariable): Issue {
  if (!index.collections.has(collection) || nom === '') return INTROUVABLE;
  const creee = reperesDeCollection(index, collection).parNom.get(nom);
  return creee === undefined ? absente(collection, nom, type) : desVariables([presente(index, creee)]);
}

type Designateur = (correction: Correction, index: Index) => Issue;

/** Une sorte du mode Composant, ou la liaison d'un style, que `designationDuStyle` désigne d'après les constats de sa carte. */
const horsDesCartes: Designateur = () => SANS_CARTE;

const DESIGNATIONS: Readonly<Record<Correction['sorte'], Designateur>> = {
  'alias-de-mode': ({ cible }, index) => laCible(index, cible.variable, cible.mode === undefined ? [] : [cible.mode]),
  scope: ({ cible }, index) => laCible(index, cible.variable),
  variable: ({ cible, creation }, index) => (creation ? laCreation(index, creation) : laCible(index, cible.variable)),
  liaison: horsDesCartes,
  'nom-de-valeur': horsDesCartes,
  regles: horsDesCartes,
  'nom-de-calque': horsDesCartes,
  delier: horsDesCartes,
  'exposition-instance': horsDesCartes,
  'mot-de-variante': horsDesCartes,
  'texte-modifiable': horsDesCartes,
};

/** La désignation d'une carte à cocher : chaque correction dit sa variable. */
export function designationDesCorrections(corrections: readonly Correction[], index: Index): Issue {
  return reunion(index, corrections.map((correction) => DESIGNATIONS[correction.sorte](correction, index)));
}

// ---------- Les styles ----------

/**
 * Les variables qu'un constat de style propose : par champ en dur, par sa correction, par sa question, ou parmi les variables de même nom
 * d'une liaison périmée (`faits.cles`, C96). Une valeur écrite n'en est pas une.
 */
function proposees({ champsDeStyle, correction, question, faits }: Constat): string[] {
  return [
    ...(typeof faits.cles === 'string' ? faits.cles.split('\n') : []),
    ...(champsDeStyle ?? []).flatMap(({ candidats }) => candidats.map(({ cle }) => cle)),
    ...(correction?.apres.cle === undefined ? [] : [correction.apres.cle]),
    ...(question?.candidats ?? []).flatMap(({ cle }) => (cle === undefined ? [] : [cle])),
  ];
}

function duStyle(constat: Constat, index: Index): Issue {
  // La carte d'un champ hors du groupe montre aussi la variable liée, comme celle de son constat.
  if (constat.faits.genre === GENRE_HORS_DU_GROUPE) return designationDesConstats([constat], index);
  const cles = proposees(constat);
  if (cles.length === 0) return STYLE_SANS_VARIABLE;
  return desCles(index, cles, (id) => modesDuConstat(index, constat, index.variables.get(id)!.collection));
}

/** La désignation d'une carte de style, d'après ses constats. */
export function designationDuStyle(constats: readonly Constat[], index: Index): Issue {
  return reunion(index, constats.map((constat) => duStyle(constat, index)));
}

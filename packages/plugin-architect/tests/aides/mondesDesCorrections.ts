/**
 * Un fichier UCM et un fichier libre qui appellent chaque carte à cocher du mode Tokens, avec les contrôles du kit qui les lisent.
 * Lecteurs : `designationDesCorrections.test.ts` (ce que la carte désigne) et `lienDesCorrections.test.ts` (son bouton).
 */
import {
  controlerLeCatalogue, controlerLesAliasDesComposants, controlerLesEspaces, controlerLesGenresPhysiques, controlerLesPairesDeGroupes,
  controlerLIntegriteUcm, type CatalogueDeReference, type Constat, type Correction,
} from '@ucm-kit/core/controles';
import { cranDeLaVariable, type VariableDuTheme } from '@ucm-kit/core/emplois';
import type { ValeurSource } from '../../src/modele';
import { alias, constructeur, couleur, nombre, texte } from '../fixtures';
import { BLEU, CRANS, ECRITURE, poser, type Monde } from './designations';

/** Ce que le sandbox envoie avec les constats : la correction de chacun, ou ses corrections. */
export const correctionsDe = (constats: readonly Constat[]): Correction[] => constats.flatMap((constat) => (constat.correction ? [constat.correction] : constat.corrections ?? []));

const ROLES: VariableDuTheme[] = ['solid/default', 'solid/hover', 'solid/pressed', 'surface/default'];

function rampe(c: Monde, collection: string, chemin: string, mode: string, sauf: number[] = []): void {
  for (const cran of CRANS.filter((candidat) => !sauf.includes(candidat))) poser(c, collection, `${chemin}/${cran}`, { [mode]: BLEU });
}

const visee = (role: VariableDuTheme, mode: 'light' | 'dark', cran?: number): ValeurSource =>
  alias(`B/primary/${mode}/${String(cran ?? cranDeLaVariable(role, mode, mode === 'light' ? 'normal' : 'inverse'))}`);

/**
 * Un fichier UCM qui appelle chaque carte : un rôle absent (`surface/hover`), une nuance absente (`primary/light/300`), un cran faux, un
 * segment mal écrit, un alias de composant hors de `layout`, des scopes sur une variable visée.
 */
export function ucm(corrige: { cree?: boolean; sans?: string } = {}): Monde {
  const c = constructeur('Fichier UCM');
  c.collection('T', 'theme', ['light', 'dark']);
  c.collection('B', 'brands', ['Marque']);
  c.collection('P', 'primitives', ['Mode']);
  c.collection('K', 'components', ['Mode']);
  c.collection('L', 'layout', ['Mode']);
  rampe(c, 'B', 'primary/light', 'Marque', corrige.cree ? [] : [300]);
  rampe(c, 'B', 'primary/dark', 'Marque');
  const roles = corrige.cree ? [...ROLES, 'surface/hover' as const] : ROLES;
  for (const role of roles.filter((candidat) => `primary/${candidat}` !== corrige.sans)) {
    poser(c, 'T', `primary/${role}`, { light: visee(role, 'light', role === 'solid/hover' ? 500 : undefined), dark: visee(role, 'dark') });
  }
  poser(c, 'P', 'colors/ambre/light/500', { Mode: BLEU });
  poser(c, 'P', 'Dimension/20', { Mode: nombre(20) }, 'FLOAT');
  poser(c, 'L', 'Sizing/5', { Mode: alias('P/Dimension/20') }, 'FLOAT');
  poser(c, 'K', 'Button/size/height', { Mode: alias('P/Dimension/20') }, 'FLOAT');
  return c;
}

export const controlesUcm = (catalogue: CatalogueDeReference): Constat[] => [
  ...controlerLeCatalogue(catalogue), ...controlerLIntegriteUcm(catalogue, { ecriture: ECRITURE }), ...controlerLesAliasDesComposants(catalogue),
];

/** Les mêmes, avec `surface/hover` pour seul rôle absent : le fichier en manque bien d'autres. */
export const unSeulRole = (catalogue: CatalogueDeReference): Constat[] =>
  controlesUcm(catalogue).filter(({ faits }) => faits.genre !== 'variable-absente' || faits.variable === 'surface/hover');

const PAIRE = [{ collection: 'Mode', a: 'clair', b: 'sombre', choix: 'comparer' as const, exceptions: [] }];
const REGLES = [{ source: 'Mode', cible: 'Couleurs', type: 'COLOR' as const }];
const ESPACES = { champs: [], espaces: true, exceptions: [] };

export function libre(): Monde {
  const c = constructeur('Fichier libre');
  c.collection('M', 'Mode', ['Light', 'Dark']);
  c.collection('Co', 'Couleurs', ['Valeur']);
  c.collection('X', 'Textes', ['Fr', 'En']);
  poser(c, 'Co', 'bleu', { Valeur: BLEU });
  poser(c, 'Co', 'rouge', { Valeur: couleur('#993333') });
  poser(c, 'M', 'lien', { Light: BLEU, Dark: BLEU });
  poser(c, 'M', 'clair/fond', { Light: alias('M/sombre/fond'), Dark: alias('M/sombre/fond') });
  poser(c, 'M', 'sombre/fond', { Light: alias('Co/bleu'), Dark: alias('Co/bleu') });
  poser(c, 'M', 'clair/texte', { Light: alias('M/sombre/fond'), Dark: alias('M/sombre/fond') });
  poser(c, 'M', 'sombre/texte', { Light: alias('Co/bleu'), Dark: alias('Co/bleu') });
  for (const nom of ['clair/bouton/a', 'clair/bouton/b', 'sombre/btn/a', 'sombre/btn/b']) poser(c, 'M', nom, { Light: alias('Co/rouge'), Dark: alias('Co/rouge') });
  poser(c, 'X', 'envoyer', { Fr: texte('Envoyer '), En: texte(' Send') }, 'STRING');
  return c;
}

export const controlesLibres = (catalogue: CatalogueDeReference): Constat[] => [
  ...controlerLesGenresPhysiques(catalogue, REGLES), ...controlerLesPairesDeGroupes(catalogue, PAIRE), ...controlerLesEspaces(catalogue, ESPACES),
];

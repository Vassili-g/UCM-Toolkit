/**
 * Ce que les tests de désignation de P60 partagent : un monde dont chaque variable a une clé différente de son identifiant, et la forme
 * courte des désignations attendues.
 */
import { GENRE_HORS_DU_GROUPE, controlerLesStyles, type CatalogueDeReference, type Constat } from '@ucm-kit/core/controles';
import type { TypeDeVariable, ValeurSource, VariableRelevee } from '../../src/modele';
import { catalogueDuFichier } from '../../src/catalogue';
import { indexer, type Index } from '../../src/indexation';
import type { Issue, VariableDesignee } from '../../src/ui/tokens/designation';
import { NIVEAUX, ombresDesNiveaux } from '../../../kit/tests/ombresDeQuatreNiveaux';
import { constructeur, couleur, nombre } from '../fixtures';

export type Monde = ReturnType<typeof constructeur>;

export const BLEU = couleur('#336699');
export const CRANS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export const ECRITURE = { groupes: { casse: 'minuscules', separateur: 'tiret' }, variables: { casse: 'minuscules', separateur: 'tiret' } } as const;

/** L'identifiant d'une variable est `<collection>/<nom>`, sa clé `cle-<identifiant>`, l'identifiant d'un mode `<collection>:<nom>`. */
export function poser(c: Monde, collection: string, nom: string, valeurs: Record<string, ValeurSource>, type: TypeDeVariable = 'COLOR', options: Partial<VariableRelevee> = {}) {
  return c.variable(`${collection}/${nom}`, collection, nom, type, valeurs, options);
}

export const vue = (collection: string, nom: string, ...modes: string[]): VariableDesignee =>
  ({ id: `${collection}/${nom}`, collection, nom, modes: modes.map((mode) => `${collection}:${mode}`) });
export const neuve = (collection: string, nom: string): VariableDesignee => ({ id: null, collection, nom, modes: [], type: 'COLOR' });
export const variables = (...designees: VariableDesignee[]): Issue => ({ sorte: 'variables', variables: designees });
export const aucune = (raison: 'style-sans-variable' | 'introuvable' | 'sans-carte'): Issue => ({ sorte: 'aucune', raison });

export function lire(c: Monde, architecture: 'ucm' | 'libre' = 'ucm'): { index: Index; catalogue: CatalogueDeReference } {
  const releve = c.releve();
  return { index: indexer(releve), catalogue: catalogueDuFichier(releve, architecture) };
}

/** Le champ d'ombre lié au groupe d'un autre niveau : les variables de `ombresDesNiveaux`. */
export function horsDuGroupe(): { index: Index; constats: Constat[]; attendu: Issue } {
  const c = constructeur('Library');
  c.collection('R', 'Relief', ['jour', 'nuit']);
  c.collection('V', 'Teinte', ['m']);
  for (const [rang, niveau] of NIVEAUX.entries()) {
    for (const champ of ['decalage-x', 'decalage-y', 'flou', 'etalement']) {
      const valeur = nombre((rang + 1) * 2);
      c.variable(`id-${niveau}-${champ}`, 'R', `ombres/${niveau}/${champ}`, 'FLOAT', { jour: valeur, nuit: valeur }, { cle: `${niveau}-${champ}`, portees: ['EFFECT_FLOAT'] });
    }
  }
  c.variable('id-voile', 'V', 'voile', 'COLOR', { m: couleur('#000000', 0.2) }, { cle: 'voile', portees: ['EFFECT_COLOR'] });
  const { index, catalogue } = lire(c, 'libre');
  const constats = controlerLesStyles({ styles: ombresDesNiveaux(catalogue), catalogue, architecture: 'libre' }).filter(({ faits }) => faits.genre === GENRE_HORS_DU_GROUPE);
  const designee = (niveau: string): VariableDesignee => ({ id: `id-${niveau}-etalement`, collection: 'R', nom: `ombres/${niveau}/etalement`, modes: [] });
  return { index, constats, attendu: variables(designee('n1'), designee('n4')) };
}

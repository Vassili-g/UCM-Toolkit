/** Le mode d'ouverture se décide sur les nœuds sélectionnés, sans lire leurs parents. */
import type { Mode } from './messages';

export function modeDOuverture(selection: readonly { type: string }[]): Mode {
  return selection.some(({ type }) => type === 'COMPONENT' || type === 'COMPONENT_SET')
    ? 'composant'
    : 'tokens';
}

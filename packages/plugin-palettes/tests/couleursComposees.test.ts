/** Une couleur composée (`{ color, opacity }`, P36 case 18) : Palettes lit l'alias de sa couleur et rend la valeur entière à l'annulation. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { etatDAvant } from '../src/ecriture/restaurationDesVariables';
import { lireLesDonneesDeNommage } from '../src/lectureDesVariables';

const ECRITURE = JSON.stringify({ version: 1, groupes: { casse: 'PascalCase', separateur: 'camelCase' }, variables: { casse: 'minuscules', separateur: 'tiret' } });
const racine = {
  getSharedPluginDataKeys: () => ['ecriture'],
  getSharedPluginData: (_espace: string, cle: string) => (cle === 'ecriture' ? ECRITURE : ''),
};
const variable = (id: string, valeur: unknown) => ({
  id, name: `Couleur/${id}`, remote: false, variableCollectionId: 'c1', valuesByMode: { 'c1:a': valeur },
  getSharedPluginData: () => '',
}) as unknown as Variable;

test('la couleur aliasée d’une couleur composée se lit comme un alias simple ; une couleur brute composée n’en a pas', () => {
  const variables = [
    variable('simple', { type: 'VARIABLE_ALIAS', id: 'VariableID:cible' }),
    variable('composee', { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:cible' }, opacity: 70 }),
    variable('brute', { color: { r: 1, g: 0, b: 0, a: 1 }, opacity: { type: 'VARIABLE_ALIAS', id: 'VariableID:opacite' } }),
  ];
  const lues = lireLesDonneesDeNommage(racine, [{ id: 'c1', name: 'Primitives', remote: false } as VariableCollection], variables);
  assert.deepEqual(lues?.variables.map(({ id, alias }) => [id, alias]), [['simple', 'VariableID:cible'], ['composee', 'VariableID:cible'], ['brute', undefined]]);
});

test('l’état d’avant copie la couleur composée en profondeur : la changer ensuite ne touche pas la valeur à rendre', () => {
  const valeur = { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:cible' }, opacity: { type: 'VARIABLE_ALIAS', id: 'VariableID:opacite' } };
  const avant = etatDAvant(variable('composee', valeur));
  valeur.color.id = 'VariableID:autre';
  valeur.opacity.id = 'VariableID:autre';
  assert.deepEqual(avant.valeurs['c1:a'], { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:cible' }, opacity: { type: 'VARIABLE_ALIAS', id: 'VariableID:opacite' } });
});

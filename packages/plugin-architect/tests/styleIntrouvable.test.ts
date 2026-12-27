/** Un style de texte introuvable est une lecture manquée, jamais une taille en dur. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { lireLeComposant, type PortDuComposant } from '../src/lectureDuComposant';
import { atelierDeCalques, collectionFigma, portDeTest } from './figmaDeTest';

async function lire(mode: 'null' | 'leve') {
  const a = atelierDeCalques();
  const texte = a.calque('libelle', 'TEXT', { textStyleId: 'S:illisible', fontSize: 16, getStyledTextSegments: () => [] });
  const racine = a.calque('racine', 'COMPONENT', { name: 'Badge' }, [texte]);
  const base = a.port(portDeTest([collectionFigma('c', 'Composants', ['Valeur'], [])], []).port);
  const port: PortDuComposant = {
    selection: () => base.selection(),
    getNodeByIdAsync: (id) => base.getNodeByIdAsync(id),
    getStyleByIdAsync: mode === 'null' ? async () => null : async () => { throw new Error('refus'); },
    variables: base.variables,
    pause: () => base.pause(),
  };
  const issue = await lireLeComposant(port, racine, { annulee: () => false });
  if (issue.statut !== 'lu') throw new Error('lecture non rendue');
  return issue.lecture;
}

test('témoin : style qui lève, pas de taille en dur', async () => {
  const l = await lire('leve');
  assert.deepEqual(l.directes.filter((d) => d.propriete === 'fontSize'), []);
});

test('style introuvable (null) : la taille 16 n est pas une valeur sans token et la lecture manquée se consigne', async () => {
  const l = await lire('null');
  assert.deepEqual(l.directes.filter((d) => d.propriete === 'fontSize'), [], 'fontSize=16 donnée sans token');
  assert.ok(l.erreurs.some((e) => e.calque === 'libelle'));
});

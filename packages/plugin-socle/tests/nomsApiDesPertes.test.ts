/** Le libellé du panneau ne remplace pas le nom de propriété que le contrat doit publier. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';
import { doubleDuDocument } from './generateur/double';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { poserUnCalque } from './generateur/capacites';

for (const [propriete, valeur] of [['isMask', true], ['blendMode', 'MULTIPLY']] as const) {
  test(`la perte de ${propriete} garde son nom API`, () => {
    const doc = dessinerLaboratoire('contours');
    poserUnCalque(doc, 'v', { id: 'epreuve', type: 'FRAME', name: 'Epreuve', props: { [propriete]: valeur } });
    const noeud = doubleDuDocument(doc).calque('epreuve');
    assert.ok(unsupportedPropertyWarnings(noeud).some(p => p.propriete === propriete));
  });
}

test('un texte sur tracé nomme aussi son point de départ omis', () => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'v', { id: 'epreuve', type: 'TEXT_PATH', name: 'Epreuve', props: { vectorPaths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0' }], textPathStartData: { segment: 0, position: 0 } } });
  const noms = unsupportedPropertyWarnings(doubleDuDocument(doc).calque('epreuve')).map(p => p.propriete);
  assert.ok(noms.includes('vectorPaths'));
  assert.ok(noms.includes('textPathStartData'));
});

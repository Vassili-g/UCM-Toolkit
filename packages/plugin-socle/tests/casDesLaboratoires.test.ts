/** Les dessins nommés des laboratoires gardent leurs preuves indépendantes des contrats du kit. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CAS_DES_LABORATOIRES, construireCasDeLaboratoire } from './generateur/casLaboratoires';
import { doubleDuDocument } from './generateur/double';
import { calqueDe, echanger } from './generateur/capacites';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { genererComposantAPieces } from './generateur/pieces';
import { tirerSpec } from './generateur/generateur';
// @ts-expect-error Les identifiants des cas du kit viennent d'un module JavaScript sans déclaration.
import { CAS_CONFORMES } from '../../kit/tests/banc/cas-conformes.mjs';

test('les tirages de pièces couvrent les contours intérieurs liés avec les deux valeurs de Included', () => {
  for (const graine of [101, 202]) {
    const doc = genererComposantAPieces(graine, { ...tirerSpec(graine, 1), anatomie: ['piece-interne', 'texte'] });
    const contours = doc.noeuds.filter(n => n.type === 'COMPONENT' && n.props.strokeAlign === 'INSIDE' && n.props.boundVariables?.strokeWeight);
    assert.deepEqual([...new Set(contours.map(n => n.props.strokesIncludedInLayout))].sort(), [false, true]);
  }
});

test('F7 : échanger recopie la racine du nouveau maître en gardant les références du slot', () => {
  const doc = dessinerLaboratoire('bascule');
  const instance = calqueDe(doc, 'pose');
  const maitre = calqueDe(doc, 'cellule-1');
  maitre.props.layoutMode = 'VERTICAL';
  maitre.props.paddingLeft = 12;
  calqueDe(doc, 'cellule-0').props.cornerSmoothing = 0.7;
  instance.props.cornerSmoothing = 0.7;
  delete maitre.props.cornerSmoothing;
  instance.props.componentPropertyReferences = { visible: 'Voir#hote:0' };
  instance.props.visible = false;
  echanger(doc, 'pose', 'cellule-1');
  assert.deepEqual(instance.props.fills, maitre.props.fills);
  assert.equal(instance.props.layoutMode, 'VERTICAL');
  assert.equal(instance.props.paddingLeft, 12);
  assert.equal(instance.props.isExposedInstance, true);
  assert.deepEqual(instance.props.componentPropertyReferences, { visible: 'Voir#hote:0' });
  assert.equal(instance.props.visible, false);
  assert.equal(instance.props.key, undefined);
  assert.equal(instance.props.componentPropertyDefinitions, undefined);
  assert.equal(instance.props.cornerSmoothing, undefined);
  assert.deepEqual(instance.props.variantProperties, { 'État': 'Hover' });
  assert.deepEqual(instance.props.componentProperties['État'], { type: 'VARIANT', value: 'Hover' });
  const sansLiaison = calqueDe(doc, 'pose-bis');
  sansLiaison.props.visible = false;
  echanger(doc, sansLiaison.id, 'cellule-1');
  assert.equal(sansLiaison.props.visible, true);
});

test('le banc conserve séparément 45 cas, 30 assemblages et 22 attentes manuscrites', () => {
  assert.deepEqual(['cas', 'assemblage', 'attente'].map((groupe) => CAS_DES_LABORATOIRES.filter((c) => c.groupe === groupe).length), [45, 30, 22]);
  assert.equal(new Set(CAS_DES_LABORATOIRES.map((c) => `${c.groupe}/${c.id}`)).size, 97);
  const cas = CAS_DES_LABORATOIRES.filter((c) => c.groupe === 'cas');
  assert.deepEqual(cas.map((c) => c.id).sort(), CAS_CONFORMES.map((c: { id: string }) => c.id).sort());
  assert.equal(cas.filter((c) => c.attendu === 'accepte').length, 43);
  assert.deepEqual(cas.filter((c) => c.attendu === 'refus').map((c) => [c.id, c.point]), [['A05-boucle-indirecte', 9], ['E09-deux-item-suffixe', 8]]);
});

for (const cas of CAS_DES_LABORATOIRES) {
  test(`${cas.groupe} ${cas.id} : ${cas.preuve}`, async () => {
    const construit = construireCasDeLaboratoire(cas);
    if (construit.type === 'impossible') {
      assert.equal(cas.id, 'A05-boucle-indirecte');
      assert.equal(cas.point, 9);
      assert.deepEqual(construit.cycle, ['.Cellule', '.Pastille', '.Cellule']);
      assert.match(construit.raison, /Figma/);
      return;
    }
    const doc = construit.document;
    assert.equal(new Set(doc.noeuds.map((n) => n.id)).size, doc.noeuds.length);
    assert.ok(doc.spec.anatomie.includes('piece-interne'));
    assert.equal(construit.activation, 'attendu en 15.0');
    await cas.verifier(doc, doubleDuDocument(doc));
  });
}

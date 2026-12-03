/** Le kit conserve les noms Figma hostiles sans confondre les propriétaires. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { codeIdentifier } from '@ucm-kit/core/format';
import { contratDeBase15 } from './banc/contrats-15.mjs';
import { champsInvalidesDuContrat, refusDesPieces } from '../src/lecteurs/validation-contrat.mjs';
import { resoudreVueDuVariant } from '../src/lecteurs/variant-views.mjs';

for (const nom of ['.Écusson', '.Petite pastille', '.Forme/ronde', '.🪶', '..Pastille']) {
  test(`le nom Figma ${nom} ne change pas la résolution`, () => {
    const c = contratDeBase15();
    const cle = codeIdentifier(nom);
    const piece = c.pieces.Volet; piece.name = nom;
    c.pieces = { [cle]: piece }; c.viewStructures.h.children[0].piece = cle;
    assert.deepEqual(champsInvalidesDuContrat(c), []);
    assert.deepEqual(refusDesPieces(c), []);
    assert.ok(resoudreVueDuVariant(c, c.variants[0]));
    assert.equal(c.pieces[cle].name, nom);
  });
}

for (const noms of [['Pastille', 'pastille'], ['PetitePastille', 'PetitePastille2']]) {
  test(`les clés non canoniques ${noms.join(' et ')} sont refusées`, () => {
    const c = contratDeBase15();
    const piece = c.pieces.Volet;
    c.pieces = { [noms[0]]: piece, [noms[1]]: structuredClone(piece) };
    c.pieces[noms[1]].nodeId = 'autre-piece';
    c.viewStructures.h.children[0].piece = noms[0];
    assert.ok(refusDesPieces(c).some((r) => r.point === 8));
    assert.equal(Object.keys(c.pieces).length, 2);
  });
}

test('les suffixes Figma distincts sont conservés dans les définitions de propriétés', () => {
  const c = contratDeBase15();
  c.props.premier = { type: 'boolean', default: true, figmaName: 'Voir#12:34' };
  c.props.second = { type: 'boolean', default: false, figmaName: 'Voir#56:78' };
  assert.deepEqual(champsInvalidesDuContrat(c), []);
  assert.equal(c.props.premier.figmaName, 'Voir#12:34');
  assert.equal(c.props.second.figmaName, 'Voir#56:78');
});

for (const valeur of ['a=b', 'a,b']) {
  test(`la valeur ${valeur} reste une valeur d’enum entière`, () => {
    const c = contratDeBase15();
    c.props.choix = { type: 'enum', values: [valeur] };
    c.structure.variantAxes = ['choix'];
    c.variants[0].values = { choix: valeur };
    assert.deepEqual(champsInvalidesDuContrat(c), []);
    assert.equal(c.variants[0].values.choix, valeur);
  });
}

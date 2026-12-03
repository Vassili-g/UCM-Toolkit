/** Noms inventés aux bornes de la normalisation, relus par le kit après export. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces } from '@ucm-kit/core/lecteurs';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { exporterLeDocument } from './aides/documentDuBanc';

for (const nom of ['.Écusson', '.Petite pastille', '.Forme/ronde', '.🪶', '..Pastille']) {
  test(`la pièce ${nom} conserve son nom Figma et reste valide`, async () => {
    const doc = dessinerLaboratoire('boite');
    calqueDe(doc, 'cellule').name = nom;
    const { contrat } = await exporterLeDocument(doc);
    const pieces: any[] = Object.values(contrat.pieces);
    assert.equal(pieces.length, 1);
    assert.equal(pieces[0].name, nom);
    assert.deepEqual(champsInvalidesDuContrat(contrat), []);
    assert.deepEqual(refusDesPieces(contrat), []);
  });
}

for (const noms of [['.Pastille', '.pastille'], ['.Petite-Pastille', '.Petite Pastille']]) {
  test(`deux pièces ${noms.join(' et ')} ne fusionnent pas`, async () => {
    const doc = dessinerLaboratoire('deux-tailles');
    const pieces = doc.noeuds.filter((n) => n.type === 'COMPONENT_SET' && n.name.startsWith('.'));
    assert.equal(pieces.length, 2);
    pieces.forEach((p, i) => { p.name = noms[i]; });
    await assert.rejects(exporterLeDocument(doc), (e: any) => e.name === 'ComponentExportError' && noms.every((nom) => e.message.includes(nom)));
  });
}

test('deux propriétés dont seul le suffixe Figma diffère produisent une perte nommée', async () => {
  const doc = dessinerLaboratoire('boite');
  const definitions = calqueDe(doc, doc.selection[0]).props.componentPropertyDefinitions;
  definitions['Voir#12:34'] = { type: 'BOOLEAN', defaultValue: true };
  definitions['Voir#56:78'] = { type: 'BOOLEAN', defaultValue: false };
  const { contrat, sortie } = await exporterLeDocument(doc);
  assert.match(JSON.stringify(sortie.warnings), /Voir.*Voir/);
  assert.equal(contrat.meta.coverage.portable, 'partial');
  const booleens: any[] = Object.values(contrat.props).filter((p: any) => p.type === 'boolean');
  assert.equal(booleens.length, 1);
  assert.equal(booleens[0].default, true);
});

for (const valeur of ['a=b', 'a,b']) {
  test(`une valeur de variante ${valeur} ne disparaît pas`, async () => {
    const doc = dessinerLaboratoire('boite');
    const piece = calqueDe(doc, 'cellule');
    const axe = Object.keys(piece.props.componentPropertyDefinitions)[0];
    piece.props.componentPropertyDefinitions[axe].variantOptions[0] = valeur;
    const variante = calqueDe(doc, piece.children[0]);
    variante.props.variantProperties[axe] = valeur;
    variante.name = `${axe}=${valeur}`;
    const { contrat } = await exporterLeDocument(doc);
    const publiee: any = Object.values(contrat.pieces)[0];
    assert.equal(publiee.variants.length, piece.children.length);
    assert.ok(Object.values(publiee.props ?? {}).some((p: any) => p.type === 'enum') || publiee.stateModel);
  });
}

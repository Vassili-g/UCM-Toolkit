/** Régression de l'audit exporter-tokens-calcul-026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { alias, collection, variable, texteInvente } from './fichierDeVariables';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { releverLesCollections } from '../src/tokens/collections';
import { cocherUneCollection, rapprocherLeChoix } from '../src/tokens/choix';
import { construireLeContenu, verifierLExport } from '../src/tokens/contenuConstruit';

for (const [champ, scope, valeur] of [
  ['fontSize', 'FONT_SIZE', 16],
  ['lineHeight', 'LINE_HEIGHT', 24],
  ['letterSpacing', 'LETTER_SPACING', 2],
  ['paragraphSpacing', 'PARAGRAPH_SPACING', 8],
  ['paragraphIndent', 'PARAGRAPH_INDENT', 4],
] as const) {
  test(`D2 conserve ${champ} et autorise la publication`, () => {
    const c = collection('typography', 'Typography', ['Value']);
    const v = variable(c, 'mesure', `label/large/${champ.toLowerCase()}`, 'FLOAT', [valeur], [scope]);
    const style = texteInvente({ name: 'Label/Large', fontSize: 16,
      ...(champ === 'lineHeight' || champ === 'letterSpacing'
        ? { [champ]: { unit: 'PIXELS', value: valeur } } : { [champ]: valeur }),
      boundVariables: { [champ]: alias(v.id) },
    });
    const lecture = lectureDuFichier({ collections: [c], variables: [v], textStyles: [style] });
    const complet = rapprocherLeChoix(releverLesCollections(lecture), null);
    const avant = construireLeContenu(lecture, complet, { etat: 'local' });
    assert.equal(verifierLExport(lecture, complet, avant.empreinte).ok, true, 'le témoin tout coché doit passer');
    const choix = cocherUneCollection(complet, c.id, false);
    const contenu = construireLeContenu(lecture, choix, { etat: 'local' });
    assert.equal(contenu.bloquants.length, 0, 'aucune perte de mode ni champ illisible');
    const verdict = verifierLExport(lecture, choix, contenu.empreinte);
    assert.equal(verdict.ok, true, JSON.stringify(verdict));
  });
}

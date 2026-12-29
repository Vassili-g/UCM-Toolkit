/**
 * Constat contrat-structure-slots-016 : un calque statiquement masqué dont la seule variable est portée par sa peinture
 * (sous un style de peinture, Figma ne la rend pas dans boundVariables.fills) doit produire l'avertissement de calque masqué.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { composantDuBanc, exporterLeDocument } from './aides/documentDuBanc';

const AVERTISSEMENT = /Surface[^"]*il est masqué, et aucune propriété booléenne ni variable ne pilote sa visibilité/;

async function sortieAvecSurfaceMasquee(constructions: string[]) {
  const doc = composantDuBanc([], constructions);
  calqueDe(doc, 'surface').props.visible = false;
  const { sortie } = await exporterLeDocument(doc);
  return { doc, texte: JSON.stringify(sortie) };
}

test('témoin : sans style, la Surface masquée liée produit l’avertissement', async () => {
  const { texte } = await sortieAvecSurfaceMasquee(['fond-frere']);
  assert.match(texte, AVERTISSEMENT);
});

test('sous un style de peinture, la Surface masquée liée produit le même avertissement', async () => {
  const { doc, texte } = await sortieAvecSurfaceMasquee(['fond-frere', 'style-couleur']);
  const surface = doubleDuDocument(doc).calque('surface');
  assert.equal(surface.fillStyleId, 'style-fond');
  assert.equal(surface.boundVariables.fills, undefined);
  assert.equal(surface.fills[0].boundVariables.color.type, 'VARIABLE_ALIAS');
  assert.match(texte, AVERTISSEMENT);
});

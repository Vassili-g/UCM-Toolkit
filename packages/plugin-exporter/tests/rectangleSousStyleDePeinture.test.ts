/**
 * Constat contrat-structure-slots-015 : un cadre qui n'enveloppe qu'un rectangle sous style de peinture, dont la peinture
 * porte une variable (Figma ne la rend pas dans boundVariables.fills), doit publier ce rectangle comme enfant.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { composantDuBanc, exporterLeDocument } from './aides/documentDuBanc';

test('témoin : sans style, le cadre « Mode local » publie Surface', async () => {
  const doc = composantDuBanc([], ['mode-force', 'fond-frere']);
  const { contrat } = await exporterLeDocument(doc);
  const vue = contrat.viewStructures[contrat.structure.view];
  assert.deepEqual(vue.children[0].children?.map((c: any) => c.figmaLayer), ['Surface']);
});

test('sous un style de peinture, le cadre « Mode local » publie toujours Surface', async () => {
  const doc = composantDuBanc([], ['mode-force', 'fond-frere', 'style-couleur']);
  // Le scénario du constat : style posé, alias seulement dans la peinture, rien dans boundVariables.fills.
  assert.equal(calqueDe(doc, 'surface').props.fillStyleId, 'style-fond');
  const surface = doubleDuDocument(doc).calque('surface');
  assert.equal(surface.boundVariables.fills, undefined);
  assert.equal(surface.fills[0].boundVariables.color.type, 'VARIABLE_ALIAS');

  const { contrat } = await exporterLeDocument(doc);
  const vue = contrat.viewStructures[contrat.structure.view];
  assert.equal(vue.children[0].figmaLayer, 'Mode local');
  // La couleur du fond est bien relevée (elle entre dans les tokens du variant)…
  assert.ok(contrat.variants[0].tokens.background);
  // … donc Surface doit être un enfant publié du cadre, et la peinture placée sur lui, pas sur le cadre.
  assert.deepEqual(vue.children[0].children?.map((c: any) => c.figmaLayer), ['Surface'], JSON.stringify(contrat.viewPaintPlacements));
});

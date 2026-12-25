import assert from 'node:assert/strict';
import test from 'node:test';
import { empreinteDuComposant } from '@ucm-kit/core/protocoles';
import { projeterLeComposant } from '../src/sceau/projectionDuComposant';

const cession = { cederSiBesoin: () => undefined };
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

/** Un composant dont le texte a une plage ; `segment` remplace des champs de la plage, `calque` ceux du layer texte. */
function composant(segment: Record<string, unknown>, calque: Record<string, unknown> = {}) {
  const plage = {
    start: 0, end: 7, fontName: { family: 'Inter', style: 'Regular' }, fontSize: 14, fontWeight: 400,
    lineHeight: { unit: 'PIXELS', value: 20 }, letterSpacing: { unit: 'PIXELS', value: 0 },
    fills: [], boundVariables: {}, ...segment,
  };
  const libelle: Record<string, any> = {
    id: '2:2', type: 'TEXT', name: 'Libellé', visible: true, characters: 'Valider', textAutoResize: 'WIDTH_AND_HEIGHT',
    getStyledTextSegments(champs: string[]) {
      return [{ start: plage.start, end: plage.end, ...Object.fromEntries(champs.map((c) => [c, (plage as any)[c]])) }];
    },
    ...calque,
  };
  const racine: Record<string, any> = { id: '1:1', type: 'COMPONENT', name: 'BaliseAction', key: 'K', componentPropertyDefinitions: {}, layoutMode: 'HORIZONTAL', children: [libelle] };
  libelle.parent = racine;
  return racine;
}

const empreinte = async (segment: Record<string, unknown>, calque: Record<string, unknown> = {}) =>
  empreinteDuComposant(await projeterLeComposant(composant(segment, calque), { skipInvisibleInstanceChildren: false }, cession));

test('témoin : un fontSize lié sort de l’empreinte quand la valeur de sa variable change', async () => {
  const lie = { boundVariables: { fontSize: alias('VariableID:k/2') } };
  assert.equal(await empreinte({ ...lie, fontSize: 14 }), await empreinte({ ...lie, fontSize: 16 }));
});

test('un lineHeight lié sort de l’empreinte quand la valeur de sa variable change', async () => {
  const lie = { boundVariables: { lineHeight: alias('VariableID:k/3') } };
  assert.equal(
    await empreinte({ ...lie, lineHeight: { unit: 'PIXELS', value: 20 } }),
    await empreinte({ ...lie, lineHeight: { unit: 'PIXELS', value: 24 } }),
  );
});

test('un letterSpacing lié sort de l’empreinte quand la valeur de sa variable change', async () => {
  const lie = { boundVariables: { letterSpacing: alias('VariableID:k/4') } };
  assert.equal(
    await empreinte({ ...lie, letterSpacing: { unit: 'PIXELS', value: 0 } }),
    await empreinte({ ...lie, letterSpacing: { unit: 'PIXELS', value: 1 } }),
  );
});

test('une famille de police liée sort de l’empreinte quand la valeur de sa variable change', async () => {
  const lie = { boundVariables: { fontFamily: alias('VariableID:k/5') } };
  assert.equal(
    await empreinte({ ...lie, fontName: { family: 'Inter', style: 'Regular' } }),
    await empreinte({ ...lie, fontName: { family: 'Roboto', style: 'Regular' } }),
  );
});

test('un poids de police lié sort de l’empreinte avec le style que sa variable donne', async () => {
  const lie = { boundVariables: { fontWeight: alias('VariableID:k/6') } };
  assert.equal(
    await empreinte({ ...lie, fontWeight: 400, fontName: { family: 'Inter', style: 'Regular' } }),
    await empreinte({ ...lie, fontWeight: 700, fontName: { family: 'Inter', style: 'Bold' } }),
  );
  assert.notEqual(await empreinte({ ...lie, fontName: { family: 'Inter', style: 'Regular' } }), await empreinte({ ...lie, fontName: { family: 'Roboto', style: 'Regular' } }));
});

const contour = { strokes: [{ type: 'SOLID', color: { r: 0.9, g: 0.5, b: 0.25 }, opacity: 1, visible: true, blendMode: 'NORMAL' }], strokeWeight: 1, strokeAlign: 'OUTSIDE' };

test('un contour ajouté à un texte, ou son épaisseur, change l’empreinte', async () => {
  const sans = await empreinte({}, { ...contour, strokes: [] });
  const avec = await empreinte({}, contour);
  assert.notEqual(avec, sans);
  assert.notEqual(await empreinte({}, { ...contour, strokeWeight: 2 }), avec);
});

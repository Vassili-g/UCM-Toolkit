/** Un dégradé que Figma rend incomplet bloque son style : tokens.json ne reçoit jamais un token sans `$value`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { construireLesTokens } from '../src/tokens/exportTokens';
import { copierLesStylesDePeinture } from '../src/tokens/instantane';
import { lectureDuFichier } from './aides/lectureDuFichier';
import { collection, variable } from './fichierDeVariables';

const bleu = { r: 0, g: 0, b: 1, a: 1 };

function exporter(gradientStops: unknown) {
  const mesures = collection('mesures', 'Mesures', ['Clair']);
  const lecture = lectureDuFichier({ collections: [mesures], variables: [variable(mesures, 'taille', 'taille', 'FLOAT', [20])], textStyles: [] });
  lecture.stylesDePeinture = copierLesStylesDePeinture([{
    id: 'p', key: 'p', name: 'Fonds/Aurore', description: '', boundVariables: {},
    paints: [{ type: 'GRADIENT_LINEAR', visible: true, gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops }],
  } as unknown as PaintStyle]);
  const { content, warnings } = construireLesTokens(lecture);
  return { feuille: JSON.parse(content).styles?.gradient?.fonds?.aurore, warnings };
}

test('un arrêt sans couleur, sans position, ou l’absence d’arrêts refuse le style et le nomme', () => {
  for (const arrets of [[{ position: 0 }, { position: 1, color: bleu }], [{ color: bleu }, { position: 1, color: bleu }], [], undefined]) {
    const { feuille, warnings } = exporter(arrets);
    assert.equal(feuille, undefined, JSON.stringify(arrets));
    assert.ok(warnings.some((texte) => texte.includes('Aurore') && texte.includes('illisible')), JSON.stringify(warnings));
  }
});

test('un dégradé complet se publie', () => {
  assert.equal(exporter([{ position: 0, color: bleu }, { position: 1, color: bleu }]).feuille.$value.length, 2);
});

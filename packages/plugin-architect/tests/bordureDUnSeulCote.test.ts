/** Une bordure posée d'un seul côté et sans variable est une valeur en dur, comme une bordure uniforme. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { lireLeReleve } from '../src/releveDuComposant';
import { lireLeComposant } from '../src/lectureDuComposant';
import { atelierDeCalques, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

const boite = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const MIXED = Symbol('figma.mixed');

function variables() {
  return portDeTest(
    [collectionFigma('c', 'Composants', ['Valeur'], ['taille'])],
    [variableFigma('taille', 'c', 'texte/taille', 'FLOAT', { 'c:Valeur': 14 })],
  );
}

test('une bordure d’un seul côté ou en dégradé, non liée, est une valeur en dur dans l’analyse et dans la vue Composant', async () => {
  const a = atelierDeCalques();
  const contour = { type: 'SOLID', color: { r: 0, g: 0, b: 0 } };
  const souligne = a.calque('souligne', 'FRAME', {
    absoluteBoundingBox: boite(0, 0, 10, 10), strokes: [contour],
    strokeWeight: MIXED, strokeTopWeight: 0, strokeRightWeight: 0, strokeBottomWeight: 2, strokeLeftWeight: 0,
  });
  const uniforme = a.calque('uniforme', 'FRAME', { absoluteBoundingBox: boite(0, 0, 10, 10), strokes: [contour], strokeWeight: 2, strokeTopWeight: 2, strokeRightWeight: 2, strokeBottomWeight: 2, strokeLeftWeight: 2 });
  const degrade = a.calque('degrade', 'FRAME', {
    absoluteBoundingBox: boite(0, 0, 10, 10), strokeWeight: 3, strokes: [{ type: 'GRADIENT_LINEAR', gradientStops: [], gradientTransform: [[1, 0, 0], [0, 1, 0]] }],
  });
  const variant = a.calque('v', 'COMPONENT', { name: 'Etat=Repos', absoluteBoundingBox: boite(0, 0, 40, 10), strokes: [], strokeWeight: 1 }, [souligne, uniforme, degrade]);
  const jeu = a.calque('jeu', 'COMPONENT_SET', { name: 'Onglet', key: 'cle', defaultVariant: variant, componentPropertyDefinitions: { Etat: { type: 'VARIANT', defaultValue: 'Repos', variantOptions: ['Repos'] } } }, [variant]);
  const issue = await lireLeReleve(a.port(variables().port), jeu);
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const layers = issue.releve.variants[0].layers;
  const epaisseurs = (id: string) => layers.find((layer) => layer.id === id)!.valeursEnDur.filter(({ champ }) => /^stroke.*Weight$/.test(champ));
  assert.equal(epaisseurs('uniforme').length, 1, 'témoin : l’épaisseur uniforme est relevée');
  assert.deepEqual(epaisseurs('souligne'), [{ champ: 'strokeBottomWeight', valeur: 2 }]);
  const vue = await lireLeComposant(a.port(variables().port), jeu, { annulee: () => false });
  assert.equal(vue.statut, 'lu');
  if (vue.statut !== 'lu') return;
  assert.deepEqual(vue.lecture.directes.filter(({ propriete }) => /^stroke.*Weight$/.test(propriete)).map(({ calque, propriete, valeur }) => [calque, propriete, valeur]),
    [['souligne', 'strokeBottomWeight', '2'], ['uniforme', 'strokeWeight', '2'], ['degrade', 'strokeWeight', '3']]);
});

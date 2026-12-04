import assert from 'node:assert/strict';
import test from 'node:test';
import { MOTS_PAR_DEFAUT_DE_FIGMA, estUnTraceDeDessin, nomParDefautDeFigma, type LayerPourLeDessin } from '../src/referentiel/layers.js';

test('chaque mot de la table est par défaut pour son type, avec ou sans numéro, en minuscules ou entouré d\'espaces', () => {
  for (const [type, mots] of Object.entries(MOTS_PAR_DEFAUT_DE_FIGMA)) {
    for (const mot of mots) {
      for (const nom of [mot, `${mot} 12`, `${mot}12`, mot.toLowerCase(), ` ${mot.toLowerCase()}  3 `, mot.toUpperCase()]) {
        assert.equal(nomParDefautDeFigma(nom, type), true, `${type} « ${nom} »`);
      }
    }
  }
});

test('un nom vide ou fait d\'espaces est par défaut pour tout type', () => {
  for (const type of ['TEXT', 'INSTANCE', 'COMPONENT', 'FRAME', 'VECTOR']) {
    assert.equal(nomParDefautDeFigma('', type), true);
    assert.equal(nomParDefautDeFigma('   ', type), true);
  }
});

test('le type décide : un autre mot, un autre type ou un suffixe ne sont pas par défaut', () => {
  assert.equal(nomParDefautDeFigma('Text', 'FRAME'), false);
  assert.equal(nomParDefautDeFigma('Image', 'FRAME'), false);
  assert.equal(nomParDefautDeFigma('Frame 2', 'TEXT'), false);
  assert.equal(nomParDefautDeFigma('Frame 3', 'INSTANCE'), false);
  assert.equal(nomParDefautDeFigma('Frame 2b', 'FRAME'), false);
  assert.equal(nomParDefautDeFigma('Frameset', 'FRAME'), false);
  assert.equal(nomParDefautDeFigma('Group 1', 'FRAME'), false);
  assert.equal(nomParDefautDeFigma('Frame 1.5', 'FRAME'), false);
});

const l = (id: string, type: string, parent: string | null, visible = true): LayerPourLeDessin => ({ id, type, parent, visible });
const sansAutoLayout = (): boolean => false;

test('un VECTOR dans un groupe qui ne contient que des tracés est dans un dessin', () => {
  const layers = [l('racine', 'FRAME', null), l('g', 'GROUP', 'racine'), l('v1', 'VECTOR', 'g'), l('v2', 'ELLIPSE', 'g'), l('texteCache', 'TEXT', 'g', false)];
  assert.equal(estUnTraceDeDessin(layers[2], layers, sansAutoLayout), true);
});

test('un VECTOR frère d\'un texte, dans un cadre à auto layout, n\'est pas dans un dessin', () => {
  const layers = [l('racine', 'FRAME', null), l('f', 'FRAME', 'racine'), l('v', 'VECTOR', 'f'), l('t', 'TEXT', 'f')];
  assert.equal(estUnTraceDeDessin(layers[2], layers, (layer) => layer.id === 'f'), false);
  assert.equal(estUnTraceDeDessin(layers[2], layers, sansAutoLayout), false);
});

test('un cadre sans auto layout qui ne contient que des tracés fait un dessin, avec auto layout non', () => {
  const layers = [l('racine', 'FRAME', null), l('f', 'FRAME', 'racine'), l('v', 'VECTOR', 'f')];
  assert.equal(estUnTraceDeDessin(layers[2], layers, sansAutoLayout), true);
  assert.equal(estUnTraceDeDessin(layers[2], layers, (layer) => layer.id === 'f'), false);
});

test('le calque de l\'hôte est exclu des ancêtres, et un RECTANGLE n\'est jamais un tracé', () => {
  const layers = [l('racine', 'GROUP', null), l('v', 'VECTOR', 'racine'), l('g', 'GROUP', 'racine'), l('r', 'RECTANGLE', 'g'), l('v2', 'VECTOR', 'g')];
  assert.equal(estUnTraceDeDessin(layers[1], layers, sansAutoLayout), false);
  assert.equal(estUnTraceDeDessin(layers[3], layers, sansAutoLayout), false);
  assert.equal(estUnTraceDeDessin(layers[4], layers, sansAutoLayout), false);
});

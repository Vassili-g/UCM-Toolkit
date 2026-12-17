/**
 * P22, case 12.14 : un hôte au nom en camelCase (`StressTest`, `TileLink`) reconnaît ses tokens. Le chemin publié passe par `normalizeName`
 * (`components.stresstest.…`), qui ne coupe pas le camelCase, alors que `formeReconnue` le coupe (`stress-test`). Les noms de composant sont
 * ceux du Playground ; `Stress` et `Tile` sont des composants voisins qui ne doivent rien reconnaître.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  constatsDesCouleursDInstance, estDuComposant, estUnTokenDuComposantHote,
  type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureLue, type ReleveDeComposant,
} from '../src/controles/index.js';
import { verdictDeLaCouleur } from '../src/controles/couleursDesPieces.js';

test('un hôte en camelCase reconnaît ses tokens sous forme publiée et sous forme de nom de variable', () => {
  for (const [hote, publie, variable] of [
    ['StressTest', 'components.stresstest.info.cellule.color.unselected.background', 'components/StressTest/Info/Cellule/Color/background'],
    ['TileLink', 'components.tilelink.color.info.default.foreground', 'components/TileLink/color/info/default/foreground'],
  ] as const) {
    assert.equal(estUnTokenDuComposantHote(publie, hote, 'components'), true, publie);
    assert.equal(estUnTokenDuComposantHote(variable, hote, 'components'), true, variable);
    assert.equal(estUnTokenDuComposantHote(publie.replace('components.', 'components.x.'), hote, 'components'), false, 'un autre composant');
  }
});

test('un composant voisin ne reconnaît pas les tokens d’un hôte en camelCase, ni l’inverse', () => {
  assert.equal(estUnTokenDuComposantHote('components.stresstest.color.fond', 'Stress', 'components'), false);
  assert.equal(estUnTokenDuComposantHote('components.tile.color.fond', 'TileLink', 'components'), false);
  assert.equal(estUnTokenDuComposantHote('components.tilelink.color.fond', 'Tile', 'components'), false);
  assert.equal(estUnTokenDuComposantHote('components.stress.color.fond', 'StressTest', 'components'), false);
});

test('estDuComposant lit la forme publiée du premier segment comme celle du nom de variable', () => {
  assert.equal(estDuComposant('stresstest/info/cellule', 'StressTest'), true);
  assert.equal(estDuComposant('StressTest/info/cellule', 'StressTest'), true);
  assert.equal(estDuComposant('stress-test/info/cellule', 'StressTest'), true);
  assert.equal(estDuComposant('stresstest/info', 'Stress'), false);
  assert.equal(estDuComposant('tile/info', 'TileLink'), false);
});

test('un dossier des composants en camelCase se compare de la même façon', () => {
  assert.equal(estUnTokenDuComposantHote('systemComponents.stresstest.color.fond', 'StressTest', 'systemComponents'), true);
  assert.equal(estUnTokenDuComposantHote('systemcomponents.stresstest.color.fond', 'StressTest', 'systemComponents'), true);
  assert.equal(estUnTokenDuComposantHote('system.stresstest.color.fond', 'StressTest', 'systemComponents'), false);
});

test('le verdict d’une couleur est réel pour un token publié de l’hôte en camelCase', () => {
  const question = { hote: 'StressTest', dossier: 'components', emplacement: 'e', affichantes: [] } as const;
  assert.equal(verdictDeLaCouleur({ ...question, token: 'components.stresstest.info.cellule.color.unselected.background' }), 'reelle');
  assert.equal(verdictDeLaCouleur({ ...question, token: 'components.stress.color.fond' }), 'anomalie');
});

const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
const lien = (nom: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur: 'icone', variable: { id: nom, cle: nom, nom, collection: 'components', distante: false } });
const emplacement = (nom: string): PeintureDInstance => ({
  calque: { id: 'I10;12:1;12:2', nom: 'Trace', type: 'VECTOR' }, champ: 'fills', indice: 0,
  posee: { peinture: gris, liaison: lien(nom) }, attendue: { peinture: gris, liaison: lien(nom) }, inchangee: true,
});

function releveDe(nomDuJeu: string, tokenDeLIcone: string): ReleveDeComposant {
  const icone: LayerLu = {
    id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: 'r', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], liaisons: [], valeursEnDur: [],
    sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null }, peinturesDInstance: [emplacement(tokenDeLIcone)],
  };
  return {
    version: 1, jeu: { cle: nomDuJeu, id: nomDuJeu, nom: nomDuJeu },
    proprietes: [{ nom: 'State', type: 'VARIANT', valeurs: ['Default'], defaut: 'Default' }],
    variants: [{ id: 'v0', nom: 'State=Default', valeurs: { State: 'Default' }, modesEffectifs: {}, layers: [icone] }],
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  };
}

test('C92 ne vise pas une icône liée à un token de l’hôte en camelCase', () => {
  assert.deepEqual(constatsDesCouleursDInstance(releveDe('StressTest', 'StressTest/info/cellule/color/unselected/background'), 'components'), []);
  assert.deepEqual(constatsDesCouleursDInstance(releveDe('TileLink', 'TileLink/color/info/default/foreground'), 'components'), []);
});

test('C92 vise encore une icône liée à un token d’un composant voisin', () => {
  const constats = constatsDesCouleursDInstance(releveDe('StressTest', 'Stress/color/background'), 'components');
  assert.deepEqual(constats.map(({ code }) => code), ['C92']);
  assert.equal(constats[0].faits.origine, 'autre-composant');
});

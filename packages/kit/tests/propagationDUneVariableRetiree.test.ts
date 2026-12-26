/** Une variable que sa library ne porte plus ne se propage pas à un autre variant. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { proposerLaPropagation } from '../src/controles/propagation.js';
import { controlerLesLibrariesAnciennes } from '../src/controles/ancienneLibrary.js';
import type { CatalogueDeReference } from '../src/controles/catalogue.js';
import type { LayerLu, ReleveDeComposant } from '../src/controles/releve.js';

const rouge = { r: 1, g: 0, b: 0, a: 1 };
const peinture = { champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge };
const layer = { id: 'fond', nom: 'container', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [peinture], liaisons: [], valeursEnDur: [], rayons: [0, 0, 0, 0] } as unknown as LayerLu;
const catalogue = { version: 1, library: { cle: 'lib', nom: 'Atelier' }, collections: (['theme', 'layout', 'components'] as const).map((role) => ({ cle: role, nom: role, role, etat: 'lue', modes: [{ id: 'm', nom: 'Light' }] })), variables: [
  { cle: 'ancienne', nom: 'button/color/background', collection: 'components', type: 'COLOR', etat: 'presente', distante: true, valeurs: { m: { valeur: rouge } } },
], librariesActives: { collections: [{ cle: 'components', nom: 'components', library: 'Atelier', lue: true }], variables: [] } } as unknown as CatalogueDeReference;
const premier = structuredClone(layer);
premier.liaisons = [{ champ: 'fills', indice: 0, porteur: 'fond', variable: { id: 'ancienne', cle: 'ancienne', nom: 'button/color/background', collection: 'components', collectionCle: 'components', distante: true } }] as unknown as LayerLu['liaisons'];
const second = { ...structuredClone(layer), id: 'fond2' };
const releve: ReleveDeComposant = { version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Button' }, proprietes: [], variants: [
  { id: 'v', nom: 'v', valeurs: {}, modesEffectifs: {}, layers: [premier] },
  { id: 'v2', nom: 'v2', valeurs: {}, modesEffectifs: {}, layers: [second] },
], lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };

test('témoin : C86 signale la variable comme retirée', () => {
  const c86 = controlerLesLibrariesAnciennes(releve, catalogue);
  assert.ok(c86.some((c) => c.code === 'C86' && c.faits.motif === 'retiree'));
});

test('la propagation ne lie pas une variable que C86 déclare retirée', () => {
  const corrections = proposerLaPropagation(releve, catalogue, 'v').filter((c) => c.correction);
  assert.deepEqual(corrections.map((c) => c.correction?.apres), []);
});

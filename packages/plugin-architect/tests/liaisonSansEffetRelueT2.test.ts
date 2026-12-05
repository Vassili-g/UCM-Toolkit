/** D-T2-2 : C93 relit le dessin du calque après sa dernière attente et avant le retrait : un remplissage devenu visible interdit de remettre le rayon à 0. Composant inventé : Aigrette. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerCouches, type CatalogueDeReference, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { atelierDEcriture } from './figmaDeTest';

const variable = { id: 'V:rayon', key: 'k-rayon-aigrette', name: 'Radius/md' };
const catalogue: CatalogueDeReference = { version: 1, library: null, collections: [{ cle: 'layout', nom: 'Layout', role: 'layout', etat: 'lue', modes: [{ id: 'm', nom: 'Default' }] }], variables: [{ cle: variable.key, nom: variable.name, collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 6 } } }] };
function correction() {
  const r: ReleveDeComposant = { version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Aigrette' }, proprietes: [], espaceDeCouleur: 'srgb', lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, variants: [{ id: 'v', nom: 'State=Default', valeurs: { State: 'Default' }, modesEffectifs: {}, layers: [{ id: 'v', nom: 'Aigrette', type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 40, hauteur: 40 }, peintures: [], effetVisible: false, decoupe: false, liaisons: [{ champ: 'cornerRadius', porteur: 'v', variable: { id: variable.id, cle: variable.key, nom: variable.name, collection: 'Layout', distante: false } }], valeursEnDur: [] }] }] };
  const c = controlerCouches(r, catalogue).find(c => c.code === 'C93')?.correction;
  assert.ok(c);
  return c;
}
async function appliquer(remplissageVisible: boolean) {
  const c = correction();
  const a = atelierDEcriture({ lisibles: [variable] });
  const jeu = a.layer('jeu', 'COMPONENT_SET', {});
  const layer = a.layer('v', 'COMPONENT', { name: 'State=Default', cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: { type: 'VARIABLE_ALIAS', id: variable.id } } }, jeu);
  const get = a.api.variables.getVariableByIdAsync;
  a.api.variables.getVariableByIdAsync = async (id: string) => {
    const v = await get(id);
    if (remplissageVisible) layer.fills = [{ type: 'SOLID', visible: true, color: { r: 1, g: 0, b: 0 } }];
    return v;
  };
  const resultat = await ecrireLeLot([c], {}, a.api as unknown as ApiDeLiaisons);
  return { resultat, layer, c };
}
test('temoin : un rayon toujours sans effet est retire et remis a zero', async () => {
  const { resultat, layer, c } = await appliquer(false);
  assert.deepEqual(resultat, { ecrites: [c.id], sautees: [] });
  assert.equal(layer.cornerRadius, 0);
});
test('D-T2-2 : un remplissage devenu visible pendant la relecture interdit le retrait du rayon', async () => {
  const { resultat, layer } = await appliquer(true);
  assert.equal((layer.fills as any[]).length, 1);
  assert.deepEqual({ ecrites: resultat.ecrites, rayon: layer.cornerRadius, liees: layer.boundVariables }, { ecrites: [], rayon: 6, liees: { cornerRadius: { type: 'VARIABLE_ALIAS', id: variable.id } } });
});

test('un contour devenu visible interdit aussi le retrait', async () => {
  const c = correction();
  const a = atelierDEcriture({ lisibles: [variable] });
  const jeu = a.layer('jeu', 'COMPONENT_SET', {});
  const layer = a.layer('v', 'COMPONENT', { name: 'State=Default', cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: { type: 'VARIABLE_ALIAS', id: variable.id } } }, jeu);
  const get = a.api.variables.getVariableByIdAsync;
  a.api.variables.getVariableByIdAsync = async (id: string) => { const v = await get(id); layer.strokes = [{ type: 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 } }]; return v; };
  const resultat = await ecrireLeLot([c], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual({ ecrites: resultat.ecrites, rayon: layer.cornerRadius }, { ecrites: [], rayon: 6 });
});

test('une découpe activée pendant la relecture interdit le retrait', async () => {
  const c = correction();
  const a = atelierDEcriture({ lisibles: [variable] });
  const jeu = a.layer('jeu', 'COMPONENT_SET', {});
  const layer = a.layer('v', 'COMPONENT', { name: 'State=Default', cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: { type: 'VARIABLE_ALIAS', id: variable.id } } }, jeu);
  const get = a.api.variables.getVariableByIdAsync;
  a.api.variables.getVariableByIdAsync = async (id: string) => { const v = await get(id); layer.clipsContent = true; return v; };
  const resultat = await ecrireLeLot([c], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual({ ecrites: resultat.ecrites, rayon: layer.cornerRadius }, { ecrites: [], rayon: 6 });
});

test('une découpe que Figma ne rend plus lisible interdit le retrait', async () => {
  const c = correction();
  const a = atelierDEcriture({ lisibles: [variable] });
  const jeu = a.layer('jeu', 'COMPONENT_SET', {});
  const layer = a.layer('v', 'COMPONENT', { name: 'State=Default', cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: { type: 'VARIABLE_ALIAS', id: variable.id } } }, jeu);
  const get = a.api.variables.getVariableByIdAsync;
  a.api.variables.getVariableByIdAsync = async (id: string) => { const v = await get(id); Object.defineProperty(layer, 'clipsContent', { get() { throw new Error('illisible'); }, configurable: true }); return v; };
  const resultat = await ecrireLeLot([c], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual({ ecrites: resultat.ecrites, rayon: layer.cornerRadius }, { ecrites: [], rayon: 6 });
});

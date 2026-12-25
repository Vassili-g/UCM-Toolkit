import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerCouches, preparerLesTokens, type CatalogueDeReference, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu } from '../src/controles/index.js';

const MODE = 'm';
const COINS = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'];
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [
    { cle: 'layout', nom: 'Layout', role: 'layout', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' },
    { cle: 'components', nom: 'Components', role: 'components', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' },
  ],
  variables: [{ cle: 'md', nom: 'radius/md', collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { [MODE]: { valeur: 8 } } }],
};
const liaison = (champ: string): LiaisonLue => ({ champ, porteur: 'cadre', provenance: 'instance', variable: { id: 'V:md', cle: 'md', nom: 'radius/md', collection: 'Layout', distante: false } });
const cadre = (champs: string[]): LayerLu => ({
  id: 'cadre', nom: '.cadre', type: 'FRAME', parent: null, visible: true, opacite: 1,
  dimensions: { x: 0, y: 0, largeur: 80, hauteur: 32 }, rayons: [8, 8, 8, 8],
  peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' }],
  effetVisible: false, decoupe: false, liaisons: champs.map(liaison), valeursEnDur: [],
} as LayerLu);
const releve = (champs: string[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Pastille' }, proprietes: [],
  variants: [{ id: 'v0', nom: 'Variant=A', valeurs: { Variant: 'A' }, modesEffectifs: {}, layers: [cadre(champs)] } as VariantLu],
  lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const tailles = (r: ReleveDeComposant) => preparerLesTokens(r, catalogue).variables.filter((v) => v.type === 'FLOAT');

test('témoin : un cornerRadius lié à layout donne un token radius à créer', () => {
  const r = releve(['cornerRadius']);
  assert.ok(controlerCouches(r, catalogue).some((c) => c.code === 'C80'));
  const t = tailles(r);
  assert.equal(t.length, 1);
});

test('un rayon lié coin par coin à layout, accusé par C80, donne un token radius à créer', () => {
  const r = releve(COINS);
  const c80 = controlerCouches(r, catalogue).filter((c) => c.code === 'C80');
  assert.deepEqual(c80.map((c) => c.faits.champ), COINS);
  const t = tailles(r);
  assert.equal(t.length, 1, 'la préparation doit créer un token radius du composant');
  assert.deepEqual(t[0].concerne.map((l) => l.champ).sort(), [...COINS].sort());
});

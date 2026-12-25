import assert from 'node:assert/strict';
import test from 'node:test';
import { proposerLesCorrections, type CatalogueDeReference, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu } from '../src/controles/index.js';

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'Components', role: 'components', modes: [{ id: 'l', nom: 'Light' }], etat: 'lue' }],
  variables: [{ cle: 'fg', nom: 'components/pastille/color/foreground', collection: 'components', type: 'COLOR', etat: 'presente' }],
};
const peinture = (indice: number, couleur: { r: number; g: number; b: number; a: number }) =>
  ({ champ: 'fills', indice, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur });
const rouge = { r: 1, g: 0, b: 0, a: 1 };
const bleu = { r: 0, g: 0, b: 1, a: 1 };
const liaison = (plage?: { debut: number; fin: number }): LiaisonLue =>
  ({ champ: 'fills', indice: 0, ...(plage ? { plage } : {}), porteur: 'texte', provenance: 'instance', variable: { id: 'V:fg', cle: 'fg', nom: 'components/pastille/color/foreground', collection: 'Components', distante: false } } as LiaisonLue);
const releve = (layer: LayerLu): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Pastille' }, proprietes: [],
  variants: [{ id: 'v0', nom: 'Variant=A', valeurs: { Variant: 'A' }, modesEffectifs: {}, layers: [layer] } as VariantLu],
  lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const c25 = (layer: LayerLu) => proposerLesCorrections(releve(layer), catalogue, []).filter((c) => c.code === 'C25');
const base = { nom: 'label', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 80, hauteur: 20 }, valeursEnDur: [] };

test('témoin : calque entier, fills[0] lié et fills[1] en dur donnent un C25 sur fills[1]', () => {
  const layer = { ...base, id: 'cadre', type: 'FRAME', peintures: [peinture(0, rouge), peinture(1, bleu)], liaisons: [liaison()] } as LayerLu;
  const constats = c25(layer);
  console.log('entier ->', JSON.stringify(constats.map((c) => [c.id, c.faits.indice])));
  assert.deepEqual(constats.map((c) => c.faits.indice), [1]);
});

test('plage 0-5 : fills[0] lié par une liaison de plage et fills[1] en dur donnent un C25', () => {
  const plage = { debut: 0, fin: 5 };
  const layer = {
    ...base, id: 'texte', type: 'TEXT', peintures: [], liaisons: [liaison(plage)],
    texte: { style: null, plages: [{ ...plage, fontSize: 14, fontWeight: 400, peintures: [peinture(0, rouge), peinture(1, bleu)], liaisons: [liaison(plage)] }] },
  } as LayerLu;
  const constats = c25(layer);
  console.log('plage ->', JSON.stringify(constats.map((c) => [c.id, c.faits])));
  assert.equal(constats.length, 1, 'fills[1] de la plage est en dur et doit avoir son C25');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerCouches, proposerLesCorrections, type CatalogueDeReference, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariantLu } from '../src/controles/index.js';

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [
    { cle: 'theme', nom: 'Theme', role: 'theme', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }], etat: 'lue' },
    { cle: 'components', nom: 'Components', role: 'components', modes: [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }], etat: 'lue' },
  ],
  variables: [
    { cle: 'a', nom: 'info/soft/surface/foreground', collection: 'theme', type: 'COLOR', etat: 'presente' },
    { cle: 'b', nom: 'danger/soft/surface/foreground', collection: 'theme', type: 'COLOR', etat: 'presente' },
  ],
};
const rouge = { r: 1, g: 0, b: 0, a: 1 };
const peinture = () => ({ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge });
const liaison = (cle: string, nom: string, debut: number, fin: number): LiaisonLue =>
  ({ champ: 'fills', indice: 0, plage: { debut, fin }, porteur: 'texte', provenance: 'instance', variable: { id: `V:${cle}`, cle, nom, collection: 'Theme', distante: false } } as LiaisonLue);
const texte: LayerLu = {
  id: 'texte', nom: 'label', type: 'TEXT', parent: null, visible: true, opacite: 1,
  dimensions: { x: 0, y: 0, largeur: 80, hauteur: 20 },
  peintures: [], valeursEnDur: [],
  liaisons: [liaison('a', 'info/soft/surface/foreground', 0, 3), liaison('b', 'danger/soft/surface/foreground', 3, 8)],
  texte: { style: null, plages: [
    { debut: 0, fin: 3, fontSize: 14, fontWeight: 400, peintures: [peinture()], liaisons: [liaison('a', 'info/soft/surface/foreground', 0, 3)] },
    { debut: 3, fin: 8, fontSize: 14, fontWeight: 400, peintures: [peinture()], liaisons: [liaison('b', 'danger/soft/surface/foreground', 3, 8)] },
  ] },
} as LayerLu;
const releve: ReleveDeComposant = {
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Pastille' }, proprietes: [],
  variants: [{ id: 'v0', nom: 'Variant=A', valeurs: { Variant: 'A' }, modesEffectifs: {}, layers: [texte] } as VariantLu],
  lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};

test('deux liaisons de plage hors du composant donnent deux C80 d’identifiants distincts', () => {
  const c80 = controlerCouches(releve, catalogue).filter((c) => c.code === 'C80');
  assert.equal(c80.length, 2);
  assert.equal(new Set(c80.map((c) => c.id)).size, 2, 'chaque liaison doit avoir son identifiant');
});

test('après proposerLesCorrections, les deux C80 restent distincts par identifiant', () => {
  const c80 = proposerLesCorrections(releve, catalogue, controlerCouches(releve, catalogue)).filter((c) => c.code === 'C80');
  assert.equal(new Set(c80.map((c) => c.id)).size, c80.length);
});

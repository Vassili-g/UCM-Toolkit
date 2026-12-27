/** La préparation des tokens lit les rayons et les épaisseurs côté par côté. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { preparerLesTokens } from '../src/controles/preparation.js';
import { proposerLesCorrections } from '../src/controles/corrections.js';
import type { CatalogueDeReference } from '../src/controles/catalogue.js';
import type { LayerLu, ReleveDeComposant } from '../src/controles/releve.js';

const rouge = { r: 1, g: 0, b: 0, a: 1 };
const peinture = { champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge };
const layer: LayerLu = { id: 'fond', nom: 'container', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [peinture], liaisons: [], valeursEnDur: [{ champ: 'topLeftRadius', valeur: 8 }], rayons: [8, 0, 0, 0] };
const releve: ReleveDeComposant = { version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Button' }, proprietes: [], variants: [{ id: 'v', nom: 'v', valeurs: {}, modesEffectifs: {}, layers: [layer] }], lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };
const catalogue: CatalogueDeReference = { version: 1, library: null, collections: (['theme', 'layout', 'components'] as const).map((role) => ({ cle: role, nom: role, role, etat: 'lue', modes: [{ id: 'm', nom: 'Light' }] })), variables: [
  { cle: 'rayon', nom: 'radius/md', collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { m: { valeur: 8 } } },
  { cle: 'bordure', nom: 'primary/surface/border', collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: rouge } } },
  { cle: 'texte', nom: 'primary/surface/foreground', collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: rouge } } },
] };
const reponses = { 'palette:-': 'primary', 'dossier:-': 'surface' };

test('témoin : C29 juge bien le rayon individuel', () => {
  assert.equal(proposerLesCorrections(releve, catalogue, []).filter((c) => c.code === 'C29' && c.faits.champ === 'topLeftRadius').length, 1);
});

test('témoin : cornerRadius à 8 donne un token radius', () => {
  const temoin = structuredClone(releve);
  temoin.variants[0].layers[0].valeursEnDur = [{ champ: 'cornerRadius', valeur: 8 }];
  assert.equal(preparerLesTokens(temoin, catalogue, reponses).variables.filter((v) => v.type === 'FLOAT').length, 1);
});

test('un rayon individuel en dur que C29 juge est préparé vers layout/radius/md', () => {
  const plan = preparerLesTokens(releve, catalogue, reponses);
  const tailles = plan.variables.filter((v) => v.type === 'FLOAT');
  assert.equal(tailles.length, 1, `aucune variable FLOAT : ${JSON.stringify({ tailles, sansCible: plan.sansCible })}`);
  assert.equal(tailles[0].vise?.nom, 'layout/radius/md');
});

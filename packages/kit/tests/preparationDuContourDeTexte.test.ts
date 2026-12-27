/** La préparation des tokens lit le contour d'un texte. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { preparerLesTokens } from '../src/controles/preparation.js';
import { proposerLesCorrections } from '../src/controles/corrections.js';
import type { CatalogueDeReference } from '../src/controles/catalogue.js';
import type { LayerLu, ReleveDeComposant } from '../src/controles/releve.js';

const rouge = { r: 1, g: 0, b: 0, a: 1 };
const peinture = { champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge };
const contour = { ...peinture, champ: 'strokes' as const };
const base = { id: 'label', nom: 'label', type: 'TEXT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [peinture, contour], liaisons: [], valeursEnDur: [], rayons: [0, 0, 0, 0], texte: { style: null, plages: [{ debut: 0, fin: 3, fontSize: 14, fontWeight: 400, peintures: [peinture], liaisons: [] }] } } as unknown as LayerLu;
const texte: ReleveDeComposant = { version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Button' }, proprietes: [], variants: [{ id: 'v', nom: 'v', valeurs: {}, modesEffectifs: {}, layers: [base] }], lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };
const catalogue: CatalogueDeReference = { version: 1, library: null, collections: (['theme', 'layout', 'components'] as const).map((role) => ({ cle: role, nom: role, role, etat: 'lue', modes: [{ id: 'm', nom: 'Light' }] })), variables: [
  { cle: 'bordure', nom: 'primary/surface/border', collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: rouge } } },
  { cle: 'texte', nom: 'primary/surface/foreground', collection: 'theme', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: rouge } } },
] };
const reponses = { 'palette:-': 'primary', 'dossier:-': 'surface' };

test('témoin : C25 signale le contour strokes du texte', () => {
  const c25 = proposerLesCorrections(texte, catalogue, []).filter((c) => c.code === 'C25');
  assert.ok(c25.some((c) => c.faits.champ === 'strokes'));
});

test('le contour strokes du texte est préparé vers border, ou nommé dans couleursSansCible', () => {
  const plan = preparerLesTokens(texte, catalogue, reponses);
  const vus = JSON.stringify({ variables: plan.variables, couleursSansCible: plan.couleursSansCible });
  assert.ok(vus.includes('"strokes"'), `aucun lieu strokes dans le plan : ${vus}`);
});

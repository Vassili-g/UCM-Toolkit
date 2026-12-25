/** Un texte à deux plages : le plan du kit, rangé puis relu, donne une seule liaison par plage. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { preparerLesTokens, type CatalogueDeReference, type LayerLu, type ReleveDeComposant } from '@ucm-kit/core/controles';

import { liaisonsDeLaPreparation, preparationDuPlan } from '../src/preparations';

const rouge = { r: 1, g: 0, b: 0, a: 1 };
const fond = (): LayerLu['peintures'] => [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge }];
const layer = (id: string, nom: string, type: string, extras: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [], liaisons: [], valeursEnDur: [], ...extras,
});

function catalogue(): CatalogueDeReference {
  const noms = ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin) => `theme/danger/soft/${fin}`);
  return {
    version: 1, library: null,
    collections: (['theme', 'layout', 'components'] as const).map((role) => ({
      cle: role, nom: role, role, modes: role === 'components' ? [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] : [], etat: 'lue' as const,
    })),
    variables: noms.map((nom, rang) => ({ cle: `v${rang}`, nom, collection: 'theme', type: 'COLOR', etat: 'presente' })),
  } as unknown as CatalogueDeReference;
}

const releve: ReleveDeComposant = {
  version: 1, jeu: { cle: 'a', id: 'a', nom: 'Alert' },
  proprietes: [{ nom: 'Palette', type: 'VARIANT', valeurs: ['danger'], defaut: 'danger' }, { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' }],
  variants: [{
    id: 'danger', nom: 'danger', valeurs: { Palette: 'danger', Style: 'soft' }, modesEffectifs: {},
    layers: [
      layer('f', 'container', 'FRAME', { peintures: fond() }),
      layer('t', 'label', 'TEXT', { parent: 'f', texte: { style: null, plages: [
        { debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: fond(), liaisons: [] },
        { debut: 5, fin: 9, fontSize: 14, fontWeight: 700, peintures: fond(), liaisons: [] },
      ] } }),
    ],
  }],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
} as unknown as ReleveDeComposant;

test('un texte à deux plages donne une liaison par plage, sans doublon', () => {
  const plan = preparerLesTokens(releve, catalogue(), { 'dossier:soft': 'surface' });
  assert.deepEqual(plan.questions, []);
  const preparation = preparationDuPlan(plan, { id: 'p', creeLe: '2026-12-24T10:00:00.000Z', source: { fichier: 'F', cleDuFichier: 'k', jeu: { cle: 'a', nom: 'Alert' } }, modes: ['Light'] });
  assert.ok(preparation);
  const avant = preparation.variables.find((variable) => variable.nom.endsWith('/foreground'));
  assert.ok(avant, JSON.stringify(preparation.variables.map((v) => v.nom)));
  const publiees = new Map(preparation.variables.map((variable, rang) => [variable.nom, [`cle-${rang}`]] as [string, string[]]));
  const liaisons = liaisonsDeLaPreparation(preparation, releve, publiees);
  const duTexte = liaisons.corrections.filter((correction) => correction.cible.layer === 't').map((correction) => correction.id);
  assert.deepEqual(duTexte, ['preparation:p:t:fills:0:0-5', 'preparation:p:t:fills:0:5-9'], 'une correction par plage');
  const enAttente = liaisonsDeLaPreparation(preparation, releve, new Map()).enAttente.filter((ligne) => ligne.layer === 't');
  assert.ok(enAttente.length <= 2, `au plus une ligne en attente par plage, ${enAttente.length} lignes`);
});

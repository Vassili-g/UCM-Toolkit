/**
 * P40 (C93, vérification T1) : Appliquer les corrections cochées d'une racine sans effet retire sa liaison. Le test rejoue le lot
 * jusqu'à `src/ecriture/` : C93 est la seule correction du champ, donc le rayon passe à 0 et rien n'est sauté. Composant inventé : Jauge.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerCouches, controlerMapping, proposerLesCorrections, type CatalogueDeReference, type LayerLu, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { atelierDEcriture } from './figmaDeTest';

const TOKEN_LARGE = 'jauge/size/large/radius';
const lienLarge = (porteur: string) => ({ champ: 'cornerRadius', porteur, variable: { id: 'k-large', cle: 'k-large', nom: TOKEN_LARGE, collection: 'components', distante: false } });
// Une racine qui ne dessine rien (ni peinture, ni effet, ni découpe) et lie un rayon : le reste d'une duplication.
const racineVide = (id: string): LayerLu => ({
  id, nom: 'Jauge', type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 20, hauteur: 20 },
  peintures: [], effetVisible: false, decoupe: false, valeursEnDur: [], liaisons: [lienLarge(id)],
});
const taille = (cle: string, nom: string) => ({ cle, nom, collection: 'components', type: 'FLOAT' as const, etat: 'presente' as const, valeurs: { m: { valeur: 6 } } });
const CATALOGUE: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Mode 1' }], etat: 'lue' }],
  variables: [taille('k-small', 'jauge/size/small/radius'), taille('k-large', TOKEN_LARGE)],
};
const RELEVE: ReleveDeComposant = {
  version: 1, jeu: { cle: 'jauge-set', id: 'jauge-set', nom: 'Jauge' },
  proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Large'], defaut: 'Small' }],
  variants: ['Small', 'Large'].map((valeur, rang) => ({ id: `v${rang}`, nom: `Size=${valeur}`, valeurs: { Size: valeur }, modesEffectifs: {}, layers: [racineVide(`r${rang}`)] })),
  lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
};

test('Appliquer les corrections cochées d’une racine sans effet retire la liaison au lieu de la relier', async () => {
  const constats = [...controlerMapping(RELEVE, CATALOGUE), ...controlerCouches(RELEVE, CATALOGUE)];
  const corrections = proposerLesCorrections(RELEVE, CATALOGUE, constats).flatMap((c) => (c.correction && c.correction.cible.layer === 'r0' ? [c.correction] : []));
  assert.deepEqual(corrections.map((c) => c.sorte), ['delier']);
  const a = atelierDEcriture({ locales: [{ id: 'V:s', key: 'k-small', name: 'jauge/size/small/radius' }, { id: 'V:l', key: 'k-large', name: TOKEN_LARGE }] });
  const jeu = a.layer('jauge-set', 'COMPONENT_SET', {});
  const racineFigma = a.layer('r0', 'COMPONENT', { name: 'Size=Small', cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: { type: 'VARIABLE_ALIAS', id: 'V:l' } } }, jeu);
  const rendu = await ecrireLeLot(corrections, {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual({ liees: racineFigma.boundVariables, rayon: racineFigma.cornerRadius, sautees: rendu.sautees.map((s: any) => s.motif) },
    { liees: {}, rayon: 0, sautees: [] });
});

/** C86 (sous un contour visible : sans contour, C93 retire la liaison) : une épaisseur de contour liée côté par côté à un ancien nom reçoit la variable `-weight` de la référence UCM, à la même valeur seulement. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesLibrariesAnciennes, clesDesCandidatsDeRepliDeLAncienneLibrary } from '../src/controles/ancienneLibrary.js';
import type { CatalogueDeReference, LayerLu, LiaisonLue, LibrariesActives, ReleveDeComposant, VariableDuCatalogue, VariantLu } from '../src/controles/index.js';

const dims = { x: 0, y: 0, largeur: 20, hauteur: 20 };
const MODE = 'mode-unique';
const COTES = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'];

const active = (cle: string, nom: string): LibrariesActives['variables'][number] => ({ cle, nom, type: 'FLOAT', collection: 'active' });
const chargee = (cle: string, nom: string, valeur: number): VariableDuCatalogue => ({ cle, nom, collection: 'active', type: 'FLOAT', etat: 'presente', distante: true, valeurs: { [MODE]: { valeur } } });
const catalogue = (actives: Array<[string, string, number]>): CatalogueDeReference => ({
  version: 1, library: null,
  collections: [{ cle: 'active', nom: 'Layout', role: null, modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' }],
  variables: actives.map(([cle, nom, valeur]) => chargee(cle, nom, valeur)),
  librariesActives: { collections: [{ cle: 'active', nom: 'Layout', library: 'Library Neuve', lue: true }], variables: actives.map(([cle, nom]) => active(cle, nom)) },
});
const liaison = (champ: string, nom: string): LiaisonLue => ({
  champ, porteur: 'l1', variable: { id: `VariableID:cle-${nom}/1:1`, cle: `cle-${nom}`, nom, collection: 'Layout', distante: true, collectionCle: 'ancienne' },
});
const releve = (champs: string[], nom: string, epaisseur: number): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Pastille' }, proprietes: [],
  variants: [{
    id: 'v0', nom: 'Size=0', valeurs: { Size: '0' }, modesEffectifs: {},
    layers: [{ id: 'l', nom: 'fond', type: 'RECTANGLE', parent: 'racine', visible: true, opacite: 1, dimensions: dims, peintures: [{ champ: 'strokes', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' }], strokeWeight: epaisseur, liaisons: champs.map((c) => liaison(c, nom)), valeursEnDur: [] } as LayerLu],
  } as VariantLu],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const REGLE = /nom ancien suivi de -weight/;

test('Stroke/Outline à 1 px lié côté par côté reçoit stroke/outline-weight à 1 px sur chaque côté', () => {
  const c = catalogue([['o', 'Stroke/outline-weight', 1], ['r', 'Stroke/ring-weight', 2]]);
  const constats = controlerLesLibrariesAnciennes(releve(COTES, 'Stroke/Outline', 1), c);
  assert.equal(constats.length, 4);
  for (const constat of constats) {
    assert.equal(constat.correction?.apres.cle, 'o');
    assert.match(constat.correction?.aRelire.regle ?? '', REGLE);
    assert.equal(constat.faits.motifRemplacement, undefined);
  }
  assert.deepEqual(constats.map((constat) => constat.correction?.cible.champ), COTES);
  assert.ok(clesDesCandidatsDeRepliDeLAncienneLibrary(releve(COTES, 'Stroke/Outline', 1), c).includes('o'));
});

test('Stroke/Ring à 4 px ne reçoit rien vers stroke/ring-weight à 2 px', () => {
  const c = catalogue([['o', 'Stroke/outline-weight', 1], ['r', 'Stroke/ring-weight', 2]]);
  for (const constat of controlerLesLibrariesAnciennes(releve(COTES, 'Stroke/Ring', 4), c)) {
    assert.equal(constat.correction, undefined);
    assert.equal(constat.question, undefined);
  }
});

test('une liaison de strokeWeight seule suit la même règle', () => {
  const c = catalogue([['o', 'Stroke/outline-weight', 1]]);
  const [constat] = controlerLesLibrariesAnciennes(releve(['strokeWeight'], 'Stroke/Outline', 1), c);
  assert.equal(constat.correction?.apres.cle, 'o');
});

test('deux candidats à suffixe ne donnent aucune correction', () => {
  const deux = catalogue([['o', 'Stroke/outline-weight', 1], ['o2', 'stroke/Outline-Weight', 1]]);
  const [rien] = controlerLesLibrariesAnciennes(releve(['strokeWeight'], 'Stroke/Outline', 1), deux);
  assert.equal(rien.correction, undefined);
});

test('un nom hors de la référence ne donne aucune correction', () => {
  const c = catalogue([['h', 'Stroke/Hairline-weight', 1]]);
  const [constat] = controlerLesLibrariesAnciennes(releve(['strokeWeight'], 'Stroke/Hairline', 1), c);
  assert.equal(constat.correction, undefined);
});

test('côté par côté, la question de repli du groupe apparaît quand la règle du suffixe ne s’applique pas', () => {
  const c = catalogue([['f', 'Stroke/Fine', 1]]);
  const constats = controlerLesLibrariesAnciennes(releve(COTES, 'Stroke/Outline', 1), c);
  assert.equal(constats.length, 4);
  for (const constat of constats) {
    assert.equal(constat.correction, undefined);
    assert.deepEqual(constat.question?.candidats, [{ cle: 'f', nom: 'Stroke/Fine' }]);
  }
});

/**
 * C93 (P40, lot 3) : une épaisseur de contour ou un rayon lié sur un layer qui ne dessine rien reçoit une correction `delier` ; C80, C86 et C29
 * ne les jugent plus. Une valeur non lue (peintures, effets, découpe) ne rend jamais C93.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controlerCouches, controlerLaStructure, proposerLesCorrections,
  type CatalogueDeReference, type LayerLu, type LiaisonLue, type PeintureLue, type ReleveDeComposant,
} from '../src/controles/index.js';
import { champSansEffet, lecturesDesPeintures } from '../src/controles/liaisonsSansEffet.js';

const dims = { x: 0, y: 0, largeur: 40, hauteur: 40 };
const MODE = 'm';

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [
    { cle: 'layout', nom: 'Layout', role: 'layout', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' },
    { cle: 'ancienne', nom: 'Ancienne', role: null, modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' },
  ],
  variables: [
    { cle: 'rayon', nom: 'Radius/md', collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { [MODE]: { valeur: 6 } } },
  ],
  librariesActives: { collections: [{ cle: 'active', nom: 'Layout', library: 'Library Neuve', lue: true }], variables: [] },
};

const liaisonRayon: LiaisonLue = { champ: 'cornerRadius', porteur: 'racine', variable: { id: 'V:1', cle: 'rayon', nom: 'Radius/md', collection: 'Layout', distante: false } };
const liaisonEpaisseur: LiaisonLue = {
  champ: 'strokeWeight', porteur: 'racine',
  variable: { id: 'V:2', cle: 'ring', nom: 'Stroke/Ring', collection: 'Ancienne', distante: true, collectionCle: 'desactivee' },
};

const peinture = (champ: 'fills' | 'strokes', over: Partial<PeintureLue> = {}): PeintureLue => ({ champ, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', ...over });

/** Une racine de Pastille : sans dessin par défaut, avec les faits de dessin que le relevé lit. */
function racine(over: Partial<LayerLu> = {}): LayerLu {
  return {
    id: 'racine', nom: 'Pastille', type: 'COMPONENT', parent: null, visible: true, opacite: 1, dimensions: dims,
    peintures: [], effetVisible: false, decoupe: false, liaisons: [liaisonRayon, liaisonEpaisseur], valeursEnDur: [], ...over,
  };
}

function releve(layer: LayerLu, manquees: ReleveDeComposant['lecture']['manquees'] = [], nom = 'Pastille'): ReleveDeComposant {
  return {
    version: 1, jeu: { cle: 'k', id: '1', nom }, proprietes: [],
    variants: [{ id: 'v0', nom: 'Focus=Off', valeurs: { Focus: 'Off' }, modesEffectifs: {}, layers: [layer] }],
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees }, espaceDeCouleur: 'srgb',
  };
}

const jugements = (r: ReleveDeComposant) => [
  ...controlerCouches(r, catalogue), ...controlerLaStructure(r, catalogue), ...proposerLesCorrections(r, catalogue, []),
];
const codes = (r: ReleveDeComposant, code: string) => jugements(r).filter((constat) => constat.code === code);

test('(1) une racine sans dessin rend C93 sur le rayon et l’épaisseur, et ni C80, ni C86, ni C29', () => {
  const r = releve(racine({ valeursEnDur: [{ champ: 'topLeftRadius', valeur: 4 }, { champ: 'strokeWeight', valeur: 3 }] }));
  const c93 = codes(r, 'C93');
  assert.deepEqual(c93.map((constat) => constat.faits.champ), ['cornerRadius', 'strokeWeight']);
  assert.deepEqual(c93.map((constat) => constat.correction?.sorte), ['delier', 'delier']);
  assert.deepEqual(c93.map((constat) => constat.correction?.apres), [{ nom: '', valeur: 0 }, { nom: '' }]);
  assert.deepEqual(c93.map((constat) => constat.correction?.cible), [
    { layer: 'racine', champ: 'cornerRadius', variable: 'rayon' }, { layer: 'racine', champ: 'strokeWeight', variable: 'ring' },
  ]);
  assert.deepEqual(c93.map((constat) => constat.correction?.avant), ['Radius/md', 'Stroke/Ring']);
  assert.ok(c93.every((constat) => constat.type === 'corriger' && constat.famille === 'liaisons' && constat.correction?.aRelire.regle));
  for (const code of ['C80', 'C86']) assert.deepEqual(codes(r, code), [], code);
  // Le rayon dur de 4 et l'épaisseur dure de 3 ne dessinent rien non plus : C29 s'en tait.
  assert.deepEqual(codes(r, 'C29'), []);
});

test('(2) avec un remplissage visible, le rayon garde C80 et l’épaisseur sans contour reçoit C93', () => {
  const r = releve(racine({ peintures: [peinture('fills')] }));
  assert.deepEqual(codes(r, 'C80').map((constat) => constat.faits.champ), ['cornerRadius']);
  assert.deepEqual(codes(r, 'C93').map((constat) => constat.faits.champ), ['strokeWeight']);
});

test('(3) avec une ombre visible, ou avec la découpe, le rayon garde C80', () => {
  for (const dessin of [{ effetVisible: true }, { decoupe: true }]) {
    const r = releve(racine(dessin));
    assert.deepEqual(codes(r, 'C80').map((constat) => constat.faits.champ), ['cornerRadius'], JSON.stringify(dessin));
    assert.deepEqual(codes(r, 'C93').map((constat) => constat.faits.champ), ['strokeWeight'], JSON.stringify(dessin));
  }
});

test('(4) une épaisseur liée sous un contour visible garde C86, sans C93', () => {
  const r = releve(racine({ peintures: [peinture('strokes')] }));
  assert.deepEqual(codes(r, 'C86').map((constat) => constat.faits.champ), ['strokeWeight']);
  // Un contour visible dessine l'épaisseur et le rayon : C93 se tait, C80 garde le rayon.
  assert.deepEqual(codes(r, 'C93'), []);
  assert.deepEqual(codes(r, 'C80').map((constat) => constat.faits.champ), ['cornerRadius']);
});

test('un contour ou un remplissage masqué ou transparent ne dessine rien', () => {
  const r = releve(racine({ peintures: [peinture('fills', { visible: false }), peinture('strokes', { opacite: 0 })] }));
  assert.deepEqual(codes(r, 'C93').map((constat) => constat.faits.champ), ['cornerRadius', 'strokeWeight']);
});

test('(5) des peintures, des effets ou une découpe non lus ne rendent jamais C93', () => {
  // Les faits de dessin absents du relevé comptent comme un effet et une découpe.
  const ancien = racine();
  delete ancien.effetVisible;
  delete ancien.decoupe;
  assert.deepEqual(codes(releve(ancien), 'C93').map((constat) => constat.faits.champ), ['strokeWeight']);
  assert.deepEqual(codes(releve(ancien), 'C80').map((constat) => constat.faits.champ), ['cornerRadius']);
  // Des peintures que la lecture a refusées : ni le rayon ni l'épaisseur ne sont sans effet.
  for (const champ of ['fills', 'strokes']) {
    const r = releve(racine(), [{ layer: 'racine', champ, motif: 'peintures mixtes ou illisibles' }]);
    const attendu = champ === 'strokes' ? [] : ['strokeWeight'];
    assert.deepEqual(codes(r, 'C93').map((constat) => constat.faits.champ), attendu, champ);
  }
  // Une manquée sur un autre layer ne change rien.
  assert.equal(codes(releve(racine(), [{ layer: 'autre', champ: 'strokes', motif: 'x' }]), 'C93').length, 2);
});

test('une liaison que le composant principal ou un style porte, une surcharge et une plage ne se jugent pas', () => {
  const autres: LiaisonLue[] = [
    { ...liaisonRayon, provenance: 'composant-principal' }, { ...liaisonRayon, provenance: 'style' },
    { ...liaisonRayon, surcharge: { id: 'i', nom: 'Icone', type: 'RECTANGLE' } }, { ...liaisonEpaisseur, plage: { debut: 0, fin: 1 } },
    { ...liaisonRayon, illisible: true, variable: { id: 'V:9', cle: '', nom: '', collection: '', distante: false } },
  ];
  assert.deepEqual(codes(releve(racine({ liaisons: autres })), 'C93'), []);
});

test('le jugement d’un champ : seuls l’épaisseur et le rayon, avec leurs quatre côtés et leurs quatre coins', () => {
  const nu = racine();
  const lues = lecturesDesPeintures([], 'racine');
  for (const champ of ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight', 'topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius']) {
    assert.equal(champSansEffet(nu, champ, lues), true, champ);
  }
  for (const champ of ['width', 'paddingLeft', 'fills', 'itemSpacing']) assert.equal(champSansEffet(nu, champ, lues), false, champ);
});

test('C29 : un rayon dur sur un layer qui dessine reste un constat', () => {
  const r = releve(racine({ liaisons: [], peintures: [peinture('fills')], valeursEnDur: [{ champ: 'topLeftRadius', valeur: 4 }] }));
  assert.deepEqual(codes(r, 'C29').map((constat) => constat.faits.champ), ['topLeftRadius']);
  assert.deepEqual(codes(r, 'C93'), []);
});

test('une pièce interne ne rend aucun C93', () => {
  assert.deepEqual(codes(releve(racine(), [], '.Pastille'), 'C93'), []);
});

/**
 * Tour 2, lot H : la greffe d'une occurrence mesure l'instance dans ses propres modes explicites (F-T2-2), et deux occurrences dont les
 * fonds illisibles diffèrent ne fondent pas en une vue (F-T2-5). Composants inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  controlerLeContrasteDeLaPiece,
  type CatalogueDeReference, type ContexteDHote, type CouleurDePieceJugee, type CouleursDeLaPiece, type LayerLu, type LiaisonLue,
  type OccurrenceDeContraste, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

import { gris, solide, dims, lien, MODE, variable, catalogue, CATALOGUE, AVEC_REPLI, hote, racine, etiquette, variante, piece, occurrence, couleurs, contraste, c49, couverture } from './outils/contrasteDesPieces.js';





const CLAIR = { id: 'm-clair', nom: 'Light' };
const SOMBRE = { id: 'm-sombre', nom: 'Dark' };
const CATALOGUE_A_MODES: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [CLAIR, SOMBRE], etat: 'lue' }],
  variables: [
    // Le texte : gris foncé en Light (passe sur blanc), gris clair en Dark (échoue sur blanc).
    { cle: 'groupe/color/foreground', nom: 'groupe/color/foreground', collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { 'm-clair': { valeur: gris(0.1) }, 'm-sombre': { valeur: gris(0.9) } } },
  ],
} as unknown as CatalogueDeReference;

function cas(modesDeLInstance: Record<string, string> | undefined, modeDuMaitre = 'Light') {
  const r: LayerLu = { ...racine('r', null), modesExplicites: { components: modeDuMaitre } };
  const t = etiquette('t', 'r', 'groupe/color/foreground', 0.1);
  const v = variante('v', 'Default', [r, t]);
  const h: LayerLu = { ...racine('h', null), peintures: [solide('fills', 1)], liaisons: [] };
  const i: LayerLu = { ...racine('i', null), type: 'INSTANCE', parent: 'h', ...(modesDeLInstance ? { modesExplicites: modesDeLInstance } : {}) };
  const ctx = couleurs([], [occurrence('i', ['v'], { fond: { instance: 'i', layers: [h, i], modesEffectifs: {} } })]);
  return contraste(piece('.Segment', [v]), ctx, CATALOGUE_A_MODES);
}

test('F-T2-2 témoin : une instance sans mode propre suit le Light de son maître, le texte passe', () => {
  const constats = cas(undefined);
  assert.equal(c49(constats).length, 0);
  assert.equal(couverture(constats).length, 0);
});

test('F-T2-2 : une instance que l’hôte force en Dark se mesure en Dark (texte gris clair sur blanc : C49)', () => {
  const constats = cas({ components: 'Dark' });
  assert.equal(c49(constats).length, 1, 'Figma rend l’occurrence dans le mode de l’instance : gris 0,9 sur blanc, 1,2:1');
});

test('F-T2-2 sens inverse : un maître forcé en Dark, une instance forcée en Light, le texte foncé passe (aucun faux C49)', () => {
  assert.equal(c49(cas({ components: 'Light' }, 'Dark')).length, 0);
});

test('F-T2-2 contrôle : sans mode explicite sur le maître, le Dark de l’instance est bien mesuré (C49)', () => {
  const r: LayerLu = racine('r', null);
  const t = etiquette('t', 'r', 'groupe/color/foreground', 0.1);
  const h: LayerLu = { ...racine('h', null), peintures: [solide('fills', 1)], liaisons: [] };
  const i: LayerLu = { ...racine('i', null), type: 'INSTANCE', parent: 'h', modesExplicites: { components: 'Dark' } };
  const ctx = couleurs([], [occurrence('i', ['v'], { fond: { instance: 'i', layers: [h, i], modesEffectifs: {} } })]);
  const constats = contraste(piece('.Segment', [variante('v', 'Default', [r, t])]), ctx, CATALOGUE_A_MODES);
  assert.equal(c49(constats).length, 1);
});


const fond: LayerLu = {
  id: 'r', nom: 'Racine', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(),
  peintures: [solide('fills', 1), solide('strokes', 0.5)], liaisons: [], valeursEnDur: [], strokeWeight: 1,
} as LayerLu;
// Un texte gris clair libre (0,8) sur le blanc de la racine : 1,6:1, C49 attendu dès que le fond est prouvé.
const texte: LayerLu = {
  id: 't', nom: 'Label', type: 'TEXT', parent: 'r', visible: true, opacite: 1, dimensions: dims(40, 16), peintures: [], liaisons: [], valeursEnDur: [],
  texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [solide('fills', 0.8)], liaisons: [] }] },
} as LayerLu;
const verdicts: CouleurDePieceJugee[] = [
  { variant: 'v', noeuds: ['r'], champ: 'fills', token: 'libre:1,1,1@1', verdict: 'reelle', enDur: true, indice: 0 },
  { variant: 'v', noeuds: ['r'], champ: 'strokes', token: 'libre:0.5,0.5,0.5@1', verdict: 'reelle', enDur: true, indice: 0 },
  { variant: 'v', noeuds: ['t'], champ: 'fills', token: 'libre:0.8,0.8,0.8@1', verdict: 'reelle', enDur: true, indice: 0 },
] as CouleurDePieceJugee[];
const remplissageIllisible = occurrence('pose-a', ['v'], { incertains: [{ variante: 'v', calque: 'r', champ: 'fills', indice: 0 }] });
const contourIllisible = occurrence('pose-b', ['v'], { incertains: [{ variante: 'v', calque: 'r', champ: 'strokes', indice: 0 }] });
const mesurer = (occurrences: ReturnType<typeof occurrence>[]) => contraste(piece('.Segment', [variante('v', 'Default', [fond, texte])]), couleurs(verdicts, occurrences), CATALOGUE_A_MODES);

test('F-T2-5 témoin : l’occurrence au contour illisible, seule, mesure le texte sur le blanc prouvé (C49)', () => {
  const constats = mesurer([contourIllisible]);
  assert.equal(c49(constats).length, 1);
});

test('F-T2-5 : la même occurrence, précédée d’une occurrence au remplissage illisible, mesure encore le texte', () => {
  const constats = mesurer([remplissageIllisible, contourIllisible]);
  assert.equal(c49(constats).length, 1, 'pose-b prouve le fond blanc : son C49 ne doit pas disparaître');
});

test('F-T2-5 ordre inverse : l’ordre des occurrences ne change pas le verdict', () => {
  const constats = mesurer([contourIllisible, remplissageIllisible]);
  assert.equal(c49(constats).length, 1);
});

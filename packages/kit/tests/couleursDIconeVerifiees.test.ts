/**
 * Passe de vérification T1-B (C92) : le calque peint est un fait du constat ; la correction de la réponse du designer se construit comme celle
 * de la proposition ; un aperçu que chaque occurrence repeint ne reçoit pas de C92 sur le maître de la pièce ; le token de l'icône reste un C92
 * sous une pièce après un échange de glyphe, comme avec le glyphe par défaut.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  constatsDesCouleursDInstance, correctionDeCouleurDIcone, emplacementDUnC92,
  type CatalogueDeReference, type CouleurDePieceJugee, type LayerLu, type LiaisonLue, type PeintureDInstance, type PeintureLue, type ReleveDeComposant,
} from '../src/controles/index.js';

const APERCU = 'Icon/color/icon';
const PREMIER_PLAN = 'Pastille/color/foreground';
const gris: PeintureLue = { champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.5, g: 0.5, b: 0.5, a: 1 } };
const noir: PeintureLue = { ...gris, couleur: { r: 0, g: 0, b: 0, a: 1 } };
const lien = (nom: string): LiaisonLue => ({ champ: 'fills', indice: 0, porteur: 'icone', variable: { id: `id-${nom}`, cle: `cle-${nom}`, nom, collection: 'components', distante: false } });

const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes: [{ id: 'm', nom: 'Light' }], etat: 'lue' }],
  variables: [APERCU, PREMIER_PLAN].map((nom) => ({ cle: `cle-${nom}`, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const })),
};

const emplacement = (plus: Partial<PeintureDInstance> = {}): PeintureDInstance => ({
  calque: { id: 'trace-p', nom: 'Vector', type: 'VECTOR' }, champ: 'fills', indice: 0,
  posee: { peinture: gris, liaison: lien(APERCU) }, attendue: { peinture: gris, liaison: lien(APERCU) }, inchangee: true, ...plus,
});
const instance = (plus: Partial<LayerLu>): LayerLu => ({
  id: 'icone', nom: 'Icon', type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 24, hauteur: 24 },
  peintures: [], liaisons: [], valeursEnDur: [], sorte: 'dependance', instanceDe: { cle: 'icon', nom: 'Icon', distante: false, pilotee: null }, ...plus,
});
const releve = (layers: LayerLu[], wrappers: ReleveDeComposant['wrappers'] = undefined): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'pastille', id: 'jeu', nom: 'Pastille' }, proprietes: [], espaceDeCouleur: 'srgb',
  lecture: { layersLus: layers.length, layersNonLus: 0, variantsNonLus: [], manquees: [] },
  variants: [{ id: 'v0', nom: 'Default', valeurs: { State: 'Default' }, modesEffectifs: {}, layers }],
  ...(wrappers ? { wrappers } : {}),
});
const pieceDuMaitre = (layers: LayerLu[]): NonNullable<ReleveDeComposant['wrappers']>[number] => ({
  id: 'jeu-piece', nom: '.enveloppePastille', variants: [{ id: 'piece', nom: 'Default', valeurs: {}, modesEffectifs: {}, layers }],
} as NonNullable<ReleveDeComposant['wrappers']>[number]);

test('C92 : le calque peint est un fait du constat, avec ou sans correction', () => {
  const [avecCorrection] = constatsDesCouleursDInstance(releve([instance({ peinturesDInstance: [emplacement()] })]), 'components', undefined, catalogue);
  assert.equal(avecCorrection.code, 'C92');
  assert.equal(avecCorrection.faits.surcharge, 'trace-p');
  assert.equal(avecCorrection.correction?.cible.layer, 'trace-p');
  const [sansCatalogue] = constatsDesCouleursDInstance(releve([instance({ peinturesDInstance: [emplacement()] })]), 'components');
  assert.equal(sansCatalogue.correction, undefined);
  assert.equal(sansCatalogue.faits.surcharge, 'trace-p');
});

test('C92 : l’emplacement se retrouve par l’identifiant du constat, sur le maître d’une pièce comme dans un variant', () => {
  const maitre = instance({ id: 'icone-m', peinturesDInstance: [emplacement({ calque: { id: 'trace-m', nom: 'Vector', type: 'VECTOR' } })] });
  const r = releve([instance({ peinturesDInstance: [emplacement()] })], [pieceDuMaitre([maitre])]);
  const constats = constatsDesCouleursDInstance(r, 'components', undefined, catalogue);
  assert.deepEqual(constats.map(({ id }) => id), ['C92:v0:icone:trace-p:fills:0', 'C92:piece:icone-m:trace-m:fills:0']);
  const [duVariant, duMaitre] = constats;
  assert.equal(emplacementDUnC92(r, duVariant)?.emplacement.calque.id, 'trace-p');
  assert.equal(duMaitre.variants.length, 0, 'le constat d’une pièce n’a pas de variant');
  assert.equal(emplacementDUnC92(r, duMaitre)?.emplacement.calque.id, 'trace-m');
  assert.equal(emplacementDUnC92(r, { id: 'C92:v0:absent:trace:fills:0', code: 'C92' }), undefined);
  assert.equal(emplacementDUnC92(r, { id: duVariant.id, code: 'C88' }), undefined);
});

test('C92 : la correction d’une réponse a la forme de la proposition du kit, calque peint, variable précédente et axes compris', () => {
  const r = releve([instance({ peinturesDInstance: [emplacement()] })]);
  const [constat] = constatsDesCouleursDInstance(r, 'components', undefined, catalogue);
  const trouve = emplacementDUnC92(r, constat);
  assert.ok(trouve && constat.correction);
  const reponse = correctionDeCouleurDIcone(trouve, constat.id, { cle: constat.correction.apres.cle ?? '', nom: constat.correction.apres.nom }, constat.correction.aRelire.regle);
  assert.deepEqual(reponse, constat.correction);
  assert.deepEqual(reponse.cible, { layer: 'trace-p', champ: 'fills', indice: 0, variable: `cle-${APERCU}` });
  assert.deepEqual(reponse.aRelire.axes, { State: 'Default' });
  const enDur = emplacement({ posee: { peinture: noir, liaison: null }, attendue: { peinture: noir, liaison: null } });
  const dur = correctionDeCouleurDIcone({ variant: r.variants[0], layer: r.variants[0].layers![0], emplacement: enDur }, 'x', { cle: 'k', nom: 'n' }, 'regle');
  assert.deepEqual(dur.cible, { layer: 'trace-p', champ: 'fills', indice: 0 });
  assert.equal(dur.avant, null);
});

test('C92 : un aperçu que chaque occurrence repeint se tait sur le maître de la pièce, seul ce verdict le tait', () => {
  const maitre = instance({ id: 'icone-m', peinturesDInstance: [emplacement({ calque: { id: 'trace-m', nom: 'Vector', type: 'VECTOR' } })] });
  const r = releve([], [pieceDuMaitre([maitre])]);
  // Le verdict vise le calque peint (`trace-m`), le champ et l'indice, non l'instance de l'icône ni le token (T2, B2-1).
  const verdict = (plus: Partial<CouleurDePieceJugee>): CouleurDePieceJugee => ({ variant: 'piece', noeuds: ['trace-m'], champ: 'fills', token: `id-${APERCU}`, verdict: 'apercu', indice: 0, ...plus });
  assert.equal(constatsDesCouleursDInstance(r, 'components', undefined, catalogue).length, 1, 'sans verdict, l’aperçu du maître est dit');
  assert.deepEqual(constatsDesCouleursDInstance(r, 'components', undefined, catalogue, [verdict({})]), []);
  assert.equal(constatsDesCouleursDInstance(r, 'components', undefined, catalogue, [verdict({ verdict: 'anomalie' })]).length, 1, 'une anomalie ne tait rien');
  assert.equal(constatsDesCouleursDInstance(r, 'components', undefined, catalogue, [verdict({ verdict: 'reelle' })]).length, 1);
  assert.equal(constatsDesCouleursDInstance(r, 'components', undefined, catalogue, [verdict({ indice: 1 })]).length, 1, 'une autre peinture du même calque');
  assert.equal(constatsDesCouleursDInstance(r, 'components', undefined, catalogue, [verdict({ champ: 'strokes' })]).length, 1, 'un autre champ');
  assert.equal(constatsDesCouleursDInstance(r, 'components', undefined, catalogue, [verdict({ noeuds: ['icone-m'] })]).length, 1, 'l’instance de l’icône n’est pas le calque peint');
  assert.equal(constatsDesCouleursDInstance(r, 'components', undefined, catalogue, [verdict({ noeuds: ['autre-trace'] })]).length, 1, 'un autre tracé');
  assert.equal(constatsDesCouleursDInstance(r, 'components', undefined, catalogue, [verdict({ variant: 'autre-variante' })]).length, 1, 'une autre variante');
});

test('C92 : après un échange de glyphe sous une pièce, le token de l’icône reste un C92 corrigeable, avec ou sans échange', () => {
  const noirLibre = { peinture: noir, liaison: null };
  const sousLaPiece = (plus: Partial<PeintureDInstance>): LayerLu => instance({
    id: 'pose', nom: 'pose', sorte: 'piece-interne', instanceDe: { cle: 'piece', nom: '.enveloppePastille', distante: false, pilotee: null },
    peinturesDInstance: [emplacement({ icone: 'Icon', ...plus })],
  });
  const echange = constatsDesCouleursDInstance(releve([sousLaPiece({ attendue: noirLibre, inchangee: undefined })]), 'components', undefined, catalogue);
  assert.deepEqual(echange.map(({ code, correction }) => [code, correction?.cible.layer]), [['C92', 'trace-p']]);
  assert.equal(echange[0].faits.sousInstance, 1);
  const parDefaut = constatsDesCouleursDInstance(releve([sousLaPiece({})]), 'components', undefined, catalogue);
  assert.deepEqual(parDefaut.map(({ code, correction }) => [code, correction?.cible.layer]), [['C92', 'trace-p']]);
  // Le token d'un autre composant reste un C88 après l'échange.
  const autre = sousLaPiece({ posee: { peinture: gris, liaison: lien('Badge/color/icon') }, attendue: noirLibre, inchangee: undefined });
  assert.deepEqual(constatsDesCouleursDInstance(releve([autre]), 'components', undefined, catalogue).map(({ code }) => code), ['C88']);
  // Un relevé sans nom d'icône ne juge pas la peinture changée d'un tracé sous une pièce comme une icône.
  const sansNom = sousLaPiece({ attendue: noirLibre, inchangee: undefined, icone: undefined });
  assert.deepEqual(constatsDesCouleursDInstance(releve([sansNom]), 'components', undefined, catalogue).map(({ code }) => code), ['C88']);
});

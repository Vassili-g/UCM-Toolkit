/**
 * R-5, R-6 : un layer de composant ne se lie qu'aux tokens de son composant. C80 (liaison à `layout` ou au thème) reçoit une correction exacte
 * quand un seul token du composant convient, une question quand plusieurs conviennent, rien quand aucun n'existe (la préparation crée le token
 * d'une taille). La correction de C86 vise le token du composant ou passe par la préparation, et jamais une variable hors de `components`.
 * Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  controlerCouches, preparerLesTokens, proposerLesCorrections,
  type CatalogueDeReference, type Constat, type LayerLu, type LiaisonLue, type ReleveDeComposant, type VariableDuCatalogue, type VariantLu,
} from '../src/controles/index.js';
import { controlerLesLibrariesAnciennes } from '../src/controles/ancienneLibrary.js';

const MODE = 'm';
const COTES = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'];

const collections = (): CatalogueDeReference['collections'] => [
  { cle: 'layout', nom: 'Layout', role: 'layout', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' },
  { cle: 'components', nom: 'Components', role: 'components', modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' },
];
const trait: VariableDuCatalogue = { cle: 'trait', nom: 'Stroke/outline-weight', collection: 'layout', type: 'FLOAT', etat: 'presente', valeurs: { [MODE]: { valeur: 1 } } };
const tokenDuComposant = (cle: string, nom: string, valeur = 1): VariableDuCatalogue =>
  ({ cle, nom, collection: 'components', type: 'FLOAT', etat: 'presente', valeurs: { [MODE]: valeur === 1 ? { alias: 'trait' } : { valeur } } });
const catalogue = (...tokens: VariableDuCatalogue[]): CatalogueDeReference => ({ version: 1, library: null, collections: collections(), variables: [trait, ...tokens] });

const liaison = (champ: string, variable: LiaisonLue['variable'] = { id: 'V:trait', cle: 'trait', nom: 'Stroke/outline-weight', collection: 'Layout', distante: false }): LiaisonLue =>
  ({ champ, porteur: 'cadre', provenance: 'instance', variable });
const cadre = (liaisons: LiaisonLue[], plus: Partial<LayerLu> = {}): LayerLu => ({
  id: 'cadre', nom: '.cadre', type: 'INSTANCE', parent: null, visible: true, opacite: 1,
  dimensions: { x: 0, y: 0, largeur: 80, hauteur: 32 }, strokeWeight: 1,
  peintures: [{ champ: 'strokes', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL' }],
  effetVisible: false, decoupe: false, liaisons, valeursEnDur: [], ...plus,
});
const variant = (id: string, valeurs: Record<string, string>, layers: LayerLu[]): VariantLu => ({ id, nom: Object.entries(valeurs).map(([a, v]) => `${a}=${v}`).join(', '), valeurs, modesEffectifs: {}, layers });
const releve = (variants: VariantLu[], proprietes: ReleveDeComposant['proprietes'] = []): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Pastille' }, proprietes, variants,
  lecture: { layersLus: variants.length, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const outlined = (): VariantLu => variant('v0', { Variant: 'Outlined' }, [cadre(COTES.map((champ) => liaison(champ)))]);

/** Les tokens de taille de la préparation : le contour non lié du layer de test y ajoute aussi un token de couleur, que ces tests ne jugent pas. */
const taillesPreparees = (r: ReleveDeComposant, c: CatalogueDeReference) => preparerLesTokens(r, c).variables.filter((variable) => variable.type === 'FLOAT');

const c80 = (r: ReleveDeComposant, c: CatalogueDeReference): Constat[] => proposerLesCorrections(r, c, controlerCouches(r, c)).filter((constat) => constat.code === 'C80');

test('R-5 : un seul token stroke-weight du composant, de même valeur, donne une correction exacte par côté', () => {
  const resultat = c80(releve([outlined()]), catalogue(tokenDuComposant('t1', 'Pastille/Size/stroke-weight')));
  assert.deepEqual(resultat.map((constat) => constat.faits.champ), COTES);
  for (const constat of resultat) {
    assert.equal(constat.correction?.apres.cle, 't1');
    assert.equal(constat.correction?.avant, 'Stroke/outline-weight', 'l’écriture compare le nom de la variable encore liée');
    assert.equal(constat.correction?.cible.variable, 'trait');
    assert.equal(constat.correction?.cible.champ, constat.faits.champ);
    assert.equal(constat.question, undefined);
  }
});

test('R-5 : deux tokens du composant qui conviennent donnent une question, jamais une correction', () => {
  const resultat = c80(releve([outlined()]), catalogue(tokenDuComposant('t1', 'Pastille/Size/Small/stroke-weight'), tokenDuComposant('t2', 'Pastille/Size/Large/stroke-weight')));
  for (const constat of resultat) {
    assert.equal(constat.correction, undefined);
    assert.deepEqual(constat.question?.candidats.map(({ cle }) => cle), ['t1', 't2']);
  }
});

test('R-5 : aucun token du composant ne donne ni correction ni question, et un token d’une autre valeur n’est pas proposé', () => {
  for (const c of [catalogue(), catalogue(tokenDuComposant('t3', 'Pastille/Size/stroke-weight', 2))]) {
    for (const constat of c80(releve([outlined()]), c)) {
      assert.equal(constat.correction, undefined);
      assert.equal(constat.question, undefined);
    }
  }
});

test('R-5 : le token d’un autre composant n’est jamais un candidat', () => {
  for (const constat of c80(releve([outlined()]), catalogue(tokenDuComposant('t4', 'Autre/Size/stroke-weight')))) assert.equal(constat.correction ?? constat.question, undefined);
});

test('R-5 : la liaison d’une surcharge se retrouve par ses faits (surcharge, indice), et la correction s’écrit sur le calque peint', () => {
  const surchargee: LiaisonLue = { ...liaison('strokeWeight'), surcharge: { id: 'I1;peint', nom: 'peint', type: 'RECTANGLE', peintures: [], strokeWeight: 1 } as unknown as LiaisonLue['surcharge'] };
  const r = releve([variant('v0', {}, [cadre([surchargee])])]);
  const [constat] = c80(r, catalogue(tokenDuComposant('t1', 'Pastille/Size/stroke-weight')));
  assert.equal(constat.faits.surcharge, 'I1;peint');
  assert.equal(constat.correction?.cible.layer, 'I1;peint');
});

test('R-5 : la préparation crée un token par taille quand le jeu a un axe Size, en alias de la variable liée', () => {
  const taille = (id: string, nom: string): VariantLu => variant(id, { Variant: 'Outlined', Size: nom }, [cadre(['strokeWeight'].map((champ) => liaison(champ)))]);
  const r = releve([taille('v0', 'Small'), taille('v1', 'Medium'), taille('v2', 'Large')], [
    { nom: 'Variant', type: 'VARIANT', valeurs: ['Outlined'] }, { nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Medium', 'Large'] },
  ] as ReleveDeComposant['proprietes']);
  const tailles = taillesPreparees(r, catalogue());
  assert.deepEqual(tailles.map((variable) => variable.nom).sort(), [
    'components/pastille/size/lg/stroke-weight', 'components/pastille/size/md/stroke-weight', 'components/pastille/size/sm/stroke-weight',
  ]);
  for (const variable of tailles) {
    assert.equal(variable.vise?.nom, 'layout/Stroke/outline-weight');
    assert.equal(variable.vise?.valeur, 1);
    assert.deepEqual(variable.concerne.map((lieu) => lieu.liee), ['trait']);
  }
});

test('R-5 : sans axe Size, la préparation crée un seul token, et la liaison de chaque côté est reprise', () => {
  const [token, ...autres] = taillesPreparees(releve([outlined()]), catalogue());
  assert.equal(autres.length, 0);
  assert.equal(token.nom, 'components/pastille/size/stroke-weight');
  assert.deepEqual(token.concerne.map((lieu) => lieu.champ), COTES);
  assert.ok(token.concerne.every((lieu) => lieu.liee === 'trait'));
  assert.equal(token.statut, 'a-creer');
});

test('R-5 : la préparation ne reprend pas une liaison qui ne dessine rien (C93)', () => {
  const sansContour = variant('v0', {}, [cadre(COTES.map((champ) => liaison(champ)), { peintures: [] })]);
  assert.deepEqual(taillesPreparees(releve([sansContour]), catalogue()), []);
});

/* ---------- R-6 : C86 ne mène jamais à `layout` ---------- */

const MODE_C86 = 'mode-unique';
const catalogueC86 = (...tokens: VariableDuCatalogue[]): CatalogueDeReference => ({
  version: 1, library: null,
  collections: [{ cle: 'layout', nom: 'Layout', role: 'layout', modes: [{ id: MODE_C86, nom: 'Default' }], etat: 'lue' }, { cle: 'components', nom: 'Components', role: 'components', modes: [{ id: MODE_C86, nom: 'Default' }], etat: 'lue' }],
  variables: [{ cle: 'o', nom: 'Stroke/outline-weight', collection: 'layout', type: 'FLOAT', etat: 'presente', distante: true, valeurs: { [MODE_C86]: { valeur: 1 } } },
    ...tokens.map((token) => ({ ...token, valeurs: { [MODE_C86]: { valeur: 1 } } }))],
  librariesActives: { collections: [{ cle: 'layout', nom: 'Layout', library: 'Library Neuve', lue: true }], variables: [{ cle: 'o', nom: 'Stroke/outline-weight', type: 'FLOAT', collection: 'layout' }] },
});
const ancienne = (champ: string): LiaisonLue => ({
  champ, porteur: 'cadre', variable: { id: 'V:ancienne', cle: 'ancienne', nom: 'Stroke/Outline', collection: 'Layout', distante: true, collectionCle: 'periodique' },
});
const releveC86 = (): ReleveDeComposant => releve([variant('v0', {}, [cadre(COTES.map(ancienne))])]);

test('R-6 : le remplaçant de C86 qui vit dans `layout` n’est jamais proposé, le constat nomme sa cible', () => {
  const constats = controlerLesLibrariesAnciennes(releveC86(), catalogueC86());
  assert.equal(constats.length, 4);
  for (const constat of constats) {
    assert.equal(constat.correction, undefined);
    assert.equal(constat.question, undefined);
    assert.equal(constat.faits.cleCible, 'o');
    assert.equal(constat.faits.couche, 'Layout');
  }
});

test('R-6 : sans token du composant, C86 reste sans correction, et la préparation crée le token qui aliase le remplaçant', () => {
  const c = catalogueC86();
  const r = releveC86();
  const resultat = proposerLesCorrections(r, c, controlerLesLibrariesAnciennes(r, c));
  for (const constat of resultat.filter(({ code }) => code === 'C86')) assert.equal(constat.correction ?? constat.question, undefined);
  const tailles = taillesPreparees(r, c);
  assert.deepEqual(tailles.map((variable) => variable.nom), ['components/pastille/size/stroke-weight']);
  assert.equal(tailles[0].vise?.nom, 'layout/Stroke/outline-weight');
  assert.ok(tailles[0].concerne.every((lieu) => lieu.liee === 'ancienne'));
});

test('R-6 : avec un seul token du composant exact, C86 le vise, et plus aucun C80 ne suit', () => {
  const c = catalogueC86({ cle: 'ct', nom: 'Pastille/Size/stroke-weight', collection: 'components', type: 'FLOAT', etat: 'presente' });
  const r = releveC86();
  const resultat = proposerLesCorrections(r, c, controlerLesLibrariesAnciennes(r, c)).filter(({ code }) => code === 'C86');
  assert.equal(resultat.length, 4);
  for (const constat of resultat) {
    assert.equal(constat.correction?.apres.cle, 'ct');
    assert.equal(constat.correction?.avant, 'Stroke/Outline');
  }
});

test('R-6 : un remplaçant qui ne vaut pas ce que le layer rend n’est pas préparé', () => {
  const c = catalogueC86();
  const r = releveC86();
  r.variants[0].layers[0].strokeWeight = 2;
  assert.deepEqual(taillesPreparees(r, c), []);
});

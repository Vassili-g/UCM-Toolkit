/** C86 : un layer lié à une variable distante d'une library qui n'est plus activée, et la correction exacte vers la library active. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesLibrariesAnciennes, nomSansCasseNiFamille } from '../src/controles/ancienneLibrary.js';
import {
  controlerLaStructure,
  type CatalogueDeReference, type LayerLu, type LiaisonLue, type LibrariesActives, type ReleveDeComposant, type VariantLu,
} from '../src/controles/index.js';

const dims = { x: 0, y: 0, largeur: 20, hauteur: 20 };
const ANCIENNE = 'cle-collection-ancienne';
const ACTIVE = 'cle-collection-active';

const actives = (variables: LibrariesActives['variables'], lue = true): LibrariesActives => ({
  collections: [{ cle: ACTIVE, nom: 'Components', library: 'Library Neuve', lue }],
  variables,
});
const active = (cle: string, nom: string, type: LibrariesActives['variables'][number]['type'] = 'COLOR'): LibrariesActives['variables'][number] => ({ cle, nom, type, collection: ACTIVE });
const catalogue = (librariesActives?: LibrariesActives): CatalogueDeReference => ({ version: 1, library: null, collections: [], variables: [], ...(librariesActives ? { librariesActives } : {}) });

const liaison = (champ: string, nom: string, extra: Partial<LiaisonLue> = {}, variable: Partial<LiaisonLue['variable']> = {}): LiaisonLue => ({
  champ, ...(champ === 'fills' || champ === 'strokes' ? { indice: 0 } : {}), porteur: 'l1',
  variable: { id: `VariableID:cle-${nom}/1:1`, cle: `cle-${nom}`, nom, collection: 'Components', distante: true, collectionCle: ANCIENNE, ...variable },
  ...extra,
});
const calque = (id: string, liaisons: LiaisonLue[]): LayerLu => ({
  id, nom: 'fond', type: 'RECTANGLE', parent: 'racine', visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons, valeursEnDur: [],
});
const releve = (layers: LayerLu[], variants = 1): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Boite' }, proprietes: [],
  variants: Array.from({ length: variants }, (_, rang): VariantLu => ({ id: `v${rang}`, nom: `Size=${rang}`, valeurs: { Size: String(rang) }, layers: layers.map((l) => ({ ...l, id: `${l.id}-${rang}` })), modesEffectifs: {} })),
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});

const ANCIEN_NOM = 'Boite/Info/Base/Colors/Background';
const NOUVEAU_NOM = 'Boite/Info/Base/Color/background';

test('deux liaisons homonymes gardent leur collection, ancienne ou active', () => {
  const r = releve([calque('l', [
    liaison('fills', ANCIEN_NOM),
    liaison('strokes', ANCIEN_NOM, {}, { collectionCle: ACTIVE, cle: 'nouvelle' }),
  ])]);
  const constats = controlerLesLibrariesAnciennes(r, catalogue(actives([active('nouvelle', NOUVEAU_NOM)])));
  assert.equal(constats.length, 1);
  assert.equal(constats[0].faits.champ, 'fills');
  assert.equal(constats[0].correction?.apres.cle, 'nouvelle');
});

test('une collection sans clé reste inconnue même avec un nom homonyme actif', () => {
  const r = releve([calque('l', [liaison('fills', ANCIEN_NOM, {}, { collectionCle: undefined })])]);
  assert.deepEqual(controlerLesLibrariesAnciennes(r, catalogue(actives([active('nouvelle', NOUVEAU_NOM)]))), []);
});

test('deux libraries actives homonymes ne départagent pas leurs variables', () => {
  const libraries: LibrariesActives = {
    collections: [{ cle: ACTIVE, nom: 'Components', library: 'Library A', lue: true }, { cle: 'seconde', nom: 'Components', library: 'Library B', lue: true }],
    variables: [active('premiere', NOUVEAU_NOM), { ...active('deuxieme', NOUVEAU_NOM), collection: 'seconde' }],
  };
  const [constat] = controlerLesLibrariesAnciennes(releve([calque('l', [liaison('fills', ANCIEN_NOM)])]), catalogue(libraries));
  assert.equal(constat.correction, undefined);
  assert.equal(constat.faits.motifRemplacement, 'plusieurs-candidats');
  assert.equal(constat.faits.library, undefined);
});

test('une variable distante d’une collection hors des libraries actives donne C86, sans correction sans candidat', () => {
  const constats = controlerLesLibrariesAnciennes(releve([calque('l', [liaison('fills', ANCIEN_NOM)])]), catalogue(actives([active('k1', 'Boite/Autre/Nom')])));
  assert.equal(constats.length, 1);
  const [constat] = constats;
  assert.equal(constat.code, 'C86');
  assert.equal(constat.type, 'corriger');
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.layers, ['l-0']);
  assert.equal(constat.faits.ancienne, ANCIEN_NOM);
  assert.equal(constat.faits.library, 'Library Neuve');
});

test('un seul candidat de même nom normalisé et de même type donne la correction exacte', () => {
  const [constat] = controlerLesLibrariesAnciennes(releve([calque('l', [liaison('fills', ANCIEN_NOM)])]), catalogue(actives([active('k-neuve', NOUVEAU_NOM), active('k-autre', 'Boite/Info/Base/Color/border')])));
  assert.deepEqual(constat.correction, {
    id: constat.id, sorte: 'liaison',
    cible: { layer: 'l-0', champ: 'fills', indice: 0, variable: `cle-${ANCIEN_NOM}` },
    avant: ANCIEN_NOM, apres: { cle: 'k-neuve', nom: NOUVEAU_NOM },
    aRelire: { axes: { Size: '0' }, regle: 'La variable de même nom de la library active, sans tenir compte de la casse, du pluriel de Colors et Sizes ni des formes que le vocabulaire UCM tolère (Error pour Danger, Border-radius pour Radius).', avant: ANCIEN_NOM },
  });
  assert.equal(constat.faits.library, 'Library Neuve');
});

test('deux candidats, un candidat d’un autre type ou aucun candidat ne donnent aucune correction', () => {
  const lier = releve([calque('l', [liaison('fills', ANCIEN_NOM)])]);
  const deux = controlerLesLibrariesAnciennes(lier, catalogue(actives([active('k1', NOUVEAU_NOM), active('k2', 'boite/info/base/color/Background')])));
  assert.equal(deux.length, 1);
  assert.equal(deux[0].correction, undefined);
  const autreType = controlerLesLibrariesAnciennes(lier, catalogue(actives([active('k1', NOUVEAU_NOM, 'FLOAT')])));
  assert.equal(autreType[0].correction, undefined);
  const aucun = controlerLesLibrariesAnciennes(lier, catalogue(actives([])));
  assert.equal(aucun[0].correction, undefined);
});

test('une collection active que Figma n’a pas pu lire retire la correction, pas le constat', () => {
  const [constat] = controlerLesLibrariesAnciennes(releve([calque('l', [liaison('fills', ANCIEN_NOM)])]), catalogue(actives([active('k1', NOUVEAU_NOM)], false)));
  assert.equal(constat.code, 'C86');
  assert.equal(constat.correction, undefined);
});

test('une taille liée suit le même chemin, avec une variable FLOAT', () => {
  const [constat] = controlerLesLibrariesAnciennes(releve([calque('l', [liaison('paddingLeft', 'Boite/Sizes/Padding-x')])]), catalogue(actives([active('k-pad', 'Boite/Size/padding-x', 'FLOAT')])));
  assert.deepEqual(constat.correction?.cible, { layer: 'l-0', champ: 'paddingLeft', variable: 'cle-Boite/Sizes/Padding-x' });
  assert.deepEqual(constat.correction?.apres, { cle: 'k-pad', nom: 'Boite/Size/padding-x' });
});

test('une plage de texte et une surcharge gardent leur cible', () => {
  const plage = liaison('fills', ANCIEN_NOM, { plage: { debut: 0, fin: 4 } });
  const surcharge = liaison('fills', ANCIEN_NOM, { provenance: 'instance', surcharge: { id: 'peint', nom: 'icone', type: 'VECTOR' } });
  const constats = controlerLesLibrariesAnciennes(releve([calque('l', [plage, surcharge])]), catalogue(actives([active('k1', NOUVEAU_NOM)])));
  assert.equal(constats.length, 2);
  assert.deepEqual(constats[0].correction?.cible, { layer: 'l-0', champ: 'fills', indice: 0, plage: { debut: 0, fin: 4 }, variable: `cle-${ANCIEN_NOM}` });
  assert.equal(constats[1].correction?.cible.layer, 'peint');
  assert.equal(constats[1].faits.calque, 'icone');
  assert.notEqual(constats[0].id, constats[1].id);
});

test('aucun constat pour une variable d’une library active, une variable locale, une variable sans clé de collection ou une liaison héritée', () => {
  const rien = [
    liaison('fills', ANCIEN_NOM, {}, { collectionCle: ACTIVE, cle: 'k1' }),
    liaison('fills', ANCIEN_NOM, {}, { distante: false, collectionCle: undefined }),
    liaison('fills', ANCIEN_NOM, {}, { collectionCle: undefined }),
    liaison('fills', ANCIEN_NOM, { provenance: 'composant-principal' }),
    liaison('fills', ANCIEN_NOM, { provenance: 'style' }),
    liaison('fills', ANCIEN_NOM, { illisible: true }),
  ];
  assert.deepEqual(controlerLesLibrariesAnciennes(releve([calque('l', rien)]), catalogue(actives([active('k1', NOUVEAU_NOM)]))), []);
});

test('sans inventaire des libraries, aucun constat', () => {
  assert.deepEqual(controlerLesLibrariesAnciennes(releve([calque('l', [liaison('fills', ANCIEN_NOM)])]), catalogue()), []);
});

test('un champ de texte sans type de candidat reste sans correction', () => {
  const [constat] = controlerLesLibrariesAnciennes(releve([calque('l', [liaison('fontFamily', 'Boite/Font/Family')])]), catalogue(actives([active('k1', 'Boite/Font/Family', 'STRING')])));
  assert.equal(constat.code, 'C86');
  assert.equal(constat.correction, undefined);
});

test('le nom du faits.library manque quand plusieurs libraries sont actives et qu’aucun candidat n’est retenu', () => {
  const deux: LibrariesActives = { collections: [{ cle: ACTIVE, nom: 'A', library: 'Library A', lue: true }, { cle: 'autre', nom: 'B', library: 'Library B', lue: true }], variables: [] };
  const [constat] = controlerLesLibrariesAnciennes(releve([calque('l', [liaison('fills', ANCIEN_NOM)])]), catalogue(deux));
  assert.equal('library' in constat.faits, false);
});

test('le contrôle de structure du composant rend C86', () => {
  const codes = controlerLaStructure(releve([calque('l', [liaison('fills', ANCIEN_NOM)])]), catalogue(actives([]))).map((constat) => constat.code);
  assert.ok(codes.includes('C86'));
});

test('la normalisation lit la casse et les formes que le vocabulaire tolère, rien d’autre', () => {
  assert.equal(nomSansCasseNiFamille('Boite/Info/Base/Colors/Background'), 'boite/info/base/color/background');
  assert.equal(nomSansCasseNiFamille('Boite/SIZES/Padding'), 'boite/size/padding');
  assert.equal(nomSansCasseNiFamille('Boite/Colours/x'), 'boite/color/x');
  assert.equal(nomSansCasseNiFamille('Boite/Border-radius'), 'boite/radius');
  assert.equal(nomSansCasseNiFamille('Boite/Border-radius'), nomSansCasseNiFamille('Boite/radius'));
  assert.notEqual(nomSansCasseNiFamille('Boite/borderRadius'), nomSansCasseNiFamille('Boite/border-radius'));
  assert.equal(nomSansCasseNiFamille('Boite/Colorset'), 'boite/colorset');
});

test('C86 ne répète pas la liaison du calque sur sa seule plage de texte', () => {
  const directe = liaison('fills', ANCIEN_NOM);
  const plage = { ...directe, plage: { debut: 0, fin: 2 } };
  const l: LayerLu = {
    ...calque('l', [directe, plage]), type: 'TEXT',
    texte: { style: null, plages: [{ debut: 0, fin: 2, fontSize: 16, fontWeight: 400, peintures: [], liaisons: [plage] }] },
  };
  const u = catalogue(actives([]));
  assert.equal(controlerLesLibrariesAnciennes(releve([l]), u).length, 1);
  l.texte!.plages.push({ debut: 2, fin: 4, fontSize: 16, fontWeight: 400, peintures: [], liaisons: [] });
  assert.equal(controlerLesLibrariesAnciennes(releve([l]), u).length, 2);
});

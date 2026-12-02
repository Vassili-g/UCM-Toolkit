/** C86 : le remplaçant se trouve par le nom lu avec le vocabulaire du kit, ou, faute de nom, par un candidat unique du groupe qui donne la valeur affichée. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesLibrariesAnciennes, clesDesCandidatsDeRepliDeLAncienneLibrary, nomSansCasseNiFamille } from '../src/controles/ancienneLibrary.js';
import type {
  CatalogueDeReference, LayerLu, LiaisonLue, LibrariesActives, ReleveDeComposant, VariableDuCatalogue, VariantLu,
} from '../src/controles/index.js';

const dims = { x: 0, y: 0, largeur: 20, hauteur: 20 };
const ANCIENNE = 'cle-collection-ancienne';
const ACTIVE = 'cle-collection-active';
const MODE = 'mode-unique';
const ROUGE = { r: 1, g: 0, b: 0, a: 1 };
const BLEU = { r: 0, g: 0, b: 1, a: 1 };

const active = (cle: string, nom: string, type: LibrariesActives['variables'][number]['type']): LibrariesActives['variables'][number] => ({ cle, nom, type, collection: ACTIVE });
const chargee = (cle: string, nom: string, type: VariableDuCatalogue['type'], valeur: unknown): VariableDuCatalogue => ({
  cle, nom, collection: ACTIVE, type, etat: 'presente', distante: true, valeurs: { [MODE]: { valeur } },
});
const catalogue = (variables: LibrariesActives['variables'], chargees: VariableDuCatalogue[] = [], lue = true): CatalogueDeReference => ({
  version: 1, library: null,
  collections: [{ cle: ACTIVE, nom: 'Components', role: null, modes: [{ id: MODE, nom: 'Default' }], etat: 'lue' }],
  variables: chargees,
  librariesActives: { collections: [{ cle: ACTIVE, nom: 'Components', library: 'Library Neuve', lue }], variables },
});

const liaison = (champ: string, nom: string, extra: Partial<LiaisonLue> = {}): LiaisonLue => ({
  champ, ...(champ === 'fills' || champ === 'strokes' ? { indice: 0 } : {}), porteur: 'l1',
  variable: { id: `VariableID:cle-${nom}/1:1`, cle: `cle-${nom}`, nom, collection: 'Components', distante: true, collectionCle: ANCIENNE },
  ...extra,
});
const calque = (liaisons: LayerLu['liaisons'], extra: Partial<LayerLu> = {}): LayerLu => ({
  id: 'l', nom: 'fond', type: 'RECTANGLE', parent: 'racine', visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons, valeursEnDur: [], ...extra,
});
const releve = (layers: LayerLu[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: 'k', id: '1', nom: 'Boite' }, proprietes: [],
  variants: [{ id: 'v0', nom: 'Size=0', valeurs: { Size: '0' }, layers, modesEffectifs: {} } as VariantLu],
  lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});
const rouge = { champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: ROUGE };

test('les formes tolérées du vocabulaire se lisent comme leur identifiant, entières ou en tête d’un segment composé', () => {
  assert.equal(nomSansCasseNiFamille('Boite/Sizes/Border-radius'), 'boite/size/radius');
  assert.equal(nomSansCasseNiFamille('Boite/Sizes/Border-radius-Tag'), 'boite/size/radius-tag');
  assert.equal(nomSansCasseNiFamille('Boite/Colors/Error/Foreground'), 'boite/color/danger/foreground');
  assert.equal(nomSansCasseNiFamille('Boite/Color/Errors'), 'boite/color/errors');
  assert.equal(nomSansCasseNiFamille('Boite/Color/Errorish'), 'boite/color/errorish');
});

test('Border-radius sur quatre coins se relie à radius par le vocabulaire', () => {
  const r = releve([calque([liaison('cornerRadius', 'Boite/Info/Sizes/Border-radius')])]);
  const [constat] = controlerLesLibrariesAnciennes(r, catalogue([active('nouvelle', 'Boite/Info/Size/radius', 'FLOAT')]));
  assert.equal(constat.correction?.apres.cle, 'nouvelle');
  assert.match(constat.correction?.aRelire.regle ?? '', /vocabulaire/);
  assert.equal(constat.faits.motifRemplacement, undefined);
});

test('Border-radius-Tag se relie à radius-tag : le terme toléré en tête du segment composé suffit', () => {
  const r = releve([calque([liaison('cornerRadius', 'Boite/Info/Sizes/Border-radius-Tag')])]);
  const [constat] = controlerLesLibrariesAnciennes(r, catalogue([active('nouvelle', 'Boite/Info/Size/radius-tag', 'FLOAT')]));
  assert.equal(constat.correction?.apres.cle, 'nouvelle');
});

test('la surcharge COLOR de Error se relie à Danger', () => {
  const surcharge = { id: 'i1', nom: 'icone', type: 'VECTOR' };
  const r = releve([calque([liaison('fills', 'Bouton/Colors/Error/Default/Foreground', { surcharge, provenance: 'instance' })])]);
  const [constat] = controlerLesLibrariesAnciennes(r, catalogue([active('nouvelle', 'Bouton/Color/Danger/Default/foreground', 'COLOR')]));
  assert.equal(constat.correction?.apres.cle, 'nouvelle');
  assert.equal(constat.correction?.cible.layer, 'i1');
});

test('un nom sans équivalence écrite ne correspond pas par le nom', () => {
  const r = releve([calque([liaison('fills', 'Boite/Info/Colors/Text-color-Tag')])]);
  const [constat] = controlerLesLibrariesAnciennes(r, catalogue([active('nouvelle', 'Boite/Info/Color/text-tag', 'COLOR')]));
  assert.equal(constat.correction, undefined);
  assert.equal(constat.faits.motifRemplacement, 'aucun-candidat');
});

const ANCIEN_REPLI = 'Boite/Info/Colors/Text-color-Tag';
const REPLI = 'Boite/Info/Color/text-tag';

test('le seul candidat inutilisé du groupe qui donne la valeur affichée devient une question, sans correction', () => {
  const r = releve([calque([liaison('fills', ANCIEN_REPLI)], { peintures: [rouge] })]);
  const c = catalogue(
    [active('repli', REPLI, 'COLOR'), active('autre', 'Boite/Info/Color/background', 'COLOR')],
    [chargee('repli', REPLI, 'COLOR', ROUGE), chargee('autre', 'Boite/Info/Color/background', 'COLOR', BLEU)],
  );
  const [constat] = controlerLesLibrariesAnciennes(r, c);
  assert.equal(constat.correction, undefined);
  assert.equal(constat.faits.motifRemplacement, 'un-candidat-du-groupe');
  assert.deepEqual(constat.question?.candidats, [{ cle: 'repli', nom: REPLI }]);
  assert.deepEqual(clesDesCandidatsDeRepliDeLAncienneLibrary(r, c).sort(), ['autre', 'repli']);
});

test('le repli vaut aussi pour une longueur : la valeur du coin égale celle du candidat', () => {
  const r = releve([calque([liaison('cornerRadius', 'Boite/Info/Sizes/Rond')], { rayons: [8, 8, 8, 8] })]);
  const c = catalogue([active('repli', 'Boite/Info/Size/arrondi', 'FLOAT')], [chargee('repli', 'Boite/Info/Size/arrondi', 'FLOAT', 8)]);
  const [constat] = controlerLesLibrariesAnciennes(r, c);
  assert.deepEqual(constat.question?.candidats, [{ cle: 'repli', nom: 'Boite/Info/Size/arrondi' }]);
});

test('deux candidats du groupe qui donnent la valeur ne donnent rien', () => {
  const r = releve([calque([liaison('fills', ANCIEN_REPLI)], { peintures: [rouge] })]);
  const c = catalogue(
    [active('a', REPLI, 'COLOR'), active('b', 'Boite/Info/Color/autre', 'COLOR')],
    [chargee('a', REPLI, 'COLOR', ROUGE), chargee('b', 'Boite/Info/Color/autre', 'COLOR', ROUGE)],
  );
  const [constat] = controlerLesLibrariesAnciennes(r, c);
  assert.equal(constat.question, undefined);
  assert.equal(constat.faits.motifRemplacement, 'aucun-candidat');
});

test('une valeur différente ne donne rien', () => {
  const r = releve([calque([liaison('fills', ANCIEN_REPLI)], { peintures: [rouge] })]);
  const c = catalogue([active('repli', REPLI, 'COLOR')], [chargee('repli', REPLI, 'COLOR', BLEU)]);
  const [constat] = controlerLesLibrariesAnciennes(r, c);
  assert.equal(constat.question, undefined);
  assert.equal(constat.faits.motifRemplacement, 'aucun-candidat');
});

test('un candidat déjà lié ailleurs dans le composant ne donne rien', () => {
  const dejaLie = liaison('strokes', REPLI, {}, );
  dejaLie.variable = { ...dejaLie.variable, cle: 'repli', distante: true, collectionCle: ACTIVE };
  const r = releve([calque([liaison('fills', ANCIEN_REPLI), dejaLie], { peintures: [rouge] })]);
  const c = catalogue([active('repli', REPLI, 'COLOR')], [chargee('repli', REPLI, 'COLOR', ROUGE)]);
  const constats = controlerLesLibrariesAnciennes(r, c);
  assert.equal(constats.length, 1);
  assert.equal(constats[0].question, undefined);
});

test('une valeur que le catalogue n’a pas chargée ne donne pas de question', () => {
  const r = releve([calque([liaison('fills', ANCIEN_REPLI)], { peintures: [rouge] })]);
  const c = catalogue([active('repli', REPLI, 'COLOR')]);
  const [constat] = controlerLesLibrariesAnciennes(r, c);
  assert.equal(constat.question, undefined);
  assert.equal(constat.faits.motifRemplacement, 'aucun-candidat');
});

test('un candidat d’un autre groupe ne donne rien', () => {
  const r = releve([calque([liaison('fills', ANCIEN_REPLI)], { peintures: [rouge] })]);
  const c = catalogue([active('repli', 'Boite/Autre/Color/text-tag', 'COLOR')], [chargee('repli', 'Boite/Autre/Color/text-tag', 'COLOR', ROUGE)]);
  const [constat] = controlerLesLibrariesAnciennes(r, c);
  assert.equal(constat.question, undefined);
});

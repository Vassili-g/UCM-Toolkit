/** Les associations explicites des dossiers aux modes, avec des noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesStyles, lireLeChoixDesJeux, texteDuChoixDesJeux } from '../src/controles/index.js';
import type { CatalogueDeReference, StyleDeTexteLu } from '../src/controles/index.js';

const dossiers = ['A', 'B', 'C'];
const modes = ['petit', 'moyen', 'grand'];
const styles: StyleDeTexteLu[] = dossiers.map((dossier, i) => ({ sorte: 'texte', id: dossier, nom: `${dossier}/Titre/Grand`, taille: 14 + i * 2, liees: [] }));
const catalogue: CatalogueDeReference = { version: 1, architecture: 'libre', library: null,
  collections: [{ cle: 'c', nom: 'Mise en page', role: null, etat: 'lue', modes: modes.map(id => ({ id, nom: id })) }],
  variables: [{ cle: 'v', nom: 'mesure', collection: 'c', type: 'FLOAT', etat: 'presente', scopes: ['FONT_SIZE'], valeurs: Object.fromEntries(modes.map((mode, i) => [mode, { valeur: 14 + i * 2 }])) }],
};
const associations = dossiers.map((dossier, i) => ({ dossier, collection: 'c', mode: modes[i] }));
const choix = (modesDesDossiers: unknown = associations) => lireLeChoixDesJeux({ champs: [], espaces: true, exceptions: [], modesDesDossiers });
const analyser = (plus: object = {}) => controlerLesStyles({ styles, catalogue, architecture: 'libre', choixDesJeux: choix(), ...plus });

test('R6 conserve les associations avec les anciens choix', () => {
  assert.deepEqual(JSON.parse(texteDuChoixDesJeux(choix())).modesDesDossiers, associations);
  assert.equal(choix().espaces, true);
  assert.equal(lireLeChoixDesJeux({ champs: [], espaces: false }).espaces, false);
});
test('R6 propose une liaison par style et retire les C95 couverts', () => {
  const constats = analyser();
  assert.equal(constats.filter(c => c.correction).length, 3);
  assert.equal(constats.filter(c => c.code === 'C95').length, 0);
  assert.ok(constats.every(c => c.correction?.apres.cle === 'v' && c.correction.aRelire.avant === null));
});
test('chaque liaison dit la valeur que prend un cadre sans mode, et ce mode', () => {
  assert.deepEqual(analyser().map(({ faits }) => [faits.parDefaut, faits.modeParDefaut]), [['14px', 'petit'], ['14px', 'petit'], ['14px', 'petit']]);
  const autre = { ...catalogue, collections: catalogue.collections.map((c) => ({ ...c, modeParDefaut: 'grand' })) };
  assert.deepEqual(analyser({ catalogue: autre }).map(({ faits }) => [faits.parDefaut, faits.modeParDefaut]), [['18px', 'grand'], ['18px', 'grand'], ['18px', 'grand']]);
});
test('R6 liste deux variables compatibles et écarte un scope incompatible', () => {
  const double = { ...catalogue, variables: [...catalogue.variables, { ...catalogue.variables[0], cle: 'w' }] };
  const constats = analyser({ catalogue: double });
  assert.equal(constats.filter(c => c.faits.candidats === 2).length, 3);
  assert.ok(constats.every(c => !c.correction));
  assert.equal(analyser({ catalogue: { ...double, variables: [double.variables[0], { ...double.variables[1], scopes: ['LINE_HEIGHT'] }] } }).filter(c => c.correction).length, 3);
});
test('R6 sans déclaration ou avec Aucun mode laisse C95', () => {
  for (const choixDesJeux of [choix([]), choix(associations.slice(0, 2))]) {
    assert.equal(analyser({ choixDesJeux }).filter(c => c.code === 'C95').length, 3);
  }
});
test('R6 ignore les mots des dossiers et des modes', () => {
  const renommés = styles.map((s, i) => ({ ...s, nom: `X${i}/Titre/Grand` }));
  const autreCatalogue = { ...catalogue, collections: catalogue.collections.map(c => ({ ...c, modes: c.modes.map(m => ({ ...m, nom: `Y${m.id}` })) })) };
  assert.equal(analyser({ catalogue: autreCatalogue, styles: renommés, choixDesJeux: choix(associations.map((a, i) => ({ ...a, dossier: `X${i}` }))) }).filter(c => c.correction).length, 3);
});
test('R6 lie une graisse numérique sur fontWeight', () => {
  const catalogueGraisse = { ...catalogue, variables: [{ ...catalogue.variables[0], scopes: ['FONT_WEIGHT'], valeurs: Object.fromEntries(modes.map(mode => [mode, { valeur: 700 }])) }] };
  const constats = analyser({ styles: styles.map(s => ({ ...s, graisse: 'Bold' })), catalogue: catalogueGraisse });
  assert.ok(constats.filter(c => c.correction).every(c => c.correction!.cible.champ === 'fontWeight'));
  assert.equal(constats.filter(c => c.correction).length, 3);
});

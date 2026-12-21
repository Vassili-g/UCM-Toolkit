/** Le retrait des espaces regroupe les modes d'une variable et conserve les exceptions par mode. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesEspaces, type CatalogueDeReference, type ChoixDesJeux } from '../src/controles/index';

const modes = ['Aube', 'Midi', 'Soir', 'Nuit'];
const catalogue = (valeurs = modes.map(() => 'Bold ')): CatalogueDeReference => ({
  version: 1, library: null, architecture: 'libre',
  collections: [{ cle: 'c', nom: 'Nuancier', role: null, etat: 'lue', modes: valeurs.map((_, i) => ({ id: `m${i}`, nom: modes[i] })) }],
  variables: [{ cle: 'v', nom: 'graisse/forte', collection: 'c', type: 'STRING', etat: 'presente', valeurs: Object.fromEntries(valeurs.map((valeur, i) => [`m${i}`, { valeur }])) }],
});
const choix = (gardes: string[] = []): ChoixDesJeux => ({ champs: [], espaces: true, exceptions: gardes.map(mode => ({ variable: 'Nuancier/graisse/forte', mode })) });

test('quatre modes donnent un constat et quatre retraits exacts', () => {
  const constats = controlerLesEspaces(catalogue(), choix());
  assert.equal(constats.length, 1);
  const [c] = constats;
  assert.equal(c.id, 'C63:v:texte-avec-espace');
  assert.equal(c.faits.nombreDeModes, 4);
  assert.equal(c.faits.modes, modes.join(', '));
  assert.deepEqual(c.corrections?.map(x => [x.cible.mode, x.apres.valeur]), modes.map((_, i) => [`m${i}`, 'Bold']));
});

test('un seul mode retire seulement les séparateurs Unicode au bord', () => {
  const [c] = controlerLesEspaces(catalogue(['Texte', '\u00a0Texte\u2002', 'Texte']), choix());
  assert.equal(c.faits.nombreDeModes, 1);
  assert.deepEqual(c.corrections?.map(x => [x.cible.mode, x.apres.valeur]), [['m1', 'Texte']]);
});

test('une valeur vide après retrait reste à vérifier sans correction', () => {
  const [c] = controlerLesEspaces(catalogue([' ']), choix());
  assert.equal(c.type, 'verifier');
  assert.equal(c.corrections?.length ?? 0, 0);
});

test('les modes gardés sortent du constat et tous gardés rendent un constat gardé', () => {
  const [c] = controlerLesEspaces(catalogue(), choix(modes.slice(0, 2)));
  assert.equal(c.faits.modes, 'Soir, Nuit');
  assert.equal(c.faits.nombreDeModes, 2);
  assert.equal(c.corrections?.length, 2);
  assert.deepEqual(controlerLesEspaces(catalogue(), choix(modes)), []);
  const gardes = controlerLesEspaces(catalogue(), choix(modes), { gardes: true });
  assert.equal(gardes.length, 1);
  assert.equal(gardes[0].faits.garde, 'oui');
  assert.equal(gardes[0].corrections?.length ?? 0, 0);
});

test('un mode fait d’espaces reste dans le constat sans correction, à côté d’un mode corrigé', () => {
  const [c] = controlerLesEspaces(catalogue(['Bold ', '\u2003', 'Bold']), choix());
  assert.equal(c.faits.modes, 'Aube, Midi');
  assert.equal(c.faits.nombreDeModes, 2);
  assert.deepEqual(c.corrections?.map(x => [x.id, x.cible.mode, x.apres.valeur]), [['C63:v:texte-avec-espace:m0', 'm0', 'Bold']]);
});

test('le constat gardé garde son propre identifiant, à côté du constat à faire', () => {
  const constats = controlerLesEspaces(catalogue(), choix(modes.slice(0, 1)), { gardes: true });
  assert.deepEqual(constats.map(c => [c.id, c.faits.modes, c.faits.garde]), [
    ['C63:v:texte-avec-espace', 'Midi, Soir, Nuit', undefined], ['C63:v:texte-avec-espace:garde', 'Aube', 'oui'],
  ]);
});

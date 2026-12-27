/** P58, 11.9 : le kit propose les dossiers de composants par les sous-dossiers communs à deux collections, sans lire leur nom. Noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { composantDuChemin, dossiersDeComposantsAProposer, lireLesDossiersDeComposants, texteDesDossiersDeComposants, type CatalogueDeReference } from '../src/controles/index.js';

const PIECES = ['banniere', 'puce', 'volet', 'jauge'];
const catalogue = (chemins: Record<string, readonly string[]>): CatalogueDeReference => ({
  version: 1, architecture: 'libre', library: null,
  collections: Object.keys(chemins).map((nom) => ({ cle: nom, nom, role: null, etat: 'lue', modes: [{ id: 'm', nom: 'm' }] })),
  variables: Object.entries(chemins).flatMap(([collection, noms]) => noms.map((nom) => ({ cle: `${collection}/${nom}`, nom, collection, type: 'COLOR' as const, etat: 'presente' as const, valeurs: {} }))),
});

test('le dossier du plus grand nombre de sous-dossiers communs se propose, sans ses parents ni ses enfants', () => {
  const pieces = (tete: string) => PIECES.flatMap((piece) => ['fond', 'trait', 'texte'].map((feuille) => `${tete}/${piece}/${feuille}`));
  const autres = (tete: string) => ['gris', 'bleu'].map((ton) => `${tete}/${ton}/1`);
  const lus = dossiersDeComposantsAProposer(catalogue({ Teinte: [...pieces('jour/xyz'), ...autres('jour')], Ambiance: [...pieces('zyx')] }));
  assert.deepEqual(lus, [
    { collection: 'Teinte', dossier: 'jour/xyz', sousDossiers: 4 }, { collection: 'Ambiance', dossier: 'zyx', sousDossiers: 4 },
  ]);
});

test('deux sous-dossiers communs ne suffisent pas, et une seule collection ne propose rien', () => {
  assert.deepEqual(dossiersDeComposantsAProposer(catalogue({ A: ['x/un/f', 'x/deux/f', 'x/trois/f'], B: ['y/un/f', 'y/deux/f', 'y/quatre/f'] })), []);
  assert.deepEqual(dossiersDeComposantsAProposer(catalogue({ A: ['x/un/f', 'x/deux/f', 'x/trois/f', 'y/un/f', 'y/deux/f', 'y/trois/f'] })), []);
});

test('un dossier qui a trop peu de sous-dossiers communs à côté du premier ne se propose pas', () => {
  const pieces = Array.from({ length: 16 }, (_, rang) => `piece${rang}/fond`);
  const tons = ['gris/1', 'bleu/1', 'vert/1'];
  const lus = dossiersDeComposantsAProposer(catalogue({ Teinte: [...pieces.map((nom) => `x/${nom}`), ...tons.map((nom) => `t/${nom}`)], Ambiance: [...pieces.map((nom) => `y/${nom}`), ...tons.map((nom) => `u/${nom}`)] }));
  assert.deepEqual(lus.map(({ dossier }) => dossier), ['x', 'y']);
});

test('le composant est le segment qui suit le dossier coché le plus profond', () => {
  const dossiers = [{ collection: 'A', dossier: 'x' }, { collection: 'A', dossier: 'x/interne' }];
  assert.equal(composantDuChemin(dossiers, 'A', 'x/puce/fond'), 'puce');
  assert.equal(composantDuChemin(dossiers, 'A', 'x/interne/puce/fond'), 'puce');
  assert.equal(composantDuChemin(dossiers, 'A', 'x/fond'), null);
  assert.equal(composantDuChemin(dossiers, 'B', 'x/puce/fond'), null);
  assert.equal(composantDuChemin(dossiers, 'A', 'x/puce', true), 'puce');
  assert.equal(composantDuChemin(dossiers, 'A', 'xy/puce/fond'), null);
});

test('la réponse se relit telle quelle ; une réponse vide n’est pas une absence de réponse', () => {
  const dossiers = [{ collection: 'B', dossier: 'y' }, { collection: 'A', dossier: 'x' }, { collection: 'B', dossier: 'y' }];
  assert.deepEqual(lireLesDossiersDeComposants(texteDesDossiersDeComposants(dossiers)), [{ collection: 'A', dossier: 'x' }, { collection: 'B', dossier: 'y' }]);
  assert.deepEqual(lireLesDossiersDeComposants(texteDesDossiersDeComposants([])), []);
  assert.equal(lireLesDossiersDeComposants(texteDesDossiersDeComposants(null)), null);
  assert.equal(lireLesDossiersDeComposants('{'), null);
  assert.deepEqual(lireLesDossiersDeComposants('[{"collection":"A"},{"collection":"A","dossier":"x","plus":1}]'), [{ collection: 'A', dossier: 'x' }]);
});

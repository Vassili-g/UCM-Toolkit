/** constats-d-alias-lisibles-024 : une paire texte/fond qui change par un alias vers la variable corrigée entre dans les contrastes ; une paire inchangée reste exclue. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesPairesDeGroupes, lireLesContrastes, poserLesEffetsDAlias, type CatalogueDeReference, type ChoixDePaire, type VariableDuCatalogue } from '../src/controles/index.js';

const hexa = (code: string) => { const n = (i: number) => parseInt(code.slice(i, i + 2), 16) / 255; return { r: n(1), g: n(3), b: n(5), a: 1 }; };
const variable = (nom: string, valeur: string, scopes?: string[]): VariableDuCatalogue => ({
  cle: nom, nom, collection: 'Teinte', type: 'COLOR', etat: 'presente', ...(scopes ? { scopes } : {}),
  valeurs: { m: valeur.startsWith('#') ? { valeur: hexa(valeur) } : { alias: valeur } },
});
const paire: ChoixDePaire = { collection: 'Teinte', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] };
const catalogue: CatalogueDeReference = {
  version: 1, architecture: 'libre', library: null,
  collections: [{ cle: 'Teinte', nom: 'Teinte', role: null, etat: 'lue', modes: [{ id: 'm', nom: 'Ecran' }] }],
  variables: [
    variable('jour/base/a', '#FFFFFF'),
    variable('nuit/base/a', '#000000'),
    variable('nuit/texte/source', 'jour/base/a', ['STROKE_COLOR']),
    variable('nuit/texte/encre', 'nuit/texte/source', ['TEXT_FILL']),
    variable('nuit/texte/fond', '#000000', ['FRAME_FILL']),
  ],
} as CatalogueDeReference;

test('la perte de contraste encre/fond due à la correction de source est montrée', () => {
  const constats = controlerLesPairesDeGroupes(catalogue, [paire]).filter(({ faits }) => faits.genre === 'alias-entre-groupes');
  const source = constats.find(({ faits }) => faits.cle === 'nuit/texte/source');
  assert.ok(source, 'un constat pour nuit/texte/source');
  assert.deepEqual(source.corrections?.map(({ apres }) => apres.cle), ['nuit/base/a']);
  poserLesEffetsDAlias(catalogue, constats, [], undefined, [paire]);
  assert.notEqual(source.faits.rendus, undefined, 'les effets du défaut sont calculés');
  const contrastes = constats.flatMap(lireLesContrastes);
  const encreFond = contrastes.find(({ encre, fond }) => encre === 'nuit/texte/encre' && fond === 'nuit/texte/fond');
  assert.ok(encreFond, `la paire encre/fond figure dans les contrastes (trouvé : ${JSON.stringify(contrastes)})`);
  assert.deepEqual(encreFond.lignes.map(({ etat, avant, apres }) => [etat, avant.contraste, apres.contraste]), [['perte', 21, 1]]);
});

test('une paire dont aucune couleur ne change par la correction reste exclue', () => {
  const variables = [...catalogue.variables, variable('nuit/texte/ornement', '#FF0000', ['TEXT_FILL']), variable('nuit/texte/cadre', '#00FF00', ['FRAME_FILL'])];
  const avecTemoin = { ...catalogue, variables } as CatalogueDeReference;
  const constats = controlerLesPairesDeGroupes(avecTemoin, [paire]).filter(({ faits }) => faits.genre === 'alias-entre-groupes');
  poserLesEffetsDAlias(avecTemoin, constats, [], undefined, [paire]);
  const contrastes = constats.flatMap(lireLesContrastes);
  assert.equal(contrastes.some(({ encre, fond }) => encre === 'nuit/texte/ornement' && fond === 'nuit/texte/cadre'), false);
});

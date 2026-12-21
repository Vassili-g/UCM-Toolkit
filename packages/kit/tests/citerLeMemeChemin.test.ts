/** Les alias entre groupes comparés ne se corrigent que vers leur chemin jumeau, mode par mode. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesPairesDeGroupes, type CatalogueDeReference, type ChoixDePaire, type VariableDuCatalogue } from '../src/controles/index.js';

const modes = [{ id: 'm1', nom: 'Défaut' }, { id: 'm2', nom: 'Contraste' }];
const paire: ChoixDePaire = { collection: 'Thème', a: 'clair', b: 'sombre', choix: 'comparer', exceptions: [] };
const couleur = { r: 0.3, g: 0.5, b: 0.7, a: 1 };
const variable = (cle: string, nom: string, valeurs: VariableDuCatalogue['valeurs'] = { m1: { valeur: couleur }, m2: { valeur: couleur } }): VariableDuCatalogue =>
  ({ cle, nom, collection: 'theme', type: 'COLOR', etat: 'presente', valeurs });
function catalogue(options: { absent?: boolean; boucle?: boolean; autreType?: boolean; saisie?: boolean; transitif?: boolean } = {}): CatalogueDeReference {
  const jumeau = variable('jumeau', 'sombre/fond/surface', options.boucle ? { m1: { alias: options.transitif ? 'relais' : 'carte' }, m2: { alias: 'carte' } } : undefined);
  return {
    version: 1, library: null, architecture: 'libre',
    collections: [{ cle: 'theme', nom: 'Thème', role: null, etat: 'lue', modes }],
    variables: [variable('surface', 'clair/fond/surface'),
      variable('carte', 'sombre/fond/carte', { m1: { alias: 'surface' }, m2: options.saisie ? { valeur: couleur } : { alias: 'surface' } }),
      ...options.absent ? [] : [{ ...jumeau, type: options.autreType ? 'FLOAT' as const : 'COLOR' as const }],
      ...options.transitif ? [variable('relais', 'sombre/relais', { m1: { alias: 'carte' }, m2: { valeur: couleur } })] : []],
  };
}
const constats = (c: CatalogueDeReference, exceptions: readonly string[] = []) => controlerLesPairesDeGroupes(c, [{ ...paire, exceptions }])
  .filter(({ faits }) => faits.genre === 'alias-entre-groupes' && faits.cle === 'carte');

test('deux modes qui citent l’autre groupe reçoivent chacun l’alias vers le même chemin du groupe courant', () => {
  const [constat] = constats(catalogue());
  assert.equal(constat.type, 'verifier');
  assert.equal(constat.corrections?.length, 2);
  assert.deepEqual(constat.corrections?.map(({ sorte, cible, avant, apres, aRelire }) => ({ sorte, cible, avant, apres, lu: aRelire.avant, mode: aRelire.axes?.mode })), modes.map(mode => ({
    sorte: 'alias-de-mode', cible: { variable: 'carte', mode: mode.id }, avant: 'surface',
    apres: { cle: 'jumeau', nom: 'Thème/sombre/fond/surface', collection: 'Thème' }, lu: 'surface', mode: mode.nom,
  })));
  assert.equal(new Set(constat.corrections?.map(({ id }) => id)).size, 2);
});

test('le mode à valeur saisie ne reçoit aucune correction', () => {
  assert.deepEqual(constats(catalogue({ saisie: true }))[0].corrections?.map(({ cible }) => cible.mode), ['m1']);
});

for (const [nom, options] of [
  ['le chemin manque', { absent: true }], ['le jumeau cite la variable corrigée', { boucle: true }],
  ['le jumeau cite la variable corrigée par un relais', { boucle: true, transitif: true }], ['le type diffère', { autreType: true }],
] as const) test(`le constat reste sans correction quand ${nom}`, () => {
  const [constat] = constats(catalogue(options));
  assert.ok(constat);
  assert.equal(constat.corrections?.length ?? 0, 0);
});

test('une exception rangée retire le constat et ses corrections', () => {
  assert.deepEqual(constats(catalogue(), ['alias:sombre/fond/carte']), []);
});

test('des cibles différentes selon les modes gardent un seul constat par variable', () => {
  const c = catalogue();
  const variables = c.variables.map(v => v.cle === 'carte' ? { ...v, valeurs: { m1: { alias: 'surface' }, m2: { alias: 'autre' } } } : v);
  variables.push(variable('autre', 'clair/texte/principal'), variable('autre-jumeau', 'sombre/texte/principal'));
  const lus = constats({ ...c, variables });
  assert.equal(lus.length, 1);
  assert.deepEqual(lus[0].corrections?.map(({ apres }) => apres.cle), ['jumeau', 'autre-jumeau']);
});

test('une boucle dans Contraste ne retire pas la correction sûre du mode Défaut', () => {
  const c = catalogue();
  const variables = c.variables.map(v => v.cle === 'jumeau' ? { ...v, valeurs: { m1: { valeur: couleur }, m2: { alias: 'carte' } } } : v);
  assert.deepEqual(constats({ ...c, variables })[0].corrections?.map(({ cible }) => cible.mode), ['m1']);
});

test('deux variables au même chemin ne désignent pas un jumeau unique', () => {
  const c = catalogue();
  const variables = [...c.variables, variable('doublon', 'sombre/fond/surface')];
  assert.equal(constats({ ...c, variables })[0].corrections?.length ?? 0, 0);
});

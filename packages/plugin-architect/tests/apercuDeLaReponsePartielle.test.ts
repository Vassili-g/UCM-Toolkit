/** L'aperçu d'une réponse partielle montre la couleur qu'elle écrit, pas celle de toutes les corrections. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controlerLesPairesDeGroupes, poserLesEffetsDAlias, type CatalogueDeReference, type VariableDuCatalogue } from '@ucm-kit/core/controles';
import { lireLesCartesDAlias } from '../src/ui/structure/alias';

const blanc = { r: 1, g: 1, b: 1, a: 1 };
const noir = { r: 0, g: 0, b: 0, a: 1 };
const variable = (nom: string, valeur: string | typeof blanc, scopes: string[]): VariableDuCatalogue => ({ cle: nom, nom, collection: 'T', type: 'COLOR', etat: 'presente', scopes, valeurs: { m: typeof valeur === 'string' ? { alias: valeur } : { valeur } } });

test('l’aperçu de la réponse partielle montre la couleur que la réponse partielle écrit', () => {
  const catalogue: CatalogueDeReference = {
    version: 1, architecture: 'libre', library: null,
    collections: [{ cle: 'T', nom: 'Teinte', etat: 'lue', role: null, modes: [{ id: 'm', nom: 'Ecran' }] }],
    variables: [
      variable('jour/bloc/ton/b', { r: 0.9, g: 0.9, b: 0.9, a: 1 }, ['TEXT_FILL']),
      variable('jour/bloc/ton/c', blanc, ['FRAME_FILL']),
      variable('nuit/bloc/ton/c', noir, ['FRAME_FILL']),
      variable('nuit/bloc/ton/b', 'jour/bloc/ton/c', ['TEXT_FILL']),
      variable('nuit/bloc/label/a', 'jour/bloc/ton/b', ['TEXT_FILL']),
      variable('nuit/bloc/ton/fond', noir, ['FRAME_FILL']),
    ],
  };
  const constats = controlerLesPairesDeGroupes(catalogue, [{ collection: 'Teinte', a: 'jour', b: 'nuit', choix: 'comparer', exceptions: [] }]).filter(c => c.faits.genre === 'alias-entre-groupes');
  const dossiers = [{ collection: 'Teinte', dossier: 'nuit' }];
  poserLesEffetsDAlias(catalogue, constats, dossiers);
  const noms = { nom: (cle: string) => `Teinte/${cle}`, cle: (nom: string) => nom.slice('Teinte/'.length) };
  const defaut = lireLesCartesDAlias(constats, dossiers, noms).flatMap(c => c.defauts).find(d => d.reponses.some(r => r.id === 'partielle'));
  assert.ok(defaut, 'un défaut propose une réponse partielle');
  assert.equal(defaut.effetParDefaut, 'partielle');

  // Ce que la réponse partielle écrit réellement : les seules corrections des constats « relier ».
  const retenues = constats.filter(c => c.faits.partielle === 'relier');
  assert.equal(retenues.length, 1);
  assert.deepEqual(retenues[0].corrections?.map(({ apres }) => apres.cle), ['nuit/bloc/ton/b'], 'ton/b garde son lien vers ton/c, blanc');

  // L'aperçu de la colonne de droite pour la réponse partielle doit dire la même chose.
  const lignes = defaut.lignes('partielle');
  assert.equal(lignes.length, 1);
  assert.deepEqual(lignes[0].apres, { couleur: '#FFFFFF' });
});

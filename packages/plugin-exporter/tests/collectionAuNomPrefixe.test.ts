/** Un point qui nomme « Brand / Dark / bg » ne revient qu'à la collection « Brand / Dark », pas à « Brand ». */
import assert from 'node:assert/strict';
import test from 'node:test';
import { collectionsDuPoint } from '../src/ui/constats';
import type { ReleveDesCollections } from '../src/tokens/collections';
import type { PointBloquant } from '../src/tokens/contenuConstruit';

const collection = (id: string, nom: string, prefixe: string) => ({
  id, key: id, nom, prefixe, nombreDeVariables: 1, modes: [{ modeId: 'm', name: 'Light' }], modeParDefaut: 'm', extensions: [], dossiers: [],
});

test('le point d’une variable de « Brand / Dark » ne compte pas sur « Brand »', () => {
  const releve = { collections: [collection('brand', 'Brand', 'brand'), collection('dark', 'Brand / Dark', 'brand-dark')], libraries: [], constats: [] } as unknown as ReleveDesCollections;
  const point = {
    famille: 'tokens', severite: 'danger', titre: 'Des variables publiées n’ont pas de valeur dans un mode :',
    elements: ['Brand / Dark / bg (Light)'],
  } as unknown as PointBloquant;
  assert.deepEqual(collectionsDuPoint(point, releve), ['dark']);
});

test('le rattachement lit le nom de chaque collection sans dépendre du nombre d’éléments du point', () => {
  let lectures = 0;
  const collections = Array.from({ length: 40 }, (_, rang) => Object.defineProperty(collection(`c${rang}`, '', `c${rang}`), 'nom', { get() { lectures += 1; return `Collection ${rang}`; } }));
  const point = { titre: 'Refus', elements: Array.from({ length: 21 }, (_, rang) => `Collection 7 / token-${rang}`) } as unknown as PointBloquant;
  assert.deepEqual(collectionsDuPoint(point, { collections } as unknown as ReleveDesCollections), ['c7']);
  assert.ok(lectures <= 2 * collections.length, `${lectures} lectures`);
});

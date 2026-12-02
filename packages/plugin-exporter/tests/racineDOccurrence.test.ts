/**
 * Les constats que la racine d'une occurrence garde (P22, 5.13, constat S13 de la relecture 10.4f).
 *
 * Le filtre de `renvoisDesPieces.ts` écarte le message d'une racine d'occurrence, que l'hôte décrit déjà, sauf pour les familles
 * listées ici. Une famille ajoutée à `FAMILLES_DE_POINT` doit donc être rangée ici, sans quoi ses messages seraient écartés sans bruit.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FAMILLES_DE_POINT, type FamilleDePoint } from '../../plugin-socle/src/composant/contract/famillesDePoint';

/** Vrai quand la racine d'une occurrence garde le constat de la famille. */
const GARDE_SUR_LA_RACINE: Record<FamilleDePoint, boolean> = {
  disposition: false,
  proprietes: false,
  imbriques: false,
  variables: false,
  styles: false,
  regles: false,
  'non-exportes': true,
  fichier: false,
};

test('chaque famille de point dit si la racine d’une occurrence garde son constat', () => {
  assert.deepEqual(Object.keys(GARDE_SUR_LA_RACINE).sort(), [...FAMILLES_DE_POINT].sort());
});

test('le filtre de renvoisDesPieces.ts garde exactement les familles de la table', () => {
  const source = readFileSync(join(__dirname, '../../plugin-socle/src/composant/contract/renvoisDesPieces.ts'), 'utf8');
  const retour = /return !declareParLHote && \(!surLaRacine \|\| ([^;]+)\);/.exec(source);
  assert.ok(retour, 'le filtre de la racine d’occurrence a changé de forme : relire ce test');
  const gardees = [...retour[1].matchAll(/famille === '([^']+)'/g)].map(([, famille]) => famille).sort();
  const attendues = FAMILLES_DE_POINT.filter((famille) => GARDE_SUR_LA_RACINE[famille]).sort();
  assert.deepEqual(gardees, attendues);
});

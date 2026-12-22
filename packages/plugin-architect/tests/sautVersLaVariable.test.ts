/**
 * P60, lot 1.1 : le saut d'un constat vers sa variable. Le kit nomme une variable par sa clé Figma et le tableau la range par son
 * identifiant ; les deux diffèrent dans un vrai fichier. Le saut retire aussi les filtres qui masqueraient la variable demandée.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { identifiantDe, identifiantDuNom, indexer, nomEntier } from '../src/indexation';
import { creerApplication } from '../src/ui/application';
import { etatInitial, poserReleve, type Filtres } from '../src/ui/etat';
import { lireLesConstats, type Noms } from '../src/ui/structure/lecture';
import { constructeur, couleur } from './fixtures';

function banc() {
  const c = constructeur('Deux collections');
  c.collection('C1', 'primitives', ['Valeur']);
  c.collection('C2', 'theme', ['Dark']);
  c.variable('VariableID:1:1', 'C1', 'fond/a', 'COLOR', { Valeur: couleur('#FFFFFF') }, { cle: 'cleA' });
  c.variable('VariableID:2:2', 'C2', 'fond/b', 'COLOR', { Dark: couleur('#000000') }, { cle: 'cleB' });
  const etat = etatInitial();
  poserReleve(etat, c.releve());
  const montrees: string[] = [];
  const app = creerApplication(etat, () => ({ rendre() {}, montrerDansLaTable: (variable: string) => montrees.push(variable) }) as never);
  // Les deux lectures que `ui/index.ts` branche sur l'écran de structure.
  const noms: Noms = {
    nom: (cle) => {
      const id = identifiantDe(etat.index!, cle);
      return id === undefined ? null : nomEntier(etat.index!, etat.index!.variables.get(id)!);
    },
    cle: (nom) => identifiantDuNom(etat.index!, nom) ?? null,
  };
  return { etat, app, montrees, noms };
}

const CONSTAT = {
  id: 'vide', code: 'C63' as const, type: 'verifier' as const, famille: 'liaisons' as const, variants: [], layers: [],
  faits: { genre: 'sans-valeur-en-mode', variable: 'theme/fond/b', cle: 'cleB', mode: 'Dark' },
};

test('le saut d’un constat ouvre la collection de la variable nommée par sa clé Figma', () => {
  const { etat, app, montrees, noms } = banc();
  const cle = lireLesConstats([CONSTAT], noms)[0].variable!.cle!;
  assert.equal(cle, 'cleB');
  app.suivre(cle);
  assert.equal(etat.position.collection, 'C2');
  assert.equal(etat.position.inspectee, 'VariableID:2:2');
  assert.deepEqual(montrees, ['VariableID:2:2']);
});

test('le saut par l’identifiant donne le même résultat', () => {
  const { etat, app, montrees } = banc();
  app.suivre('VariableID:2:2');
  assert.equal(etat.position.collection, 'C2');
  assert.equal(etat.position.inspectee, 'VariableID:2:2');
  assert.deepEqual(montrees, ['VariableID:2:2']);
});

test('le saut remet à « tous » le seul filtre qui masque la variable', () => {
  const { etat, app } = banc();
  const filtres: Filtres = { type: 'FLOAT', nature: 'directe', provenance: 'locale' };
  etat.position = { ...etat.position, filtres };
  app.suivre('cleB');
  assert.deepEqual(etat.position.filtres, { type: 'tous', nature: 'directe', provenance: 'locale' });
});

test('le saut garde les filtres qui ne masquent pas la variable', () => {
  const { etat, app } = banc();
  const filtres: Filtres = { type: 'COLOR', nature: 'directe', provenance: 'locale' };
  etat.position = { ...etat.position, filtres };
  app.suivre('cleB');
  assert.deepEqual(etat.position.filtres, filtres);
});

test('une cible inconnue reste inspectée telle quelle, sans changer de collection ni de filtres', () => {
  const { etat, app, montrees } = banc();
  const avant = etat.position;
  app.suivre('inconnue');
  assert.deepEqual(etat.position, { ...avant, inspectee: 'inconnue' });
  assert.deepEqual(montrees, []);
});

test('un nom entier rend l’identifiant de la première variable qui le porte, et une variable sans clé n’entre pas dans parCle', () => {
  const c = constructeur('Homonymes');
  c.collection('C1', 'theme', ['Valeur']);
  c.collection('C2', 'theme', ['Valeur']);
  c.variable('premiere', 'C1', 'fond', 'COLOR', { Valeur: couleur('#FFFFFF') }, { cle: null });
  c.variable('seconde', 'C2', 'fond', 'COLOR', { Valeur: couleur('#000000') }, { cle: 'cleS' });
  const index = indexer(c.releve());
  assert.equal(identifiantDuNom(index, 'theme/fond'), 'premiere');
  assert.equal(identifiantDuNom(index, 'theme/absente'), undefined);
  assert.deepEqual([...index.parCle], [['cleS', 'seconde']]);
});

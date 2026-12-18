/**
 * P46, lot 5.15-F1, de bout en bout : un fichier hors UCM range la fonction du composant dans son choix, l'analyse la lit et le mode Composant
 * rend C50, C52 et C53. Sans déclaration, ces trois codes ne sortent pas ; en structure UCM, la déclaration n'est pas lue. Noms inventés.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les messages du sandbox dépassent les types du plugin */
import assert from 'node:assert/strict';
import test from 'node:test';

import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { analyserDocument } from './generateur/analyserDocument';

const DECLARATION = { interactif: true, proprieteDesEtats: 'Configuration', valeurDuFocus: 'B', valeurDesactivee: 'A', anneauDuFocus: 'halo' };

/** Un composant à deux variantes, Configuration = A et B, dont la zone cliquable mesure 20 × 20 px. */
function composant() {
  const doc = dessinerLaboratoire('icones-bouton');
  calqueDe(doc, 'jeu').name = 'BaliseAction';
  for (const id of ['v', 'v-bis']) Object.assign(calqueDe(doc, id).props, { width: 20, height: 20, absoluteBoundingBox: { x: 0, y: 0, width: 20, height: 20 } });
  return doc;
}
const codes = (constats: readonly any[]) => constats.map((c) => c.code).filter((code) => ['C50', 'C52', 'C53'].includes(code));

test('5.15-F1 : hors UCM, sans déclaration, C50, C52 et C53 ne sortent pas', async () => {
  const resultat = await analyserDocument(composant(), { declaration: texteDeLArchitectureDuFichier(false) });
  assert.deepEqual(codes(resultat.constats), []);
});

test('5.15-F1 : hors UCM, une déclaration complète fait sortir C50, C52 et C53 du mode Composant', async () => {
  const cle = (await analyserDocument(composant(), { declaration: texteDeLArchitectureDuFichier(false) })).releve.jeu.cle;
  const resultat = await analyserDocument(composant(), { declaration: texteDeLArchitectureDuFichier(false), choixDesComposants: [{ cle, nom: 'BaliseAction', unites: [], fonction: DECLARATION }] });
  assert.deepEqual(resultat.catalogue.fonctionDuComposant, DECLARATION);
  const sortis = new Set(codes(resultat.constats));
  assert.deepEqual([...sortis].sort(), ['C50', 'C52', 'C53']);
  const c50 = resultat.constats.find((c: any) => c.code === 'C50');
  assert.deepEqual(c50.variants, ['Configuration=B']);
  assert.equal(c50.faits.anneauDuFocus, 'halo');
  const c52 = resultat.constats.find((c: any) => c.code === 'C52');
  assert.deepEqual(c52.variants, ['Configuration=B']);
  assert.deepEqual(resultat.constats.find((c: any) => c.code === 'C53').variants, ['Configuration=A']);
});

test('5.15-F1 : hors UCM, « Non » sur le clic et « Aucun anneau » retirent C52 et C50 ; C53 reste', async () => {
  const cle = (await analyserDocument(composant(), { declaration: texteDeLArchitectureDuFichier(false) })).releve.jeu.cle;
  const resultat = await analyserDocument(composant(), {
    declaration: texteDeLArchitectureDuFichier(false), choixDesComposants: [{ cle, nom: 'BaliseAction', unites: [], fonction: { ...DECLARATION, interactif: false, anneauDuFocus: null } }],
  });
  assert.deepEqual(codes(resultat.constats), ['C53']);
});

test('5.15-F1 : en structure UCM, la déclaration n’est pas lue', async () => {
  const sans = await analyserDocument(composant(), { declaration: texteDeLArchitectureDuFichier(true) });
  const avec = await analyserDocument(composant(), { declaration: texteDeLArchitectureDuFichier(true), choixDesComposants: [{ cle: sans.releve.jeu.cle, nom: 'BaliseAction', unites: [], fonction: DECLARATION }] });
  assert.deepEqual(codes(avec.constats), codes(sans.constats));
  assert.equal(avec.constats.some((c: any) => c.faits?.anneauDuFocus !== undefined), false);
});

/** Un lot de structure ne refait pas un aller-retour Figma par ligne : un import par clé de library, une lecture des variables par annulation. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Correction } from '@ucm-kit/core/controles';
import { ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { creerPortDeRegles, reglesFuturesDuStockage } from '../src/ecriture/noms';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const SOMBRE = 'C:theme:Sombre';

/** `n` tokens du thème à relier à la même primitive : `locale` dans le fichier, sinon importée de la library. */
function lot(n: number, cible: 'locale' | 'library') {
  const ancienne: VariableDEcriture = { id: 'V:100', key: 'cle-100', name: 'gris-100', collection: 'C:base', valuesByMode: {} };
  const nouvelle: VariableDEcriture = { id: 'V:900', key: 'cle-900', name: 'gris-900', collection: 'C:base', valuesByMode: {}, ...(cible === 'library' ? { remote: true } : {}) };
  const fonds: VariableDEcriture[] = Array.from({ length: n }, (_, i) => ({
    id: `V:f${i}`, key: `cle-f${i}`, name: `fond-${i}`, collection: 'C:theme', valuesByMode: { [SOMBRE]: alias(ancienne.id) },
  }));
  const atelier = atelierDEcriture({
    declaration: texteDeLArchitectureDuFichier(true),
    collections: [{ id: 'C:base', name: 'Base', modes: ['Clair', 'Sombre'] }, { id: 'C:theme', name: 'Thème', modes: ['Clair', 'Sombre'] }],
    locales: [ancienne, ...(cible === 'locale' ? [nouvelle] : []), ...fonds],
    importables: cible === 'library' ? [nouvelle] : [],
  });
  const corrections: Correction[] = fonds.map((fond, i) => ({
    id: `alias-${i}`, sorte: 'alias-de-mode', cible: { variable: fond.key, mode: SOMBRE }, avant: ancienne.key,
    apres: { cle: nouvelle.key, nom: 'Base/gris-900' }, aRelire: { regle: 'Cible déclarée par le designer', avant: ancienne.key },
  }));
  const options = { api: atelier.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(atelier.api as unknown as PluginAPI) };
  return { atelier, corrections, options };
}

test('cent alias vers la même variable de library demandent un seul import', async () => {
  const { atelier, corrections, options } = lot(100, 'library');
  const rendu = await ecrireLaStructure(corrections, options);
  assert.equal(rendu.ecrites.length, 100, 'toutes les corrections s’écrivent');
  assert.equal(atelier.journal.filter((ligne) => ligne === 'import:cle-900').length, 1);
});

test('annuler cent alias lit les variables locales une fois', async () => {
  const { atelier, corrections, options } = lot(100, 'locale');
  assert.equal((await ecrireLaStructure(corrections, options)).ecrites.length, 100);
  const lectures = () => atelier.journal.filter((ligne) => ligne === 'locales').length;
  const avant = lectures();
  assert.equal((await annulerLeDernierLotDeStructure(options)).defaites, 100, 'toutes les lignes se défont');
  assert.ok(lectures() - avant <= 2, `lectures à l'annulation : ${lectures() - avant}`);
});

const renommage: Correction = { id: 'nom', sorte: 'variable', cible: { variable: 'cle-fond' }, avant: 'fond', apres: { nom: 'surface' }, aRelire: { regle: 'Le nom emploie le terme validé.', avant: 'fond' } };
function bancDeRenommage() {
  const atelier = atelierDEcriture({
    declaration: texteDeLArchitectureDuFichier(true),
    collections: [{ id: 'C:theme', name: 'theme', modes: ['Clair'] }],
    locales: [{ id: 'V:fond', key: 'cle-fond', name: 'fond', collection: 'C:theme', valuesByMode: {} }],
  });
  const stockage = creerPortDeRegles(atelier.api as never);
  const options = { api: atelier.api as unknown as ApiDeStructure, stockage };
  const poserLaRegleFuture = () => atelier.api.root.setSharedPluginData(ESPACE_ARCHITECT, 'collection:C:autre', JSON.stringify({ version: 2, cible: 'theme' }));
  return { atelier, options, poserLaRegleFuture };
}
test('sans règle future le renommage et son annulation passent', async () => {
  const b = bancDeRenommage();
  assert.deepEqual((await ecrireLaStructure([renommage], b.options)).ecrites, ['nom']);
  assert.equal(b.atelier.variable('V:fond')!.name, 'surface');
  assert.equal((await annulerLeDernierLotDeStructure(b.options)).defaites, 1);
  assert.equal(b.atelier.variable('V:fond')!.name, 'fond');
});
test('le renommage refusé pour une règle future rend sa cause', async () => {
  const b = bancDeRenommage();
  b.poserLaRegleFuture();
  assert.deepEqual(reglesFuturesDuStockage(b.options.stockage), ['collection:C:autre']);
  const resultat = await ecrireLaStructure([renommage], b.options);
  assert.equal(b.atelier.variable('V:fond')!.name, 'fond');
  assert.deepEqual(resultat.ecrites, []);
  assert.deepEqual(resultat.sautees, [{ id: 'nom', motif: 'regles-futures' }]);
});
test('une règle future apparue après le lot explique le refus de son annulation', async () => {
  const b = bancDeRenommage();
  assert.deepEqual((await ecrireLaStructure([renommage], b.options)).ecrites, ['nom']);
  b.poserLaRegleFuture();
  const resultat = await annulerLeDernierLotDeStructure(b.options);
  assert.equal(b.atelier.variable('V:fond')!.name, 'surface');
  assert.equal(resultat.defaites, 0);
  assert.deepEqual(resultat.sautees, [{ variable: 'V:fond', sorte: 'nom', motif: 'regles-futures' }]);
});

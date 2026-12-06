import assert from 'node:assert/strict';
import test from 'node:test';
import { annulerLeDernierLotDeStructure } from '../src/ecriture/structure';
import { lireLeJournalDeStructure, rangerLeJournalDeStructure } from '../src/ecriture/journal';
import { variable, atelierDEcriture, stockageDe } from './structureApresAttenteAides';

for (const nouveauLot of [false, true]) test(nouveauLot ? 'l’annulation ne supprime pas le journal remplacé pendant son attente' : 'témoin : l’annulation retire son journal terminé', async () => {
  const atelier = atelierDEcriture({ locales: [{ ...variable('a', 'Balise/Color/background', {}), scopes: ['FRAME_FILL'] }, { ...variable('b', 'Balise/Color/foreground', {}), scopes: ['TEXT_FILL'] }] });
  const stockage = stockageDe(atelier);
  rangerLeJournalDeStructure(stockage, { heure: 'h1', lignes: [{ sorte: 'scopes', variable: 'a', nom: 'Balise/Color/background', avant: ['ALL_SCOPES'], apres: ['FRAME_FILL'] }] }, 'ancien');
  let remplace = false;
  const api = { ...atelier.api, variables: { ...atelier.api.variables, getLocalVariablesAsync: async () => {
    await Promise.resolve();
    if (nouveauLot && !remplace) {
      remplace = true;
      atelier.variable('b')!.scopes = ['STROKE_COLOR'];
      rangerLeJournalDeStructure(stockage, { heure: 'h2', lignes: [{ sorte: 'scopes', variable: 'b', nom: 'Balise/Color/foreground', avant: ['TEXT_FILL'], apres: ['STROKE_COLOR'] }] }, 'nouveau');
    }
    return atelier.api.variables.getLocalVariablesAsync();
  } } };
  const resultat = await annulerLeDernierLotDeStructure({ api: api as any, stockage });
  const journal = lireLeJournalDeStructure(stockage);
  assert.equal(journal?.heure, nouveauLot ? 'h2' : undefined);
  if (nouveauLot) {
    assert.equal(journal?.lignes[0].variable, 'b');
    assert.deepEqual(atelier.variable('a')!.scopes, ['FRAME_FILL']);
  }
});

test('une annulation partielle conserve le lot qui remplace son journal', async () => {
  const atelier = atelierDEcriture({ locales: [
    { ...variable('a', 'Balise/Color/background', {}), scopes: ['FRAME_FILL'] },
    { ...variable('b', 'Balise/Color/foreground', {}), scopes: ['TEXT_FILL'] },
  ] });
  const stockage = stockageDe(atelier);
  rangerLeJournalDeStructure(stockage, { heure: 'h1', lignes: [
    { sorte: 'scopes', variable: 'absente', nom: 'absente', avant: [], apres: ['FRAME_FILL'] },
    { sorte: 'scopes', variable: 'a', nom: 'Balise/Color/background', avant: ['ALL_SCOPES'], apres: ['FRAME_FILL'] },
  ] }, 'ancien');
  let lectures = 0;
  const api = { ...atelier.api, variables: { ...atelier.api.variables, getLocalVariablesAsync: async () => {
    if (++lectures === 2) rangerLeJournalDeStructure(stockage, { heure: 'h2', lignes: [
      { sorte: 'scopes', variable: 'b', nom: 'Balise/Color/foreground', avant: [], apres: ['TEXT_FILL'] },
    ] }, 'nouveau');
    return atelier.api.variables.getLocalVariablesAsync();
  } } };
  const resultat = await annulerLeDernierLotDeStructure({ api: api as any, stockage });
  assert.equal(resultat.defaites, 1);
  assert.equal(resultat.restantes, 1);
  assert.equal(lireLeJournalDeStructure(stockage)?.heure, 'h2');
  assert.equal(lireLeJournalDeStructure(stockage)?.lignes[0].variable, 'b');
});

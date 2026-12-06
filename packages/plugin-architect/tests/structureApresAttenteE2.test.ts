import assert from 'node:assert/strict';
import test from 'node:test';
import { annulerLeDernierLotDeStructure } from '../src/ecriture/structure';
import { rangerLeJournalDeStructure } from '../src/ecriture/journal';
import { alias, variable, atelierDEcriture, stockageDe } from './structureApresAttenteAides';

async function annuler(changement?: 'usage' | 'nom') {
  const atelier = atelierDEcriture({ locales: [variable('creee', 'Balise/Color/background', { light: alias('origine') }, 'components'), variable('usage', 'Balise/Color/foreground', { light: alias('origine') }, 'components')] });
  const stockage = stockageDe(atelier);
  rangerLeJournalDeStructure(stockage, { heure: 'h', lignes: [{ sorte: 'creation', variable: 'creee', nom: 'Balise/Color/background', collection: 'components' }] }, 'creation');
  const api = { ...atelier.api, loadAllPagesAsync: async () => {
    await Promise.resolve();
    if (changement === 'usage') atelier.variable('usage')!.setValueForMode('light', alias('creee'));
    if (changement === 'nom') (atelier.variable('creee') as any).name = 'Balise/Color/choix-designer';
  } };
  const resultat = await annulerLeDernierLotDeStructure({ api: api as any, stockage });
  return { atelier, resultat };
}
test('témoin : la variable créée sans usage est retirée', async () => {
  const { atelier, resultat } = await annuler();
  assert.equal(resultat.defaites, 1);
  assert.equal(atelier.variable('creee'), undefined);
});
for (const changement of ['usage', 'nom'] as const) test(`une création modifiée pendant le chargement reste (${changement})`, async () => {
  const { atelier, resultat } = await annuler(changement);
  assert.ok(atelier.variable('creee'), 'la variable du designer ne doit pas être supprimée');
  assert.equal(resultat.defaites, 0);
  assert.equal(resultat.restantes, 1);
});

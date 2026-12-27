/** Une recherche d'hôtes interrompue garde l'hôte que le designer a choisi. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import type { HotesDeLaPiece } from '../src/sandbox/hotesDeLaPiece';
import { analyserDocument } from './generateur/analyserDocument';

const dessinDeLaPiece = (): DocumentGenere => {
  const doc = dessinerLaboratoire('partage');
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.selection = ['cellule-0'];
  return doc;
};
const finale = (messages: any[]): any => messages.find(({ type }) => type === 'analyse');

const interruptions: Array<[string, () => Promise<HotesDeLaPiece>]> = [
  ['lecture refusée', async () => { throw new Error('lecture refusée'); }],
  ['annulation', async () => ({ statut: 'incomplet', hotes: [], raison: 'annulation', cycle: false, instancesMasqueesIgnorees: false, instancesLues: 0, lues: { noeuds: [], pages: [] } })],
];

for (const [nom, lecteurDHotes] of interruptions) {
  test(`une recherche d'hôtes interrompue (${nom}) garde l'hôte choisi pour l'analyse suivante`, async () => {
    const chez: any[] = [];
    await analyserDocument(dessinDeLaPiece(), { hotes: true, hote: 'autre-hote', messages: chez });
    assert.equal(finale(chez).hotes?.statut, 'choisi');
    assert.equal(finale(chez).hotes?.hote?.nom, 'Girouette');

    const interrompue: any[] = [];
    await analyserDocument(dessinDeLaPiece(), { lecteurDHotes, garderLaSession: true, messages: interrompue });
    assert.equal(finale(interrompue).hotes?.statut, 'incomplet');

    const suivante: any[] = [];
    await analyserDocument(dessinDeLaPiece(), { hotes: true, garderLaSession: true, messages: suivante });
    assert.equal(finale(suivante).hotes?.statut, 'choisi', 'la recherche complète retrouve Girouette parmi les hôtes : le choix doit tenir');
    assert.equal(finale(suivante).hotes?.hote?.nom, 'Girouette');
  });
}

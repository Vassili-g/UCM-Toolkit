/**
 * Hors structure UCM (déclaration absente ou libre), une analyse s'exécute mais ne garde que les constats de
 * `CONSTATS_DE_LA_STRUCTURE_LIBRE` : le message dit `architecture: 'libre'`, et aucun sceau ne part. En structure UCM, rien ne change.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les messages du sandbox dépassent les types du plugin */
import assert from 'node:assert/strict';
import test from 'node:test';

import { CONSTATS_DE_LA_STRUCTURE_LIBRE } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { baliseAction } from '../../plugin-socle/tests/generateur/baliseAction';
import { analyserDocument } from './generateur/analyserDocument';
import { fichierDeTest } from './outils/sceauDeTest';

const DECLARATIONS: ReadonlyArray<[string, string]> = [['sans déclaration', ''], ['déclarée libre', texteDeLArchitectureDuFichier(false)]];

async function analyser(declaration: string) {
  const fichier = fichierDeTest({ declaration });
  const messages: any[] = [];
  const resultat = await analyserDocument(baliseAction(), { declaration, sceau: fichier.rangement, messages });
  return { messages, resultat, fichier };
}

test('en structure UCM, l’analyse garde d’autres constats que ceux de la structure libre (témoin du filtre)', async () => {
  const { messages } = await analyser(texteDeLArchitectureDuFichier(true));
  const final = messages.find(({ type }) => type === 'analyse');
  assert.ok(final.constats.some(({ code }: { code: string }) => !CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code as never)), 'le document de test porte un constat hors de la liste');
  assert.equal(final.architecture, 'ucm');
});

for (const [nom, declaration] of DECLARATIONS) {
  test(`${nom} : l’analyse ne garde que les constats de la structure libre et le dit`, async () => {
    const { messages } = await analyser(declaration);
    const final = messages.find(({ type }) => type === 'analyse');
    assert.ok(final, 'l’analyse s’exécute');
    assert.equal(final.architecture, 'libre');
    const enUcm = (await analyser(texteDeLArchitectureDuFichier(true))).messages.find(({ type }) => type === 'analyse');
    assert.ok(final.constats.length < enUcm.constats.length, 'le filtre retire des constats que la structure UCM garde');
    for (const { code } of final.constats) assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code), `${code} ne devrait pas rester`);
    const provisoire = messages.find(({ type }) => type === 'analyse-provisoire');
    for (const { code } of provisoire?.constats ?? []) assert.ok(CONSTATS_DE_LA_STRUCTURE_LIBRE.includes(code), `${code} ne devrait pas partir en provisoire`);
  });

  test(`${nom} : aucun message sceau ne part et rien ne s’écrit`, async () => {
    const { messages, fichier } = await analyser(declaration);
    assert.deepEqual(messages.filter(({ type }) => type === 'sceau'), []);
    assert.equal(fichier.sceau(), '');
    assert.deepEqual(fichier.journal, []);
  });
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { creerSession } from '../src/nomenclature/session';
import { creerAtelier } from '../src/nomenclature/atelier';
import { serialiserRegle } from '../src/nomenclature/regles';
import { reglesFuturesDuStockage } from '../src/ecriture/noms';
import { FIXTURES, portDeLecture } from './outils/fixturesDeNomenclature';
import { atelierDEcriture, stockageDe } from './preparationEtNomsApresAttenteAides';

for (const mode of ['garder', 'future', 'connue', 'repli'] as const) test(mode === 'connue' ? 'une règle connue modifiée pendant le calcul reste intacte' : mode === 'repli' ? 'le repli local garde la règle future apparue pendant le calcul distant' : mode === 'future' ? 'une règle future apparue pendant le calcul ne doit pas être écrasée' : 'témoin : la configuration se range après le calcul', async () => {
  const atelier = atelierDEcriture();
  const stockage = stockageDe(atelier);
  const travailleur = creerAtelier();
  const regle = serialiserRegle({ type: 'exclues', ids: ['c2'] });
  const concurrent = mode !== 'garder';
  const future = JSON.stringify({ ...JSON.parse(regle.texte!), version: mode === 'connue' ? 1 : 999, ids: ['collection-concurrente'] });
  let changement = false;
  const calcul: any = { calculer: ({ generation, travail }: any) => ({
    annuler() {},
    issue: (async () => {
      await Promise.resolve();
      if (concurrent && travail.sorte === 'preparer') {
        stockage.ecrire(regle.cle, future);
        changement = true;
        assert.equal(reglesFuturesDuStockage(stockage).includes(regle.cle), mode !== 'connue');
        if (mode === 'repli') return { type: 'repli', cause: 'indisponible' };
      }
      return { type: 'calcule', resultat: travailleur.executer(JSON.parse(JSON.stringify(travail)), generation), mesure: { recuA: 1, demarrage: true, travailleurRecuA: 2, calculDebutA: 3, calculFinA: 4 }, envoyeA: 1, recuA: 5 };
    })(),
  }) };
  const messages: any[] = [];
  const session = creerSession({ port: { lecture: portDeLecture(FIXTURES[6]), ecriture: { ouvrir: async () => { throw new Error('inutilisé'); } }, regles: stockage }, calcul,
    envoyer: m => messages.push(m), tranches: { pause: async () => {} }, heure: () => 'h' });
  await session.recevoir({ type: 'noms-analyser', demande: 1 });
  await session.recevoir({ type: 'configurer', demande: 2, collectionsExclues: ['c3'] });
  if (concurrent) assert.equal(changement, true, 'la modification doit se produire pendant le calcul distant');
  if (concurrent) {
    assert.equal(stockage.lire(regle.cle), future);
    assert.ok(messages.some(m => m.type === 'erreur' && m.code === (mode === 'connue' ? 'regles-modifiees' : 'regles-futures')));
  }
  else assert.deepEqual(JSON.parse(stockage.lire(regle.cle)).ids, ['c3']);
});

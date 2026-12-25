/** La recherche bornée des références des contrats et son rangement par blob (P23, 6.6). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ErreurDeForge } from '../src/forges/forge';
import { forgeEnMemoire } from './aides/forgeEnMemoire';

const dossier = 'composants';
const chemin = `${dossier}/Cadran.contract.json`;
const contrat = JSON.stringify({ paint: '{theme.ancien}', samples: ['{theme.exemple}'], meta: { texte: '{theme.meta}' } });
function poste() {
  let valeur: unknown;
  return { getAsync: async () => valeur, setAsync: async (_cle: string, suivante: unknown) => { valeur = suivante; }, valeur: () => valeur };
}
function forge(liste = [{ chemin, empreinte: 'blob-1' }], tronque = false, contenu = contrat) {
  const appels = { total: 0 };
  return { appels, forge: forgeEnMemoire({ main: { [chemin]: contenu } }, [], appels, {}, { main: { [dossier]: { fichiers: liste, tronque } } }) };
}
async function lecteur() { return import('../src/tokens/contratsCitantLesTokens'); }

test('6.6 le lecteur du kit exclut samples et meta du rangement', async () => {
  const { rechercherLesContrats } = await lecteur();
  const f = forge(); const stockage = poste();
  assert.deepEqual(await rechercherLesContrats(f.forge, dossier, 'depot-a', stockage), { etat: 'lu', parToken: { 'theme.ancien': [chemin] } });
  assert.doesNotMatch(JSON.stringify(stockage.valeur()), /paint|samples|meta|Cadran/);
});
test('6.6 une empreinte rangée ne relit pas le contrat et une empreinte disparue sort', async () => {
  const { rechercherLesContrats } = await lecteur();
  const stockage = poste(); const f = forge();
  await rechercherLesContrats(f.forge, dossier, 'depot-a', stockage);
  assert.equal(f.appels.total, 2);
  await rechercherLesContrats(f.forge, dossier, 'depot-a', stockage);
  assert.equal(f.appels.total, 3);
  await rechercherLesContrats(forge([]).forge, dossier, 'depot-a', stockage);
  assert.doesNotMatch(JSON.stringify(stockage.valeur()), /blob-1/);
});
test('6.6 au-delà de 200 contrats aucune référence n’est inventée', async () => {
  const { rechercherLesContrats } = await lecteur();
  const f = forge(Array.from({ length: 201 }, (_, i) => ({ chemin: `${dossier}/${i}.contract.json`, empreinte: `b${i}` })));
  assert.deepEqual(await rechercherLesContrats(f.forge, dossier, 'depot-a', poste()), { etat: 'arretee', cause: 'plafond' });
  assert.equal(f.appels.total, 1);
});
test('6.6 une liste tronquée arrête la recherche avant les lectures', async () => {
  const { rechercherLesContrats } = await lecteur(); const f = forge(undefined, true);
  assert.deepEqual(await rechercherLesContrats(f.forge, dossier, 'depot-a', poste()), { etat: 'arretee', cause: 'forge' });
  assert.equal(f.appels.total, 1);
});
test('6.6 un quota refusé arrête la recherche sans lever', async () => {
  const { rechercherLesContrats } = await lecteur();
  const f = forgeEnMemoire({}, [], { total: 0 }, {}, { main: { [dossier]: new ErreurDeForge('quota', 429) } });
  assert.deepEqual(await rechercherLesContrats(f, dossier, 'depot-a', poste()), { etat: 'arretee', cause: 'forge' });
});
test('6.6 une lecture absente ou invalide arrête toute la recherche', async () => {
  const { rechercherLesContrats } = await lecteur();
  for (const contenu of ['', 'null', '[]']) {
    assert.deepEqual(await rechercherLesContrats(forge(undefined, false, contenu).forge, dossier, 'depot-a', poste()), { etat: 'arretee', cause: 'forge' });
  }
});
test('6.6 sans forge ou dossier, aucune lecture ni mention', async () => {
  const { rechercherLesContrats } = await lecteur(); const f = forge();
  assert.equal(await rechercherLesContrats(null, dossier, 'local', poste()), undefined);
  assert.equal(await rechercherLesContrats(f.forge, '', 'depot-a', poste()), undefined);
  assert.equal(f.appels.total, 0);
});
test('6.6 un échec du stockage conserve le résultat de la recherche', async () => {
  const { rechercherLesContrats } = await lecteur();
  const stockage = { getAsync: async () => { throw Error('lecture'); }, setAsync: async () => { throw Error('écriture'); } };
  assert.deepEqual(await rechercherLesContrats(forge().forge, dossier, 'depot-a', stockage), { etat: 'lu', parToken: { 'theme.ancien': [chemin] } });
});

test('6.6 le plafond du rangement couvre tous les dépôts et conserve le résultat courant', async () => {
  const { rechercherLesContrats, PLAFOND_DES_REFERENCES } = await lecteur();
  const stockage = poste();
  const grosToken = `theme.${'x'.repeat(Math.floor(PLAFOND_DES_REFERENCES / 2))}`;
  for (const depot of ['depot-a', 'depot-b', 'depot-c']) {
    const resultat = await rechercherLesContrats(forge(undefined, false, JSON.stringify({ paint: `{${grosToken}}` })).forge, dossier, depot, stockage);
    assert.equal(resultat?.etat, 'lu');
    assert.ok(Buffer.byteLength(JSON.stringify(stockage.valeur())) <= PLAFOND_DES_REFERENCES);
  }
  assert.doesNotMatch(JSON.stringify(stockage.valeur()), /depot-a/);
});

test('6.6 200 contrats partageant un blob ne lisent qu’un fichier', async () => {
  const { rechercherLesContrats } = await lecteur();
  const fichiers = [{ chemin, empreinte: 'commun' }, ...Array.from({ length: 199 }, (_, i) => ({ chemin: `${dossier}/${i}.contract.json`, empreinte: 'commun' }))];
  const f = forge(fichiers);
  const resultat = await rechercherLesContrats(f.forge, dossier, 'depot-a', poste());
  assert.ok(resultat?.etat === 'lu');
  assert.equal(resultat.parToken['theme.ancien'].length, 200);
  assert.equal(f.appels.total, 2);
});

test('un listage refusé garde les références rangées : la recherche suivante ne relit aucun contrat', async () => {
  const { rechercherLesContrats } = await lecteur();
  const stockage = poste(); const f = forge();
  await rechercherLesContrats(f.forge, dossier, 'depot-a', stockage);
  const refusee = forgeEnMemoire({}, [], { total: 0 }, {}, { main: { [dossier]: new ErreurDeForge('quota', 429) } });
  assert.deepEqual(await rechercherLesContrats(refusee, dossier, 'depot-a', stockage), { etat: 'arretee', cause: 'forge' });
  const avant = f.appels.total;
  assert.equal((await rechercherLesContrats(f.forge, dossier, 'depot-a', stockage))?.etat, 'lu');
  assert.equal(f.appels.total, avant + 1, 'seule la liste se relit');
});

/** 007 : deux recherches de contrats qui se chevauchent gardent chacune l'entrée de son dépôt dans le cache. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { rechercherLesContrats } from '../src/tokens/contratsCitantLesTokens';

const dossier = 'composants';
const contrat = JSON.stringify({ paint: '{theme.fond}' });

function forge(empreinte: string, porte?: Promise<void>) {
  const chemin = `${dossier}/Cadran.contract.json`;
  return {
    async listerFichiers() { return { tronque: false, fichiers: [{ chemin, empreinte }] }; },
    async lireFichier() { if (porte) await porte; return { contenu: contrat }; },
  } as any;
}

test('6.6 la recherche du dépôt A qui finit après celle de B ne retire pas l’entrée de B du cache', async () => {
  let valeur: unknown;
  // Une file comme parLaFile de code.ts : chaque lecture et chaque écriture passent une à une.
  let file: Promise<unknown> = Promise.resolve();
  const parLaFile = <T>(f: () => Promise<T>) => { const p = file.then(f); file = p.catch(() => undefined); return p; };
  const stockage = {
    getAsync: (_c: string) => parLaFile(async () => structuredClone(valeur)),
    setAsync: (_c: string, v: unknown) => parLaFile(async () => { valeur = structuredClone(v); }),
  };
  let ouvrir!: () => void;
  const porte = new Promise<void>((r) => { ouvrir = r; });
  const a = rechercherLesContrats(forge('blob-a', porte), dossier, 'depot-a', stockage);
  // A a lu le cache et attend la forge ; le designer passe au dépôt B, dont la recherche finit.
  await new Promise((r) => setTimeout(r, 10));
  assert.equal((await rechercherLesContrats(forge('blob-b'), dossier, 'depot-b', stockage))?.etat, 'lu');
  assert.ok(Object.keys(valeur as object).includes('depot-b'));
  ouvrir();
  assert.equal((await a)?.etat, 'lu');
  assert.deepEqual(Object.keys(valeur as object).sort(), ['depot-a', 'depot-b']);
});

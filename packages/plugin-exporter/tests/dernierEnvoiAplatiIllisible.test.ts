/** Un aplati rangé illisible ne doit pas faire lever le calcul des changements. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { lireLeDernierEnvoi } from '../src/config';
import { changementsDuContenu } from '../src/tokens/baseDesChangements';
import { cleDuFichier } from '../src/tokens/rangement';

function stockage(initial: Record<string, unknown>) {
  const valeurs = new Map(Object.entries(initial));
  (globalThis as unknown as { figma: unknown }).figma = {
    clientStorage: {
      getAsync: async (cle: string) => valeurs.get(cle),
      setAsync: async (cle: string, valeur: unknown) => { valeurs.set(cle, valeur); },
      deleteAsync: async (cle: string) => { valeurs.delete(cle); },
    },
  };
}

test('un aplati rangé sans liste de feuilles ne fait pas échouer le calcul des changements', async () => {
  stockage({
    derniersEnvoisDesTokens: {
      'local:Maquette': [{ ecritLe: 1, collections: ['collection-a'], choix: { collections: [], libraries: [] }, date: null, aplati: {}, tropGrand: false, taille: 2 }],
    },
  });
  const envoi = await lireLeDernierEnvoi(cleDuFichier('Maquette', ['collection-a']));
  assert.doesNotThrow(() => changementsDuContenu({ f: [] }, { etat: 'local' }, null, envoi));
  const resultat = changementsDuContenu({ f: [] }, { etat: 'local' }, null, envoi);
  assert.equal(resultat.source, 'aucune');
});

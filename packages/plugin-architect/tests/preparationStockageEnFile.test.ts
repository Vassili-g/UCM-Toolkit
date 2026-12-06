import assert from 'node:assert/strict';
import test from 'node:test';
import {
  lireLesPreparations, rangerLesEtatsDePreparation, rangerUnePreparation, retirerUnePreparation,
  type PreparationRangee,
} from '../src/preparations';

const preparation: PreparationRangee = {
  id: 'preparation', creeLe: '2026-12-01T10:00:00.000Z',
  source: { fichier: 'Composants', cleDuFichier: 'fichier', jeu: { cle: 'jeu', nom: 'Pastille' } },
  regles: [], variables: [{ nom: 'components/Pastille/Color/background', type: 'COLOR', cibles: { Light: 'theme/primary/surface/default' }, layers: [] }],
};

test('un abandon demandé pendant le rangement des états attend ce rangement puis retire la préparation', async () => {
  const valeurs = new Map<string, unknown>();
  let suspendre = false;
  let signaler!: () => void;
  let liberer!: () => void;
  const entree = new Promise<void>(resoudre => { signaler = resoudre; });
  const attente = new Promise<void>(resoudre => { liberer = resoudre; });
  const stockage = {
    getAsync: async (cle: string) => structuredClone(valeurs.get(cle)),
    setAsync: async (cle: string, valeur: unknown) => {
      if (suspendre) { suspendre = false; signaler(); await attente; }
      valeurs.set(cle, structuredClone(valeur));
    },
  };
  await rangerUnePreparation(stockage, preparation);
  const avant = (await lireLesPreparations(stockage))[0];
  suspendre = true;
  const etats = rangerLesEtatsDePreparation(stockage, avant, { [preparation.variables[0].nom]: 'creee' });
  await entree;
  const abandon = retirerUnePreparation(stockage, preparation.id);
  liberer();
  assert.equal(await etats, true);
  assert.equal(await abandon, true);
  assert.deepEqual(await lireLesPreparations(stockage), []);
});

test('deux préparations rangées ensemble conservent chacune leur entrée', async () => {
  const valeurs = new Map<string, unknown>();
  const stockage = {
    getAsync: async (cle: string) => structuredClone(valeurs.get(cle)),
    setAsync: async (cle: string, valeur: unknown) => { valeurs.set(cle, structuredClone(valeur)); },
  };
  assert.deepEqual(await Promise.all([
    rangerUnePreparation(stockage, preparation),
    rangerUnePreparation(stockage, { ...preparation, id: 'autre' }),
  ]), [true, true]);
  assert.deepEqual((await lireLesPreparations(stockage)).map(p => p.id).sort(), ['autre', 'preparation']);
});

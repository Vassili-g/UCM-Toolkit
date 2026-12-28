/** La case d'une collection ne change ni l'état ni le choix d'une collection dont le nom commence comme le sien. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import type { MessageDeConfiguration } from '../src/messages/configuration';

poserLeDom();
const envoyes: unknown[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (m: { pluginMessage: unknown }) => envoyes.push(m.pluginMessage) } });
const modules = Promise.all([import('../src/ui/nomenclature/configuration'), import('../src/ui/nomenclature/frontiere')]);

const collections = [
  { nom: 'Brand', library: null, cochee: false, groupes: [] },
  { nom: 'Brand/Dark', library: null, cochee: false, groupes: [] },
];
const choix = { cle: 'cle-alert', nom: 'Alert', unites: ['Brand/Dark'] };

async function banc(lues: readonly { nom: string; library: null; cochee: boolean; groupes: { nom: string; nombre: number }[] }[] = collections) {
  const [{ monterConfiguration }, { creerFrontiere }] = await modules;
  envoyes.length = 0;
  const configuration = comme(document.createElement('div'));
  const montee = monterConfiguration({ frontiere: creerFrontiere({ envoyer() {}, afficher() {} }), configuration, abonner: () => () => {}, etat: () => ({ bilan: null, ecran: 'configuration' }) } as never);
  montee.recevoirConfiguration({ type: 'configuration', library: null, candidates: [], niveau: 'AA', collections: lues, composant: choix, composants: [choix], choixDuFichier: [] } as MessageDeConfiguration);
  const ligne = (nom: string) => configuration.querySelectorAll('.config-collection').find((e) => e.querySelector('code')?.textContent === nom)!;
  const groupes = () => configuration.querySelectorAll('.config-groupe').map((e) => e.querySelector('code')?.textContent);
  return { ligne, groupes };
}

test('la ligne de « Brand » n’est pas indéterminée à cause de la collection « Brand/Dark »', async () => {
  const b = await banc();
  assert.equal(b.ligne('Brand/Dark').querySelector('input')!.checked, true);
  assert.equal(b.ligne('Brand').querySelector('input')!.indeterminate, false);
});

test('cocher « Brand » garde la collection « Brand/Dark » cochée et dans le message', async () => {
  const b = await banc();
  b.ligne('Brand').querySelector('input')!.clic();
  assert.equal(b.ligne('Brand/Dark').querySelector('input')!.checked, true);
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', composant: choix.cle, nom: choix.nom, noms: ['Brand', 'Brand/Dark'], rang: 1 });
});

test('un groupe dont l’unité est le nom d’une autre collection n’est pas proposé : sa case changerait le choix de cette collection', async () => {
  const b = await banc([{ ...collections[0], groupes: [{ nom: 'Dark', nombre: 1 }, { nom: 'Bois', nombre: 2 }] }, collections[1]]);
  assert.deepEqual(b.groupes(), ['Bois']);
  assert.equal(b.ligne('Brand').querySelector('input')!.indeterminate, false);
  b.ligne('Brand').querySelector('input')!.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', composant: choix.cle, nom: choix.nom, noms: ['Brand', 'Brand/Dark'], rang: 1 });
});

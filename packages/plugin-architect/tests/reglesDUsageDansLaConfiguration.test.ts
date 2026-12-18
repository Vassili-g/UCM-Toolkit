/** La case des règles d’usage appartient aux Réglages du fichier libre. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
poserLeDom();
const envoyes: unknown[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (m: any) => envoyes.push(m.pluginMessage) } });
test('la case apparaît en Réglages libres, se relit et transmet le choix', async () => {
 const { monterConfiguration } = await import('../src/ui/nomenclature/configuration');
 const { creerFrontiere } = await import('../src/ui/nomenclature/frontiere');
 const configuration = comme(document.createElement('div'));
 const montee = monterConfiguration({ frontiere: creerFrontiere({ envoyer() {}, afficher() {} }), configuration, abonner: () => () => {}, etat: () => ({ bilan: null, ecran: 'configuration' }) } as never);
 const envoyer = (libre: boolean, coche = false) => montee.recevoirConfiguration({ type: 'configuration', library: null, candidates: [], niveau: 'AA', ...(libre ? { collections: [], reglesDUsage: coche } : {}) });
 envoyer(true);
 const panneau = configuration.querySelector('[aria-labelledby="onglet-reglages"]')!;
 const caseRegles = panneau.querySelectorAll('input').find(e => e.getAttribute('aria-label') === 'Demander les règles d’usage d’UCM')!;
 assert.ok(caseRegles); assert.equal(caseRegles.checked, false);
 caseRegles.checked = true; caseRegles.dispatchEvent(new Event('change'));
 assert.deepEqual(envoyes.at(-1), { type: 'ranger-regles-d-usage', coche: true });
 envoyer(true, true); assert.equal(caseRegles.checked, true);
 envoyer(false); assert.equal((caseRegles as unknown as { parent: { parent: { hidden: boolean } } }).parent.parent.hidden, true);
});

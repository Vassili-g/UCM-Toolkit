/** Le choix des tokens par composant, de la Configuration au message du sandbox. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLeDom, comme, ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';
import type { MessageDeConfiguration } from '../src/messages/configuration';
import { creerApplication } from '../src/ui/application';
import { etatInitial } from '../src/ui/etat';
import { TEXTES_ANALYSE as ANALYSE } from '../src/ui/textes/analyse';

poserLeDom();
const envoyes: unknown[] = [];
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: (m: { pluginMessage: unknown }) => envoyes.push(m.pluginMessage) } });
const defilements: ElementDeTest[] = [];
(ElementDeTest.prototype as unknown as { scrollIntoView(this: ElementDeTest): void }).scrollIntoView = function () { defilements.push(this); };
const modules = Promise.all([import('../src/ui/nomenclature/configuration'), import('../src/ui/nomenclature/frontiere')]);

const collections = [
  { nom: 'Btn', library: null, cochee: false, groupes: [] },
  { nom: 'Couleurs', library: null, cochee: false, groupes: [] },
  { nom: 'Tokens', library: 'Atelier', cochee: false, groupes: [{ nom: 'base', nombre: 2 }, { nom: 'feedback', nombre: 3 }, { nom: 'button', nombre: 4 }] },
];
const choix = { cle: 'cle-alert', nom: 'Alert', unites: ['Tokens/feedback'] };

test('5.7-B : Variantes montre Même nom et les mots libres sans choix implicite', async () => {
  const b = await banc();
  const variantes = [{ nom: 'Severity', valeurs: [
    { nom: 'info', memeNom: true, mots: [] },
    ...['success', 'warning', 'error'].map((nom) => ({ nom, memeNom: false, mots: ['positive', 'caution', 'danger'] })),
  ] }];
  b.envoyer({ collections, composant: choix, composants: [], variantes });
  assert.ok(b.panneau('composants').textContent.includes('Variantes d’Alert'));
  assert.equal(b.ligne('info').querySelector('.config-detail')?.textContent, 'Même nom');
  const liste = b.ligne('success').querySelector('select')!;
  assert.ok(liste);
  assert.equal(liste.getAttribute('aria-label'), 'Mot des tokens pour success');
  assert.deepEqual(liste.children.map((e) => e.textContent), ['À choisir', 'positive', 'caution', 'danger', 'Aucun token']);
  assert.equal(liste.value, '');
  liste.value = 'positive'; liste.dispatchEvent(new Event('change'));
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-mot', composant: choix.cle, nom: choix.nom, propriete: 'Severity', valeur: 'success', mot: 'positive' });
  assert.equal(b.ligne('warning').querySelector('select')!.children.some((e) => e.value === 'positive'), false);
  b.envoyer({ collections, composant: choix, composants: [], variantes: [] });
  assert.equal(b.panneau('composants').children.find((e) => e.textContent.includes('Variantes d’Alert'))?.hidden, true);
});

test('5.7-B : Autres composants compte les mots dont Aucun token', async () => {
  const b = await banc();
  b.envoyer({ collections, composant: choix, composants: [{ cle: 'button', nom: 'Button', unites: ['Tokens/button'], mots: { Severity: { success: 'positive', error: null } } }] });
  assert.equal(b.ligne('Button').querySelector('.config-detail')!.textContent, 'Tokens/button · 2 mots choisis');
});

async function banc() {
  const [{ monterConfiguration }, { creerFrontiere }] = await modules;
  envoyes.length = 0; defilements.length = 0;
  const configuration = comme(document.createElement('div'));
  const montee = monterConfiguration({ frontiere: creerFrontiere({ envoyer() {}, afficher() {} }), configuration, abonner: () => () => {}, etat: () => ({ bilan: null, ecran: 'configuration' }) } as never);
  const envoyer = (donnees: object = { collections, composant: choix, composants: [choix], choixDuFichier: [] }) => montee.recevoirConfiguration({ type: 'configuration', library: null, candidates: [], niveau: 'AA', ...donnees } as MessageDeConfiguration);
  const onglet = (nom: string) => configuration.querySelectorAll('[role="tab"]').find((e) => e.textContent === nom)!;
  const panneau = (id: string) => configuration.querySelector(`[aria-labelledby="onglet-${id}"]`)!;
  const ligne = (nom: string) => configuration.querySelectorAll('.config-ligne').find((e) => e.querySelector('code')?.textContent === nom)!;
  const cocher = (nom: string) => ligne(nom).querySelector('input')!.clic();
  return { configuration, montee, envoyer, onglet, panneau, ligne, cocher };
}

test('5.7-A : Composants paraît entre Réglages et Library seulement hors UCM', async () => {
  const b = await banc(); b.envoyer();
  assert.deepEqual(b.configuration.querySelectorAll('[role="tab"]').filter((e) => !e.hidden).map((e) => e.textContent), ['Réglages', 'Composants', 'Library', 'Historique']);
  assert.ok(!b.panneau('reglages').textContent.includes('Collections des tokens de composant'));
  b.envoyer({});
  assert.equal(b.onglet('Composants').hidden, true);
});

test('5.7-A : le composant analysé nomme la section et son aide, sans analyse seule la consigne paraît', async () => {
  const b = await banc(); b.envoyer();
  assert.ok(b.panneau('composants').textContent.includes('Tokens d’Alert'));
  assert.ok(b.panneau('composants').textContent.includes('Architect cherche les tokens d’Alert dans les collections et les groupes cochés. Sans case cochée, il cherche « Alert » dans le nom des variables.'));
  b.envoyer({ collections, composant: null, composants: [], choixDuFichier: [] });
  assert.equal(b.panneau('composants').children.filter((e) => !e.hidden).map((e) => e.textContent).join(''), 'Analysez un composant pour choisir ses tokens.');
});

test('5.7-A : les collections portent leur origine et le groupe choisi déplie sa collection', async () => {
  const b = await banc(); b.envoyer();
  assert.equal(b.ligne('Tokens').querySelector('.config-detail')!.textContent, 'Atelier');
  assert.equal(b.ligne('Btn').querySelector('.config-detail')!.textContent, 'Ce fichier');
  assert.equal(b.ligne('Tokens').querySelector('button')!.getAttribute('aria-expanded'), 'true');
  assert.equal(b.ligne('Btn').querySelector('button')!.getAttribute('aria-expanded'), 'false');
  assert.equal(b.ligne('feedback').querySelector('.config-detail')!.textContent, '3 variables');
  assert.equal(b.ligne('Tokens').querySelector('input')!.indeterminate, true);
  assert.equal(b.ligne('feedback').querySelector('input')!.checked, true);
});

test('5.7-A : cocher une collection coche ses groupes et un groupe envoie son unité', async () => {
  const b = await banc(); b.envoyer(); b.cocher('Tokens');
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', composant: choix.cle, nom: choix.nom, noms: ['Tokens'], rang: 1 });
  for (const nom of ['base', 'feedback', 'button']) assert.equal(b.ligne(nom).querySelector('input')!.checked, true);
  b.cocher('Tokens'); b.cocher('feedback');
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', composant: choix.cle, nom: choix.nom, noms: ['Tokens/feedback'], rang: 3 });
});

test('une réponse antérieure au dernier clic ne décoche rien ; celle de ce clic fait foi (audit architect-ui-nomenclature-gestes-009)', async () => {
  const b = await banc();
  const recevoir = (unites: string[], rang?: number) => b.envoyer({ collections, composant: { ...choix, unites }, composants: [choix], choixDuFichier: [], ...(rang === undefined ? {} : { rang }) });
  const cochee = (nom: string) => b.ligne(nom).querySelector('input')!.checked;
  recevoir([]);
  b.cocher('base'); b.cocher('feedback');
  recevoir(['Tokens/base'], 1);
  assert.deepEqual([cochee('base'), cochee('feedback')], [true, true], 'la réponse au premier clic ne décoche pas le second');
  recevoir(['Tokens/base'], 2);
  assert.deepEqual([cochee('base'), cochee('feedback')], [true, false], 'la réponse au dernier clic dit ce qui est rangé');
});

test('5.7-A : Autres composants montre le résumé, le retrait et le choix du fichier', async () => {
  const b = await banc(); b.envoyer({ collections, composant: choix, composants: [choix, { cle: 'cle-button', nom: 'Button', unites: ['Tokens/button'] }], choixDuFichier: ['Btn'] });
  assert.ok(b.panneau('composants').textContent.includes('Autres composants'));
  const ligne = b.ligne('Button');
  assert.ok(ligne.textContent.includes('Tokens/button'));
  ligne.querySelector('button')!.clic();
  b.panneau('composants').querySelectorAll('button').find((e) => e.textContent === 'Retirer ce choix')!.clic();
  assert.deepEqual(envoyes.at(-1), { type: 'retirer-choix-composant', composant: 'cle-button' });
  assert.ok(b.panneau('composants').textContent.includes('Les autres composants gardent le choix du fichier : Btn.'));
});

test('5.7-A : le raccourci active Composants et amène son titre dans la vue', async () => {
  const b = await banc(); b.envoyer(); b.onglet('Historique').clic();
  b.montee.montrerLesCollectionsDesTokens();
  assert.equal(b.onglet('Composants').getAttribute('aria-selected'), 'true');
  assert.equal(defilements.at(-1)?.textContent, 'Tokens d’Alert');
});

test('5.7-A : une réponse garde les cases et le focus quand les collections restent les mêmes', async () => {
  const b = await banc(); b.envoyer();
  const avant = b.ligne('feedback').querySelector('input')!;
  avant.focus();
  b.envoyer({ collections, composant: { ...choix, unites: ['Tokens/button'] }, composants: [], choixDuFichier: [] });
  assert.equal(b.ligne('feedback').querySelector('input'), avant);
  assert.equal(avant.checked, false);
  assert.equal(b.ligne('button').querySelector('input')!.checked, true);
  assert.equal((globalThis.document as unknown as { activeElement: unknown }).activeElement, avant);
});

test('5.7-A : le raccourci attend la configuration si elle arrive après le clic', async () => {
  const b = await banc(); b.montee.montrerLesCollectionsDesTokens();
  b.envoyer();
  assert.equal(b.onglet('Composants').getAttribute('aria-selected'), 'true');
  assert.equal(defilements.at(-1)?.textContent, 'Tokens d’Alert');
});

test('5.7-A : deux collections homonymes partagent leurs unités choisies', async () => {
  const b = await banc();
  b.envoyer({ collections: [collections[2], { ...collections[2], library: null }], composant: choix, composants: [], choixDuFichier: [] });
  b.cocher('Tokens');
  const parents = b.configuration.querySelectorAll('.config-collection');
  assert.deepEqual(parents.map((ligne) => ligne.querySelector('input')!.checked), [true, true]);
  assert.deepEqual(envoyes.at(-1), { type: 'ranger-collections', composant: choix.cle, nom: choix.nom, noms: ['Tokens'], rang: 1 });
});

test('5.7-A : le bouton du mode Composant élide Alert et garde de Carte', () => {
  const t = ANALYSE.panneauDesConstats;
  assert.equal(t.changerLesCollections('Alert'), 'Choisir les tokens d’Alert');
  assert.equal(t.changerLesCollections('Carte'), 'Choisir les tokens de Carte');
  assert.equal(t.collectionsDesTokens('Alert', ['Tokens/feedback']), 'Tokens d’Alert lus dans Tokens/feedback.');
});

test('ouvrirLesCollectionsDesTokens ouvre la Configuration puis la section sans refermer la page', () => {
  const appels: string[] = [];
  let ouverte = false;
  const app = creerApplication(etatInitial(), () => ({ ouvrirLaConfiguration: () => { ouverte = true; appels.push('configuration'); }, configurationOuverte: () => ouverte, montrerLesCollectionsDesTokens: () => appels.push('composants') }) as never);
  app.ouvrirLesCollectionsDesTokens();
  assert.ok(appels.includes('configuration'));
});

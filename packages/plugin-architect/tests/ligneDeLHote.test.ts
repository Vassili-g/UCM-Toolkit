/** P41, lot 3.2 : la ligne qui nomme le composant qui pose une pièce interne, et le choix parmi plusieurs. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { HotesDeLAnalyse } from '../src/messages/analyse';
import { ligneDeLHote } from '../src/ui/analyse/hote';

const alert = { id: 'a', nom: 'Alert' };
const banner = { id: 'b', nom: 'Banner' };
const base = { instancesMasqueesIgnorees: false };

test('un seul hôte est nommé, sans choix', () => {
  const ligne = ligneDeLHote({ statut: 'unique', hote: alert, choix: [alert], ...base });
  assert.equal(ligne.type, 'info');
  assert.equal(ligne.texte, 'Les couleurs de ce composant interne sont vérifiées dans « Alert ».');
  assert.deepEqual(ligne.choix, []);
});

test('plusieurs hôtes sans choix demandent le choix, un bouton par hôte', () => {
  const ligne = ligneDeLHote({ statut: 'plusieurs', choix: [alert, banner], ...base });
  assert.equal(ligne.type, 'verifier');
  assert.equal(ligne.texte, 'Plusieurs composants utilisent ce composant interne. Choisissez celui qui sert de référence pour ses couleurs.');
  assert.deepEqual(ligne.choix.map(({ id }) => id), ['a', 'b']);
  assert.deepEqual(ligne.choix.map(({ libelle }) => libelle), ['Vérifier dans « Alert »', 'Vérifier dans « Banner »']);
});

test('l’hôte choisi est nommé, et les autres hôtes restent proposés', () => {
  const ligne = ligneDeLHote({ statut: 'choisi', hote: banner, choix: [alert, banner], ...base });
  assert.equal(ligne.texte, 'Les couleurs de ce composant interne sont vérifiées dans « Banner ». Vous avez choisi ce composant.');
  assert.deepEqual(ligne.choix.map(({ id }) => id), ['a']);
});

test('aucun hôte et recherche interrompue se disent différemment, et une borne ne dit jamais « aucun »', () => {
  const aucun = ligneDeLHote({ statut: 'aucun', ...base });
  assert.equal(aucun.texte, 'Le plugin n’a trouvé aucun composant qui utilise ce composant interne. Ses couleurs ne sont pas vérifiées.');
  const textes = { borne: 'La recherche du composant qui utilise ce composant interne s’est arrêtée avant la fin. Ses couleurs ne sont pas vérifiées.', annulation: 'La recherche du composant qui utilise ce composant interne a été annulée. Ses couleurs ne sont pas vérifiées.', lecture: 'Figma a refusé une lecture pendant la recherche du composant qui utilise ce composant interne. Ses couleurs ne sont pas vérifiées.' };
  for (const raison of ['borne', 'annulation', 'lecture'] as const) {
    const incomplet = ligneDeLHote({ statut: 'incomplet', raison, ...base } satisfies HotesDeLAnalyse);
    assert.doesNotMatch(incomplet.texte, /Aucun composant ne pose/);
    assert.equal(incomplet.type, 'verifier');
    assert.equal(incomplet.texte, textes[raison]);
  }
});

test('Figma qui ignore les composants cachés se dit sous le texte', () => {
  assert.match(ligneDeLHote({ statut: 'unique', hote: alert, choix: [alert], instancesMasqueesIgnorees: true }).meta ?? '', /cachés/);
  assert.equal(ligneDeLHote({ statut: 'unique', hote: alert, choix: [alert], ...base }).meta, undefined);
});

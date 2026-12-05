/** P41, lot 3.2 : la ligne qui nomme le composant qui pose une pièce interne, et le choix parmi plusieurs. Textes provisoires (lot 3.5). */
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
  assert.match(ligne.texte, /« Alert »/);
  assert.deepEqual(ligne.choix, []);
});

test('plusieurs hôtes sans choix demandent le choix, un bouton par hôte', () => {
  const ligne = ligneDeLHote({ statut: 'plusieurs', choix: [alert, banner], ...base });
  assert.equal(ligne.type, 'verifier');
  assert.deepEqual(ligne.choix.map(({ id }) => id), ['a', 'b']);
  assert.deepEqual(ligne.choix.map(({ libelle }) => libelle), ['Juger depuis « Alert »', 'Juger depuis « Banner »']);
});

test('l’hôte choisi est nommé, et les autres hôtes restent proposés', () => {
  const ligne = ligneDeLHote({ statut: 'choisi', hote: banner, choix: [alert, banner], ...base });
  assert.match(ligne.texte, /« Banner »/);
  assert.deepEqual(ligne.choix.map(({ id }) => id), ['a']);
});

test('aucun hôte et recherche interrompue se disent différemment, et une borne ne dit jamais « aucun »', () => {
  const aucun = ligneDeLHote({ statut: 'aucun', ...base });
  assert.match(aucun.texte, /Aucun composant ne pose/);
  for (const raison of ['borne', 'annulation', 'lecture'] as const) {
    const incomplet = ligneDeLHote({ statut: 'incomplet', raison, ...base } satisfies HotesDeLAnalyse);
    assert.doesNotMatch(incomplet.texte, /Aucun composant ne pose/);
    assert.equal(incomplet.type, 'verifier');
  }
});

test('Figma qui ignore les composants cachés se dit sous le texte', () => {
  assert.match(ligneDeLHote({ statut: 'unique', hote: alert, choix: [alert], instancesMasqueesIgnorees: true }).meta ?? '', /cachés/);
  assert.equal(ligneDeLHote({ statut: 'unique', hote: alert, choix: [alert], ...base }).meta, undefined);
});

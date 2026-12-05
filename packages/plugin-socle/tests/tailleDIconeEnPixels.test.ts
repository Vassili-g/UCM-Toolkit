/**
 * P40 (taille d'une icône exposée, vérification T1) : l'axe `Size` d'une Icon exposée se reconnaît à son nom, quelle que soit
 * l'écriture de ses valeurs (`Small`/`Large` ou `16`/`24`) ; sans cela C45 réclame encore une règle de taille.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';

function remplacer(valeur: unknown): unknown {
  if (valeur === 'Small') return '16';
  if (valeur === 'Large') return '24';
  if (typeof valeur === 'string') return valeur.replace('Size=Small', 'Size=16').replace('Size=Large', 'Size=24');
  if (Array.isArray(valeur)) return valeur.map(remplacer);
  if (valeur && typeof valeur === 'object') return Object.fromEntries(Object.entries(valeur).map(([k, v]) => [k, remplacer(v)]));
  return valeur;
}

async function analyser(valeursEnPixels: boolean) {
  const doc = dessinerLaboratoire('collision-axe');
  for (const noeud of doc.noeuds as any[]) {
    if (noeud.name === '.Cellule') noeud.name = 'Icon';
    if (noeud.type === 'INSTANCE' && noeud.props.isExposedInstance === true) noeud.name = 'Icon';
    if (valeursEnPixels) { noeud.name = remplacer(noeud.name); noeud.props = remplacer(noeud.props); }
  }
  return analyserLeDessin(doc);
}

test('témoin : axe Size en Small/Large, la taille de l’icône exposée est marquée', async () => {
  const { interne } = await analyser(false);
  assert.ok(interne.taillesDIconesExposees.length > 0);
});

test('axe Size en 16/24, la taille de l’icône exposée doit être marquée', async () => {
  const { interne } = await analyser(true);
  const exposees = Object.entries(interne.props).filter(([, p]: any) => p.source !== undefined && p.type === 'enum').map(([cle, p]: any) => [cle, p.values]);
  assert.ok(exposees.length > 0, 'l’axe de l’icône est publié');
  assert.deepEqual([...interne.taillesDIconesExposees], exposees.map(([cle]) => cle), JSON.stringify(exposees));
});

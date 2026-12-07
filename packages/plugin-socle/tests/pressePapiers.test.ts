/** La copie dans le presse-papiers : l'API du navigateur d'abord, la zone de texte ensuite, et l'issue rendue. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { copierAvecRepli, copierTexte } from '../src/ui/PressePapiers';
import { comme, ElementDeTest, poserLeDom } from './aides/domDeTest';

poserLeDom();
Object.assign(ElementDeTest.prototype, { select() {} });

function poserLeRepli(reussite: boolean) {
  const copies: string[] = [];
  const documentDeTest = globalThis.document as unknown as Record<string, unknown>;
  const corps = comme(document.createElement('body'));
  documentDeTest.body = corps;
  documentDeTest.execCommand = (commande: string) => {
    assert.equal(commande, 'copy');
    copies.push((comme(corps.children.at(-1)) as unknown as { value: string }).value);
    return reussite;
  };
  return { copies, corps };
}

test('sans navigator.clipboard, la zone de texte copie avant que la promesse ne soit rendue, puis quitte le document', async () => {
  const { copies, corps } = poserLeRepli(true);
  const issue = copierTexte('Pastille');
  assert.deepEqual(copies, ['Pastille']);
  assert.equal(await issue, 'copie');
  assert.equal(corps.children.length, 0);
});

test('un execCommand refusé rend refusee', async () => {
  poserLeRepli(false);
  assert.equal(await copierTexte('Pastille'), 'refusee');
});

test('navigator.clipboard servi : le repli ne part pas', async () => {
  const ecrits: string[] = [];
  const avant = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (texte: string) => { ecrits.push(texte); } } } });
  try {
    assert.equal(await copierAvecRepli('BaliseAction', () => assert.fail('le repli ne doit pas partir')), 'copie');
    assert.deepEqual(ecrits, ['BaliseAction']);
  } finally {
    if (avant) Object.defineProperty(globalThis, 'navigator', avant);
  }
});

test('navigator.clipboard refusé : le repli part', async () => {
  const avant = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async () => { throw new Error('refus'); } } } });
  try {
    assert.equal(await copierAvecRepli('BaliseAction', () => 'refusee'), 'refusee');
  } finally {
    if (avant) Object.defineProperty(globalThis, 'navigator', avant);
  }
});

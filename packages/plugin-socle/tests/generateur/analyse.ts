/** Analyse un dessin du générateur par le moteur entier, sur son double de Figma, et rend l'analyse interne et le contrat publié. */
import assert from 'node:assert/strict';
import { analyserLeComposant } from '../../src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from '../../src/composant/contract/composedComponents';
import { doubleDuDocument } from './double';
import type { DocumentGenere } from './types';

export async function analyserLeDessin(doc: DocumentGenere) {
  const avant = (globalThis as any).figma;
  (globalThis as any).figma = doubleDuDocument(doc).figma;
  oublierLIndexDuDocument();
  try {
    const analyse = await analyserLeComposant(async () => {}, {});
    assert.equal(analyse.etat, 'complete');
    assert.ok(analyse.interne);
    return { interne: analyse.interne, contrat: JSON.parse(analyse.export.content) };
  } finally {
    (globalThis as any).figma = avant;
    oublierLIndexDuDocument();
  }
}

/** Analyse un dessin du générateur par le moteur entier, sur son double de Figma, et rend l'analyse interne et le contrat publié. */
import assert from 'node:assert/strict';
import { analyserLeComposant } from '../../src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from '../../src/composant/contract/composedComponents';
import { doubleDuDocument } from './double';
import type { DocumentGenere } from './types';
import type { ResultatInterne } from '../../src/composant/analyse/resultat';

type AnalyseDuDessin = { interne: ResultatInterne; contrat: any };

export function analyserLeDessin(doc: DocumentGenere): Promise<AnalyseDuDessin>;
export function analyserLeDessin<T>(doc: DocumentGenere, travail: (analyse: AnalyseDuDessin) => Promise<T>): Promise<T>;
/** Le travail facultatif s'exécute avant de rendre le double, pour assembler ou republier la même analyse. */
export async function analyserLeDessin<T>(doc: DocumentGenere, travail?: (analyse: AnalyseDuDessin) => Promise<T>): Promise<AnalyseDuDessin | T> {
  const avant = (globalThis as any).figma;
  (globalThis as any).figma = doubleDuDocument(doc).figma;
  oublierLIndexDuDocument();
  try {
    const analyse = await analyserLeComposant(async () => {}, {});
    assert.equal(analyse.etat, 'complete');
    assert.ok(analyse.interne);
    const resultat = { interne: analyse.interne, contrat: JSON.parse(analyse.export.content) };
    return travail ? await travail(resultat) : resultat;
  } finally {
    (globalThis as any).figma = avant;
    oublierLIndexDuDocument();
  }
}

/**
 * Une dépendance (Signe) dont le maître porte une peinture libre rouge, repeinte en bleu libre par la pièce
 * et par l'occurrence, doit recevoir la perte « couleur sans variable » comme le témoin dont le maître ne porte aucun fill.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import { assemblerLeDocument } from './aides/documentDuBanc';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ROUGE = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 1, g: 0, b: 0 } };
const BLEU = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 1 } };
const SURCHARGE = /composant référencé.*couleur sans variable/;

function dessin(maitreFills: unknown[]): any {
  const doc = dessinerLaboratoire('glyphe');
  calqueDe(doc, 'signe-0').props.fills = maitreFills;
  calqueDe(doc, 'glyphe-0').props.fills = [structuredClone(BLEU)];
  calqueDe(doc, idDeCopie('pose', 'glyphe-0')).props.fills = [structuredClone(BLEU)];
  return doc;
}

async function surcharges(doc: any) {
  const { contrat, contrat15 } = await assemblerLeDocument(doc);
  const de = (c: any) => (c.meta.diagnostics ?? []).filter((d: any) => SURCHARGE.test(d.message));
  return { publie: de(contrat), assemble: de(contrat15) };
}

test('témoin : maître sans fill, la surcharge bleue est dite', async () => {
  const { publie, assemble } = await surcharges(dessin([]));
  assert.ok(publie.length >= 1 || assemble.length >= 1, 'le témoin produit la perte');
});

test('maître rouge libre, surcharge bleue libre : la perte est dite aussi', async () => {
  const { publie, assemble } = await surcharges(dessin([structuredClone(ROUGE)]));
  assert.ok(publie.length >= 1, `contrat publié : aucune perte de surcharge (${JSON.stringify(publie)})`);
  assert.ok(assemble.length >= 1, 'contrat assemblé : aucune perte de surcharge');
});

/**
 * P41, lot 3.4 : le contraste de toutes les variantes d'une pièce interne, dans l'analyse d'Architect. Les dessins sont ceux des
 * laboratoires du socle (hôte `Lanternon`, pièce `.Cellule`) dont le contour du Halo et le fond de chaque variante sont des couleurs libres :
 * le gris d'aperçu du Halo est repeint par les occurrences, et le fond libre non repeint reste celui que le maître dessine.
 *
 * Le jugement est celui du socle (`jugerLesCouleursDesPieces`) ; le contraste est celui du kit sur des vues reconstruites. Le test
 * prouve le raccord : l'aperçu ne se mesure jamais, le repeint de l'occurrence se mesure, une variante qu'aucune occurrence ne pose se
 * mesure sur ses propres couleurs, et la pièce sans hôte ne se mesure pas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { enDur, repeindre } from '../../plugin-socle/tests/generateur/enDur';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';

import { analyserDocument } from './generateur/analyserDocument';

type ConstatDeTest = { code: string; id: string; type: string; variants: string[]; faits: Record<string, string | number> };

const solide = (v: number) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: v, g: v, b: v } });
const APERCU = '#B3B3B3';

/** Le Halo de chaque variante est un contour libre gris (0,7) : un aperçu que les occurrences repeignent. Les variables de l'hôte prennent son nom. */
function pieceAuContourLibre(dessin: DessinLaboratoire, halos: readonly string[], fonds: readonly string[]): DocumentGenere {
  const doc = dessinerLaboratoire(dessin);
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.selection = ['cellule'];
  enDur(doc, 'strokes', [solide(0.7)], halos);
  for (const id of fonds) for (const noeud of doc.noeuds.filter((n) => n.id === id)) { noeud.props.fills = [solide(1)]; noeud.props.boundVariables = {}; }
  return doc;
}

const mesures = (constats: readonly ConstatDeTest[]): ConstatDeTest[] => constats.filter(({ code, id }) => (code === 'C49' || code === 'C50') && !id.includes(':couverture:') && !id.endsWith(':borne'));

test('P41 3.4 : l’aperçu du Halo ne se mesure jamais, le repeint de l’occurrence se mesure sur le fond qu’elle pose', async () => {
  const doc = pieceAuContourLibre('apercus-remplaces', ['halo-0', 'halo-1', 'halo-2'], ['cellule-0', 'cellule-1', 'cellule-2']);
  repeindre(doc, 'pose', 'strokes', [solide(0.1)]);
  repeindre(doc, 'pose-bis', 'strokes', [solide(0.8)], 'halo-1');
  const resultat = await analyserDocument(doc, { hotes: true });
  assert.equal(resultat.statut, 'complete');
  const [constat, ...autres] = mesures(resultat.constats as ConstatDeTest[]);
  assert.equal(autres.length, 0, 'un constat par calque et par usage');
  assert.equal(constat.id, 'C50:Halo:stroke');
  assert.deepEqual(constat.variants, ['État=Default', 'État=Hover', 'État=Pressed']);
  assert.equal(constat.faits.premierPlan, '#1A1A1A', 'le contour que l’occurrence pose, jamais le gris d’aperçu');
  assert.equal(constat.faits.fond, '#004D99', 'le fond que la même occurrence pose');
  assert.equal(constat.faits.occurrence, 'pose');
  assert.notEqual(constat.faits.premierPlan, APERCU);
});

test('P41 3.4 : une variante qu’aucune occurrence ne pose se mesure sur ses propres couleurs, la variante posée sur celles de l’occurrence', async () => {
  const doc = pieceAuContourLibre('apercu-sans-instance', ['halo-0', 'halo-1'], ['cellule-0', 'cellule-1']);
  // Le contour clair passe sur le fond que l'occurrence pose : seule la variante jamais posée échoue.
  repeindre(doc, 'pose', 'strokes', [solide(0.95)]);
  const resultat = await analyserDocument(doc, { hotes: true });
  assert.equal(resultat.statut, 'complete');
  const constats = mesures(resultat.constats as ConstatDeTest[]);
  assert.equal(constats.length, 1);
  assert.deepEqual(constats[0].variants, ['Format=Long']);
  assert.equal(constats[0].faits.premierPlan, APERCU, 'la variante jamais posée garde ses couleurs : C87 les signale');
  assert.equal(constats[0].faits.fond, '#FFFFFF');
  assert.equal(constats[0].faits.occurrence, undefined);
  assert.equal((resultat.constats as ConstatDeTest[]).filter(({ code }) => code === 'C87').length > 0, true);
});

test('P41 3.4 : sans hôte, la pièce ne se mesure pas', async () => {
  const doc = pieceAuContourLibre('apercus-remplaces', ['halo-0', 'halo-1', 'halo-2'], ['cellule-0', 'cellule-1', 'cellule-2']);
  repeindre(doc, 'pose', 'strokes', [solide(0.1)]);
  const resultat = await analyserDocument(doc);
  assert.deepEqual((resultat.constats as ConstatDeTest[]).filter(({ code }) => code === 'C49' || code === 'C50'), []);
});

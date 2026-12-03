/** Les propriétés non portées se nomment dans le maître et dans le seul renvoi qui les change. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';
import { analyserLeDessin } from './generateur/analyse';
import { calqueDe, echanger, idDeCopie, poserUnCalque } from './generateur/capacites';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { doubleDuDocument } from './generateur/double';

test('les masques, la géométrie, le texte et la grille nomment leurs propriétés omises', () => {
  const doc = dessinerLaboratoire('contours');
  const cas = [
    { type: 'FRAME', props: { isMask: true, maskType: 'VECTOR', itemReverseZIndex: true, layoutMode: 'GRID', gridAutoTracks: 'ROWS', gridItemsPositioning: 'ROW_AUTO_FLOW', targetAspectRatio: { x: 2, y: 1 } } },
    { type: 'VECTOR', props: { vectorPaths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 10 Z' }], handleMirroring: 'ANGLE' } },
    { type: 'VECTOR', props: { vectorNetwork: { vertices: [{ x: 0, y: 0 }], segments: [] } } },
    { type: 'TEXT', props: { hyperlink: { type: 'URL', value: 'https://example.test/' }, openTypeFeatures: { LIGA: false }, listSpacing: 7, hangingList: true, hangingPunctuation: true, textDecoration: 'UNDERLINE', textDecorationStyle: 'WAVY', characters: 'Liste', segments: [{ start: 0, end: 5, listOptions: { type: 'UNORDERED' } }] } },
  ];
  for (const [rang, { type, props }] of cas.entries()) {
    const node = poserUnCalque(doc, 'v', { id: `epreuve-${rang}`, name: 'Epreuve', type, props });
    const noms = unsupportedPropertyWarnings(doubleDuDocument(doc).calque(node.id)).map(p => p.propriete);
    for (const propriete of Object.keys(props).filter(cle => !['layoutMode', 'textDecorationStyle', 'characters', 'segments'].includes(cle))) assert.ok(noms.includes(propriete), propriete);
  }
});

test('une ellipse pleine et des proportions verrouillées dans l’éditeur ne perdent rien', () => {
  const doc = dessinerLaboratoire('contours');
  const pleine = poserUnCalque(doc, 'v', { id: 'pleine', name: 'Pleine', type: 'ELLIPSE', props: { arcData: { startingAngle: 0, endingAngle: 2 * Math.PI, innerRadius: 0 } } });
  const verrouille = poserUnCalque(doc, 'v', { id: 'verrou', name: 'Verrou', type: 'FRAME', props: { constrainProportions: true } });
  const arc = poserUnCalque(doc, 'v', { id: 'arc', name: 'Arc', type: 'ELLIPSE', props: { arcData: { startingAngle: 0, endingAngle: Math.PI, innerRadius: 0 } } });
  const noms = (id: string) => unsupportedPropertyWarnings(doubleDuDocument(doc).calque(id)).map(p => p.propriete);
  assert.deepEqual(noms(pleine.id).filter(n => n === 'arcData'), []);
  assert.deepEqual(noms(verrouille.id).filter(n => n === 'constrainProportions'), []);
  assert.ok(noms(arc.id).includes('arcData'));
});

test('un masque ajouté sous une occurrence est perdu à son renvoi, sans perte ajoutée au maître', async () => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'cellule-0', { id: 'epreuve', name: 'Epreuve', type: 'TEXT', props: { characters: 'Exemple' } });
  const poses = doc.noeuds.filter(n => n.main === 'cellule-0');
  for (const n of poses) echanger(doc, n.id, 'cellule-0');
  calqueDe(doc, idDeCopie(poses[0].id, 'epreuve')).props.isMask = true;
  const { contrat } = await analyserLeDessin(doc);
  const pertes = contrat.meta.diagnostics.filter((d: any) => d.figma?.property === 'isMask');
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].contractPath, 'variants[0].pieces[0]');
  assert.match(pertes[0].message, /\["label"\]/);
});

test('un masque ajouté à la racine d’une pièce appartient au seul renvoi de cette pièce', async () => {
  const doc = dessinerLaboratoire('contours');
  calqueDe(doc, 'pose').props.isMask = true;
  const { contrat } = await analyserLeDessin(doc);
  const pertes = contrat.meta.diagnostics.filter((d: any) => d.figma?.property === 'isMask');
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].contractPath, 'variants[0].pieces[0]');
});

/** Les propriétés non portées se nomment dans le maître et dans le seul renvoi qui les change. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { reglagesVisuelsNonPortes, unsupportedPropertyWarnings } from '../src/composant/contract/unsupportedProperties';
import { analyserLeDessin } from './generateur/analyse';
import { calqueDe, echanger, idDeCopie, poserUnCalque } from './generateur/capacites';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { doubleDuDocument } from './generateur/double';
import { copierLesPeintures } from '../src/composant/analyse/acquisition';
import { TABLE } from './couvertureFigma.table';

for (const [nom, largeur, hauteur, enfant, perte] of [
  ['Losange contenu', 32, 32, { width: 20, height: 20, x: 1.86, y: 16, rotation: 45 }, false],
  ['Angle contenu', 562, 608, { width: 32, height: 32, x: 532.4, y: 7, rotation: -45, layoutPositioning: 'ABSOLUTE' }, false],
  ['Losange débordant', 32, 32, { width: 20, height: 20, x: 20, y: 16, rotation: 45 }, true],
] as const) test(`clipsContent compare les coins tournés de ${nom}`, () => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'v', { id: 'cadre-tourne', name: 'Cadre', type: 'FRAME', props: { width: largeur, height: hauteur, clipsContent: true } });
  poserUnCalque(doc, 'cadre-tourne', { id: 'enfant-tourne', name: nom, type: 'INSTANCE', props: enfant });
  const double = doubleDuDocument(doc);
  const n = double.calque('enfant-tourne');
  const radians = enfant.rotation * Math.PI / 180;
  assert.ok(Math.abs(n.relativeTransform[0][0] - Math.cos(radians)) < 1e-8);
  assert.ok(Math.abs(n.relativeTransform[0][1] - Math.sin(radians)) < 1e-8);
  assert.ok(Math.abs(n.relativeTransform[1][0] + Math.sin(radians)) < 1e-8);
  assert.equal(unsupportedPropertyWarnings(double.calque('cadre-tourne')).some(p => p.propriete === 'clipsContent'), perte);
});

for (const [type, reglage, valeur, defaut] of [
  ['IMAGE', 'scaleMode', 'TILE', 'FILL'], ['VIDEO', 'scaleMode', 'FIT', 'FILL'],
  ['IMAGE', 'filters', { exposure: 0.5 }, { exposure: 0 }], ['VIDEO', 'filters', { contrast: 0.5 }, { contrast: 0 }],
  ['IMAGE', 'imageTransform', [[2, 0, 0], [0, 2, 0]], undefined],
  ['VIDEO', 'videoTransform', [[2, 0, 0], [0, 2, 0]], [[1, 0, 0], [0, 1, 0]]], ['IMAGE', 'imageTransform', [[2, 0, 0], [0, 2, 0]], [[1, 0, 0], [0, 1, 0]]],
  ['VIDEO', 'rotation', 90, 0], ['IMAGE', 'rotation', 90, 0],
  ...(['IMAGE', 'VIDEO', 'PATTERN'] as const).flatMap(type => [
    [type, 'opacity', 0.4, 1], [type, 'blendMode', 'MULTIPLY', 'NORMAL'],
  ] as const),
  ['PATTERN', 'tileType', 'HORIZONTAL_HEXAGONAL', undefined],
  ['PATTERN', 'scalingFactor', 2, undefined], ['PATTERN', 'spacing', { x: 4, y: 8 }, undefined],
  ['PATTERN', 'horizontalAlignment', 'END', undefined],
] as const) test(`${type} nomme ${reglage} omis et respecte son défaut documenté`, () => {
  assert.ok(TABLE.some(e => e.types !== 'noeuds' && e.types.includes(`${type[0]}${type.slice(1).toLowerCase()}Paint`) && e.classe === 'perte'));
  const pertes = (valeur: unknown) => {
    const doc = dessinerLaboratoire('contours');
    poserUnCalque(doc, 'v', { id: 'peinture', name: 'Peinture', type: 'RECTANGLE', props: { fills: [{ type, ...(valeur === undefined ? {} : { [reglage]: valeur }) }] } });
    return unsupportedPropertyWarnings(doubleDuDocument(doc).calque('peinture')).map(p => p.propriete);
  };
  assert.ok(pertes(valeur).includes(`fills.${type}.${reglage}`));
  assert.deepEqual(pertes(defaut), [`fills.${type}`]);
  const copie = copierLesPeintures([{ type, [reglage]: valeur }]);
  assert.equal(copie.etat, 'acquis');
  if (copie.etat === 'acquis') assert.deepEqual(['opacity', 'blendMode'].includes(reglage)
    ? (copie.valeur[0] as any)[reglage] : copie.valeur[0].reglages?.[reglage], valeur);
});

test('le contenu d’une peinture se dit par son type, et le facteur d’échelle d’une image seulement en mosaïque', () => {
  const pertes = (peinture: Record<string, unknown>) => {
    const doc = dessinerLaboratoire('contours');
    poserUnCalque(doc, 'v', { id: 'peinture', name: 'Peinture', type: 'RECTANGLE', props: { fills: [peinture] } });
    return unsupportedPropertyWarnings(doubleDuDocument(doc).calque('peinture')).map(p => p.propriete);
  };
  assert.deepEqual(pertes({ type: 'IMAGE', imageHash: 'image-inventee', scaleMode: 'FILL', rotation: 0, scalingFactor: 0.5, imageTransform: [[1, 0, 0], [0, 1, 0]] }), ['fills.IMAGE']);
  assert.deepEqual(pertes({ type: 'VIDEO', videoHash: 'video-inventee', scaleMode: 'FILL', scalingFactor: 0.5 }), ['fills.VIDEO']);
  assert.deepEqual(pertes({ type: 'PATTERN', sourceNodeId: 'source-inventee' }), ['fills.PATTERN']);
  assert.deepEqual(pertes({ type: 'IMAGE', imageHash: 'image-inventee', scaleMode: 'TILE', scalingFactor: 2 }).sort(), ['fills.IMAGE', 'fills.IMAGE.scaleMode', 'fills.IMAGE.scalingFactor']);
});

test('une occurrence qui change d’image change la valeur de la peinture IMAGE', () => {
  const valeur = (imageHash: string) => {
    const doc = dessinerLaboratoire('contours');
    poserUnCalque(doc, 'v', { id: 'peinture', name: 'Peinture', type: 'RECTANGLE', props: { fills: [{ type: 'IMAGE', imageHash, scaleMode: 'FILL' }] } });
    return reglagesVisuelsNonPortes(doubleDuDocument(doc).calque('peinture') as never).find(r => r.propriete === 'fills.IMAGE')?.valeur;
  };
  assert.notDeepEqual(valeur('image-a'), valeur('image-b'));
});

test('un shader nomme seulement SHADER', () => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'v', { id: 'shader', name: 'Shader', type: 'RECTANGLE', props: { fills: [{ type: 'SHADER', id: 'shader-invente', properties: { intensite: 2 } }] } });
  assert.deepEqual(unsupportedPropertyWarnings(doubleDuDocument(doc).calque('shader')).map(p => p.propriete), ['fills.SHADER']);
});

test('une peinture IMAGE nomme son scaleMode sur la variante et le seul renvoi qui le change', async () => {
  const doc = dessinerLaboratoire('contours');
  for (const id of ['cellule-0', 'cellule-1']) poserUnCalque(doc, id, { id: `image-${id}`, name: 'Image', type: 'RECTANGLE', props: { fills: [{ type: 'IMAGE', scaleMode: 'FILL' }] } });
  const poses = doc.noeuds.filter(n => n.main === 'cellule-0');
  for (const n of poses) echanger(doc, n.id, 'cellule-0');
  calqueDe(doc, 'image-cellule-1').props.fills[0].scaleMode = 'TILE';
  calqueDe(doc, idDeCopie(poses[0].id, 'image-cellule-0')).props.fills[0].scaleMode = 'TILE';
  const { contrat } = await analyserLeDessin(doc);
  const pertes = contrat.meta.diagnostics.filter((d: any) => d.figma?.property === 'fills.IMAGE.scaleMode');
  assert.deepEqual(pertes.map((d: any) => d.contractPath).sort(), ['pieces.Cellule.variants[1]', 'variants[0].pieces[0]']);
  assert.ok(pertes.every((d: any) => d.message.includes('IMAGE') && d.message.includes('scaleMode')));
});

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
    for (const propriete of Object.keys(props).filter(cle => !['layoutMode', 'gridItemsPositioning', 'textDecorationStyle', 'characters', 'segments'].includes(cle))) assert.ok(noms.includes(propriete), propriete);
    assert.ok(!noms.includes('gridItemsPositioning'));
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

test('un miroir hérité de la pièce que la mise en page déplace dans l’occurrence ne redit pas sa perte ; un miroir ajouté la dit', async () => {
  const pertes = async (maitre: number[][], copie: number[][]) => {
    const doc = dessinerLaboratoire('imbrique');
    calqueDe(doc, 'cadre-0').props.relativeTransform = maitre;
    calqueDe(doc, idDeCopie('pose', 'cadre-0')).props.relativeTransform = copie;
    const { contrat } = await analyserLeDessin(doc);
    return (contrat.meta.diagnostics ?? []).filter((d: any) => d.figma?.property === 'relativeTransform').map((d: any) => d.contractPath);
  };
  const miroir = (x: number) => [[-1, 0, x], [0, 1, 0]];
  const memePosition = await pertes(miroir(20), miroir(20));
  assert.equal(memePosition.length, 1);
  assert.deepEqual(await pertes(miroir(20), miroir(32)), memePosition);
  assert.equal((await pertes([[1, 0, 0], [0, 1, 0]], miroir(20))).length, 1);
});

// Régression de l'audit contrat-proprietes-variants-024 : la valeur comparée à la variante citée ne lit que les peintures du panneau.
test('changer l’image d’une peinture d’opacité nulle ne change pas la valeur de fills.IMAGE comparée au maître', () => {
  const calque = (hashTransparent: string) => {
    const doc = dessinerLaboratoire('contours');
    poserUnCalque(doc, 'v', { id: 'peinture', name: 'Image', type: 'RECTANGLE', props: { fills: [
      { type: 'IMAGE', imageHash: 'visible', scaleMode: 'FILL', opacity: 1 },
      { type: 'IMAGE', imageHash: hashTransparent, scaleMode: 'FILL', opacity: 0 },
    ] } });
    return doubleDuDocument(doc).calque('peinture') as never;
  };
  const valeurImage = (noeud: never) => reglagesVisuelsNonPortes(noeud).find(({ propriete }) => propriete === 'fills.IMAGE')?.valeur;
  assert.ok(!unsupportedPropertyWarnings(calque('b')).some(({ propriete }) => propriete === 'fills.IMAGE.opacity'), 'le panneau écarte la peinture transparente');
  assert.deepEqual(valeurImage(calque('b')), ['visible']);
  assert.deepEqual(valeurImage(calque('c')), ['visible']);
});

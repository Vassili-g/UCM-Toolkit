import { fieldLabel } from '../../plugin-socle/src/composant/contract/nodeBindings';
/** Les données 3D, Motion et de prototype omises du contrat publié, sur des dessins inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Contract } from '@ucm-kit/core/format';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, echanger, idDeCopie, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { copie } from '../../plugin-socle/tests/generateur/modele';
import { TABLE } from '../../plugin-socle/tests/couvertureFigma.table';
import * as couverture from '../../plugin-socle/tests/couvertureFigma.table';
import { assemblerEnVerifiant } from './aides/documentDuBanc';

const LIAISON = { baseValue: 0, timelineDuration: 1, tracks: [{ id: 'piste-inventee', keyframeOperation: 'SET', keyframes: [] }] };
const PISTE = { id: 'liaison-inventee', baseValue: 0, keyframes: [{ id: 'cle-inventee', time: 1, value: 10, easing: { type: 'LINEAR' } }] };
const DONNEES: Record<string, unknown> = {
  transform3d: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 20], [0, 0, 0, 1]],
  scene3d: { perspective: 800 },
  animations: { TRANSLATION_X: LIAISON },
  manualKeyframeTracks: { TRANSLATION_X: PISTE },
  timelines: [{ id: 'temps-invente', duration: 1 }],
  reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }],
  numberOfFixedChildren: 1,
  overflowDirection: 'VERTICAL',
};
const pertesDe = (contrat: Contract, propriete: string) => (contrat.meta.diagnostics ?? []).filter((d) => d.figma?.property === propriete);

/** Figma rend une timeline sur tout nœud ; elle ne perd rien sans piste, donc un cas `timelines` y ajoute une piste manuelle. */
function dessiner(props: Record<string, unknown>, variantes = ['cellule-0', 'cellule-1'], type = 'FRAME') {
  if (props.timelines && !props.animations && !props.manualKeyframeTracks) props = { ...props, manualKeyframeTracks: { TRANSLATION_X: PISTE } };
  const doc = dessinerLaboratoire('contours');
  for (const variante of variantes) poserUnCalque(doc, variante, { id: `anime-${variante}`, name: 'Anime', type, props: copie(props) });
  return doc;
}

for (const [propriete, valeur] of Object.entries(DONNEES)) {
  test(`${propriete} reçoit sa perte sans donnée brute dans le contrat`, async () => {
    const { contrat15 } = await assemblerEnVerifiant(dessiner({ [propriete]: valeur }), propriete);
    const pertes = pertesDe(contrat15, propriete);
    assert.equal(pertes.length, 1);
    assert.equal(pertes[0].code, 'UCM_PORTABLE_PROJECTION_WARNING');
    assert.equal(pertes[0].contractPath, 'pieces.Cellule.variants');
    assert.deepEqual(pertes[0].slotPath, ['anime']);
    assert.match(pertes[0].message, /Dans 2 variantes\.$/);
    assert.ok(pertes[0].message.startsWith(`${fieldLabel(propriete)} n’est pas transmis au chemin du layer ["anime"]`));
    assert.equal(contrat15.meta.coverage.portable, 'partial');
    assert.ok(!JSON.stringify(contrat15).includes(`"${propriete}":`), 'aucune donnée brute');
  });
}

test('une timeline sans piste, forme par défaut de Figma, ne perd rien', async () => {
  const timelines = [{ id: 'temps-invente', duration: 2 }];
  const doc = dessinerLaboratoire('contours');
  for (const variante of ['cellule-0', 'cellule-1']) poserUnCalque(doc, variante, { id: `anime-${variante}`, name: 'Anime', type: 'FRAME', props: copie({ timelines }) });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'timeline par défaut');
  for (const propriete of Object.keys(DONNEES)) assert.deepEqual(pertesDe(contrat15, propriete), [], propriete);
});

test('les pistes sous fills, strokes et effects reçoivent leur perte', async () => {
  for (const propriete of ['animations', 'manualKeyframeTracks']) {
    for (const collection of ['fills', 'strokes', 'effects']) {
      const liaison = propriete === 'animations' ? LIAISON : PISTE;
      const valeur = { [collection]: { 0: collection === 'effects' ? { radius: liaison } : { properties: { vitesse: liaison } } } };
      const { contrat15 } = await assemblerEnVerifiant(dessiner({ [propriete]: valeur }), `${propriete} ${collection}`);
      assert.equal(pertesDe(contrat15, propriete).length, 1);
    }
  }
});

test('les valeurs absentes et vides n’avertissent pas', async () => {
  const props = { transform3d: {}, scene3d: null, animations: { fills: {}, strokes: { 0: { properties: {} } }, effects: { 0: {} } }, manualKeyframeTracks: {}, timelines: [], reactions: [], numberOfFixedChildren: 0, overflowDirection: 'NONE' };
  const parDefautDeFigma = { transform3d: { type: 'NONE' }, timelines: [{ id: 'temps-invente', duration: 2 }], animations: {}, manualKeyframeTracks: {} };
  for (const reglages of [{}, props, parDefautDeFigma]) {
    const { contrat15 } = await assemblerEnVerifiant(dessiner(reglages), 'données neutres');
    for (const propriete of Object.keys(DONNEES)) assert.deepEqual(pertesDe(contrat15, propriete), []);
  }
});

/** Une interaction qui exécute les actions données, sur le calque `anime` des deux variantes du jeu `cellule`. */
const interaction = (...actions: unknown[]) => [{ trigger: { type: 'ON_CLICK' }, actions }];
const versUneVariante = (destinationId: string) => ({ type: 'NODE', navigation: 'CHANGE_TO', destinationId, transition: null });

test('une interaction qui change seulement de variante dans le même jeu ne perd rien', async () => {
  for (const reactions of [interaction(versUneVariante('cellule-1')), interaction(versUneVariante('cellule-0'), versUneVariante('cellule-1')),
    [...interaction(versUneVariante('cellule-1')), ...interaction(versUneVariante('cellule-0'))]]) {
    const { contrat15 } = await assemblerEnVerifiant(dessiner({ reactions }), 'interaction entre variantes');
    assert.deepEqual(pertesDe(contrat15, 'reactions'), []);
  }
});

test('une interaction qui sort du jeu de variantes garde sa perte', async () => {
  const autres: Array<[string, unknown[]]> = [
    ['une autre frame', interaction({ type: 'NODE', navigation: 'NAVIGATE', destinationId: 'cellule-1' })],
    ['une variante d’un autre jeu', interaction(versUneVariante('v'))],
    ['un cadre d’une autre page', interaction(versUneVariante('cadre-ailleurs'))],
    ['une destination sans identifiant', interaction(versUneVariante(null as unknown as string))],
    ['un lien', interaction({ type: 'URL', url: 'https://exemple.test' })],
    ['un retour', interaction({ type: 'BACK' })],
    ['une liste mixte', [...interaction(versUneVariante('cellule-1')), ...interaction({ type: 'URL', url: 'https://exemple.test' })]],
    ['des actions mixtes', interaction(versUneVariante('cellule-1'), { type: 'CLOSE' })],
    ['aucune action', interaction()],
  ];
  for (const [cas, reactions] of autres) {
    const doc = dessiner({ reactions });
    poserUnCalque(doc, 'cellule-0', { id: 'cadre-ailleurs', name: 'Ailleurs', type: 'FRAME', props: {} });
    poserUnCalque(doc, 'cellule-0', { id: 'v', name: 'V', type: 'FRAME', props: {} });
    const { contrat15 } = await assemblerEnVerifiant(doc, cas);
    assert.equal(pertesDe(contrat15, 'reactions').length, 1, cas);
  }
});

test('une interaction vers une destination disparue du fichier ne perd rien', async () => {
  for (const reactions of [interaction(versUneVariante('3:231')), interaction(versUneVariante('3:231'), versUneVariante('cellule-1'))]) {
    const { contrat15 } = await assemblerEnVerifiant(dessiner({ reactions }), 'destination disparue');
    assert.deepEqual(pertesDe(contrat15, 'reactions'), []);
  }
});

test('une destination disparue mêlée à un cadre existant, ou une recherche refusée, garde la perte', async () => {
  const mixte = dessiner({ reactions: interaction(versUneVariante('3:231'), versUneVariante('cadre-ailleurs')) });
  poserUnCalque(mixte, 'cellule-0', { id: 'cadre-ailleurs', name: 'Ailleurs', type: 'FRAME', props: {} });
  assert.equal(pertesDe((await assemblerEnVerifiant(mixte, 'mélange')).contrat15, 'reactions').length, 1);
  const refusee = dessiner({ reactions: interaction(versUneVariante('3:231')) });
  refusee.refus = { recherches: ['3:231'] };
  assert.equal(pertesDe((await assemblerEnVerifiant(refusee, 'recherche refusée')).contrat15, 'reactions').length, 1);
});

test('une interaction de variante sous une instance garde sa perte', async () => {
  const doc = dessinerLaboratoire('contours');
  calqueDe(doc, 'pose-seconde').props.reactions = copie(interaction(versUneVariante('cellule-0')));
  const { contrat15 } = await assemblerEnVerifiant(doc, 'interaction de l’instance');
  assert.equal(pertesDe(contrat15, 'reactions').length, 1);
});

test('une transformation 3D identité ne perd rien', async () => {
  const identite = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (const transform3d of [identite, identite.slice(0, 3)]) {
    const { contrat15 } = await assemblerEnVerifiant(dessiner({ transform3d }), 'identité 3D');
    assert.deepEqual(pertesDe(contrat15, 'transform3d'), []);
  }
});

test('une lecture refusée produit sa perte nommée sans arrêter la publication', async () => {
  for (const propriete of Object.keys(DONNEES)) {
    const doc = dessiner({ [propriete]: DONNEES[propriete] }, ['cellule-0']);
    doc.refus = { lectures: [{ noeud: 'anime-cellule-0', champ: propriete }] };
    const { contrat15 } = await assemblerEnVerifiant(doc, `lecture refusée ${propriete}`);
    const pertes = pertesDe(contrat15, propriete);
    assert.equal(pertes.length, 1, propriete);
    assert.equal(pertes[0].contractPath, 'pieces.Cellule.variants[0]');
    assert.match(pertes[0].message, /illisible/);
    assert.equal(contrat15.meta.coverage.portable, 'partial');
  }
});

test('une variante non posée garde sa perte', async () => {
  const doc = dessiner({ timelines: DONNEES.timelines }, ['cellule-1']);
  echanger(doc, 'pose-seconde', 'cellule-0');
  const { contrat15 } = await assemblerEnVerifiant(doc, 'variante non posée');
  const pertes = pertesDe(contrat15, 'timelines');
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].contractPath, 'pieces.Cellule.variants[1]');
});

test('deux propriétés communes gardent deux classes de pertes', async () => {
  const { contrat15 } = await assemblerEnVerifiant(dessiner({ animations: DONNEES.animations, timelines: DONNEES.timelines }), 'deux données');
  for (const propriete of ['animations', 'timelines']) {
    const pertes = pertesDe(contrat15, propriete);
    assert.equal(pertes.length, 1);
    assert.equal(pertes[0].contractPath, 'pieces.Cellule.variants');
    assert.match(pertes[0].message, /Dans 2 variantes\.$/);
  }
});

test('une instance inchangée n’a pas sa perte, une donnée ajoutée ou changée vise son seul renvoi', async () => {
  for (const [propriete, valeur] of Object.entries(DONNEES)) {
    for (const changement of ['egal', 'ajout', 'changement']) {
      const doc = dessiner(changement === 'ajout' ? {} : { [propriete]: valeur });
      echanger(doc, 'pose', 'cellule-0');
      echanger(doc, 'pose-seconde', 'cellule-1');
      if (changement !== 'egal') {
        const autre = propriete === 'numberOfFixedChildren' ? 2 : propriete === 'overflowDirection' ? 'BOTH'
          : propriete === 'transform3d' ? [[1, 0, 0, 2], [0, 1, 0, 0], [0, 0, 1, 0]]
          : propriete === 'scene3d' ? { perspective: 400 }
          : propriete === 'animations' ? { TRANSLATION_Y: LIAISON }
          : propriete === 'manualKeyframeTracks' ? { TRANSLATION_Y: PISTE }
          : propriete === 'timelines' ? [{ id: 'autre-temps', duration: 2 }]
          : [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'CLOSE' }] }];
        const calque = calqueDe(doc, idDeCopie('pose-seconde', 'anime-cellule-1'));
        calque.props[propriete] = copie(autre);
        if (propriete === 'timelines' && changement === 'ajout') calque.props.manualKeyframeTracks = copie({ TRANSLATION_X: PISTE });
      }
      const { contrat15 } = await assemblerEnVerifiant(doc, `instance ${propriete} ${changement}`);
      const pertes = pertesDe(contrat15, propriete).filter((d) => /^variants\[\d+\]\.pieces\[\d+\]$/.test(d.contractPath ?? ''));
      assert.equal(pertes.length, changement === 'egal' ? 0 : 1, `${propriete} ${changement}`);
      if (changement !== 'egal') {
        assert.equal(pertes[0].contractPath, 'variants[0].pieces[1]');
        assert.match(pertes[0].message, /\["anime"\]/);
      }
    }
  }
});

test('une donnée ajoutée à la racine d’une instance vise son renvoi', async () => {
  const doc = dessinerLaboratoire('contours');
  calqueDe(doc, 'pose-seconde').props.timelines = copie(DONNEES.timelines);
  calqueDe(doc, 'pose-seconde').props.manualKeyframeTracks = copie({ TRANSLATION_X: PISTE });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'temps de l’instance');
  const pertes = pertesDe(contrat15, 'timelines');
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].contractPath, 'variants[0].pieces[1]');
});

test('un TRANSFORM_GROUP peut perdre répétition et profondeur', async () => {
  const doc = dessiner({ transformModifiers: [{ type: 'REPEAT', repeatType: 'LINEAR', count: 3 }], transform3d: DONNEES.transform3d }, undefined, 'TRANSFORM_GROUP');
  const { contrat15 } = await assemblerEnVerifiant(doc, 'groupe en profondeur');
  for (const propriete of ['transformModifiers', 'transform3d']) assert.equal(pertesDe(contrat15, propriete).length, 1);
});

test('les champs d’overlay et les styles Motion sont neutres', async () => {
  const props = { overlayPositionType: 'CENTER', overlayBackground: { type: 'SOLID_COLOR', color: { r: 0, g: 0, b: 0, a: 1 } }, overlayBackgroundInteraction: 'CLOSE_ON_CLICK_OUTSIDE', animationStyles: [{ id: 'style-invente', name: 'Entrée', props: { duree: 1 } }] };
  const { contrat15 } = await assemblerEnVerifiant(dessiner(props), 'réglages sans rendu statique');
  for (const propriete of Object.keys(props)) assert.deepEqual(pertesDe(contrat15, propriete), []);
});

test('la couverture du prototype suit la table et explicite la 3D hors typages', () => {
  const classees = TABLE.filter((e) => e.classe === 'prototype' && e.ligne === 'prototype-et-3d').flatMap((e) => e.proprietes === '*' ? [] : [...e.proprietes]);
  assert.deepEqual([...new Set(classees)].sort(), Object.keys(DONNEES).filter((p) => !['transform3d', 'scene3d'].includes(p)).sort());
  assert.ok('PROPRIETES_HORS_TYPAGES' in couverture);
  assert.deepEqual(couverture.PROPRIETES_HORS_TYPAGES, {
    transform3d: { classe: 'perte', ligne: 'prototype-et-3d', raison: 'absent des typages installés ; lecture à prouver dans Figma' },
    scene3d: { classe: 'perte', ligne: 'prototype-et-3d', raison: 'absent des typages installés ; lecture à prouver dans Figma' },
  });
});

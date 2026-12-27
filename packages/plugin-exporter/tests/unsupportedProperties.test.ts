/**
 * Non-régression des propriétés Figma que le schéma ne sait pas écrire.
 *
 * Deux invariants s'y jouent, et le second est le plus fragile :
 *
 * 1. une propriété à effet visuel que le contrat ne porte pas est dite ;
 * 2. une propriété au défaut de Figma ne dit rien. Le corps de la pull request
 *    est la seule page que le designer lit ; un rapport qui crie sur chaque
 *    frame correcte cesse d'être lu, et ne protège alors plus rien.
 *
 * Les tests « ne dit rien » ci-dessous valent donc autant que les autres :
 * chacun fige un faux positif qui aurait rendu le rapport illisible.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { rotationDegrees } from 'ucm-plugin-socle/src/composant/contract/flexLayout';
import { unsupportedPropertyWarnings } from 'ucm-plugin-socle/src/composant/contract/unsupportedProperties';
import { phraseDe } from 'ucm-plugin-socle/src/composant/contract/localisation';

/**
 * La phrase compacte de chaque point, dérivée de ses trois parties.
 *
 * Ces tests portent sur ce qui est dit au designer, pas sur la mise en page de
 * la carte : ils lisent donc la phrase, seule forme dont la composition soit
 * garantie par `phraseDe`.
 */
const avertissementsDe = (node: SceneNode): string[] =>
  unsupportedPropertyWarnings(node).map(phraseDe);

/** Une frame aux valeurs par défaut de Figma, telle qu'un designer la crée. */
const frameParDefaut = (extra: Record<string, unknown> = {}) => ({
  type: 'FRAME',
  name: 'Container',
  // `clipsContent` est activé par défaut sur toute frame Figma, `isMask` et
  // `rotation` sont les valeurs neutres d'un calque ordinaire : aucun des trois
  // ne doit produire le moindre message.
  clipsContent: true,
  isMask: false,
  rotation: 0,
  opacity: 1,
  blendMode: 'PASS_THROUGH',
  fills: [{ type: 'SOLID', visible: true }],
  strokes: [],
  effects: [],
  dashPattern: [],
  ...extra,
}) as unknown as SceneNode;

test('les données 3D et temporelles absentes, nulles et vides n’avertissent pas', () => {
  const vides: Record<string, unknown[]> = {
    transform3d: [{}, [], { type: 'NONE' }], scene3d: [{}],
    animations: [{}, { fills: {}, strokes: { 0: { properties: {} } }, effects: { 0: { properties: {} } } }],
    manualKeyframeTracks: [{}, { fills: {}, strokes: {}, effects: { 0: {} } }],
    timelines: [[], [{ id: '1:1', duration: 2 }]], reactions: [[]], numberOfFixedChildren: [0], overflowDirection: ['NONE'],
  };
  assert.deepEqual(avertissementsDe(frameParDefaut()), []);
  for (const [propriete, valeurs] of Object.entries(vides)) {
    for (const valeur of [undefined, null, ...valeurs]) assert.deepEqual(avertissementsDe(frameParDefaut({ [propriete]: valeur })), [], propriete);
  }
});

test('les trois réglages par défaut de Figma, ensemble, n’avertissent pas', () => {
  const node = frameParDefaut({
    strokes: [{ type: 'SOLID', visible: true }],
    transform3d: { type: 'NONE' }, timelines: [{ id: '1:1', duration: 2 }], animations: {}, manualKeyframeTracks: {},
    variableWidthStrokeProperties: { widthProfile: 'UNIFORM', variableWidthPoints: [] },
  });
  assert.deepEqual(avertissementsDe(node), []);
});

test('une interaction entre variantes du jeu est neutre sur la variante et sur un layer profond, perdue sous une instance', () => {
  const vers = (destinationId: string) => [{ trigger: { type: 'ON_HOVER' }, actions: [{ type: 'NODE', navigation: 'CHANGE_TO', destinationId }] }];
  const jeu: Record<string, unknown> = { type: 'COMPONENT_SET', id: 'jeu', children: [] };
  const variante = { type: 'COMPONENT', id: 'v-0', parent: jeu, reactions: vers('v-1') } as Record<string, unknown>;
  const autre = { type: 'COMPONENT', id: 'v-1', parent: jeu };
  jeu.children = [variante, autre];
  const cadre = { type: 'FRAME', id: 'cadre', parent: variante, reactions: vers('v-1') } as Record<string, unknown>;
  const profond = { type: 'FRAME', id: 'profond', parent: cadre, reactions: vers('v-0') } as Record<string, unknown>;
  assert.deepEqual(avertissementsDe(variante as unknown as SceneNode), []);
  assert.deepEqual(avertissementsDe(profond as unknown as SceneNode), []);
  profond.reactions = vers('ailleurs');
  assert.equal(avertissementsDe(profond as unknown as SceneNode).length, 1);
  const instance = { type: 'INSTANCE', id: 'inst', parent: variante, reactions: vers('v-1') };
  const sous = { type: 'FRAME', id: 'sous', parent: instance, reactions: vers('v-1') };
  assert.equal(avertissementsDe(instance as unknown as SceneNode).length, 1);
  assert.equal(avertissementsDe(sous as unknown as SceneNode).length, 1);
  const seul = { type: 'COMPONENT', id: 'seul', parent: { type: 'PAGE' }, reactions: vers('seul') };
  assert.equal(avertissementsDe(seul as unknown as SceneNode).length, 1);
});

test('une donnée 3D ou temporelle illisible ne devient pas une valeur neutre', () => {
  for (const propriete of ['transform3d', 'scene3d', 'animations', 'manualKeyframeTracks', 'timelines', 'reactions', 'numberOfFixedChildren', 'overflowDirection']) {
    const node = frameParDefaut();
    Object.defineProperty(node, propriete, { get() { throw new Error(`lecture refusée ${propriete}`); } });
    const points = unsupportedPropertyWarnings(node);
    assert.equal(points.length, 1, propriete);
    assert.equal(points[0].propriete, propriete);
    assert.match(phraseDe(points[0]), /illisible/);
  }
});

/** Un calque texte aux valeurs par défaut, dimensionné en Hug sur les deux axes. */
const texteParDefaut = (extra: Record<string, unknown> = {}) => ({
  type: 'TEXT',
  name: 'Suivant',
  opacity: 1,
  blendMode: 'PASS_THROUGH',
  fills: [{ type: 'SOLID', visible: true }],
  strokes: [],
  effects: [],
  dashPattern: [],
  layoutSizingHorizontal: 'HUG',
  layoutSizingVertical: 'HUG',
  textAlignHorizontal: 'LEFT',
  textAlignVertical: 'TOP',
  textCase: 'ORIGINAL',
  textDecoration: 'NONE',
  textTruncation: 'DISABLED',
  maxLines: null,
  listSpacing: 0,
  hangingList: false,
  hangingPunctuation: false,
  ...extra,
}) as unknown as SceneNode;

test('un layer aux valeurs par défaut de Figma ne produit aucun avertissement', () => {
  assert.deepEqual(avertissementsDe(frameParDefaut()), []);
  assert.deepEqual(avertissementsDe(texteParDefaut()), []);
});

test('layoutGrids absent, undefined ou vide ne produit aucune perte', () => {
  for (const props of [{}, { layoutGrids: undefined }, { layoutGrids: [] }]) {
    const parent = frameParDefaut({ layoutMode: 'NONE', ...props });
    const enfant = frameParDefaut({ parent, constraints: { horizontal: 'STRETCH', vertical: 'STRETCH' } });
    assert.deepEqual(unsupportedPropertyWarnings(enfant).filter((p) => p.propriete === 'layoutGrids'), []);
  }
});

test('« clip content » n’est pas une anomalie : c’est le défaut de Figma', () => {
  const suspect = frameParDefaut({ clipsContent: true });
  assert.deepEqual(avertissementsDe(suspect), []);
});

test('une rotation n’est plus une propriété manquante : le contrat l’écrit', () => {
  // Ce relevé dit ce que le schéma ne sait pas porter. La rotation en est
  // sortie le jour où `ChildStructure.rotation` l'a portée : la réclamer encore
  // enverrait le designer redresser un layer que le développeur rend incliné.
  assert.deepEqual(avertissementsDe(frameParDefaut({ rotation: -90 })), []);
  assert.deepEqual(avertissementsDe(frameParDefaut({ rotation: 3e-13 })), []);
});

test('rotationDegrees traduit dans la convention de CSS, et tait le bruit de Figma', () => {
  // Figma compte les degrés à l'envers de CSS : une valeur recopiée telle
  // quelle ferait tourner chaque layer dans le mauvais sens.
  assert.equal(rotationDegrees(frameParDefaut({ rotation: -90 })), '90deg');
  assert.equal(rotationDegrees(frameParDefaut({ rotation: 45 })), '-45deg');
  assert.equal(rotationDegrees(frameParDefaut({ rotation: 12.3456 })), '-12.35deg');

  // Une transformation successive laisse dans Figma un résidu que personne ne
  // voit et que personne ne peut remettre à zéro : le publier ferait bouger
  // l'artefact d'un export à l'autre sans qu'aucun design ait changé.
  assert.equal(rotationDegrees(frameParDefaut({ rotation: 3e-13 })), null);
  assert.equal(rotationDegrees(frameParDefaut({ rotation: -1e-9 })), null);
  assert.equal(rotationDegrees(frameParDefaut({})), null);
});

test('un mask est signalé : le contrat ne perd pas sa surface, il l’invente', () => {
  // Les autres propriétés de ce relevé manquent au rendu. Celle-ci fait pire :
  // la couleur du mask entre bien dans `variants[].tokens`, et le développeur la
  // peindrait par-dessus le contenu qu'elle était censée découper.
  const masque = frameParDefaut({ isMask: true });
  const avertissements = avertissementsDe(masque);
  assert.equal(avertissements.length, 1);
  assert.ok(avertissements[0].includes('Layer « Container », mask'));
  assert.ok(avertissements[0].includes('par-dessus les layers qu’il découpe'));
});

test('une ombre ne relève pas de ce relevé : les styles d’effets la publient', () => {
  // `effectStyles.ts` publie l'effet d'un style et avertit de celui qu'il ne
  // sait pas écrire.
  const avecOmbre = frameParDefaut({
    effects: [{ type: 'DROP_SHADOW', visible: true }],
  });
  assert.deepEqual(avertissementsDe(avecOmbre), []);
});

test('une opacité partielle ne relève pas de ce relevé : le contrat la publie', () => {
  // `opacity` a son champ depuis la 14.0 ; `nodeBindings.resolveOpacity` en
  // réclame la variable.
  assert.deepEqual(avertissementsDe(frameParDefaut({ opacity: 0.4 })), []);
});

test('un dégradé est signalé : le relevé des couleurs ne le voit pas', () => {
  // `boundVariables.fills` ne porte rien pour une peinture non unie : la
  // surface disparaîtrait du contrat sans que le relevé s'en aperçoive.
  const degrade = frameParDefaut({
    fills: [{ type: 'GRADIENT_LINEAR', visible: true }],
  });
  const avertissements = avertissementsDe(degrade);
  assert.equal(avertissements.length, 1);
  assert.ok(avertissements[0].includes(', fill'));
  assert.ok(avertissements[0].includes('dégradé'));

  // Un stroke non uni suit exactement la même règle, sur son propre champ.
  const strokeImage = frameParDefaut({ strokes: [{ type: 'IMAGE', visible: true }] });
  assert.ok(avertissementsDe(strokeImage)[0].includes(', stroke'));
});

test('des fills « mixed » sont signalés : le contrat n’en décrit qu’un jeu par layer', () => {
  const melange = frameParDefaut({ fills: Symbol('figma.mixed') });
  const avertissements = avertissementsDe(melange);
  assert.equal(avertissements.length, 1);
  assert.ok(avertissements[0].includes(', fill'));
});

test('un blend mode et un pointillé sont signalés, leurs valeurs neutres non', () => {
  assert.equal(avertissementsDe(frameParDefaut({ blendMode: 'MULTIPLY' })).length, 1);
  assert.deepEqual(avertissementsDe(frameParDefaut({ blendMode: 'NORMAL' })), []);
  assert.equal(avertissementsDe(frameParDefaut({ dashPattern: [4, 4], strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }], strokeWeight: 1 })).length, 1);
});

test('textAlignHorizontal, textAlignVertical, textCase, textDecoration et textTruncation n’avertissent pas : le contrat les écrit', () => {
  // `textStyles.*.literals` et l'usage du style les publient. Un avertissement
  // demanderait au designer de retirer un réglage que le développeur reçoit.
  for (const reglage of [
    { textAlignHorizontal: 'CENTER', layoutSizingHorizontal: 'FILL' },
    { textAlignVertical: 'BOTTOM', layoutSizingVertical: 'FILL' },
    { textCase: 'UPPER' },
    { textDecoration: 'UNDERLINE' },
    { textTruncation: 'ENDING', maxLines: 2 },
  ]) {
    assert.deepEqual(avertissementsDe(texteParDefaut(reglage)), [], JSON.stringify(reglage));
  }
});

test('listSpacing, hangingList et hangingPunctuation avertissent hors de leur valeur par défaut', () => {
  // L'espacement et le retrait des listes n'ont d'effet que sur un texte qui contient une liste.
  const liste = { getStyledTextSegments: () => [{ listOptions: { type: 'ORDERED' } }] };
  const avecListe = (reglage: Record<string, unknown>) => avertissementsDe(texteParDefaut({ ...liste, ...reglage })).filter((m) => !m.includes('numbered list'));
  assert.deepEqual(avertissementsDe(texteParDefaut({ listSpacing: 8, hangingList: true })), []);
  const espacement = avecListe({ listSpacing: 8 });
  assert.equal(espacement.length, 1);
  assert.ok(espacement[0].includes('list spacing'));
  // « mixed » avertit comme une valeur non nulle.
  assert.equal(
    avecListe({ listSpacing: Symbol('figma.mixed') }).length,
    1,
  );

  const puces = avecListe({ hangingList: true });
  assert.equal(puces.length, 1);
  assert.ok(puces[0].includes('hanging lists'));

  const ponctuation = avertissementsDe(texteParDefaut({ hangingPunctuation: true }));
  assert.equal(ponctuation.length, 1);
  assert.ok(ponctuation[0].includes('hanging punctuation'));
});

test('une liste à puces ou numérotée avertit, lue plage par plage', () => {
  const avecListes = (...types: string[]) => texteParDefaut({
    getStyledTextSegments: () => types.map((type) => ({ listOptions: { type } })),
  });
  assert.deepEqual(avertissementsDe(avecListes('NONE')), []);

  const puces = avertissementsDe(avecListes('NONE', 'UNORDERED'));
  assert.equal(puces.length, 1);
  assert.ok(puces[0].includes('bulleted list'));
  assert.equal(avertissementsDe(avecListes('ORDERED', 'UNORDERED')).length, 2);

  // Une lecture des plages qui lève ne fait pas échouer le relevé.
  const illisible = texteParDefaut({
    getStyledTextSegments: () => {
      throw new Error('police non chargée');
    },
  });
  assert.deepEqual(avertissementsDe(illisible), []);
});

test('un soulignement que CSS rend à l’identique n’avertit pas, un réglage différent avertit une fois', () => {
  const souligne = (extra: Record<string, unknown> = {}) => texteParDefaut({
    textDecoration: 'UNDERLINE',
    textDecorationStyle: 'SOLID',
    textDecorationOffset: { unit: 'AUTO' },
    textDecorationThickness: { unit: 'AUTO' },
    textDecorationColor: { value: 'AUTO' },
    textDecorationSkipInk: true,
    ...extra,
  });
  assert.deepEqual(avertissementsDe(souligne()), []);

  const reglages: Record<string, unknown>[] = [
    { textDecorationStyle: 'WAVY' },
    { textDecorationOffset: { unit: 'PIXELS', value: 2 } },
    { textDecorationThickness: { unit: 'PERCENT', value: 10 } },
    { textDecorationColor: { value: { type: 'SOLID', color: { r: 1, g: 0, b: 0 } } } },
    { textDecorationSkipInk: false },
    { textDecorationStyle: Symbol('figma.mixed') },
  ];
  reglages.forEach((reglage, rang) => {
    const avertissements = avertissementsDe(souligne(reglage));
    assert.equal(avertissements.length, 1, `réglage ${rang}`);
    assert.ok(avertissements[0].includes(', decoration'), `réglage ${rang}`);
  });

  // Plusieurs réglages différents donnent un seul message, le geste étant le même.
  assert.equal(
    avertissementsDe(souligne({ textDecorationStyle: 'DOTTED', textDecorationSkipInk: false })).length,
    1,
  );
});

test('openTypeFeatures avertit dès qu’un réglage diffère de ce que le navigateur applique seul', () => {
  assert.deepEqual(avertissementsDe(texteParDefaut({ openTypeFeatures: {} })), []);
  // Le crénage et les ligatures courantes sont actifs sans déclaration CSS.
  assert.deepEqual(
    avertissementsDe(texteParDefaut({ openTypeFeatures: { KERN: true, LIGA: true } })),
    [],
  );
  const reglages: unknown[] = [{ SS01: true }, { LIGA: false }, Symbol('figma.mixed')];
  reglages.forEach((openTypeFeatures, rang) => {
    const avertissements = avertissementsDe(texteParDefaut({ openTypeFeatures }));
    assert.equal(avertissements.length, 1, `réglage ${rang}`);
    assert.ok(avertissements[0].includes('OpenType features'), `réglage ${rang}`);
  });
});

test('deux propriétés du même layer donnent deux messages : deux gestes différents', () => {
  const cumul = frameParDefaut({
    blendMode: 'MULTIPLY',
    dashPattern: [4, 2],
    strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }],
    strokeWeight: 1,
  });
  const avertissements = avertissementsDe(cumul);
  assert.equal(avertissements.length, 2);
  assert.ok(avertissements.every((message) => message.startsWith('Layer « Container », ')));
});

test('un node qui n’expose aucune de ces propriétés ne fait pas échouer le relevé', () => {
  // Les nodes Figma n'ont pas tous les mêmes champs : un relevé qui les
  // supposerait présents ferait tomber l'export entier sur un calque exotique.
  assert.deepEqual(
    avertissementsDe({ type: 'SLICE', name: 'Repère' } as unknown as SceneNode),
    [],
  );
});

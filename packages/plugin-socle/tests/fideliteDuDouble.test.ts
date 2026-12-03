/**
 * Le double du banc rend la forme que Figma rend. Chaque attente vient des captures réelles de Button et de Groupe (lot 10.4h),
 * relues champ par champ contre le double sur 525 documents générés : seules des formes en sortent, aucun nom ni valeur du
 * fichier. Un écart de forme laisse le moteur prendre au banc un chemin que Figma ne lui ouvre jamais, et lui épargne celui qu'il ouvre.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { doubleDuDocument } from './generateur/double';
import { generer, tirerSpec } from './generateur/generateur';
import { construireStressTest } from './generateur/casStressTest';
import type { DocumentGenere, Noeud } from './generateur/types';

/** Un bouton à texte, icône et image, posé sous un wrapper de taille : chaque type de calque que le banc tire. */
function documentComplet(): DocumentGenere {
  const spec = tirerSpec(4242, 1);
  spec.anatomie = ['texte', 'icone', 'image'];
  spec.construction = ['direct'];
  return generer(4242, spec);
}

const premier = (doc: DocumentGenere, filtre: (n: Noeud) => boolean): Noeud => {
  const trouve = doc.noeuds.find(filtre);
  assert.ok(trouve, 'calque attendu dans le document');
  return trouve;
};

for (const [mode, largeur, hauteur] of [
  ['WIDTH_AND_HEIGHT', 'HUG', 'HUG'], ['HEIGHT', 'FILL', 'HUG'],
  ['NONE', 'FIXED', 'FIXED'], ['TRUNCATE', 'FIXED', 'FIXED'],
] as const) test(`textAutoResize ${mode} règle les deux menus de dimensionnement`, () => {
  const doc = documentComplet();
  const texte = premier(doc, n => n.type === 'TEXT');
  Object.assign(texte.props, { textAutoResize: mode, layoutSizingHorizontal: 'FILL', layoutSizingVertical: 'FILL' });
  const n = doubleDuDocument(doc).calque(texte.id);
  assert.equal(n.layoutSizingHorizontal, largeur);
  assert.equal(n.layoutSizingVertical, hauteur);
});

test('un texte sans style rend listSpacing et paragraphSpacing à 1, un texte stylé les rend à 0', () => {
  const doc = documentComplet();
  const [style, libre] = doc.noeuds.filter((n) => n.type === 'TEXT');
  for (const texte of [style, libre]) { delete texte.props.listSpacing; delete texte.props.paragraphSpacing; }
  delete libre.props.textStyleId;
  const double = doubleDuDocument(doc);
  assert.deepEqual([double.calque(style.id).listSpacing, double.calque(style.id).paragraphSpacing], [0, 0]);
  assert.deepEqual([double.calque(libre.id).listSpacing, double.calque(libre.id).paragraphSpacing], [1, 1]);
});

test('un tracé sans contrainte déclarée rend SCALE sur les deux axes', () => {
  const doc = documentComplet();
  const trace = premier(doc, (n) => n.type === 'VECTOR');
  delete trace.props.constraints;
  assert.deepEqual(doubleDuDocument(doc).calque(trace.id).constraints, { horizontal: 'SCALE', vertical: 'SCALE' });
});

test('un component set rend la bordure en tirets de Figma', () => {
  const doc = documentComplet();
  const jeu = premier(doc, (n) => n.type === 'COMPONENT_SET');
  delete jeu.props.dashPattern;
  assert.deepEqual(doubleDuDocument(doc).calque(jeu.id).dashPattern, [10, 5]);
});

test('chaque calque porte les champs que Figma rend toujours, à leur valeur de Figma quand le dessin ne les règle pas', () => {
  const doc = documentComplet();
  const double = doubleDuDocument(doc);
  const communs: Record<string, unknown> = {
    isMask: false, effectStyleId: '', dashPattern: [], rotation: 0, constraints: { horizontal: 'MIN', vertical: 'MIN' },
    layoutPositioning: 'AUTO', minWidth: null, maxWidth: null, minHeight: null, maxHeight: null,
  };
  const cadres: Record<string, unknown> = { layoutWrap: 'NO_WRAP', counterAxisSpacing: 0, layoutGrids: [] };
  const textes: Record<string, unknown> = {
    textAlignHorizontal: 'LEFT', textAlignVertical: 'TOP', textCase: 'ORIGINAL', textDecoration: 'NONE', textDecorationColor: null,
    textTruncation: 'DISABLED', textWrapStyle: 'AUTO', leadingTrim: 'NONE', hangingList: false, hangingPunctuation: false, listSpacing: 0, openTypeFeatures: {},
  };
  for (const type of ['COMPONENT', 'INSTANCE', 'TEXT', 'VECTOR', 'RECTANGLE']) {
    const n = premier(doc, (x) => x.type === type);
    const calque = double.calque(n.id);
    const attendus = { ...communs, ...(['COMPONENT', 'INSTANCE'].includes(type) ? cadres : {}), ...(type === 'TEXT' ? textes : {}), ...(type === 'VECTOR' ? { constraints: { horizontal: 'SCALE', vertical: 'SCALE' } } : {}) };
    for (const [champ, valeur] of Object.entries(attendus)) {
      if (champ in n.props) continue;
      assert.ok(champ in calque, `${type}.${champ} absent du double`);
      assert.deepEqual(calque[champ], valeur, `${type}.${champ}`);
    }
    assert.equal(typeof calque.strokeWeight, 'number', `${type}.strokeWeight`);
    assert.equal(typeof calque.strokeAlign, 'string', `${type}.strokeAlign`);
    assert.deepEqual(calque.relativeTransform, [[1, 0, n.props.x ?? 0], [0, 1, n.props.y ?? 0]], `${type}.relativeTransform`);
    assert.equal(calque.blendMode, 'PASS_THROUGH', `${type}.blendMode : Figma pose un calque en traversée`);
  }
});

test('un cadre rend ses quatre coins et ses quatre côtés de contour, et le champ global mixte quand ils diffèrent', () => {
  const doc = documentComplet();
  const variant = premier(doc, (x) => x.type === 'COMPONENT' && x.parent === 'jeu');
  variant.props.strokeTopWeight = 2;
  variant.props.strokeWeight = undefined;
  delete variant.props.strokeWeight;
  const double = doubleDuDocument(doc);
  const calque = double.calque(variant.id);
  for (const coin of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) assert.equal(calque[coin], variant.props.cornerRadius, coin);
  assert.equal(calque.strokeTopWeight, 2);
  assert.equal(calque.strokeLeftWeight, 1);
  assert.equal(calque.strokeWeight, double.figma.mixed, 'côtés différents : strokeWeight mixte');
});

test('une liaison du rayon ou de la largeur du contour se lit coin par coin et côté par côté, comme Figma la rapporte', () => {
  const doc = documentComplet();
  const variant = premier(doc, (x) => x.type === 'COMPONENT' && x.parent === 'jeu');
  const rayon = variant.props.boundVariables.cornerRadius;
  assert.ok(rayon, 'le variant généré lie son rayon');
  variant.props.boundVariables.strokeWeight = rayon;
  const liaisons = doubleDuDocument(doc).calque(variant.id).boundVariables;
  for (const coin of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) assert.deepEqual(liaisons[coin], rayon, coin);
  for (const cote of ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight']) assert.deepEqual(liaisons[cote], rayon, cote);
  assert.equal('cornerRadius' in liaisons, false, 'Figma ne rapporte jamais la clé cornerRadius');
  assert.equal('strokeWeight' in liaisons, false, 'Figma rapporte la largeur liée côté par côté sur un cadre');
});

test('un texte rend ses liaisons de typographie en listes', () => {
  const doc = documentComplet();
  const texte = premier(doc, (x) => x.type === 'TEXT' && !!x.props.boundVariables?.fontSize);
  const liaisons = doubleDuDocument(doc).calque(texte.id).boundVariables;
  for (const champ of ['fontFamily', 'fontSize', 'lineHeight', 'letterSpacing']) {
    assert.ok(Array.isArray(liaisons[champ]), `${champ} en liste`);
    assert.deepEqual(liaisons[champ], [texte.props.boundVariables[champ]]);
  }
});

test('un composant hors d’un jeu n’a pas de variantProperties, et un variant refuse componentPropertyDefinitions', () => {
  const doc = documentComplet();
  const double = doubleDuDocument(doc);
  const seul = premier(doc, (x) => x.type === 'COMPONENT' && x.parent === 'bibliotheque');
  assert.equal(double.calque(seul.id).variantProperties, null);
  assert.deepEqual(double.calque(seul.id).componentPropertyDefinitions, seul.props.componentPropertyDefinitions);
  const variant = premier(doc, (x) => x.type === 'COMPONENT' && x.parent === 'jeu');
  assert.throws(() => double.calque(variant.id).componentPropertyDefinitions, /component set or non-variant component/);
  assert.deepEqual(double.calque(variant.id).variantProperties, variant.props.variantProperties);
  const instance = premier(doc, (x) => x.type === 'INSTANCE' && x.main === seul.id);
  assert.equal(double.calque(instance.id).variantProperties, null, 'l’instance d’un composant hors d’un jeu');
});

test('une instance rend ses propriétés, ses instances exposées et son drapeau même vides', () => {
  const doc = documentComplet();
  const double = doubleDuDocument(doc);
  for (const n of doc.noeuds.filter((x) => x.type === 'INSTANCE')) {
    const calque = double.calque(n.id);
    if (!('componentProperties' in n.props)) assert.deepEqual(calque.componentProperties, {});
    if (!('exposedInstances' in n.props)) assert.deepEqual(calque.exposedInstances, []);
    if (!('isExposedInstance' in n.props)) assert.equal(calque.isExposedInstance, false);
  }
});

test('une peinture unie sans variable porte une liste de liaisons vide', () => {
  const doc = documentComplet();
  const variant = premier(doc, (x) => x.type === 'COMPONENT' && x.parent === 'jeu');
  variant.props.fills = [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 1, g: 1, b: 1 } }];
  assert.deepEqual(doubleDuDocument(doc).calque(variant.id).fills[0].boundVariables, {});
});

test('la construction StressTest d’un SLOT garde la forme de Figma', () => {
  const { document } = construireStressTest(17);
  const slot = premier(document, (x) => x.type === 'SLOT');
  const calque = doubleDuDocument(document).calque(slot.id);
  assert.equal(calque.isMask, false);
  assert.deepEqual(calque.constraints, { horizontal: 'MIN', vertical: 'MIN' });
});

test('un style de texte rend sa casse, sa décoration, ses paragraphes, son retour à la ligne et son rognage', async () => {
  const doc = documentComplet();
  const texte = premier(doc, (x) => x.type === 'TEXT' && typeof x.props.textStyleId === 'string');
  const style = await doubleDuDocument(doc).figma.getStyleByIdAsync(texte.props.textStyleId);
  for (const [champ, valeur] of Object.entries({ textCase: 'ORIGINAL', textDecoration: 'NONE', paragraphSpacing: 0, paragraphIndent: 0, textWrapStyle: 'AUTO', leadingTrim: 'NONE' })) {
    assert.equal(style[champ], valeur, champ);
  }
});

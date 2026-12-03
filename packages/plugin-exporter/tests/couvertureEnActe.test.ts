/** Les propriétés non portées sont exercées sur l'hôte, une occurrence et une variante non posée. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { vueExacteDuVariant } from '@ucm-kit/core/lecteurs';
import { calqueDe, echanger, idDeCopie, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { TABLE } from '../../plugin-socle/tests/couvertureFigma.table';
import { couvreLeLieu, type PertePrevue } from '../../plugin-socle/tests/generateur/pertes';
import { egaux, jetonDeVariable } from '../../plugin-socle/tests/generateur/rendu';
import { exporterLeDocument } from './aides/documentDuBanc';
import { renduLu } from '../../plugin-socle/tests/generateur/lecture';
import { renduAttendu } from '../../plugin-socle/tests/generateur/verite';
import { comparer } from '../../plugin-socle/tests/generateur/comparateur';

const DONNEES: Record<string, { type?: string; valeur: unknown; autres?: Record<string, unknown>; parent?: Record<string, unknown>; liaisons?: string[] }> = {
  isMask: { valeur: true }, maskType: { valeur: 'VECTOR', autres: { isMask: true } },
  clipsContent: { valeur: true, autres: { width: 4, height: 4 } }, blendMode: { valeur: 'MULTIPLY' }, itemReverseZIndex: { valeur: true }, strokesIncludedInLayout: { valeur: true, liaisons: ['strokeWeight'] },
  strokeCap: { type: 'VECTOR', valeur: 'ROUND' }, strokeJoin: { type: 'VECTOR', valeur: 'BEVEL' }, strokeMiterLimit: { type: 'VECTOR', valeur: 6 },
  dashPattern: { valeur: [3, 5] }, cornerSmoothing: { valeur: 0.4 },
  booleanOperation: { type: 'BOOLEAN_OPERATION', valeur: 'SUBTRACT' },
  vectorPaths: { type: 'VECTOR', valeur: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 10 Z' }] },
  vectorNetwork: { type: 'VECTOR', valeur: { vertices: [{ x: 0, y: 0 }, { x: 10, y: 10 }], segments: [{ start: 0, end: 1 }] } },
  handleMirroring: { type: 'VECTOR', valeur: 'ANGLE' }, pointCount: { type: 'POLYGON', valeur: 5 }, innerRadius: { type: 'STAR', valeur: 0.3 },
  arcData: { type: 'ELLIPSE', valeur: { startingAngle: 0, endingAngle: Math.PI, innerRadius: 0.5 } },
  openTypeFeatures: { type: 'TEXT', valeur: { LIGA: false } }, hyperlink: { type: 'TEXT', valeur: { type: 'URL', value: 'https://example.test/' } },
  listSpacing: { type: 'TEXT', valeur: 7, autres: { segments: [{ start: 0, end: 13, listOptions: { type: 'UNORDERED' } }] } },
  hangingPunctuation: { type: 'TEXT', valeur: true },
  hangingList: { type: 'TEXT', valeur: true, autres: { segments: [{ start: 0, end: 13, listOptions: { type: 'UNORDERED' } }] } },
  textDecorationStyle: { type: 'TEXT', valeur: 'WAVY', autres: { textDecoration: 'UNDERLINE' } },
  textDecorationOffset: { type: 'TEXT', valeur: { unit: 'PIXELS', value: 3 }, autres: { textDecoration: 'UNDERLINE' } },
  textDecorationThickness: { type: 'TEXT', valeur: { unit: 'PIXELS', value: 2 }, autres: { textDecoration: 'UNDERLINE' } },
  textDecorationColor: { type: 'TEXT', valeur: { type: 'SOLID', color: { r: 1, g: 0, b: 0 } }, autres: { textDecoration: 'UNDERLINE' } },
  textDecorationSkipInk: { type: 'TEXT', valeur: false, autres: { textDecoration: 'UNDERLINE' } },
  gridAutoTracks: { valeur: 'ROWS', autres: { layoutMode: 'GRID' } },
  counterAxisAlignContent: { valeur: 'SPACE_BETWEEN', autres: { layoutWrap: 'WRAP' } }, targetAspectRatio: { valeur: { x: 2, y: 1 } },
  rotation: { valeur: 23 }, primaryAxisAlignItems: { valeur: 'CENTER' }, counterAxisAlignItems: { valeur: 'CENTER' },
  width: { valeur: 31, liaisons: ['width', 'height'] }, height: { valeur: 31, liaisons: ['width', 'height'] },
  minWidth: { valeur: 31, liaisons: ['minWidth'] }, maxWidth: { valeur: 31, liaisons: ['maxWidth'] },
  minHeight: { valeur: 31, liaisons: ['minHeight'] }, maxHeight: { valeur: 31, liaisons: ['maxHeight'] },
  opacity: { valeur: 0.4, liaisons: ['opacity'] },
  layoutMode: { valeur: 'VERTICAL' }, layoutWrap: { valeur: 'WRAP' },
  layoutGrow: { valeur: 1, autres: { layoutSizingHorizontal: 'FILL' } }, layoutAlign: { valeur: 'CENTER' },
  layoutSizingHorizontal: { valeur: 'FILL' }, layoutSizingVertical: { valeur: 'FILL' },
  textAutoResize: { type: 'TEXT', valeur: 'NONE', liaisons: ['width', 'height'] },
  itemSpacing: { valeur: 31, liaisons: ['itemSpacing'] }, counterAxisSpacing: { valeur: 31, autres: { layoutWrap: 'WRAP' }, liaisons: ['counterAxisSpacing'] },
  paddingLeft: { valeur: 31, liaisons: ['paddingLeft', 'paddingRight'] }, paddingRight: { valeur: 31, liaisons: ['paddingLeft', 'paddingRight'] },
  paddingTop: { valeur: 31, liaisons: ['paddingTop', 'paddingBottom'] }, paddingBottom: { valeur: 31, liaisons: ['paddingTop', 'paddingBottom'] },
  cornerRadius: { valeur: 31, liaisons: ['cornerRadius'] },
  topLeftRadius: { valeur: 31, liaisons: ['topLeftRadius'] }, topRightRadius: { valeur: 31, liaisons: ['topRightRadius'] },
  bottomLeftRadius: { valeur: 31, liaisons: ['bottomLeftRadius'] }, bottomRightRadius: { valeur: 31, liaisons: ['bottomRightRadius'] },
  strokeWeight: { valeur: 31, liaisons: ['strokeWeight'] },
  strokeTopWeight: { valeur: 31, autres: { individualStrokeWeights: true }, liaisons: ['strokeTopWeight'] },
  strokeRightWeight: { valeur: 31, autres: { individualStrokeWeights: true }, liaisons: ['strokeRightWeight'] },
  strokeBottomWeight: { valeur: 31, autres: { individualStrokeWeights: true }, liaisons: ['strokeBottomWeight'] },
  strokeLeftWeight: { valeur: 31, autres: { individualStrokeWeights: true }, liaisons: ['strokeLeftWeight'] },
  strokeAlign: { valeur: 'OUTSIDE' },
  gridRowCount: { valeur: 3, autres: { layoutMode: 'GRID', gridColumnCount: 2 } },
  gridColumnCount: { valeur: 3, autres: { layoutMode: 'GRID', gridRowCount: 2 } },
  gridRowGap: { valeur: 31, autres: { layoutMode: 'GRID' }, liaisons: ['gridRowGap'] },
  gridColumnGap: { valeur: 31, autres: { layoutMode: 'GRID' }, liaisons: ['gridColumnGap'] },
  gridRowAnchorIndex: { valeur: 1, parent: { layoutMode: 'GRID', gridRowCount: 3, gridColumnCount: 3 } },
  gridColumnAnchorIndex: { valeur: 1, parent: { layoutMode: 'GRID', gridRowCount: 3, gridColumnCount: 3 } },
  gridRowSpan: { valeur: 2, parent: { layoutMode: 'GRID', gridRowCount: 3, gridColumnCount: 3 } },
  gridColumnSpan: { valeur: 2, parent: { layoutMode: 'GRID', gridRowCount: 3, gridColumnCount: 3 } },
  gridChildHorizontalAlign: { valeur: 'CENTER', parent: { layoutMode: 'GRID', gridRowCount: 3, gridColumnCount: 3 } },
  gridChildVerticalAlign: { valeur: 'CENTER', parent: { layoutMode: 'GRID', gridRowCount: 3, gridColumnCount: 3 } },
  layoutPositioning: { valeur: 'ABSOLUTE', autres: { x: 7, y: 9, width: 20, height: 20 } },
  x: { valeur: 7, autres: { layoutPositioning: 'ABSOLUTE', y: 9, width: 20, height: 20 } },
  y: { valeur: 9, autres: { layoutPositioning: 'ABSOLUTE', x: 7, width: 20, height: 20 } },
  relativeTransform: { valeur: [[-1, 0, 20], [0, 1, 0]] },
  constraints: { valeur: { horizontal: 'MAX', vertical: 'MIN' }, autres: { layoutPositioning: 'ABSOLUTE', x: 7, y: 9, width: 20, height: 20 }, parent: { width: 100, height: 100 } },
  primaryAxisSizingMode: { valeur: 'FIXED', autres: { layoutSizingHorizontal: 'FIXED' }, liaisons: ['width', 'height'] },
  counterAxisSizingMode: { valeur: 'FIXED', autres: { layoutSizingVertical: 'FIXED' }, liaisons: ['width', 'height'] },
  gridRowSizes: { valeur: [{ type: 'FIXED', value: 120 }], autres: { layoutMode: 'GRID', gridRowCount: 1 } },
  gridColumnSizes: { valeur: [{ type: 'FIXED', value: 120 }], autres: { layoutMode: 'GRID', gridColumnCount: 1 } },
  fontName: { type: 'TEXT', valeur: { family: 'Inter', style: 'Italic' } },
  fontSize: { type: 'TEXT', valeur: 31, liaisons: ['fontSize'] }, fontWeight: { type: 'TEXT', valeur: 600, liaisons: ['fontWeight'] },
  lineHeight: { type: 'TEXT', valeur: { unit: 'PIXELS', value: 31 }, liaisons: ['lineHeight'] },
  letterSpacing: { type: 'TEXT', valeur: { unit: 'PIXELS', value: 3 }, liaisons: ['letterSpacing'] },
  paragraphSpacing: { type: 'TEXT', valeur: 31, liaisons: ['paragraphSpacing'] }, paragraphIndent: { type: 'TEXT', valeur: 31, liaisons: ['paragraphIndent'] },
  textCase: { type: 'TEXT', valeur: 'UPPER' }, textWrapStyle: { type: 'TEXT', valeur: 'BALANCE' }, leadingTrim: { type: 'TEXT', valeur: 'CAP_HEIGHT' },
  textDecoration: { type: 'TEXT', valeur: 'UNDERLINE' }, textAlignHorizontal: { type: 'TEXT', valeur: 'RIGHT' }, textAlignVertical: { type: 'TEXT', valeur: 'BOTTOM' },
  textTruncation: { type: 'TEXT', valeur: 'ENDING', autres: { maxLines: 2 } }, maxLines: { type: 'TEXT', valeur: 2, autres: { textTruncation: 'ENDING' } },
  characters: { type: 'TEXT', valeur: 'Texte changé' }, textStyleId: { type: 'TEXT', valeur: 'style-epreuve' },
  variableWidthStrokeProperties: { type: 'VECTOR', valeur: { widthProfile: 'WEDGE', variableWidthPoints: [] } },
  complexStrokeProperties: { type: 'VECTOR', valeur: { type: 'DYNAMIC', frequency: 2, wiggle: 1, smoothen: 0.5 } satisfies DynamicStrokeProperties },
  visible: { valeur: false, autres: { componentPropertyReferences: { visible: 'EpreuveVisible#90:0' } } },
  horizontalPadding: { valeur: 31, autres: { paddingLeft: 31, paddingRight: 31 }, liaisons: ['paddingLeft', 'paddingRight'] },
  verticalPadding: { valeur: 31, autres: { paddingTop: 31, paddingBottom: 31 }, liaisons: ['paddingTop', 'paddingBottom'] },
  fills: { valeur: 'peinture' }, strokes: { valeur: 'peinture' }, backgrounds: { valeur: 'peinture' },
  fillStyleId: { valeur: 'style-peinture' }, strokeStyleId: { valeur: 'style-peinture' }, backgroundStyleId: { valeur: 'style-peinture' },
  effects: { valeur: 'effet' }, effectStyleId: { valeur: 'style-effet' },
};

for (const [propriete, valeur, autres, perdue] of [
  ['textAlignHorizontal', 'CENTER', {}, true], ['textAlignHorizontal', 'LEFT', {}, false],
  ['textAlignVertical', 'CENTER', {}, true], ['textAlignVertical', 'TOP', {}, false],
  ['maxLines', 2, { textTruncation: 'ENDING' }, true], ['maxLines', 2, { textTruncation: 'DISABLED' }, false],
] as const) test(`un texte sans style portable relève ${propriete}=${valeur} (${JSON.stringify(autres)})`, async () => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'v', { id: 'texte-sans-style-portable', type: 'TEXT', name: 'Texte sans style portable',
    props: { characters: 'Exemple', textStyleId: 'style-vide', [propriete]: valeur, ...autres } });
  doc.styles.push({ id: 'style-vide', name: 'Style vide', type: 'TEXT', props: { fontName: { family: 'Inter', style: 'Regular' }, fontSize: 14, fontWeight: 400 } });
  const { contrat } = await exporterLeDocument(doc);
  assert.equal((contrat.meta.diagnostics ?? []).some((d: any) => d.figma?.property === propriete), perdue);
  assert.ok(!Object.values<any>(contrat.textStyles ?? {}).some(s => s.figmaName === 'Style vide'));
});

test('une occurrence sans style portable nomme maxLines quand elle active une limite héritée inactive', async () => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'cellule-0', { id: 'texte-limite', type: 'TEXT', name: 'Texte limité', props: { characters: 'Exemple', textStyleId: 'style-vide', maxLines: 2, textTruncation: 'DISABLED' } });
  doc.styles.push({ id: 'style-vide', name: 'Style vide', type: 'TEXT', props: { fontName: { family: 'Inter', style: 'Regular' }, fontSize: 14 } });
  const poses = doc.noeuds.filter(n => n.main === 'cellule-0');
  for (const n of poses) echanger(doc, n.id, 'cellule-0');
  calqueDe(doc, idDeCopie(poses[0].id, 'texte-limite')).props.textTruncation = 'ENDING';
  const { contrat } = await exporterLeDocument(doc);
  const pertes = contrat.meta.diagnostics.filter((d: any) => d.contractPath === 'variants[0].pieces[0]').map((d: any) => d.figma?.property);
  assert.ok(pertes.includes('maxLines'));
  assert.ok(pertes.includes('textTruncation'));
});
const PORTABLES: Record<string, [string, unknown]> = {
  rotation: ['rotation', '-23deg'], primaryAxisAlignItems: ['justifyContent', 'center'], counterAxisAlignItems: ['alignItems', 'center'],
  width: ['size', 'jeton'], height: ['size', 'jeton'], opacity: ['opacity', 'jeton'],
  ...Object.fromEntries(['minWidth', 'maxWidth', 'minHeight', 'maxHeight'].map(cle => [cle, [`bounds.${cle}`, 'jeton']])),
  layoutMode: ['layout', 'flex-column'], layoutWrap: ['wrap', true], layoutGrow: ['flexGrow', 1], layoutAlign: ['alignSelf', 'center'],
  layoutSizingHorizontal: ['flexGrow', 1], layoutSizingVertical: ['alignSelf', 'stretch'],
  textAutoResize: ['size', 'jeton'],
  itemSpacing: ['gap', 'jeton'], counterAxisSpacing: ['rowGap', 'jeton'],
  paddingLeft: ['padding.x', 'jeton'], paddingRight: ['padding.x', 'jeton'], paddingTop: ['padding.y', 'jeton'], paddingBottom: ['padding.y', 'jeton'],
  cornerRadius: ['radius', 'jeton'],
  ...Object.fromEntries(['topLeft', 'topRight', 'bottomLeft', 'bottomRight'].map(cle => [`${cle}Radius`, [`radius.${cle}`, 'jeton']])),
  gridRowCount: ['rows', 3], gridColumnCount: ['columns', 3], gridRowGap: ['rowGap', 'jeton'], gridColumnGap: ['columnGap', 'jeton'],
  gridRowAnchorIndex: ['rowStart', 2], gridColumnAnchorIndex: ['columnStart', 2], gridRowSpan: ['rowSpan', 2], gridColumnSpan: ['columnSpan', 2],
  gridChildHorizontalAlign: ['justifySelf', 'center'], gridChildVerticalAlign: ['alignSelf', 'center'],
  layoutPositioning: ['position', 'absolute'], x: ['inset.left', '7px'], y: ['inset.top', '9px'],
  constraints: ['constraints.horizontal', 'right'], primaryAxisSizingMode: ['size', 'jeton'], counterAxisSizingMode: ['size', 'jeton'],
  gridRowSizes: ['rowSizes', ['120px']], gridColumnSizes: ['columnSizes', ['120px']],
  fontName: ['style.literals.fontStyle', 'italic'],
  ...Object.fromEntries(['fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paragraphSpacing', 'paragraphIndent'].map(cle => [cle, [`style.tokens.${cle}`, 'jeton']])),
  textCase: ['style.literals.textTransform', 'uppercase'], textWrapStyle: ['style.literals.textWrapStyle', 'balance'], leadingTrim: ['style.literals.textBox', 'trim-both cap alphabetic'],
  textDecoration: ['style.literals.textDecorationLine', 'underline'], textAlignHorizontal: ['usage.textAlign', 'right'], textAlignVertical: ['usage.alignContent', 'end'],
  textTruncation: ['usage.lineClamp', 2], maxLines: ['usage.lineClamp', 2], characters: ['echantillon.value', 'Texte changé'], textStyleId: ['style.figmaName', 'Style inventé'],
  visible: ['visibilityProp', 'epreuveVisible'], horizontalPadding: ['padding.x', 'jeton'], verticalPadding: ['padding.y', 'jeton'],
  fills: ['couleurFill', 'couleur'], backgrounds: ['couleurFill', 'couleur'], fillStyleId: ['couleurFill', 'couleur'], backgroundStyleId: ['couleurFill', 'couleur'],
  strokes: ['couleurStroke', 'couleur'], strokeStyleId: ['couleurStroke', 'couleur'],
  effects: ['effet.effects.0.blur', 'jeton'], effectStyleId: ['effet.effects.0.blur', 'jeton'],
};

/** Les propriétés de relation se jugent sur leurs propriétaires ; les deux limites restent nommées dans le suivi du lot. */
const AUTRES_JUGES: Record<string, string> = {
  gridItemsPositioning: 'les grilles automatiques simples et avec étendue multiple ci-dessous',
  children: 'ordreDesEnfants.test.ts', boundVariables: 'les cas de dimensions et de typographie ci-dessus',
  componentPropertyDefinitions: 'qualiteDesProps.test.ts', componentProperties: 'qualiteDesProps.test.ts',
  componentPropertyReferences: 'qualiteDesProps.test.ts', variantProperties: 'qualiteDesProps.test.ts',
  variantGroupProperties: 'qualiteDesProps.test.ts', defaultVariant: 'qualiteDesProps.test.ts (aucun défaut enum depuis l’ordre du set)',
  mainComponent: 'qualiteDesProps.test.ts', exposedInstances: 'qualiteDesProps.test.ts', isExposedInstance: 'qualiteDesProps.test.ts',
  overrides: 'les valeurs effectives des renvois dans bancDesPieces.test.ts',
  explicitVariableModes: 'constatsDuDessin.test.ts', scaleFactor: 'transformations.test.ts', layoutGrids: 'grillesDeMiseEnPage.test.ts',
  gridStyleId: 'grille effective lue par layoutGrids',
};

test('chaque propriété de nœud portable ou perdue a une épreuve, un juge de relation ou un doute nommé', () => {
  const attendues = TABLE.filter(e => e.types === 'noeuds' && e.proprietes !== '*' && ['portable', 'perte'].includes(e.classe)).flatMap(e => e.proprietes as readonly string[]);
  assert.deepEqual(attendues.filter(nom => !DONNEES[nom] && !AUTRES_JUGES[nom]), []);
});

for (const [propriete, cas] of Object.entries(DONNEES)) for (const lieu of ['hôte', 'posée', 'non posée'] as const) {
  test(`${propriete} garde un champ ou une perte sur la couche ${lieu}`, async () => {
    assert.ok(TABLE.some(e => e.types === 'noeuds' && e.proprietes !== '*' && e.proprietes.includes(propriete) && ['portable', 'perte'].includes(e.classe)));
    const doc = dessinerLaboratoire('contours');
    const type = cas.type ?? 'FRAME';
    for (const parent of ['v', 'cellule-0', 'cellule-1']) {
      Object.assign(calqueDe(doc, parent).props, cas.parent);
      const couleur = doc.variables.find(v => v.resolvedType === 'COLOR')!;
      const n = poserUnCalque(doc, parent, { id: `epreuve-${parent}`, type, name: 'Epreuve', props: { layoutMode: 'HORIZONTAL', characters: 'Texte inventé', strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: couleur.id } } }], strokeWeight: 1 } });
      if (type === 'FRAME') for (const rang of [0, 1]) poserUnCalque(doc, n.id, { id: `${n.id}-${rang}`, type: 'TEXT', name: `Texte ${rang}`, props: { characters: `Exemple ${rang}` } });
    }
    const occurrences = doc.noeuds.filter(n => n.main === 'cellule-0' || n.main === 'cellule-1');
    for (const n of occurrences) echanger(doc, n.id, 'cellule-0');
    const cible = lieu === 'hôte' ? 'epreuve-v' : lieu === 'non posée' ? 'epreuve-cellule-1' : idDeCopie(occurrences[0].id, 'epreuve-cellule-0');
    Object.assign(calqueDe(doc, cible).props, cas.autres, { [propriete]: cas.valeur });
    const variable = doc.variables.find(v => v.resolvedType === 'FLOAT')!;
    const collection = doc.collections.find(c => c.id === variable.variableCollectionId)!;
    const jeton = jetonDeVariable(collection.name, variable.name);
    const couleur = doc.variables.filter(v => v.resolvedType === 'COLOR').at(-1)!;
    const collectionDeCouleur = doc.collections.find(c => c.id === couleur.variableCollectionId)!;
    const jetonDeCouleur = jetonDeVariable(collectionDeCouleur.name, couleur.name);
    if (['fills', 'strokes', 'backgrounds', 'fillStyleId', 'strokeStyleId', 'backgroundStyleId'].includes(propriete)) {
      const peintures = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: couleur.id } } }];
      const node = calqueDe(doc, cible);
      node.props[propriete === 'strokes' || propriete === 'strokeStyleId' ? 'strokes' : 'fills'] = peintures;
      if (propriete === 'backgrounds') node.props.backgrounds = peintures;
      if (propriete === 'backgroundStyleId') node.props.fillStyleId = 'style-peinture';
      doc.styles.push({ id: 'style-peinture', name: 'Peinture inventée', type: 'PAINT', props: { paints: peintures } });
    }
    if (propriete === 'effects' || propriete === 'effectStyleId') {
      const effets = [{ type: 'LAYER_BLUR', blurType: 'NORMAL', visible: true, radius: 31, boundVariables: { radius: { type: 'VARIABLE_ALIAS', id: variable.id } } }];
      Object.assign(calqueDe(doc, cible).props, { effects: effets, effectStyleId: 'style-effet' });
      doc.styles.push({ id: 'style-effet', name: 'Effet inventé', type: 'EFFECT', props: { effects: effets } });
    }
    if (propriete === 'visible') for (const id of [doc.selection[0], 'cellule']) calqueDe(doc, id).props.componentPropertyDefinitions['EpreuveVisible#90:0'] = { type: 'BOOLEAN', defaultValue: true };
    for (const champ of cas.liaisons ?? []) {
      const node = calqueDe(doc, cible);
      node.props.boundVariables ??= {};
      node.props.boundVariables[champ] = { type: 'VARIABLE_ALIAS', id: variable.id };
    }
    if (type === 'TEXT') {
      const node = calqueDe(doc, cible);
      node.props.textStyleId = 'style-epreuve';
      doc.styles.push({ id: 'style-epreuve', name: 'Style inventé', type: 'TEXT', props: { fontName: { family: 'Inter', style: 'Regular' }, fontSize: 14, fontWeight: 400, lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, paragraphSpacing: 0, paragraphIndent: 0, textCase: 'ORIGINAL', textDecoration: 'NONE', ...node.props } });
      if (!['textAlignHorizontal', 'textAlignVertical', 'textTruncation', 'maxLines'].includes(propriete)) doc.styles.at(-1)!.props.boundVariables = { fontSize: { type: 'VARIABLE_ALIAS', id: variable.id }, ...node.props.boundVariables };
    }
    const { contrat } = await exporterLeDocument(doc);
    const v = lieu === 'hôte' ? contrat.variants[0] : lieu === 'non posée' ? contrat.pieces.Cellule.variants[1] : contrat.variants[0].pieces[0];
    const arbre = (vueExacteDuVariant(contrat, v) as any).structure;
    const slot = arbre.children.find((n: any) => n.figmaLayer === 'Epreuve');
    const chemin = lieu === 'hôte' ? 'variants[0]' : lieu === 'non posée' ? 'pieces.Cellule.variants[1]' : 'variants[0].pieces[0]';
    const perte = (contrat.meta.diagnostics ?? []).some((d: any) => d.code === 'UCM_PORTABLE_PROJECTION_WARNING'
      // Les cinq réglages du soulignement partagent une seule perte, `textDecoration`, que le texte au designer ne nomme pas par l'API.
      && (d.figma?.property === (propriete.startsWith('textDecoration') ? 'textDecoration' : propriete) || d.message.includes(propriete))
      && couvreLeLieu({ porte: 'variant-ou-renvoi' } as PertePrevue, d, 'Epreuve#0', { cheminDuContrat: chemin, adresses: { 'Epreuve#0': [slot.slot] } }));
    const portable = PORTABLES[propriete];
    const vue: any = vueExacteDuVariant(contrat, v);
    const usage = vue.typography?.find((u: any) => egaux(u.slotPath, [slot.slot]));
    const sample = lieu === 'posée'
      ? contrat.samples?.[contrat.variants[0].sample]?.pieces?.find((p: any) => egaux(p.slotPath, v.slotPath))
      : contrat.samples?.[v.sample];
    const cleDePeinture = (champ: string) => Object.entries<any>(vue.paintPlacements?.[champ] ?? {}).find(([, adresses]) => adresses.some((p: string[]) => egaux(p, [slot.slot])))?.[0];
    const cleFill = cleDePeinture('fills');
    const cleStroke = cleDePeinture('strokes');
    const emploiDEffet = vue.effects?.find((e: any) => egaux(e.slotPath, [slot.slot]));
    const racineDeLecture = { ...slot, usage, style: usage && contrat.textStyles?.[usage.style], echantillon: sample?.text?.find((t: any) => egaux(t.slotPath, [slot.slot])), couleurFill: cleFill && v.tokens?.[cleFill], couleurStroke: cleStroke && v.strokes?.[cleStroke]?.color, effet: emploiDEffet && contrat.effectStyles?.[emploiDEffet.style] };
    const valeurLue = portable?.[0].split('.').reduce((objet, champ) => objet?.[champ], racineDeLecture);
    const attendu = portable?.[1] === 'jeton' ? jeton : portable?.[1] === 'couleur' ? jetonDeCouleur : portable?.[1];
    const placement = vue.paintPlacements?.strokes;
    const cleDuContour = Object.keys(placement ?? {}).find(cle => placement[cle].some((p: string[]) => egaux(p, [slot.slot])));
    const contour = cleDuContour && v.strokes?.[cleDuContour];
    const cote = /^stroke(Top|Right|Bottom|Left)Weight$/.exec(propriete)?.[1].toLowerCase();
    const contourPorte = propriete === 'strokesIncludedInLayout' ? contour?.inLayout === true : propriete === 'strokeWeight' ? contour?.width === jeton : propriete === 'strokeAlign' ? contour?.align === 'outside' : cote ? contour?.width?.[cote] === jeton : false;
    assert.ok(perte || portable && egaux(valeurLue, attendu) || contourPorte, `${propriete} sans champ ni perte à ${chemin}/${slot.slot} (lu ${JSON.stringify(valeurLue)})`);
  });
}

for (const [mode, span] of [['ROW_AUTO_FLOW', 1], ['ROW_AUTO_FLOW', 2], ['MANUAL', 1]] as const) {
  test(`le banc suit les cellules et l'ordre des quatre enfants de ${mode}, étendue ${span}`, async () => {
    const doc = dessinerLaboratoire('contours');
    const parent = calqueDe(doc, 'v');
    parent.children = [];
    Object.assign(parent.props, { layoutMode: 'GRID', gridItemsPositioning: mode, gridColumnCount: 2, gridRowCount: 3 });
    for (const [i, nom] of ['Zeste', 'Ambre', 'Prune', 'Brume'].entries()) poserUnCalque(doc, 'v', {
      id: `cellule-grille-${i}`, type: 'TEXT', name: nom,
      props: { characters: nom, gridColumnAnchorIndex: i % 2, gridRowAnchorIndex: Math.floor(i / 2), gridColumnSpan: i === 3 ? span : 1, gridRowSpan: 1 },
    });
    const { contrat } = await exporterLeDocument(doc);
    const vue: any = vueExacteDuVariant(contrat, contrat.variants.find((v: any) => v.nodeId === 'v'));
    assert.deepEqual(vue.structure.children.map((c: any) => c.figmaLayer), ['Zeste', 'Ambre', 'Prune', 'Brume']);
    const automatique = mode === 'ROW_AUTO_FLOW' && span === 1;
    for (const child of vue.structure.children) {
      assert.equal(Object.prototype.hasOwnProperty.call(child, 'columnStart'), !automatique);
      assert.equal(Object.prototype.hasOwnProperty.call(child, 'rowStart'), !automatique);
    }
    assert.ok(!(contrat.meta.diagnostics ?? []).some((d: any) => d.figma?.property === 'gridItemsPositioning'));
    const attendu = renduAttendu(doc, { variant: 'v' });
    const lu = renduLu(contrat, 'v');
    for (const nom of ['Zeste', 'Ambre', 'Prune', 'Brume']) {
      assert.deepEqual((lu.calques[`${nom}#0`] as any).cellule, (attendu.calques[`${nom}#0`] as any).cellule);
      assert.equal(Boolean((lu.calques[`${nom}#0`] as any).cellule), !automatique);
    }
  });
}

for (const included of [true, false]) test(`le banc mesure le retrait du contenu avec Included=${included}`, async () => {
  const doc = dessinerLaboratoire('contours');
  const parent = calqueDe(doc, 'v');
  const couleur = doc.variables.find(v => v.resolvedType === 'COLOR')!;
  const largeur = doc.variables.find(v => v.resolvedType === 'FLOAT')!;
  const padding = { ...largeur, id: 'padding-exemple', key: 'cle-padding-exemple', name: 'Exemple/Padding', valuesByMode: Object.fromEntries(Object.keys(largeur.valuesByMode).map(mode => [mode, 20])) };
  largeur.valuesByMode = Object.fromEntries(Object.keys(largeur.valuesByMode).map(mode => [mode, 1]));
  doc.variables.push(padding);
  Object.assign(parent.props, {
    strokeAlign: 'INSIDE', strokesIncludedInLayout: included, strokeWeight: 1, paddingLeft: 20, paddingRight: 20,
    strokes: [{ type: 'SOLID', boundVariables: { color: { type: 'VARIABLE_ALIAS', id: couleur.id } } }],
    boundVariables: { strokeWeight: { type: 'VARIABLE_ALIAS', id: largeur.id }, paddingLeft: { type: 'VARIABLE_ALIAS', id: padding.id }, paddingRight: { type: 'VARIABLE_ALIAS', id: padding.id } },
  });
  const { contrat } = await exporterLeDocument(doc);
  const attendu = renduAttendu(doc, { variant: 'v' });
  const lu = renduLu(contrat, 'v');
  assert.deepEqual(lu.calques['(racine)'].contours, attendu.calques['(racine)'].contours);
  const retrait = (lu.calques['(racine)'].flux as any)?.retrait?.left;
  assert.deepEqual(retrait, (attendu.calques['(racine)'].flux as any)?.retrait?.left);
  assert.equal(retrait?.length, included ? 2 : 1);
  const mesure = retrait.reduce((somme: number, ref: string) => somme + (ref.includes('exemple.padding') ? 20 : 1), 0);
  assert.equal(mesure, included ? 21 : 20);
  assert.equal(520 + 2 * mesure, included ? 562 : 560);
});

test('un ring intérieur compté reste hors du flux avec une perte localisée', async () => {
  const doc = dessinerLaboratoire('contours');
  const couleur = doc.variables.find(v => v.resolvedType === 'COLOR')!;
  const largeur = doc.variables.find(v => v.resolvedType === 'FLOAT')!;
  doc.variables.push({ ...couleur, id: 'couleur-ring', key: 'cle-couleur-ring', name: 'Exemple/Color/Primary/Filled/Focus/ring' });
  Object.assign(calqueDe(doc, 'v').props, {
    strokes: [{ type: 'SOLID', boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'couleur-ring' } } }],
    strokeAlign: 'INSIDE', strokesIncludedInLayout: true,
    boundVariables: { strokeWeight: { type: 'VARIABLE_ALIAS', id: largeur.id } },
  });
  const { contrat } = await exporterLeDocument(doc);
  const variant = contrat.variants.find((v: any) => v.nodeId === 'v');
  assert.equal(variant.strokes.ring.inLayout, undefined);
  assert.ok(contrat.meta.diagnostics.some((d: any) => d.figma?.property === 'strokesIncludedInLayout' && d.contractPath === 'variants[0]'));
  const attendu = renduAttendu(doc, { variant: 'v' });
  const lu = renduLu(contrat, 'v');
  attendu.calques = { '(racine)': attendu.calques['(racine)'] };
  lu.calques = { '(racine)': lu.calques['(racine)'] };
  assert.deepEqual(comparer(attendu, lu, contrat.meta.diagnostics), []);
});

for (const [initial, pose] of [[false, true], [true, true], [true, false]] as const) test(`la perte de ring au renvoi suit le changement Included ${initial} vers ${pose}`, async () => {
  const doc = dessinerLaboratoire('contours');
  const couleur = doc.variables.find(v => v.resolvedType === 'COLOR')!;
  const largeur = doc.variables.find(v => v.resolvedType === 'FLOAT')!;
  doc.variables.push({ ...couleur, id: 'ring-de-piece', key: 'cle-ring-de-piece', name: 'Piece/Color/Primary/Filled/Focus/ring' });
  for (const id of ['cellule-0', 'cellule-1']) Object.assign(calqueDe(doc, id).props, {
    strokes: [{ type: 'SOLID', boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'ring-de-piece' } } }],
    individualStrokeWeights: false, strokeAlign: 'INSIDE', strokesIncludedInLayout: initial,
    boundVariables: { strokeWeight: { type: 'VARIABLE_ALIAS', id: largeur.id } },
  });
  for (const instance of doc.noeuds.filter(n => n.main === 'cellule-0' || n.main === 'cellule-1')) echanger(doc, instance.id, 'cellule-0');
  calqueDe(doc, 'pose').props.strokesIncludedInLayout = pose;
  const { contrat } = await exporterLeDocument(doc);
  const pertes = contrat.meta.diagnostics.filter((d: any) => d.figma?.property === 'strokesIncludedInLayout');
  assert.equal(pertes.some((d: any) => d.contractPath === 'variants[0].pieces[0]'), !initial && pose);
});

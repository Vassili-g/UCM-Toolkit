import { fieldLabel } from '../../plugin-socle/src/composant/contract/nodeBindings';
/**
 * Les contours et les ombres du contrat 15.0 (P22, case 5.11a, FORME-CONTRAT-15 §2.14, première et deuxième ligne de la table).
 *
 * Un côté de contour lié à une variable se publie ; un côté non lié reçoit une perte qui nomme `strokeWeight`, sans largeur inventée. Une
 * ombre dont la couleur n'est pas liée reçoit une seule perte par style, au chemin de la couleur dans `effectStyles`, que la variante qui
 * l'emploie soit posée ou non. Chaque propriété que la table de couverture classe « perte » pour un contour ou une ombre produit la sienne.
 * Les propriétés que seule la 15.0 dit n'entrent ni en diagnostic, ni en couverture.
 *
 * Les effets que le contrat n'écrit pas du tout (bruit, texture, flou progressif, verre, shader ; case 5.11d, ligne « effet » de la table)
 * reçoivent une perte par champ de l'API, le type d'effet nommé dans le message : sur le calque d'une variante, regroupée sur les
 * variantes qui la partagent, ou sur l'occurrence dont les effets diffèrent de ceux de la variante citée. Un effet masqué ne se rend
 * pas et ne reçoit rien.
 *
 * Les dessins sont ceux des laboratoires, aux noms inventés ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import type { Contract, ContractDiagnostic } from '@ucm-kit/core/format';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, echanger, idDeCopie, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { alias, copie } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { classement, proprietesDuType, typesDeLEntree } from '../../plugin-socle/tests/couvertureFigma.lecture';
import { TABLE } from '../../plugin-socle/tests/couvertureFigma.table';
import { assemblerEnVerifiant, exporterLeDocument } from './aides/documentDuBanc';
import { constatsNonCouverts } from './aides/constatsDuDessin';

const PERTE = 'UCM_PORTABLE_PROJECTION_WARNING';

const assembler = assemblerEnVerifiant;

const diagnosticsDe = (contrat: Contract): ContractDiagnostic[] => contrat.meta.diagnostics ?? [];
const aLaPropriete = (propriete: string) => (diagnostic: ContractDiagnostic) => diagnostic.figma?.property === propriete;
const dansLaPiece = (diagnostic: ContractDiagnostic) => /^pieces\.Cellule(\.|$)/.test(diagnostic.contractPath ?? '');

/** Les quatre côtés d'un contour, chacun avec sa largeur ; `liees` dit lesquels portent une variable. */
function contourParCotes(doc: DocumentGenere, variant: string, largeurs: [number, number, number, number], liees: Array<'Top' | 'Right' | 'Bottom' | 'Left'> = []): void {
  const [haut, droite, bas, gauche] = largeurs;
  const variables: Record<string, unknown> = {};
  for (const cote of liees) variables[`stroke${cote}Weight`] = alias(cote === 'Bottom' ? 'labo-epais' : 'labo-fin');
  Object.assign(calqueDe(doc, variant).props, {
    strokes: [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', boundVariables: { color: alias('labo-contour') } }],
    strokeAlign: 'INSIDE',
    individualStrokeWeights: true,
    strokeTopWeight: haut,
    strokeRightWeight: droite,
    strokeBottomWeight: bas,
    strokeLeftWeight: gauche,
    boundVariables: variables,
  });
}

/** Le contour publié de la variante de la pièce `.Cellule` à ce rang. */
const contourPublie = (contrat: Contract, rang: number): { color: string; width?: unknown; align?: string } | undefined => {
  const variante = contrat.pieces?.Cellule?.variants[rang] as { strokes?: Record<string, { color: string; width?: unknown; align?: string }> } | undefined;
  return Object.values(variante?.strokes ?? {})[0];
};

// ---- Contours ---------------------------------------------------------------------------------------------------------------------------

test('un stroke dont chaque côté est lié à une variable publie chaque côté, sans perte de largeur', async () => {
  const doc = dessinerLaboratoire('contours');
  contourParCotes(doc, 'cellule-0', [1, 1, 3, 1], ['Top', 'Right', 'Bottom', 'Left']);
  const { contrat15 } = await assembler(doc, 'stroke lié sur quatre côtés');
  assert.deepEqual(contourPublie(contrat15, 0)?.width, {
    top: '{components.laboratoire.fin}',
    right: '{components.laboratoire.fin}',
    bottom: '{components.laboratoire.epais}',
    left: '{components.laboratoire.fin}',
  });
  assert.deepEqual(diagnosticsDe(contrat15).filter((perte) => dansLaPiece(perte) && /\[0\]$/.test(perte.contractPath ?? '') && aLaPropriete('strokeWeight')(perte)), []);
});

test('un stroke à côtés non liés et d’épaisseurs différentes reçoit une perte nommant strokeWeight, sans largeur inventée', async () => {
  const doc = dessinerLaboratoire('contours');
  contourParCotes(doc, 'cellule-0', [1, 1, 3, 1], ['Top', 'Right', 'Bottom', 'Left']);
  contourParCotes(doc, 'cellule-1', [1, 2, 3, 4]);
  const { contrat15 } = await assembler(doc, 'stroke non lié, côtés différents');
  const contour = contourPublie(contrat15, 1);
  assert.equal(contour?.width, undefined, 'aucune largeur n’est publiée');
  assert.doesNotMatch(JSON.stringify(contour), /\d/, 'aucun nombre ne se glisse dans le stroke');
  const pertes = diagnosticsDe(contrat15).filter((perte) => perte.contractPath === 'pieces.Cellule.variants[1]' && aLaPropriete('strokeWeight')(perte));
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].code, PERTE);
  assert.match(pertes[0].message, /^stroke weight n’est pas transmis au chemin du layer \[\]\./);
  assert.match(pertes[0].message, /largeur du stroke/);
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('un stroke dont trois côtés sont liés publie ces trois côtés et nomme strokeWeight pour le quatrième', async () => {
  const doc = dessinerLaboratoire('contours');
  contourParCotes(doc, 'cellule-0', [1, 1, 3, 2], ['Top', 'Right', 'Bottom']);
  contourParCotes(doc, 'cellule-1', [1, 1, 3, 1], ['Top', 'Right', 'Bottom', 'Left']);
  const { contrat15 } = await assembler(doc, 'stroke lié sur trois côtés');
  assert.deepEqual(contourPublie(contrat15, 0)?.width, {
    top: '{components.laboratoire.fin}',
    right: '{components.laboratoire.fin}',
    bottom: '{components.laboratoire.epais}',
  });
  const pertes = diagnosticsDe(contrat15).filter((perte) => perte.contractPath === 'pieces.Cellule.variants[0]' && aLaPropriete('strokeWeight')(perte));
  assert.equal(pertes.length, 1);
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('un stroke uniforme non lié reçoit la perte de strokeWeight et ne publie aucune largeur', async () => {
  const doc = dessinerLaboratoire('perte-regroupee');
  const { contrat15 } = await assembler(doc, 'stroke uniforme non lié');
  for (const rang of [0, 1, 2]) {
    const variante = contrat15.pieces?.Cellule?.variants[rang] as { strokes?: Record<string, { width?: unknown }> };
    assert.equal(Object.values(variante.strokes ?? {})[0]?.width, undefined, `variante ${rang}`);
  }
  const pertes = diagnosticsDe(contrat15).filter((perte) => dansLaPiece(perte) && aLaPropriete('strokeWeight')(perte));
  assert.equal(pertes.length, 1, 'une classe regroupée');
  assert.equal(pertes[0].contractPath, 'pieces.Cellule.variants');
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

// ---- Ombres -----------------------------------------------------------------------------------------------------------------------------

const ombre = (extra: Record<string, unknown> = {}) => ({
  type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.3 }, offset: { x: 0, y: 2 }, radius: 4, spread: 0, visible: true, blendMode: 'NORMAL', ...extra,
});
const ombreLiee = (extra: Record<string, unknown> = {}) => ombre({
  boundVariables: { color: alias('labo-contour'), offsetY: alias('labo-fin'), radius: alias('labo-epais') }, ...extra,
});

/** Un style d'effets du document, appliqué aux calques donnés. */
function styler(doc: DocumentGenere, id: string, nom: string, effets: unknown[], calques: string[]): void {
  doc.styles.push({ id, name: nom, type: 'EFFECT', props: { effects: copie(effets) } });
  for (const calque of calques) Object.assign(calqueDe(doc, calque).props, { effects: copie(effets), effectStyleId: id });
}

const cleDuStyle = (contrat: Contract, nom: string): string => {
  const trouvee = Object.entries(contrat.effectStyles ?? {}).find(([, definition]) => definition.figmaName === nom);
  assert.ok(trouvee, `le style « ${nom} » est publié`);
  return trouvee[0];
};
const pertesDeCouleur = (contrat: Contract) => diagnosticsDe(contrat).filter((perte) => /^effectStyles\./.test(perte.contractPath ?? ''));

test('une ombre dont la couleur n’est pas liée donne une seule perte par style, au chemin de la couleur, variante posée ou non', async () => {
  const doc = dessinerLaboratoire('perte-regroupee');
  // Le style A sert la variante posée et une variante non posée ; le style C, une variante non posée ; le style B a sa couleur liée.
  styler(doc, 'ombre-a', 'Ombre A', [ombre({ boundVariables: { offsetY: alias('labo-fin'), radius: alias('labo-epais') } })], ['contour-0', 'contour-2']);
  styler(doc, 'ombre-c', 'Ombre C', [ombre({ boundVariables: { offsetY: alias('labo-fin'), radius: alias('labo-epais') } })], ['contour-1']);
  styler(doc, 'ombre-b', 'Ombre B', [ombreLiee()], []);
  Object.assign(calqueDe(doc, 'cellule-2').props, { effects: copie([ombreLiee()]), effectStyleId: 'ombre-b' });
  const { contrat15 } = await assembler(doc, 'ombres sans couleur liée');
  const pertes = pertesDeCouleur(contrat15);
  assert.deepEqual(
    pertes.map((perte) => perte.contractPath).sort(),
    [`effectStyles.${cleDuStyle(contrat15, 'Ombre A')}.effects[0].color`, `effectStyles.${cleDuStyle(contrat15, 'Ombre C')}.effects[0].color`].sort(),
  );
  for (const perte of pertes) {
    assert.equal(perte.code, PERTE);
    assert.equal(perte.figma?.property, 'effects');
    assert.match(perte.message, /color : aucune variable associée/);
  }
  assert.equal(contrat15.meta.coverage.portable, 'partial');
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('une ombre dont la couleur est liée ne reçoit aucune perte de couleur', async () => {
  const doc = dessinerLaboratoire('perte-regroupee');
  styler(doc, 'ombre-b', 'Ombre B', [ombreLiee()], ['contour-0', 'contour-1', 'contour-2']);
  const { contrat15 } = await assembler(doc, 'ombre liée');
  assert.deepEqual(pertesDeCouleur(contrat15), []);
  assert.deepEqual(diagnosticsDe(contrat15).filter((perte) => /color : aucune variable/.test(perte.message)), []);
});

// ---- Chaque propriété que la table classe « perte » --------------------------------------------------------------------------------------

const TYPES_D_OMBRE = ['DropShadowEffect', 'InnerShadowEffect'];

/** Les propriétés que la table classe « perte » sur la ligne des contours. */
const proprietesDeContour = (): string[] => TABLE
  .filter((entree) => entree.classe === 'perte' && entree.ligne === 'contour')
  .flatMap((entree) => (entree.proprietes === '*' ? [] : [...entree.proprietes]));

/** Les propriétés d'une ombre que la table classe « perte » : toutes celles de ses typages qu'elle ne classe pas portables. */
const proprietesDOmbre = (): string[] => [...new Set(TYPES_D_OMBRE.flatMap((type) => proprietesDuType(type)
  .filter((propriete) => TABLE[classement(type, propriete)]?.classe === 'perte')))];

/** Pour chaque propriété de contour, la valeur que le double porte sur une variante de la pièce. */
const VALEURS_DE_CONTOUR: Record<string, unknown> = {
  strokeCap: 'ROUND',
  strokeJoin: 'ROUND',
  strokeMiterLimit: 2,
  dashPattern: [4, 2],
  variableWidthStrokeProperties: { type: 'PRESET', name: 'WIDTH_PROFILE_1' },
  complexStrokeProperties: { type: 'DYNAMIC', frequency: 1, wiggle: 1, smoothen: 0 },
  cornerSmoothing: 0.6,
};

test('la liste des propriétés de stroke que ce test couvre est celle de la table', () => {
  assert.deepEqual(Object.keys(VALEURS_DE_CONTOUR).sort(), proprietesDeContour().sort());
});

for (const [propriete, valeur] of Object.entries(VALEURS_DE_CONTOUR)) {
  test(`${propriete} sur un stroke visible reçoit sa perte, nommée, dans la pièce`, async () => {
    const doc = dessinerLaboratoire('contours');
    for (const variante of ['cellule-0', 'cellule-1']) calqueDe(doc, variante).props[propriete] = copie(valeur);
    const { contrat15 } = await assembler(doc, `contour avec ${propriete}`);
    const pertes = diagnosticsDe(contrat15).filter((perte) => dansLaPiece(perte) && aLaPropriete(propriete)(perte));
    assert.ok(pertes.length >= 1, `une perte nomme ${propriete}`);
    assert.ok(pertes.every((perte) => perte.code === PERTE && perte.message.startsWith(`${fieldLabel(propriete)} n’est pas transmis au chemin du layer`)));
    assert.ok(!/Reliez-la à une variable/.test(pertes[0].message) || propriete === 'strokeWeight', `${propriete} ne se règle pas par une variable`);
    assert.equal(contrat15.meta.coverage.portable, 'partial');
    assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
  });
}

test('une valeur neutre de ces propriétés n’avertit pas', async () => {
  const doc = dessinerLaboratoire('contours');
  for (const variante of ['cellule-0', 'cellule-1']) {
    Object.assign(calqueDe(doc, variante).props, { strokeCap: 'NONE', strokeJoin: 'MITER', strokeMiterLimit: 4, dashPattern: [], cornerSmoothing: 0, complexStrokeProperties: { type: 'BASIC' } });
  }
  const { contrat15 } = await assembler(doc, 'valeurs neutres');
  for (const propriete of Object.keys(VALEURS_DE_CONTOUR)) assert.deepEqual(diagnosticsDe(contrat15).filter(aLaPropriete(propriete)), [], propriete);
});

test('un stroke sans peinture visible ne reçoit pas la perte de ses extrémités ni de ses jonctions', async () => {
  const doc = dessinerLaboratoire('contours');
  for (const variante of ['cellule-0', 'cellule-1']) Object.assign(calqueDe(doc, variante).props, { strokes: [], strokeCap: 'ROUND', strokeJoin: 'ROUND' });
  const { contrat15 } = await assembler(doc, 'stroke sans peinture');
  assert.deepEqual(diagnosticsDe(contrat15).filter((perte) => aLaPropriete('strokeCap')(perte) || aLaPropriete('strokeJoin')(perte)), []);
});

/** Les ombres dont chaque propriété classée « perte » se pose sur l'effet d'un style. */
const EFFETS_D_OMBRE: Record<string, Record<string, unknown>> = {
  blendMode: { blendMode: 'MULTIPLY' },
  showShadowBehindNode: { showShadowBehindNode: true },
};

test('la liste des propriétés d’ombre que ce test couvre est celle de la table', () => {
  assert.deepEqual(Object.keys(EFFETS_D_OMBRE).sort(), proprietesDOmbre().sort());
});

for (const [propriete, extra] of Object.entries(EFFETS_D_OMBRE)) {
  test(`${propriete} sur une ombre reçoit sa perte, nommée`, async () => {
    const doc = dessinerLaboratoire('perte-regroupee');
    styler(doc, 'ombre-b', 'Ombre B', [ombreLiee(), ombreLiee({ offset: { x: 0, y: 4 }, ...extra })], ['contour-0', 'contour-1', 'contour-2']);
    const { contrat15 } = await assembler(doc, `ombre avec ${propriete}`);
    const pertes = diagnosticsDe(contrat15).filter(aLaPropriete(propriete));
    assert.equal(pertes.length, 1, `une perte par style nomme ${propriete}`);
    assert.equal(pertes[0].code, PERTE);
    assert.match(pertes[0].message, /Style d’effets « Ombre B »/);
    assert.equal(contrat15.effectStyles?.[cleDuStyle(contrat15, 'Ombre B')].effects.length, 1, 'l’ombre perdue n’entre pas dans le style publié');
    assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
  });
}

test('un effet masqué ne se rend pas : il n’entre pas dans le style et ne reçoit aucune perte', async () => {
  const doc = dessinerLaboratoire('perte-regroupee');
  styler(doc, 'ombre-b', 'Ombre B', [ombreLiee(), ombreLiee({ visible: false, offset: { x: 0, y: 9 } })], ['contour-0', 'contour-1', 'contour-2']);
  const { contrat15 } = await assembler(doc, 'ombre masquée');
  assert.equal(contrat15.effectStyles?.[cleDuStyle(contrat15, 'Ombre B')].effects.length, 1);
  assert.deepEqual(diagnosticsDe(contrat15).filter((perte) => /Ombre B/.test(perte.message)), []);
  assert.ok(!proprietesDOmbre().includes('visible'), 'la table ne classe plus visible en perte pour une ombre');
});

// ---- Le contrat publié dit les propriétés que seule la 15.0 disait -----------------------------------------------------------------------

/** Le contrat publié, sans l'heure d'export. */
async function publie(doc: DocumentGenere): Promise<Record<string, unknown>> {
  const { contrat } = await exporterLeDocument(doc);
  delete contrat.meta.exportedAt;
  return contrat;
}

test('le contrat publié ne diffère, avec les propriétés que la 14.0 taisait, que par ses pertes (FORME §2.11)', async () => {
  const sans = dessinerLaboratoire('contours');
  const avec = dessinerLaboratoire('contours');
  for (const variante of ['cellule-0', 'cellule-1']) Object.assign(calqueDe(avec, variante).props, copie(VALEURS_DE_CONTOUR));
  Object.assign(calqueDe(avec, 'cellule-0').props, { dashPattern: [] });
  Object.assign(calqueDe(sans, 'cellule-0').props, { dashPattern: [] });
  Object.assign(calqueDe(sans, 'cellule-1').props, { dashPattern: [4, 2] });
  Object.assign(calqueDe(avec, 'cellule-1').props, { dashPattern: [4, 2] });
  const sansPertes = (contrat: Record<string, unknown>) => {
    const { diagnostics: _diagnostics, coverage: _couverture, ...meta } = contrat.meta as Record<string, unknown>;
    return { ...contrat, meta };
  };
  const publieAvec = await publie(avec);
  assert.deepEqual(sansPertes(publieAvec), sansPertes(await publie(sans)));
  const pertes = (publieAvec.meta as { diagnostics: ContractDiagnostic[] }).diagnostics;
  for (const propriete of Object.keys(VALEURS_DE_CONTOUR)) assert.ok(pertes.some(aLaPropriete(propriete)), propriete);
});

test('l’Exporter montre la perte d’un stroke à strokeCap non neutre, que la 14.0 taisait', async () => {
  const sans = dessinerLaboratoire('contours');
  const avec = dessinerLaboratoire('contours');
  for (const variante of ['v', 'v-bis', 'cellule-0', 'cellule-1']) Object.assign(calqueDe(avec, variante).props, { strokes: calqueDe(avec, 'cellule-0').props.strokes, strokeCap: 'ROUND', strokeJoin: 'ROUND', cornerSmoothing: 0.6 });
  for (const variante of ['v', 'v-bis']) Object.assign(calqueDe(sans, variante).props, { strokes: calqueDe(sans, 'cellule-0').props.strokes });
  const montres = async (doc: DocumentGenere) => (await exporterLeDocument(doc)).sortie.warnings;
  const avertissements = await montres(sans);
  assert.ok(avertissements.every((message) => !/stroke cap|stroke join|corner smoothing|extrémités|lissage/.test(message)));
  const montrees = await montres(avec);
  assert.deepEqual(montrees.filter((message) => !avertissements.includes(message)).length > 0, true, 'le designer voit les pertes nouvelles');
  assert.ok(montrees.some((message) => /extrémités/.test(message)), 'la forme des extrémités est dite');
  // Le contrat publié les dit aussi.
  const { contrat15 } = await assembler(avec, 'stroke avec strokeCap, strokeJoin, cornerSmoothing');
  for (const propriete of ['strokeCap', 'strokeJoin', 'cornerSmoothing']) assert.ok(diagnosticsDe(contrat15).some(aLaPropriete(propriete)), propriete);
});

test('le contrat publié dit la couleur d’ombre de l’hôte une fois, au chemin de sa couleur', async () => {
  const doc = dessinerLaboratoire('perte-regroupee');
  styler(doc, 'ombre-a', 'Ombre A', [ombre({ boundVariables: { offsetY: alias('labo-fin'), radius: alias('labo-epais') } })], ['v']);
  const contrat = await publie(doc);
  const couleur = ((contrat.meta as { diagnostics: ContractDiagnostic[] }).diagnostics).filter((perte) => /color : aucune variable/.test(perte.message));
  assert.equal(couleur.length, 1);
  assert.equal(couleur[0].contractPath, 'effectStyles.ombre-a.effects[0].color');
});


// ---- Effets que le contrat n'écrit pas : bruit, texture, flou progressif, verre, shader (case 5.11d) -------------------------------------

const RGBA = { r: 0, g: 0, b: 0, a: 0.2 };
const POINT = { x: 0, y: 0 };
const VARIANTES = ['cellule-0', 'cellule-1'];

const BRUIT = { type: 'NOISE', visible: true, color: RGBA, blendMode: 'NORMAL', noiseSize: 2, noiseSizeVector: POINT, density: 0.5 };
const FORMES_DE_BRUIT: Record<string, Record<string, unknown>> = {
  MONOTONE: { ...BRUIT, noiseType: 'MONOTONE' },
  DUOTONE: { ...BRUIT, noiseType: 'DUOTONE', secondaryColor: RGBA },
  MULTITONE: { ...BRUIT, noiseType: 'MULTITONE', opacity: 0.5 },
};
const TEXTURE = { type: 'TEXTURE', visible: true, noiseSize: 2, noiseSizeVector: POINT, radius: 4, clipToShape: true };
const FLOU_PROGRESSIF = { type: 'BACKGROUND_BLUR', blurType: 'PROGRESSIVE', visible: true, radius: 8, startRadius: 0, startOffset: POINT, endOffset: { x: 1, y: 1 } };
const VERRE = { type: 'GLASS', visible: true, lightIntensity: 0.5, lightAngle: 45, refraction: 1, depth: 2, dispersion: 0.3, radius: 4 };
const SHADER = { type: 'SHADER', visible: true, id: 'shader-inventé', properties: { teinte: 1 } };
const FLOU_NORMAL = { type: 'LAYER_BLUR', blurType: 'NORMAL', visible: true, radius: 8, boundVariables: { radius: alias('labo-epais') } };

/** Un calque « Effet » sous chaque variante donnée, avec les effets donnés, sans style. */
function poserLesEffets(doc: DocumentGenere, effets: unknown[], variantes: string[] = VARIANTES): void {
  for (const variante of variantes) poserUnCalque(doc, variante, { id: `effet-${variante}`, type: 'FRAME', name: 'Effet', props: { effects: copie(effets) } });
}

/** Les pertes qui nomment un type d'effet entre parenthèses, dans la pièce. */
const pertesDEffet = (contrat: Contract, type?: string) => diagnosticsDe(contrat)
  .filter((perte) => dansLaPiece(perte) && (type === undefined ? /^[A-Z_]+, /.test(perte.message) : perte.message.startsWith(`${type}, `)));
const proprietesDe = (pertes: ContractDiagnostic[]): string[] => pertes.map((perte) => perte.figma?.property ?? '').sort();

test('chaque forme de NoiseEffect nomme son type et ses champs actifs', async () => {
  const attendus: Record<string, string[]> = {
    MONOTONE: ['blendMode', 'color', 'density', 'noiseSize', 'noiseSizeVector', 'noiseType', 'type'],
    DUOTONE: ['blendMode', 'color', 'density', 'noiseSize', 'noiseSizeVector', 'noiseType', 'secondaryColor', 'type'],
    MULTITONE: ['blendMode', 'color', 'density', 'noiseSize', 'noiseSizeVector', 'noiseType', 'opacity', 'type'],
  };
  for (const [forme, effet] of Object.entries(FORMES_DE_BRUIT)) {
    const doc = dessinerLaboratoire('contours');
    poserLesEffets(doc, [effet]);
    const { contrat15 } = await assembler(doc, `bruit ${forme}`);
    const pertes = pertesDEffet(contrat15, 'NOISE');
    assert.deepEqual(proprietesDe(pertes), attendus[forme], forme);
    assert.ok(pertes.every((perte) => perte.code === PERTE && perte.contractPath === 'pieces.Cellule.variants' && perte.message.endsWith('Dans 2 variantes.')), forme);
    assert.ok(pertes.every((perte) => perte.message.startsWith('NOISE, ') && perte.message.includes('au chemin du layer ["effet"].')), forme);
    assert.equal(contrat15.meta.coverage.portable, 'partial');
    assert.equal(contrat15.effectStyles, undefined, 'aucun faux effet CSS n’est publié');
  }
});

test('une TextureEffect nomme son type et chacun de ses champs', async () => {
  const doc = dessinerLaboratoire('contours');
  poserLesEffets(doc, [TEXTURE]);
  const { contrat15 } = await assembler(doc, 'texture');
  assert.deepEqual(proprietesDe(pertesDEffet(contrat15, 'TEXTURE')), ['clipToShape', 'noiseSize', 'noiseSizeVector', 'radius', 'type']);
  assert.equal(contrat15.effectStyles, undefined, 'aucun faux effet CSS n’est publié');
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('un flou progressif nomme blurType et ses paramètres, un flou normal lié reste publié sans perte', async () => {
  const doc = dessinerLaboratoire('contours');
  for (const variante of VARIANTES) poserUnCalque(doc, variante, { id: `effet-${variante}`, type: 'FRAME', name: 'Effet' });
  styler(doc, 'flous', 'Flous', [FLOU_NORMAL, FLOU_PROGRESSIF], VARIANTES.map((variante) => `effet-${variante}`));
  const { contrat15 } = await assembler(doc, 'flou progressif dans un style');
  const pertes = pertesDEffet(contrat15, 'BACKGROUND_BLUR');
  assert.deepEqual(proprietesDe(pertes), ['blurType', 'endOffset', 'radius', 'startOffset', 'startRadius', 'type']);
  assert.deepEqual(contrat15.effectStyles?.[cleDuStyle(contrat15, 'Flous')].effects, [{ type: 'layer-blur', blur: '{components.laboratoire.epais}' }]);
  assert.deepEqual(pertesDEffet(contrat15, 'LAYER_BLUR'), [], 'le flou normal n’a aucune perte');
});

test('un effet local sans style garde sa perte typée, en plus du constat « aucun style »', async () => {
  const doc = dessinerLaboratoire('contours');
  poserLesEffets(doc, [FORMES_DE_BRUIT.MONOTONE, TEXTURE]);
  const { contrat15 } = await assembler(doc, 'bruit et texture sans style');
  assert.equal(pertesDEffet(contrat15, 'NOISE').length, 7);
  assert.equal(pertesDEffet(contrat15, 'TEXTURE').length, 5);
  // L'hôte pose les pièces : ses propres calques portent ce que l'interface montre.
  const hote = dessinerLaboratoire('contours');
  for (const variante of ['v', 'v-bis']) poserUnCalque(hote, variante, { id: `effet-${variante}`, type: 'FRAME', name: 'Effet', props: { effects: copie([FORMES_DE_BRUIT.MONOTONE, TEXTURE]) } });
  const { sortie } = await exporterLeDocument(hote);
  assert.ok(sortie.warnings.some((message) => /aucun style d’effets appliqué/.test(message)));
  assert.ok(sortie.warnings.some((message) => /l’effet Noise n’est pas pris en charge/.test(message)));
  assert.ok(sortie.warnings.some((message) => /l’effet Texture n’est pas pris en charge/.test(message)));
  const { contrat15: contratDeLHote } = await assembler(hote, 'bruit et texture sur l’hôte');
  assert.equal(diagnosticsDe(contratDeLHote).filter((perte) => !dansLaPiece(perte) && /^NOISE, /.test(perte.message)).length, 7);
});

test('un effet masqué ne se rend pas : il ne reçoit aucune perte, dans un style comme sur un layer', async () => {
  const doc = dessinerLaboratoire('contours');
  const masques = [{ ...FORMES_DE_BRUIT.MONOTONE, visible: false }, { ...TEXTURE, visible: false }, { ...FLOU_PROGRESSIF, visible: false }, { ...VERRE, visible: false }, { ...SHADER, visible: false }];
  poserLesEffets(doc, masques, ['cellule-0']);
  for (const variante of ['cellule-1']) poserUnCalque(doc, variante, { id: `effet-${variante}`, type: 'FRAME', name: 'Effet' });
  styler(doc, 'masques', 'Masques', masques, ['effet-cellule-1']);
  const { contrat15 } = await assembler(doc, 'effets masqués');
  assert.deepEqual(pertesDEffet(contrat15), []);
  assert.equal(contrat15.effectStyles, undefined);
  const { sortie } = await exporterLeDocument(doc);
  assert.deepEqual(sortie.warnings.filter((message) => /pris en charge|aucun style d’effets/.test(message)), []);
  assert.ok(!Object.values(proprietesDeLaLigneEffet()).flat().includes('visible'), 'la table classe visible en neutre, pour chaque type d’effet');
});

test('une perte commune se regroupe sur les variantes de la pièce ; une seule variante touchée garde son chemin', async () => {
  const deux = dessinerLaboratoire('contours');
  poserLesEffets(deux, [TEXTURE]);
  const regroupees = pertesDEffet((await assembler(deux, 'texture sur deux variantes')).contrat15, 'TEXTURE');
  assert.equal(regroupees.length, 5, 'une perte par propriété');
  for (const perte of regroupees) {
    assert.equal(perte.contractPath, 'pieces.Cellule.variants');
    assert.deepEqual((perte as { slotPath?: string[] }).slotPath, ['effet']);
    assert.ok(perte.message.endsWith(' Dans 2 variantes.'), perte.message);
  }
  const une = dessinerLaboratoire('contours');
  poserLesEffets(une, [TEXTURE], ['cellule-1']);
  const seules = pertesDEffet((await assembler(une, 'texture sur une variante')).contrat15, 'TEXTURE');
  assert.equal(seules.length, 5);
  assert.ok(seules.every((perte) => /^pieces\.Cellule\.variants\[\d\]$/.test(perte.contractPath ?? '') && !/Dans \d+ variantes/.test(perte.message)));
  assert.equal(new Set(seules.map((perte) => perte.contractPath)).size, 1);
});

test('le style omis d’une variante que personne ne pose garde sa perte', async () => {
  const doc = dessinerLaboratoire('contours');
  for (const variante of VARIANTES) poserUnCalque(doc, variante, { id: `effet-${variante}`, type: 'FRAME', name: 'Effet' });
  styler(doc, 'bruit', 'Bruit seul', [FORMES_DE_BRUIT.DUOTONE], ['effet-cellule-1']);
  const { contrat15 } = await assembler(doc, 'style omis d’une variante non posée');
  // `pose` et `pose-bis` posent `cellule-0` ; `cellule-1` n'a que `pose-seconde`, mais le style omis n'entre pas dans `effectStyles`.
  assert.equal(contrat15.effectStyles, undefined);
  assert.deepEqual(proprietesDe(pertesDEffet(contrat15, 'NOISE')), ['blendMode', 'color', 'density', 'noiseSize', 'noiseSizeVector', 'noiseType', 'secondaryColor', 'type']);
  assert.ok(pertesDEffet(contrat15, 'NOISE').every((perte) => /^pieces\.Cellule\.variants\[\d\]$/.test(perte.contractPath ?? '')));
});

test('seule l’occurrence qui change l’effet reçoit une perte, à son renvoi', async () => {
  const doc = dessinerLaboratoire('contours');
  poserLesEffets(doc, [{ ...TEXTURE, radius: 4 }]);
  // Les occurrences copient le dessin du maître au moment où elles sont posées : on les repose après avoir dessiné l'effet.
  for (const [instance, maitre] of [['pose', 'cellule-0'], ['pose-bis', 'cellule-0'], ['pose-seconde', 'cellule-1']]) echanger(doc, instance, maitre);
  const effetDeLaSeconde = calqueDe(doc, idDeCopie('pose-seconde', 'effet-cellule-1'));
  effetDeLaSeconde.props.effects = [{ ...TEXTURE, radius: 4 }, { ...FORMES_DE_BRUIT.MONOTONE }];
  const { contrat15 } = await assembler(doc, 'occurrence aux effets changés');
  const occurrences = diagnosticsDe(contrat15).filter((perte) => /\.pieces\[\d+\]$/.test(perte.contractPath ?? '') && /^[A-Z_]+, /.test(perte.message));
  assert.deepEqual(proprietesDe(occurrences), ['blendMode', 'color', 'density', 'noiseSize', 'noiseSizeVector', 'noiseType', 'type']);
  assert.ok(occurrences.every((perte) => /^variants\[\d+\]\.pieces\[\d+\]$/.test(perte.contractPath ?? '') && perte.message.startsWith('NOISE, ') && perte.message.includes('au chemin du layer ["effet"].')));
  assert.equal(new Set(occurrences.map((perte) => perte.contractPath)).size, 1, 'une seule instance');
  assert.ok(occurrences.every((perte) => !/Dans \d+ variantes/.test(perte.message)), 'aucune perte d’instance ne se regroupe');
  // La texture que la variante porte déjà est la sienne : l'occurrence qui la garde n'a aucune perte de texture.
  assert.equal(diagnosticsDe(contrat15).filter((perte) => /^variants\[/.test(perte.contractPath ?? '') && perte.message.startsWith('TEXTURE, ')).length, 0);
});

// ---- La couverture suit la table --------------------------------------------------------------------------------------------------------

/** Pour chaque type de la ligne « effet » que le moteur n'écrit pas, un double qui porte chaque champ de ses typages. */
const DOUBLES_D_EFFET: Record<string, Record<string, unknown>> = {
  BlurEffectProgressive: { ...FLOU_PROGRESSIF, boundVariables: { radius: alias('labo-epais') } },
  NoiseEffectMonotone: { ...FORMES_DE_BRUIT.MONOTONE, boundVariables: { color: alias('labo-contour') } },
  NoiseEffectDuotone: { ...FORMES_DE_BRUIT.DUOTONE, boundVariables: { color: alias('labo-contour') } },
  NoiseEffectMultitone: { ...FORMES_DE_BRUIT.MULTITONE, boundVariables: { color: alias('labo-contour') } },
  TextureEffect: { ...TEXTURE, boundVariables: { radius: alias('labo-epais') } },
  GlassEffect: { ...VERRE, boundVariables: { radius: alias('labo-epais') } },
  ShaderEffect: { ...SHADER },
};

/** Les propriétés que la table classe « perte » sur la ligne « effet », par type, jamais d'une liste recopiée : `*` se développe par les typages. */
function proprietesDeLaLigneEffet(): Record<string, string[]> {
  const types = new Set(TABLE.filter((entree) => entree.classe === 'perte' && entree.ligne === 'effet').flatMap((entree) => [...typesDeLEntree(entree)]));
  const parType: Record<string, string[]> = {};
  for (const type of types) {
    const proprietes = proprietesDuType(type).filter((propriete) => TABLE[classement(type, propriete)]?.classe === 'perte').sort();
    if (proprietes.length > 0) parType[type] = proprietes;
  }
  return parType;
}

test('les doubles de ce test portent chaque propriété que la table classe « perte » sur la ligne des effets', () => {
  const table = proprietesDeLaLigneEffet();
  const ombres = ['DropShadowEffect', 'InnerShadowEffect'];
  assert.deepEqual(Object.keys(table).filter((type) => !ombres.includes(type)).sort(), Object.keys(DOUBLES_D_EFFET).sort());
  for (const [type, double] of Object.entries(DOUBLES_D_EFFET)) {
    assert.deepEqual(Object.keys(double).filter((propriete) => propriete !== 'visible').sort(), table[type], type);
  }
  assert.ok(!Object.values(table).flat().includes('visible'), 'un effet masqué est neutre pour tous les types');
  assert.ok(!(table.BlurEffectNormal ?? []).includes('blurType'), 'blurType NORMAL est celui des flous publiés');
});

for (const [type, double] of Object.entries(DOUBLES_D_EFFET)) {
  test(`${type} : chaque propriété de la table reçoit sa perte, le type d’effet nommé`, async () => {
    const doc = dessinerLaboratoire('contours');
    poserLesEffets(doc, [double]);
    const { contrat15 } = await assembler(doc, `effet ${type}`);
    const nomApi = String(double.type);
    const pertes = pertesDEffet(contrat15, nomApi);
    assert.deepEqual(proprietesDe(pertes), Object.keys(double).filter((propriete) => propriete !== 'visible').sort());
    assert.ok(pertes.every((perte) => perte.code === PERTE));
    assert.equal(contrat15.meta.coverage.portable, 'partial');
    assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
  });
}

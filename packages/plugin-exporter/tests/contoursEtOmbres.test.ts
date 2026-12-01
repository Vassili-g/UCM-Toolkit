/**
 * Les contours et les ombres du contrat 15.0 (P22, case 5.11a, FORME-CONTRAT-15 §2.14, première et deuxième ligne de la table).
 *
 * Un côté de contour lié à une variable se publie ; un côté non lié reçoit une perte qui nomme `strokeWeight`, sans largeur inventée. Une
 * ombre dont la couleur n'est pas liée reçoit une seule perte par style, au chemin de la couleur dans `effectStyles`, que la variante qui
 * l'emploie soit posée ou non. Chaque propriété que la table de couverture classe « perte » pour un contour ou une ombre produit la sienne.
 * La 14.0 que le moteur publie ne change pas : les propriétés que seule la 15.0 dit n'y entrent ni en diagnostic, ni en couverture.
 *
 * Les dessins sont ceux des laboratoires, aux noms inventés ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { champsInvalidesDuContrat, refusDesPieces, valideurDeSchema } from '@ucm-kit/core/lecteurs';
import type { Contract, ContractDiagnostic } from '@ucm-kit/core/format';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { alias, copie } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { classement, proprietesDuType } from '../../plugin-socle/tests/couvertureFigma.lecture';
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

test('un contour dont chaque côté est lié à une variable publie chaque côté, sans perte de largeur', async () => {
  const doc = dessinerLaboratoire('contours');
  contourParCotes(doc, 'cellule-0', [1, 1, 3, 1], ['Top', 'Right', 'Bottom', 'Left']);
  const { contrat15 } = await assembler(doc, 'contour lié sur quatre côtés');
  assert.deepEqual(contourPublie(contrat15, 0)?.width, {
    top: '{components.laboratoire.fin}',
    right: '{components.laboratoire.fin}',
    bottom: '{components.laboratoire.epais}',
    left: '{components.laboratoire.fin}',
  });
  assert.deepEqual(diagnosticsDe(contrat15).filter((perte) => dansLaPiece(perte) && /\[0\]$/.test(perte.contractPath ?? '') && aLaPropriete('strokeWeight')(perte)), []);
});

test('un contour à côtés non liés et d’épaisseurs différentes reçoit une perte nommant strokeWeight, sans largeur inventée', async () => {
  const doc = dessinerLaboratoire('contours');
  contourParCotes(doc, 'cellule-0', [1, 1, 3, 1], ['Top', 'Right', 'Bottom', 'Left']);
  contourParCotes(doc, 'cellule-1', [1, 2, 3, 4]);
  const { contrat15 } = await assembler(doc, 'contour non lié, côtés différents');
  const contour = contourPublie(contrat15, 1);
  assert.equal(contour?.width, undefined, 'aucune largeur n’est publiée');
  assert.doesNotMatch(JSON.stringify(contour), /\d/, 'aucun nombre ne se glisse dans le contour');
  const pertes = diagnosticsDe(contrat15).filter((perte) => perte.contractPath === 'pieces.Cellule.variants[1]' && aLaPropriete('strokeWeight')(perte));
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].code, PERTE);
  assert.match(pertes[0].message, /^strokeWeight manque à l'adresse \[\]\./);
  assert.match(pertes[0].message, /largeur du contour/);
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('un contour dont trois côtés sont liés publie ces trois côtés et nomme strokeWeight pour le quatrième', async () => {
  const doc = dessinerLaboratoire('contours');
  contourParCotes(doc, 'cellule-0', [1, 1, 3, 2], ['Top', 'Right', 'Bottom']);
  contourParCotes(doc, 'cellule-1', [1, 1, 3, 1], ['Top', 'Right', 'Bottom', 'Left']);
  const { contrat15 } = await assembler(doc, 'contour lié sur trois côtés');
  assert.deepEqual(contourPublie(contrat15, 0)?.width, {
    top: '{components.laboratoire.fin}',
    right: '{components.laboratoire.fin}',
    bottom: '{components.laboratoire.epais}',
  });
  const pertes = diagnosticsDe(contrat15).filter((perte) => perte.contractPath === 'pieces.Cellule.variants[0]' && aLaPropriete('strokeWeight')(perte));
  assert.equal(pertes.length, 1);
  assert.deepEqual(constatsNonCouverts(doc, contrat15), []);
});

test('un contour uniforme non lié reçoit la perte de strokeWeight et ne publie aucune largeur', async () => {
  const doc = dessinerLaboratoire('perte-regroupee');
  const { contrat15 } = await assembler(doc, 'contour uniforme non lié');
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

test('la liste des propriétés de contour que ce test couvre est celle de la table', () => {
  assert.deepEqual(Object.keys(VALEURS_DE_CONTOUR).sort(), proprietesDeContour().sort());
});

for (const [propriete, valeur] of Object.entries(VALEURS_DE_CONTOUR)) {
  test(`${propriete} sur un contour visible reçoit sa perte, nommée, dans la pièce`, async () => {
    const doc = dessinerLaboratoire('contours');
    for (const variante of ['cellule-0', 'cellule-1']) calqueDe(doc, variante).props[propriete] = copie(valeur);
    const { contrat15 } = await assembler(doc, `contour avec ${propriete}`);
    const pertes = diagnosticsDe(contrat15).filter((perte) => dansLaPiece(perte) && aLaPropriete(propriete)(perte));
    assert.ok(pertes.length >= 1, `une perte nomme ${propriete}`);
    assert.ok(pertes.every((perte) => perte.code === PERTE && perte.message.startsWith(`${propriete} manque à l'adresse`)));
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

test('un contour sans peinture visible ne reçoit pas la perte de ses extrémités ni de ses jonctions', async () => {
  const doc = dessinerLaboratoire('contours');
  for (const variante of ['cellule-0', 'cellule-1']) Object.assign(calqueDe(doc, variante).props, { strokes: [], strokeCap: 'ROUND', strokeJoin: 'ROUND' });
  const { contrat15 } = await assembler(doc, 'contour sans peinture');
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

test('l’Exporter montre la perte d’un contour à strokeCap non neutre, que la 14.0 taisait', async () => {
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
  const { contrat15 } = await assembler(avec, 'contour avec strokeCap, strokeJoin, cornerSmoothing');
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

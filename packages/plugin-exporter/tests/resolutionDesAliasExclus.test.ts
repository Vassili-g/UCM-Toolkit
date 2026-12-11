/**
 * Un alias vers une variable que le fichier ne publie pas, écartée par le choix ou de library, suit sa chaîne jusqu'à la
 * première variable exportée et la cite, sinon s'écrit en valeur finale (P23, 1.7, D2). Chaque test échoue sans la règle qu'il nomme.
 * L'équivalence avec l'export complet, sur 200 combinaisons tirées au sort, est dans `equivalenceDeLExportFiltre.test.ts`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { EXTENSION_ALIAS_OPACITE_TOKENS, EXTENSION_MODES_TOKENS, axeDesExtensions } from '@ucm-kit/core/format';
import { catalogueDepuisTokens } from '@ucm-kit/core/controles';
import { cocherUnMode, cocherUneCollection, cocherUneExtension, cocherUneLibrary, rapprocherLeChoix } from '../src/tokens/choix';
import type { EtatDuChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { construireLesTokens } from '../src/tokens/exportTokens';
import type { LectureDesVariables, TokensExport } from '../src/tokens/exportTokens';
import { alias, collection, collectionDistante, extension, rgba, variable, variableDistante } from './fichierDeVariables';
import type { FichierDeVariables } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { valeurFinale } from './aides/equivalenceDeLExport';

type Arbre = Record<string, any>;

const CLE = EXTENSION_ALIAS_OPACITE_TOKENS;
const lire = (sortie: TokensExport): Arbre => JSON.parse(sortie.content);

/** Une couleur composée de Figma : `color` et `opacity` (0 à 100) sont chacune un alias ou une valeur. */
const composee = (couleur: VariableAlias | RGBA, opacite: VariableAlias | number) => ({ color: couleur, opacity: opacite }) as unknown as VariableValue;

/** Les composantes de la couleur, quel que soit l'alpha : comparées à une couleur de Figma. */
const composantes = (c: { r: number; g: number; b: number }) => [c.r, c.g, c.b];

/** Exporte avec le choix tout coché, puis l'état que `exclure` en tire. */
function exporter(
  fichier: FichierDeVariables,
  exclure: (etat: EtatDuChoix, releve: ReleveDesCollections) => EtatDuChoix = (etat) => etat,
  distant: Partial<LectureDesVariables> = {},
) {
  const lecture = lectureDuFichier(avecDesCles(fichier), distant);
  const releve = releverLesCollections(lecture);
  const etat = exclure(rapprocherLeChoix(releve, null), releve);
  const sortie = construireLesTokens(lecture, etat);
  return { sortie, arbre: lire(sortie), lecture };
}

/** Le contenu du même fichier exporté en entier, sans choix : la valeur que l'alias doit retrouver. */
const complet = (fichier: FichierDeVariables, distant: Partial<LectureDesVariables> = {}) => lire(construireLesTokens(lectureDuFichier(fichier, distant)));

const sansLaCollection = (id: string) => (etat: EtatDuChoix) => cocherUneCollection(etat, id, false);

const phrasesBloquantes = (sortie: TokensExport) => sortie.warnings.filter((phrase) => sortie.parties.get(phrase)?.severite === 'danger');

test('un alias direct vers une collection exclue s’écrit en valeur finale', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const fichier = () => ({
    collections: [primitives, semantique],
    variables: [
      variable(primitives, 'rouge', 'color/red', 'COLOR', [rgba(1, 0.25, 0, 1)]),
      variable(semantique, 'fond', 'color/bg', 'COLOR', [alias('rouge')]),
    ],
    textStyles: [],
  });
  const { sortie, arbre } = exporter(fichier(), sansLaCollection('primitives'));
  assert.equal('primitives' in arbre, false);
  assert.deepEqual(arbre.semantic.color.bg.$value, { colorSpace: 'srgb', components: [1, 0.25, 0], alpha: 1 });
  assert.equal(arbre.semantic.color.bg.$type, 'color');
  assert.deepEqual(sortie.warnings, []);
  // Sans exclusion, l'alias reste une référence.
  assert.equal(exporter(fichier()).arbre.semantic.color.bg.$value, '{primitives.color.red}');
});

test('un alias dans un seul mode s’écrit en valeur finale dans ce mode, et reste une référence dans l’autre', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Clair', 'Sombre']);
  const variables = [
    variable(primitives, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
    variable(primitives, 'bleu', 'color/blue', 'COLOR', [rgba(0, 0, 1, 1)]),
    variable(semantique, 'fond', 'color/bg', 'COLOR', [alias('bleu'), alias('rouge')]),
    variable(semantique, 'autre', 'color/other', 'COLOR', [rgba(0, 0, 0, 1), alias('rouge')]),
  ];
  const exportee = collection('exportee', 'Exportee', ['Mode 1']);
  variables.push(variable(exportee, 'gris', 'color/grey', 'COLOR', [rgba(0.5, 0.5, 0.5, 1)]));
  // Le mode Sombre cite une variable exportée, le mode Clair une variable exclue.
  variables.push(variable(semantique, 'mixte', 'color/mixed', 'COLOR', [alias('bleu'), alias('gris')]));
  const { sortie, arbre } = exporter({ collections: [primitives, semantique, exportee], variables, textStyles: [] }, sansLaCollection('primitives'));
  const mixte = arbre.semantic.color.mixed;
  assert.deepEqual(composantes({ r: mixte.$value.components[0], g: mixte.$value.components[1], b: mixte.$value.components[2] }), [0, 0, 1]);
  assert.equal(mixte.$extensions[EXTENSION_MODES_TOKENS].sombre, '{exportee.color.grey}');
  assert.deepEqual(mixte.$extensions[EXTENSION_MODES_TOKENS].clair.components, [0, 0, 1]);
  assert.deepEqual(arbre.semantic.color.other.$extensions[EXTENSION_MODES_TOKENS].sombre.components, [1, 0, 0]);
  assert.deepEqual(sortie.warnings, []);
});

test('une chaîne qui traverse deux collections exclues s’écrit en valeur finale', () => {
  const premiere = collection('premiere', 'Premiere', ['Mode 1']);
  const seconde = collection('seconde', 'Seconde', ['Mode 1']);
  const gardee = collection('gardee', 'Gardee', ['Mode 1']);
  const fichier = {
    collections: [premiere, seconde, gardee],
    variables: [
      variable(seconde, 'bleu', 'color/blue', 'COLOR', [rgba(0, 0, 1, 1)]),
      variable(premiere, 'milieu', 'color/middle', 'COLOR', [alias('bleu')]),
      variable(gardee, 'fond', 'color/bg', 'COLOR', [alias('milieu')]),
    ],
    textStyles: [],
  };
  const { sortie, arbre } = exporter(fichier, (etat) => cocherUneCollection(sansLaCollection('premiere')(etat), 'seconde', false));
  assert.deepEqual(arbre.gardee.color.bg.$value.components, [0, 0, 1]);
  assert.deepEqual(sortie.warnings, []);
});

test('une chaîne qui revient vers une collection exportée cite sa première variable exportée', () => {
  const exportee = collection('exportee', 'Exportee', ['Mode 1']);
  const exclue = collection('exclue', 'Exclue', ['Mode 1']);
  const gardee = collection('gardee', 'Gardee', ['Mode 1']);
  const fichier = {
    collections: [exportee, exclue, gardee],
    variables: [
      variable(exportee, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(exclue, 'milieu', 'color/middle', 'COLOR', [alias('rouge')]),
      variable(gardee, 'fond', 'color/bg', 'COLOR', [alias('milieu')]),
    ],
    textStyles: [],
  };
  const { sortie, arbre } = exporter(fichier, sansLaCollection('exclue'));
  assert.equal(arbre.gardee.color.bg.$value, '{exportee.color.red}');
  assert.deepEqual(sortie.warnings, []);
});

test('trois collections : la chaîne garde le nom du mode de la feuille, puis se replie sur le mode par défaut', () => {
  const feuilles = collection('feuilles', 'Feuilles', ['Clair', 'Sombre']);
  const milieu = collection('milieu', 'Milieu', ['Mode 1']);
  const fond = collection('fond', 'Fond', ['Clair', 'Sombre', 'Autre'], 'Autre');
  const fichier = () => ({
    collections: [feuilles, milieu, fond],
    variables: [
      variable(fond, 'couleur', 'color/base', 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 1, 0, 1), rgba(0, 0, 1, 1)]),
      variable(milieu, 'relais', 'color/relay', 'COLOR', [alias('couleur')]),
      variable(feuilles, 'fond', 'color/bg', 'COLOR', [alias('relais'), alias('relais')]),
    ],
    textStyles: [],
  });
  // Le relais n'a qu'un mode : il garde le nom du mode de la feuille pour la suite de la chaîne, que `Fond` lit sous ce nom.
  const { arbre } = exporter(fichier(), (etat) => cocherUneCollection(cocherUneCollection(etat, 'milieu', false), 'fond', false));
  const modes = arbre.feuilles.color.bg.$extensions[EXTENSION_MODES_TOKENS];
  assert.deepEqual([modes.clair.components, modes.sombre.components], [[1, 0, 0], [0, 1, 0]]);
  // Un nom de mode que la collection lue n'a pas retombe sur son mode par défaut.
  const renomme = collection('feuilles', 'Feuilles', ['Jour', 'Nuit']);
  const fichier2 = {
    collections: [renomme, milieu, fond],
    variables: [
      variable(fond, 'couleur', 'color/base', 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 1, 0, 1), rgba(0, 0, 1, 1)]),
      variable(milieu, 'relais', 'color/relay', 'COLOR', [alias('couleur')]),
      variable(renomme, 'fond', 'color/bg', 'COLOR', [alias('relais'), alias('relais')]),
    ],
    textStyles: [],
  };
  const { arbre: repli } = exporter(fichier2, (etat) => cocherUneCollection(cocherUneCollection(etat, 'milieu', false), 'fond', false));
  assert.deepEqual(repli.feuilles.color.bg.$value.components, [0, 0, 1]);
  assert.deepEqual(repli.feuilles.color.bg.$extensions[EXTENSION_MODES_TOKENS].nuit.components, [0, 0, 1]);
});

test('un mode écarté d’une collection exportée : la feuille de ce mode porte la valeur finale', () => {
  const themes = collection('themes', 'Themes', ['Clair', 'Sombre']);
  const feuilles = collection('feuilles', 'Feuilles', ['Clair', 'Sombre']);
  const fichier = () => ({
    collections: [themes, feuilles],
    variables: [
      variable(themes, 'fond', 'color/bg', 'COLOR', [rgba(1, 1, 1, 1), rgba(0, 0, 0, 1)]),
      variable(feuilles, 'carte', 'color/card', 'COLOR', [alias('fond'), alias('fond')]),
    ],
    textStyles: [],
  });
  const { sortie, arbre } = exporter(fichier(), (etat, releve) => cocherUnMode(etat, 'themes', 'Sombre', false, releve));
  const modes = arbre.feuilles.color.card.$extensions[EXTENSION_MODES_TOKENS];
  assert.equal(modes.clair, '{themes.color.bg}');
  assert.deepEqual(modes.sombre.components, [0, 0, 0]);
  assert.deepEqual(sortie.warnings, []);
  // Il ne reste qu'un mode à `Themes` : elle n'est plus un axe (M12), et la valeur du mode écarté n'est écrite nulle part dans sa feuille.
  assert.equal(EXTENSION_MODES_TOKENS in arbre.themes.color.bg.$extensions, false);
});

test('une couleur composée dont la référence est exclue s’écrit sans référence, avec l’opacité en fraction', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const fichier = () => ({
    collections: [primitives, semantique],
    variables: [
      variable(primitives, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(semantique, 'voile', 'color/veil', 'COLOR', [composee(alias('rouge'), 40)]),
    ],
    textStyles: [],
  });
  const { sortie, arbre } = exporter(fichier(), sansLaCollection('primitives'));
  const voile = arbre.semantic.color.veil;
  assert.deepEqual(voile.$value, { colorSpace: 'srgb', components: [1, 0, 0], alpha: 0.4 });
  assert.deepEqual(voile.$extensions[CLE], { 'mode-1': { opacity: 0.4 } });
  assert.equal(JSON.stringify(voile).includes('null'), false);
  assert.deepEqual(sortie.warnings, []);
  // Le kit lit la couleur brute et l'opacité : la couleur finale se retrouve une seule fois.
  const { catalogue } = catalogueDepuisTokens(arbre);
  const valeur = Object.values(catalogue.variables.find((entree) => entree.nom === 'color/veil')!.valeurs ?? {})[0] as any;
  assert.deepEqual(valeur.opacite, { fraction: 0.4 });
  assert.equal(valeur.valeur.a, 1);
  // La référence exportée reste citée.
  const exporte = exporter(fichier());
  assert.deepEqual(exporte.arbre.semantic.color.veil.$extensions[CLE], { 'mode-1': { reference: '{primitives.color.red}', opacity: 0.4 } });
});

test('une couleur composée dont l’opacité est exclue écrit l’opacité en fraction, sans opacityReference', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const exportee = collection('exportee', 'Exportee', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const fichier = () => ({
    collections: [primitives, exportee, semantique],
    variables: [
      variable(primitives, 'demi', 'opacity/half', 'FLOAT', [50]),
      variable(exportee, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(semantique, 'voile', 'color/veil', 'COLOR', [composee(alias('rouge'), alias('demi'))]),
    ],
    textStyles: [],
  });
  const { sortie, arbre } = exporter(fichier(), sansLaCollection('primitives'));
  assert.deepEqual(arbre.semantic.color.veil.$extensions[CLE], { 'mode-1': { reference: '{exportee.color.red}', opacity: 0.5 } });
  assert.deepEqual(arbre.semantic.color.veil.$value.alpha, 0.5);
  assert.deepEqual(sortie.warnings, []);
  assert.deepEqual(exporter(fichier()).arbre.semantic.color.veil.$extensions[CLE], {
    'mode-1': { reference: '{exportee.color.red}', opacity: 0.5, opacityReference: '{primitives.opacity.half}' },
  });
});

test('une opacité exportée dont la couleur citée, exclue, porte elle-même une opacité : opacityReference est omis et le kit rend le produit', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const exportee = collection('exportee', 'Exportee', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const variables = () => [
    variable(exportee, 'demi', 'opacity/half', 'FLOAT', [50]),
    variable(exportee, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
    variable(primitives, 'voile', 'color/veil', 'COLOR', [composee(alias('rouge'), 40)]),
    variable(semantique, 'carte', 'color/card', 'COLOR', [composee(alias('voile'), alias('demi'))]),
  ];
  const { sortie, arbre } = exporter({ collections: [primitives, exportee, semantique], variables: variables(), textStyles: [] }, sansLaCollection('primitives'));
  const entree = arbre.semantic.color.card.$extensions[CLE]['mode-1'];
  assert.deepEqual(Object.keys(entree), ['reference', 'opacity']);
  assert.equal(entree.reference, '{exportee.color.red}');
  assert.ok(Math.abs(entree.opacity - 0.2) < 1e-12);
  assert.ok(Math.abs(arbre.semantic.color.card.$value.alpha - 0.2) < 1e-12);
  assert.deepEqual(sortie.warnings, []);
  const { catalogue } = catalogueDepuisTokens(arbre);
  const valeur = Object.values(catalogue.variables.find((entree) => entree.nom === 'color/card')!.valeurs ?? {})[0] as any;
  assert.ok(Math.abs(valeur.opacite.fraction - 0.2) < 1e-12, JSON.stringify(valeur));
  assert.equal(valeur.alias, catalogue.variables.find((entree) => entree.nom === 'color/red')!.cle);
});

test('une feuille dont la référence est une couleur composée exportée ne compte son opacité qu’une fois dans le catalogue', () => {
  const exportee = collection('exportee', 'Exportee', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const fichier = {
    collections: [exportee, semantique],
    variables: [
      variable(exportee, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(exportee, 'voile', 'color/veil', 'COLOR', [composee(alias('rouge'), 40)]),
      variable(semantique, 'carte', 'color/card', 'COLOR', [composee(alias('voile'), 50)]),
    ],
    textStyles: [],
  };
  const { arbre } = exporter(fichier);
  const entree = arbre.semantic.color.card.$extensions[CLE]['mode-1'];
  assert.deepEqual(entree, { reference: '{exportee.color.veil}', opacity: 0.5 });
  const { catalogue } = catalogueDepuisTokens(arbre);
  const valeur = (nom: string) => Object.values(catalogue.variables.find((candidat) => candidat.nom === nom)!.valeurs ?? {})[0] as any;
  assert.deepEqual(valeur('color/card').opacite, { fraction: 0.5 });
  assert.deepEqual(valeur('color/veil').opacite, { fraction: 0.4 });
});

test('un alias simple vers une couleur composée exclue : couleur finale, référence exportée, opacité', () => {
  const exportee = collection('exportee', 'Exportee', ['Mode 1']);
  const exclue = collection('exclue', 'Exclue', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const fichier = () => ({
    collections: [exportee, exclue, semantique],
    variables: [
      variable(exportee, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(exclue, 'voile', 'color/veil', 'COLOR', [composee(alias('rouge'), 40)]),
      variable(semantique, 'carte', 'color/card', 'COLOR', [alias('voile')]),
    ],
    textStyles: [],
  });
  const { sortie, arbre } = exporter(fichier(), sansLaCollection('exclue'));
  const carte = arbre.semantic.color.card;
  assert.deepEqual(carte.$value, { colorSpace: 'srgb', components: [1, 0, 0], alpha: 0.4 });
  assert.deepEqual(carte.$extensions[CLE], { 'mode-1': { reference: '{exportee.color.red}', opacity: 0.4 } });
  assert.deepEqual(sortie.warnings, []);
  // Une opacité exportée, seule traversée, se cite : opacityReference.
  const demi = collection('demi', 'Demi', ['Mode 1']);
  const avecVariable = {
    collections: [exportee, exclue, semantique, demi],
    variables: [
      variable(demi, 'opacite', 'opacity/half', 'FLOAT', [40]),
      variable(exportee, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(exclue, 'voile', 'color/veil', 'COLOR', [composee(alias('rouge'), alias('opacite'))]),
      variable(semantique, 'carte', 'color/card', 'COLOR', [alias('voile')]),
    ],
    textStyles: [],
  };
  const { arbre: citee } = exporter(avecVariable, sansLaCollection('exclue'));
  assert.deepEqual(citee.semantic.color.card.$extensions[CLE], {
    'mode-1': { reference: '{exportee.color.red}', opacity: 0.4, opacityReference: '{demi.opacity.half}' },
  });
});

test('un alias simple vers une chaîne qui traverse deux opacités exclues écrit leur produit, sans référence si rien n’est exporté', () => {
  const exclue = collection('exclue', 'Exclue', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const fichier = {
    collections: [exclue, semantique],
    variables: [
      variable(exclue, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 0.5)]),
      variable(exclue, 'voile', 'color/veil', 'COLOR', [composee(alias('rouge'), 50)]),
      variable(exclue, 'brume', 'color/mist', 'COLOR', [composee(alias('voile'), 50)]),
      variable(semantique, 'carte', 'color/card', 'COLOR', [alias('brume')]),
    ],
    textStyles: [],
  };
  const { sortie, arbre } = exporter(fichier, sansLaCollection('exclue'));
  const carte = arbre.semantic.color.card;
  assert.equal(carte.$value.alpha, 0.125);
  assert.deepEqual(carte.$extensions[CLE], { 'mode-1': { opacity: 0.25 } });
  assert.deepEqual(sortie.warnings, []);
  // Le kit lit la couleur brute (alpha 0,5) et l'opacité traversée : 0,5 × 0,25 = 0,125.
  const { catalogue } = catalogueDepuisTokens(arbre);
  const valeur = Object.values(catalogue.variables.find((entree) => entree.nom === 'color/card')!.valeurs ?? {})[0] as any;
  assert.deepEqual(valeur.opacite, { fraction: 0.25 });
  assert.equal(valeur.valeur.a * valeur.opacite.fraction, 0.125);
});

test('une dimension, une graisse, une famille, un easing et un booléen dont la chaîne traverse une collection exclue gardent leur valeur et leur type', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const variables = [
    variable(primitives, 'espace', 'spacing/4', 'FLOAT', [4]),
    variable(primitives, 'gras', 'fontweight/bold', 'STRING', ['Bold']),
    variable(primitives, 'police', 'fontfamily/base', 'STRING', ['Open Sans'], ['FONT_FAMILY']),
    variable(primitives, 'courbe', 'easing/out', 'EASING', [{ type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: 0.4, y1: 0, x2: 0.2, y2: 1 } } as MotionEasing]),
    variable(primitives, 'drapeau', 'flags/visible', 'BOOLEAN', [true]),
    variable(primitives, 'duree', 'timing/fast', 'TIMING', [0.2]),
    variable(primitives, 'opacite', 'opacity/disabled', 'FLOAT', [0.4]),
    variable(semantique, 'interligne', 'lineheight/base', 'FLOAT', [alias('espace')]),
    variable(semantique, 'poids', 'typography/weight', 'STRING', [alias('gras')]),
    variable(semantique, 'famille', 'typography/family', 'STRING', [alias('police')]),
    variable(semantique, 'sortie', 'motion/out', 'EASING', [alias('courbe')]),
    variable(semantique, 'visible', 'flags/shown', 'BOOLEAN', [alias('drapeau')]),
    variable(semantique, 'vite', 'motion/duration', 'TIMING', [alias('duree')]),
    variable(semantique, 'grisee', 'opacity/muted', 'FLOAT', [alias('opacite')]),
  ];
  const fichier = { collections: [primitives, semantique], variables, textStyles: [] };
  const reference = complet(fichier);
  const { sortie, arbre } = exporter(fichier, sansLaCollection('primitives'));
  assert.deepEqual(sortie.warnings, []);
  const chemins = ['lineheight.base', 'typography.weight', 'typography.family', 'motion.out', 'flags.shown', 'motion.duration', 'opacity.muted'];
  const finalDe = (document: Arbre, chemin: string) => valeurFinale(document, `semantic.${chemin}`, {});
  for (const chemin of chemins) {
    const trouve = chemin.split('.').reduce((noeud, segment) => noeud[segment], arbre.semantic);
    const attendu = chemin.split('.').reduce((noeud, segment) => noeud[segment], reference.semantic);
    assert.equal(trouve.$type, attendu.$type, chemin);
    assert.deepEqual(trouve.$value, finalDe(reference, chemin), chemin);
  }
  assert.deepEqual(arbre.semantic.lineheight.base.$value, { value: 4, unit: 'px' });
  assert.equal(arbre.semantic.typography.weight.$value, 700);
  assert.equal(arbre.semantic.typography.family.$type, 'fontFamily');
});

test('un alias vers la variable perdante d’une collision garde le constat d’aujourd’hui', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const autre = collection('autre', 'Autre', ['Mode 1']);
  const fichier = () => ({
    collections: [primitives, semantique, autre],
    variables: [
      variable(primitives, 'gagnante', 'color/same', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(primitives, 'perdante', 'color/same', 'COLOR', [rgba(0, 1, 0, 1)]),
      variable(semantique, 'vers-la-perdante', 'color/pointer', 'COLOR', [alias('perdante')]),
      variable(autre, 'x', 'color/x', 'COLOR', [rgba(0, 0, 0, 1)]),
    ],
    textStyles: [],
  });
  // Une exclusion qui ne touche pas la collision : la perdante reste perdante.
  const { sortie, arbre } = exporter(fichier(), sansLaCollection('autre'));
  assert.equal(arbre.semantic.color.pointer.$value, null);
  const introuvable = sortie.warnings.filter((phrase) => phrase.includes('color/pointer') && phrase.includes('introuvable'));
  assert.equal(introuvable.length, 1, sortie.warnings.join('\n'));
  // Si la collision disparaît avec l'exclusion de sa collection, la variable est une variable écartée comme une autre.
  const { arbre: levee } = exporter(fichier(), sansLaCollection('primitives'));
  assert.deepEqual(levee.semantic.color.pointer.$value.components, [0, 1, 0]);
});

test('un alias vers un easing sans courbe garde le constat d’aujourd’hui, que l’easing soit exporté ou exclu', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const ressort = { type: 'CUSTOM_SPRING', easingFunctionSpring: { bounce: 0.4 } } as MotionEasing;
  const fichier = () => ({
    collections: [primitives, semantique],
    variables: [
      variable(primitives, 'ressort', 'easing/spring', 'EASING', [ressort]),
      variable(semantique, 'sortie', 'motion/out', 'EASING', [alias('ressort')]),
    ],
    textStyles: [],
  });
  const gardee = exporter(fichier());
  assert.equal(gardee.arbre.semantic.motion.out.$value, null);
  assert.equal(gardee.sortie.warnings.filter((phrase) => phrase.includes('« easing/spring », que le fichier de tokens ne publie pas')).length, 1);
  const exclue = exporter(fichier(), sansLaCollection('primitives'));
  assert.equal(exclue.arbre.semantic.motion.out.$value, null);
  const phrases = exclue.sortie.warnings.filter((phrase) => phrase.includes('« easing/spring », que le fichier de tokens ne publie pas'));
  assert.equal(phrases.length, 1, exclue.sortie.warnings.join('\n'));
  assert.ok(phrases[0].startsWith('Variable « motion/out »'));
});

test('un cycle qui traverse des variables exclues donne null et se dit', () => {
  const exclue = collection('exclue', 'Exclue', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const fichier = {
    collections: [exclue, semantique],
    variables: [
      variable(exclue, 'a', 'color/a', 'COLOR', [alias('b')]),
      variable(exclue, 'b', 'color/b', 'COLOR', [alias('a')]),
      variable(semantique, 'fond', 'color/bg', 'COLOR', [alias('a')]),
      variable(semantique, 'voile', 'color/veil', 'COLOR', [composee(alias('a'), 50)]),
    ],
    textStyles: [],
  };
  const { sortie, arbre } = exporter(fichier, sansLaCollection('exclue'));
  assert.equal(arbre.semantic.color.bg.$value, null);
  assert.equal(arbre.semantic.color.veil.$value, null);
  for (const nom of ['color/bg', 'color/veil']) {
    assert.equal(sortie.warnings.filter((phrase) => phrase.startsWith(`Variable « ${nom} »`) && phrase.includes('forment une boucle')).length, 1, nom);
  }
});

test('une cible illisible donne null et se dit, qu’elle vienne d’un identifiant inconnu ou d’une collection de library illisible', () => {
  const semantique = collection('semantique', 'Semantic', ['Mode 1']);
  const distante = collectionDistante('distante', 'Partagee', ['Mode 1'], 'partagee-key');
  const lisible = variableDistante(distante, 'VariableID:lisible/1', 'Fond/base', 'COLOR', [rgba(0, 1, 0, 1)], 'lisible-key');
  const sansCollection = variableDistante(collectionDistante('perdue', 'Perdue', ['Mode 1'], 'perdue-key'), 'VariableID:sans-collection/1', 'Fond/perdu', 'COLOR', [rgba(1, 0, 0, 1)], 'perdu-key');
  const fichier = {
    collections: [semantique],
    variables: [
      variable(semantique, 'inconnue', 'color/unknown', 'COLOR', [alias('VariableID:illisible/1')]),
      variable(semantique, 'perdue', 'color/lost', 'COLOR', [alias(sansCollection.id)]),
      variable(semantique, 'lue', 'color/read', 'COLOR', [alias(lisible.id)]),
    ],
    textStyles: [],
  };
  const { sortie, arbre, lecture } = exporter(fichier, undefined, {
    collectionsDistantes: [distante], variablesDistantes: [lisible, sansCollection],
    variablesIllisibles: new Set(['VariableID:illisible/1']), collectionsDistantesIllisibles: new Set(['perdue']),
  });
  assert.equal(arbre.semantic.color.unknown.$value, null);
  assert.equal(arbre.semantic.color.lost.$value, null);
  assert.deepEqual(arbre.semantic.color.read.$value.components, [0, 1, 0]);
  for (const nom of ['color/unknown', 'color/lost']) {
    assert.equal(sortie.warnings.filter((phrase) => phrase.startsWith(`Variable « ${nom} »`) && phrase.includes('introuvable')).length, 1, nom);
  }
  assert.equal(sortie.warnings.some((phrase) => phrase.includes('color/read')), false);
  const blocages = releverLesCollections(lecture).constats.filter((constat) => constat.bloquant);
  assert.deepEqual(new Set(blocages.map((constat) => constat.cibleId)), new Set(['VariableID:illisible/1', 'perdue']));
});

test('une chaîne qui aboutit à une variable sans valeur dans son mode donne null et se dit', () => {
  const exclue = collection('exclue', 'Exclue', ['Clair', 'Sombre']);
  const semantique = collection('semantique', 'Semantic', ['Clair', 'Sombre']);
  const fichier = {
    collections: [exclue, semantique],
    variables: [
      variable(exclue, 'vide', 'color/empty', 'COLOR', [rgba(1, 0, 0, 1), undefined]),
      variable(semantique, 'fond', 'color/bg', 'COLOR', [alias('vide'), alias('vide')]),
    ],
    textStyles: [],
  };
  const { sortie, arbre } = exporter(fichier, sansLaCollection('exclue'));
  assert.deepEqual(arbre.semantic.color.bg.$extensions[EXTENSION_MODES_TOKENS].sombre, null);
  assert.equal(sortie.warnings.filter((phrase) => phrase.startsWith('Variable « color/bg »') && phrase.includes('n’a pas de valeur dans ce mode')).length, 1);
});

test('une collection exclue à plusieurs modes citée depuis une collection qui n’a pas ces modes est un constat bloquant', () => {
  const exclue = collection('exclue', 'Primitives', ['Clair', 'Sombre']);
  const unSeulMode = collection('un-seul-mode', 'Composants', ['Mode 1']);
  const memesModes = collection('memes-modes', 'Themes', ['Clair', 'Sombre']);
  const fichier = () => ({
    collections: [exclue, unSeulMode, memesModes],
    variables: [
      variable(exclue, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1), rgba(0.5, 0, 0, 1)]),
      variable(unSeulMode, 'bouton', 'button/bg', 'COLOR', [alias('rouge')]),
      variable(memesModes, 'fond', 'color/bg', 'COLOR', [alias('rouge'), alias('rouge')]),
    ],
    textStyles: [],
  });
  const { sortie, arbre } = exporter(fichier(), sansLaCollection('exclue'));
  const bloquants = phrasesBloquantes(sortie);
  assert.equal(bloquants.length, 1, sortie.warnings.join('\n'));
  const point = sortie.parties.get(bloquants[0])!;
  assert.ok(point.titre.includes('« Primitives »'));
  assert.deepEqual(point.elements, ['Composants / button/bg : en Mode 1, cite Primitives / color/red']);
  assert.equal(point.famille, 'fichier');
  // Le fichier reste écrit : la valeur du mode par défaut est celle de l'export complet, et la collection qui a les mêmes modes les garde.
  assert.deepEqual(arbre.composants.button.bg.$value.components, [1, 0, 0]);
  assert.deepEqual(arbre.themes.color.bg.$extensions[EXTENSION_MODES_TOKENS].sombre.components, [0.5, 0, 0]);
  // Rien n'est perdu quand la collection citée est exportée.
  assert.deepEqual(phrasesBloquantes(exporter(fichier()).sortie), []);
});

test('une collection exclue dont les modes portent la même valeur ne perd rien : pas de constat', () => {
  const exclue = collection('exclue', 'Primitives', ['Clair', 'Sombre']);
  const unSeulMode = collection('un-seul-mode', 'Composants', ['Mode 1']);
  const fichier = {
    collections: [exclue, unSeulMode],
    variables: [
      variable(exclue, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1), rgba(1, 0, 0, 1)]),
      variable(unSeulMode, 'bouton', 'button/bg', 'COLOR', [alias('rouge')]),
    ],
    textStyles: [],
  };
  const { sortie } = exporter(fichier, sansLaCollection('exclue'));
  assert.deepEqual(sortie.warnings, []);
});

test('un constat de modes perdus ne nomme que les variables qui perdent quelque chose', () => {
  const exclue = collection('exclue', 'Primitives', ['Clair', 'Sombre']);
  const unSeulMode = collection('un-seul-mode', 'Composants', ['Mode 1']);
  const fichier = {
    collections: [exclue, unSeulMode],
    variables: [
      variable(exclue, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1), rgba(0.5, 0, 0, 1)]),
      variable(exclue, 'gris', 'color/grey', 'COLOR', [rgba(0.5, 0.5, 0.5, 1), rgba(0.5, 0.5, 0.5, 1)]),
      variable(unSeulMode, 'bouton', 'button/bg', 'COLOR', [alias('rouge')]),
      variable(unSeulMode, 'bord', 'button/border', 'COLOR', [alias('gris')]),
      variable(unSeulMode, 'texte', 'button/text', 'COLOR', [rgba(0, 0, 0, 1)]),
    ],
    textStyles: [],
  };
  const { sortie } = exporter(fichier, sansLaCollection('exclue'));
  const [phrase] = phrasesBloquantes(sortie);
  assert.deepEqual(sortie.parties.get(phrase)!.elements, ['Composants / button/bg : en Mode 1, cite Primitives / color/red']);
});

function fichierMarqueEtAmbiance(valeurs: VariableValue[], modes = ['Alpha', 'Beta']): FichierDeVariables {
  const marque = collection('marque', 'Marque', modes);
  const ambiance = collection('ambiance', 'Ambiance', ['Clair', 'Sombre']);
  return {
    collections: [marque, ambiance],
    variables: [
      variable(ambiance, 'fort', 'texte/fort', 'FLOAT', [10, 20]),
      variable(ambiance, 'doux', 'texte/doux', 'FLOAT', [30, 40]),
      variable(marque, 'lien', 'texte/lien', 'FLOAT', valeurs),
    ],
    textStyles: [],
  };
}

test('8.11 un alias vers une collection décochée dans Beta seulement nomme ce mode et sa cible', () => {
  const fichier = fichierMarqueEtAmbiance([5, alias('fort')]);
  const { sortie } = exporter(fichier, sansLaCollection('ambiance'));
  const [phrase] = phrasesBloquantes(sortie);
  const point = sortie.parties.get(phrase)!;
  assert.equal(point.elements?.length, 1);
  const [element] = point.elements!;
  assert.match(element, /Marque \/ texte\/lien/);
  assert.match(element, /Beta/);
  assert.match(element, /Ambiance \/ texte\/fort/);
  assert.doesNotMatch(element, /Alpha/);
});

test('8.11 deux modes qui citent des cibles décochées restent dans un élément ordonné par mode', () => {
  const fichier = fichierMarqueEtAmbiance([alias('fort'), alias('doux')]);
  const { sortie } = exporter(fichier, sansLaCollection('ambiance'));
  const [phrase] = phrasesBloquantes(sortie);
  assert.deepEqual(sortie.parties.get(phrase)!.elements, [
    'Marque / texte/lien : en Alpha, cite Ambiance / texte/fort ; en Beta, cite Ambiance / texte/doux',
  ]);
});

test('8.11 une surcharge nomme son extension et son mode comme dans Figma', () => {
  const fichier = fichierMarqueEtAmbiance([5, 5], ['Marque Alpha', 'Marque Bêta']);
  const [marque] = fichier.collections;
  fichier.collections.push(extension('ete', 'Série Été', marque, marque, { lien: { 1: alias('fort') } }));
  const { sortie } = exporter(fichier, sansLaCollection('ambiance'));
  const [phrase] = phrasesBloquantes(sortie);
  assert.deepEqual(sortie.parties.get(phrase)!.elements, [
    'Marque / texte/lien : en Série Été, Marque Bêta, cite Ambiance / texte/fort',
  ]);
});

test('un mode écarté d’une collection exportée est aussi perdu pour une collection qui n’a pas ce mode', () => {
  const themes = collection('themes', 'Themes', ['Clair', 'Sombre']);
  const unSeulMode = collection('un-seul-mode', 'Composants', ['Mode 1']);
  const memesModes = collection('memes-modes', 'Feuilles', ['Clair', 'Sombre']);
  const fichier = () => ({
    collections: [themes, unSeulMode, memesModes],
    variables: [
      variable(themes, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1), rgba(0.5, 0, 0, 1)]),
      variable(unSeulMode, 'bouton', 'button/bg', 'COLOR', [alias('rouge')]),
      variable(memesModes, 'fond', 'color/bg', 'COLOR', [alias('rouge'), alias('rouge')]),
    ],
    textStyles: [],
  });
  const { sortie } = exporter(fichier(), (etat, releve) => cocherUnMode(etat, 'themes', 'Sombre', false, releve));
  const [phrase] = phrasesBloquantes(sortie);
  const point = sortie.parties.get(phrase)!;
  assert.ok(point.titre.includes('« Themes »'));
  assert.deepEqual(point.elements, ['Composants / button/bg : en Mode 1, cite Themes / color/red']);
});

test('un mode écarté dont la valeur reste lue plus loin par une variable exportée ne perd rien : pas de constat', () => {
  const primitives = collection('primitives', 'Primitives', ['Clair', 'Sombre']);
  const marques = collection('marques', 'Marques', ['Clair', 'Sombre']);
  const themes = collection('themes', 'Themes', ['Clair', 'Sombre']);
  const unSeulMode = collection('un-seul-mode', 'Composants', ['Mode 1']);
  const fichier = () => ({
    collections: [primitives, marques, themes, unSeulMode],
    variables: [
      variable(primitives, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1), rgba(0.5, 0, 0, 1)]),
      variable(marques, 'marque', 'color/brand', 'COLOR', [alias('rouge'), alias('rouge')]),
      variable(themes, 'fond', 'color/bg', 'COLOR', [alias('marque'), alias('marque')]),
      variable(unSeulMode, 'bouton', 'button/bg', 'COLOR', [alias('fond')]),
    ],
    textStyles: [],
  });
  // Themes perd Sombre et Marques s'en va : le fichier écrit Themes / color/bg comme une référence à Primitives, qui garde ses deux modes.
  const { sortie, arbre } = exporter(fichier(), (etat, releve) => cocherUnMode(sansLaCollection('marques')(etat), 'themes', 'Sombre', false, releve));
  assert.equal(arbre.themes.color.bg.$value, '{primitives.color.red}');
  assert.deepEqual(sortie.warnings, []);
  // Primitives perd aussi Sombre : la valeur sombre n'est plus lue nulle part.
  const sans = exporter(fichier(), (etat, releve) => cocherUnMode(cocherUnMode(sansLaCollection('marques')(etat), 'themes', 'Sombre', false, releve), 'primitives', 'Sombre', false, releve));
  assert.equal(phrasesBloquantes(sans.sortie).length, 1, sans.sortie.warnings.join(' | '));
});

test('les valeurs que les extensions de la collection exclue donnent à la variable citée sont perdues : constat bloquant', () => {
  const fichier = (identique: boolean) => {
    const gardee = collection('gardee', 'Composants', ['Mode 1']);
    const racine = collection('exclue', 'Marques', ['Mode 1']);
    return {
      collections: [racine, gardee, extension('corail', 'Corail', racine, racine, { rouge: { 0: identique ? rgba(1, 0, 0, 1) : rgba(1, 0.5, 0.5, 1) } })],
      variables: [
        variable(racine, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
        variable(gardee, 'bouton', 'button/bg', 'COLOR', [alias('rouge')]),
      ],
      textStyles: [],
    };
  };
  const { sortie } = exporter(fichier(false), sansLaCollection('exclue'));
  const [phrase] = phrasesBloquantes(sortie);
  assert.deepEqual(sortie.parties.get(phrase)!.elements, ['Composants / button/bg : en Mode 1, cite Marques / color/red']);
  // Une surcharge qui ne change rien ne perd rien.
  assert.deepEqual(exporter(fichier(true), sansLaCollection('exclue')).sortie.warnings, []);
});

test('une rangée d’extension écartée d’une collection exportée est perdue pour une collection qui en cite une variable', () => {
  const themes = collection('themes', 'Themes', ['Mode 1']);
  const gardee = collection('gardee', 'Composants', ['Mode 1']);
  const corail = extension('corail', 'Corail', themes, themes, { rouge: { 0: rgba(1, 0.5, 0.5, 1) } });
  const fichier = {
    collections: [themes, gardee, corail],
    variables: [
      variable(themes, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(gardee, 'bouton', 'button/bg', 'COLOR', [alias('rouge')]),
    ],
    textStyles: [],
  };
  const { sortie, arbre } = exporter(fichier, (etat, releve) => cocherUneExtension(etat, 'themes', 'Corail', false, releve));
  // Le lecteur lit `{themes.color.red}` : sans la rangée Corail, il lit la valeur de base. Le designer a écarté cette rangée.
  assert.equal(arbre.composants.button.bg.$value, '{themes.color.red}');
  assert.equal(phrasesBloquantes(sortie).length, 1);
});

test('une library décochée donne ses valeurs ; cochée, elle publie la variable atteinte et l’alias la cite', () => {
  const locale = collection('locale', 'Theme', ['Clair', 'Sombre']);
  const distante = collectionDistante('distante', 'Socle partagé', ['Clair', 'Sombre'], 'socle-key');
  const cible = variableDistante(distante, 'VariableID:cible/1', 'Fond/base', 'COLOR', [rgba(1, 1, 1, 1), rgba(0, 0, 0, 1)], 'cible-key');
  const fichier = () => ({
    collections: [locale], variables: [variable(locale, 'fond', 'color/bg', 'COLOR', [alias(cible.id), alias(cible.id)])], textStyles: [],
  });
  const lecturesDistantes = { collectionsDistantes: [distante], variablesDistantes: [cible] };
  const decochee = exporter(fichier(), undefined, lecturesDistantes);
  assert.deepEqual(decochee.arbre.theme.color.bg.$extensions[EXTENSION_MODES_TOKENS].sombre.components, [0, 0, 0]);
  assert.deepEqual(decochee.sortie.warnings, []);
  const cochee = exporter(fichier(), (etat) => cocherUneLibrary(etat, 'socle-key', true), lecturesDistantes);
  // Cochée, la library publie sa variable sous son préfixe, et l'alias la cite au lieu d'écrire sa valeur (1.8).
  assert.equal(cochee.arbre.theme.color.bg.$value, '{socle-partagé.fond.base}');
  assert.deepEqual(cochee.arbre['socle-partagé'].fond.base.$value.components, [1, 1, 1]);
  assert.equal(decochee.arbre['socle-partagé'], undefined);
  // Sans choix, la library est décochée : même résultat qu'avant 1.7 pour un fichier sans library, et une valeur au lieu de `null` sinon (M11).
  assert.deepEqual(lire(construireLesTokens(lectureDuFichier(fichier(), lecturesDistantes))).theme.color.bg.$value.components, [1, 1, 1]);
});

test('une library décochée à plusieurs modes citée depuis une collection sans ces modes est un constat bloquant qui nomme la library', () => {
  const locale = collection('locale', 'Theme', ['Mode 1']);
  const distante = collectionDistante('distante', 'Socle partagé', ['Clair', 'Sombre'], 'socle-key');
  const cible = variableDistante(distante, 'VariableID:cible/1', 'Fond/base', 'COLOR', [rgba(1, 1, 1, 1), rgba(0, 0, 0, 1)], 'cible-key');
  const fichier = { collections: [locale], variables: [variable(locale, 'fond', 'color/bg', 'COLOR', [alias(cible.id)])], textStyles: [] };
  const { sortie } = exporter(fichier, undefined, { collectionsDistantes: [distante], variablesDistantes: [cible] });
  const [phrase] = phrasesBloquantes(sortie);
  const point = sortie.parties.get(phrase)!;
  assert.ok(point.titre.includes('« Socle partagé »'));
  assert.deepEqual(point.elements, ['Theme / color/bg : en Mode 1, cite Socle partagé / Fond/base']);
});

test('un export sans exclusion ni library écrit les mêmes alias qu’avant : la référence reste une référence', () => {
  const primitives = collection('primitives', 'Primitives', ['Mode 1']);
  const semantique = collection('semantique', 'Semantic', ['Clair', 'Sombre']);
  const fichier = {
    collections: [primitives, semantique],
    variables: [
      variable(primitives, 'rouge', 'color/red', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(semantique, 'fond', 'color/bg', 'COLOR', [alias('rouge'), composee(alias('rouge'), 30)]),
    ],
    textStyles: [],
  };
  const { sortie, arbre } = exporter(fichier);
  assert.equal(arbre.semantic.color.bg.$value, '{primitives.color.red}');
  assert.equal(arbre.semantic.color.bg.$extensions[EXTENSION_MODES_TOKENS].clair, '{primitives.color.red}');
  assert.deepEqual(arbre.semantic.color.bg.$extensions[CLE], { sombre: { reference: '{primitives.color.red}', opacity: 0.3 } });
  assert.deepEqual(sortie.warnings, []);
});

test('une opacité exclue à plusieurs modes nomme chaque couleur exportée qui perd ses valeurs', () => {
  const opacites = collection('opacites', 'Opacites', ['Clair', 'Sombre']);
  const feuilles = collection('feuilles', 'Feuilles', ['Mode 1']);
  const fichier = {
    collections: [opacites, feuilles],
    variables: [
      variable(opacites, 'taux', 'opacity/taux', 'FLOAT', [50, 25]),
      variable(feuilles, 'voile', 'color/voile', 'COLOR', [composee(rgba(1, 0, 0, 1), alias('taux'))]),
      variable(feuilles, 'copie', 'color/copie', 'COLOR', [alias('voile')]),
    ], textStyles: [],
  };
  const { sortie } = exporter(fichier, sansLaCollection('opacites'));
  const points = phrasesBloquantes(sortie).map((phrase) => sortie.parties.get(phrase)!);
  assert.equal(points.length, 1);
  assert.deepEqual(points[0].elements, [
    'Feuilles / color/copie : en Mode 1, cite Opacites / opacity/taux',
    'Feuilles / color/voile : en Mode 1, cite Opacites / opacity/taux',
  ]);
});

test('deux collections exclues dont les modes diffèrent nomment toutes les pertes et les relais exportés', () => {
  const premiere = collection('premiere', 'Premiere', ['Clair', 'Sombre']);
  const seconde = collection('seconde', 'Seconde', ['Jour', 'Nuit']);
  const feuilles = collection('feuilles', 'Feuilles', ['Mode 1']);
  const fichier = {
    collections: [premiere, seconde, feuilles],
    variables: [
      variable(seconde, 'source', 'color/source', 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 0, 1, 1)]),
      variable(premiere, 'relais', 'color/relais', 'COLOR', [alias('source'), rgba(0, 1, 0, 1)]),
      variable(feuilles, 'fond', 'color/fond', 'COLOR', [alias('relais')]),
      variable(feuilles, 'copie', 'color/copie', 'COLOR', [alias('fond')]),
    ], textStyles: [],
  };
  const { sortie } = exporter(fichier, (etat) => cocherUneCollection(sansLaCollection('premiere')(etat), 'seconde', false));
  const points = phrasesBloquantes(sortie).map((phrase) => sortie.parties.get(phrase)!);
  assert.equal(points.length, 2);
  for (const point of points) {
    const cible = point.titre.includes('Premiere') ? 'Premiere / color/relais' : 'Seconde / color/source';
    assert.deepEqual(point.elements, [
      `Feuilles / color/copie : en Mode 1, cite ${cible}`,
      `Feuilles / color/fond : en Mode 1, cite ${cible}`,
    ]);
  }
});

test('une extension qui remplace un alias par sa valeur finale ne produit aucun constat de perte', () => {
  const source = collection('source', 'Source', ['Mode 1']);
  const marques = collection('marques', 'Marques', ['Mode 1']);
  const feuilles = collection('feuilles', 'Feuilles', ['Mode 1']);
  const rouge = rgba(1, 0, 0, 1);
  const fichier = {
    collections: [source, marques, feuilles, extension('identique', 'Identique', marques, marques, { relais: { 0: rouge } })],
    variables: [
      variable(source, 'rouge', 'color/rouge', 'COLOR', [rouge]),
      variable(marques, 'relais', 'color/relais', 'COLOR', [alias('rouge')]),
      variable(feuilles, 'fond', 'color/fond', 'COLOR', [alias('relais')]),
    ], textStyles: [],
  };
  const { sortie } = exporter(fichier, sansLaCollection('marques'));
  assert.deepEqual(sortie.warnings, []);
});

for (const cas of [
  {
    nom: 'deux modes qui composent le même alpha ne produisent aucun constat de perte',
    valeurs: [rgba(1, 0, 0, 0.5), composee(alias('rouge'), 50)], pertes: 0,
  },
  {
    nom: 'une variation d’opacité inférieure à un milliardième reste une perte à constater',
    valeurs: [composee(alias('rouge'), 50), composee(alias('rouge'), 50.00000001)], pertes: 1,
  },
]) test(cas.nom, () => {
  const source = collection('source', 'Source', ['Mode 1']);
  const exclue = collection('exclue', 'Exclue', ['Clair', 'Sombre']);
  const feuilles = collection('feuilles', 'Feuilles', ['Mode 1']);
  const fichier = {
    collections: [source, exclue, feuilles],
    variables: [
      variable(source, 'rouge', 'color/rouge', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(exclue, 'voile', 'color/voile', 'COLOR', cas.valeurs),
      variable(feuilles, 'fond', 'color/fond', 'COLOR', [alias('voile')]),
    ], textStyles: [],
  };
  const { sortie } = exporter(fichier, sansLaCollection('exclue'));
  assert.equal(phrasesBloquantes(sortie).length, cas.pertes);
  if (cas.pertes === 0) assert.deepEqual(sortie.warnings, []);
});

test('une chaîne alternant couleurs composées exportées, exclues et de library conserve chaque facteur une fois', () => {
  const exportees = collection('exportees', 'Exportees', ['Clair', 'Sombre']);
  const exclue = collection('exclue', 'Exclue', ['Clair', 'Sombre']);
  const distante = collectionDistante('distante', 'Library', ['Clair', 'Sombre'], 'library-key');
  const source = variableDistante(distante, 'VariableID:source/1', 'color/source', 'COLOR', [
    composee(alias('voile'), 20), composee(alias('voile'), 80),
  ], 'source-key');
  const fichier = {
    collections: [exportees, exclue],
    variables: [
      variable(exportees, 'rouge', 'color/rouge', 'COLOR', [rgba(1, 0, 0, 0.5), rgba(0, 0, 1, 0.5)]),
      variable(exportees, 'voile', 'color/voile', 'COLOR', [composee(alias('rouge'), 40), composee(alias('rouge'), 50)]),
      variable(exclue, 'relais', 'color/relais', 'COLOR', [composee(alias(source.id), 50), composee(alias(source.id), 25)]),
      variable(exportees, 'fond', 'color/fond', 'COLOR', [composee(alias('relais'), 50), composee(alias('relais'), 50)]),
    ], textStyles: [],
  };
  const { arbre, sortie } = exporter(fichier, sansLaCollection('exclue'), { collectionsDistantes: [distante], variablesDistantes: [source] });
  const entrees = arbre.exportees.color.fond.$extensions[CLE];
  assert.deepEqual(entrees, { clair: { reference: '{exportees.color.voile}', opacity: 0.05 }, sombre: { reference: '{exportees.color.voile}', opacity: 0.1 } });
  assert.ok(Math.abs(arbre.exportees.color.fond.$value.alpha - 0.01) < 1e-15);
  const sombre = valeurFinale(arbre, 'exportees.color.fond', { exportees: 'sombre' }) as { alpha: number };
  assert.ok(Math.abs(sombre.alpha - 0.025) < 1e-15);
  assert.deepEqual(sortie.warnings, []);
});

test('un alias de library reprend le type de la racine comme dans l’export où la library est cochée', () => {
  const locale = collection('locale', 'Theme', ['Clair', 'Sombre']);
  const distante = collectionDistante('distante', 'Library', ['Clair', 'Sombre'], 'library-key');
  const cible = variableDistante(distante, 'VariableID:opacite/1', 'opacity/taux', 'FLOAT', [0.2, 0.8], 'opacite-key', ['OPACITY']);
  const feuille = variable(locale, 'locale', 'dimensions/valeur', 'FLOAT', [alias(cible.id), alias(cible.id)]);
  const fichier = { collections: [locale], variables: [feuille], textStyles: [] };
  const { arbre } = exporter(fichier, undefined, { collectionsDistantes: [distante], variablesDistantes: [cible] });
  const reference = complet({ collections: [locale, distante], variables: [feuille, cible], textStyles: [] });
  assert.equal(arbre.theme.dimensions.valeur.$type, 'number');
  assert.equal(arbre.theme.dimensions.valeur.$type, reference.theme.dimensions.valeur.$type);
  for (const mode of ['clair', 'sombre']) assert.equal(valeurFinale(arbre, 'theme.dimensions.valeur', { theme: mode }), valeurFinale(reference, 'theme.dimensions.valeur', { theme: mode, library: mode }));
});

test('une surcharge d’extension remplace la couleur composée de base dans le lecteur d’équivalence', () => {
  const couleurs = collection('couleurs', 'Couleurs', ['Clair', 'Sombre']);
  const fichier = {
    collections: [couleurs, extension('autre', 'Autre', couleurs, couleurs, { voile: { 0: rgba(0, 0, 1, 0.8) } })],
    variables: [
      variable(couleurs, 'rouge', 'color/rouge', 'COLOR', [rgba(1, 0, 0, 1), rgba(1, 0, 0, 1)]),
      variable(couleurs, 'voile', 'color/voile', 'COLOR', [composee(alias('rouge'), 50), composee(alias('rouge'), 50)]),
    ], textStyles: [],
  };
  const { arbre } = exporter(fichier);
  assert.deepEqual(valeurFinale(arbre, 'couleurs.color.voile', { couleurs: 'clair', [axeDesExtensions('couleurs')]: 'autre' }), {
    colorSpace: 'srgb', components: [0, 0, 1], alpha: 0.8,
  });
});

test('le lecteur d’équivalence conserve une variation d’alpha inférieure à un milliardième', () => {
  const couleurs = collection('couleurs', 'Couleurs', ['Mode 1']);
  const fichier = {
    collections: [couleurs],
    variables: [
      variable(couleurs, 'rouge', 'color/rouge', 'COLOR', [rgba(1, 0, 0, 1)]),
      variable(couleurs, 'voile', 'color/voile', 'COLOR', [composee(alias('rouge'), 50.00000001)]),
    ], textStyles: [],
  };
  const { arbre } = exporter(fichier);
  const voile = valeurFinale(arbre, 'couleurs.color.voile', {}) as { alpha: number };
  assert.equal(voile.alpha, arbre.couleurs.color.voile.$value.alpha);
});

test('des modes par défaut différents entre la feuille et la collection exclue ne masquent aucune perte', () => {
  const exclue = collection('exclue', 'Exclue', ['Clair', 'Sombre'], 'Sombre');
  const feuilles = collection('feuilles', 'Feuilles', ['Clair']);
  const relais = collection('relais', 'Relais', ['Mode 1']);
  const fichier = {
    collections: [exclue, feuilles, relais],
    variables: [
      variable(exclue, 'source', 'color/source', 'COLOR', [rgba(1, 0, 0, 1), rgba(0, 0, 1, 1)]),
      variable(feuilles, 'fond', 'color/fond', 'COLOR', [alias('source')]),
      variable(relais, 'copie', 'color/copie', 'COLOR', [alias('fond')]),
    ], textStyles: [],
  };
  const { sortie, arbre } = exporter(fichier, sansLaCollection('exclue'));
  assert.deepEqual(arbre.feuilles.color.fond.$value.components, [1, 0, 0]);
  const points = phrasesBloquantes(sortie).map((phrase) => sortie.parties.get(phrase)!);
  assert.equal(points.length, 1);
  assert.deepEqual(points[0].elements, [
    'Feuilles / color/fond : en Clair, cite Exclue / color/source',
    'Relais / color/copie : en Mode 1, cite Exclue / color/source',
  ]);
});

test('un alias vers une collection exclue posé dans un mode non défaut d’une autre collection à modes perd ses modes : constat bloquant', () => {
  // Recette 8.4 : une feuille de Theme cite Mode (Clair, Sombre), décochée, dans sa seule marque Blank. Aucun contexte où un
  // seul nom de mode vaut pour tous les axes ne réunit Blank et Sombre : la perte ne se voyait que dans leur produit.
  const exclue = collection('exclue', 'Mode', ['Clair', 'Sombre']);
  const marques = collection('marques', 'Theme', ['Intencial', 'Blank']);
  const fichier = {
    collections: [exclue, marques],
    variables: [
      variable(exclue, 'succes', 'success/dark', 'COLOR', [rgba(0, 0.5, 0, 1), rgba(0, 0.2, 0, 1)]),
      variable(marques, 'fond', 'button/bg', 'COLOR', [rgba(1, 1, 1, 1), alias('succes')]),
    ],
    textStyles: [],
  };
  const { sortie } = exporter(fichier, sansLaCollection('exclue'));
  const points = phrasesBloquantes(sortie).map((phrase) => sortie.parties.get(phrase)!);
  assert.equal(points.length, 1, sortie.warnings.join('\n'));
  assert.ok(points[0].titre.includes('« Mode »'));
  assert.deepEqual(points[0].elements, ['Theme / button/bg : en Blank, cite Mode / success/dark']);
});

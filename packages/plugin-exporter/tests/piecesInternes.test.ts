/**
 * Les lois des pièces internes et le test d'ensemble du moteur (P22, case 5.8, FORMAT.md « Pièces internes (15.0) », §2.13).
 *
 * `lois.ts` juge chaque contrat que le moteur fabrique : occurrences masquées, effacements, boîte du slot, cardinalité des renvois,
 * chaînes d'identifiants, pertes des variantes non posées, accord entre les constats du dessin et les pertes publiées. Ce fichier
 * fixe, sur les dessins des laboratoires, les attentes que le banc ne dit pas, et prouve que chaque loi refuse son défaut.
 * Les dessins sont inventés ; aucun contrat commité.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les contrats 15.0 se lisent ici comme des JSON. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHAMPS_DE_BOITE } from '@ucm-kit/core/lecteurs/navigateur';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import { assemblerLeDocument, masqueeEnDur, masqueeParUneProp } from './aides/documentDuBanc';
import { CLES_D_UN_RENVOI, ecartsDesConstatsDuDessin, verifierLesLoisDesPieces, verifierLesRegistresDesConstats } from './lois';

/** Chaque dessin des laboratoires. */
const DESSINS: DessinLaboratoire[] = [
  'deux-tailles', 'non-expose', 'axes-propres', 'prefixe', 'detail', 'exposition-partielle', 'partage', 'effacement', 'imbrique', 'liaison',
  'boite', 'valeurs', 'slot-hote', 'slot-piece', 'icones', 'sans-choix', 'contours', 'source-deux-niveaux', 'dependance-exposee',
  'echange-illisible', 'selection-absente', 'selection-double', 'selection-double-identique', 'matrice-clairsemee', 'trois-niveaux',
  'axe-trois-niveaux', 'echange-piece', 'echange-expose', 'structure-differente', 'structure-imposee', 'etat-impose', 'etat-commun',
  'collision-axe', 'deux-expositions', 'textes-differents', 'textes-meme-valeur', 'appariement', 'bascule',
  'bascule-imposee', 'bascule-commune', 'intermediaire', 'valeur-par-variant', 'mode-inerte', 'mode-efficace', 'apercu', 'glyphe',
  'piece-absente', 'pose-arrivee', 'axe-impose', 'axe-egal', 'perte-regroupee', 'exposition-interieure', 'apercus-remplaces',
  'apercu-sans-instance', 'apercu-poses-separees', 'apercu-axe-expose', 'icones-bouton', 'icones-bloc-propre', 'icone-hote',
];

const contratDe = async (doc = dessinerLaboratoire('boite')): Promise<any> => (await assemblerLeDocument(doc)).contrat15;
const clone = <T>(valeur: T): T => structuredClone(valeur);

test('les racines de l’hôte et des pièces sans auto layout omettent layout', async () => {
  const doc = dessinerLaboratoire('boite');
  for (const noeud of doc.noeuds) {
    if (noeud.type === 'COMPONENT' || noeud.type === 'INSTANCE') noeud.props.layoutMode = 'NONE';
  }
  const contrat = await contratDe(doc);
  const proprietaires = [contrat, ...Object.values(contrat.pieces ?? {})] as any[];
  assert.ok(proprietaires.length > 1);
  for (const proprietaire of proprietaires) {
    for (const variant of proprietaire.variants) {
      const structure = contrat.viewStructures[contrat.variantViews[variant.view].structure];
      assert.equal('layout' in structure, false, proprietaire.name);
    }
  }
});

test('les constats écartés de la racine d’une occurrence quittent les deux registres', async () => {
  const { interne } = await assemblerLeDocument(dessinerLaboratoire('boite'));
  verifierLesRegistresDesConstats(interne);
  for (const registre of ['localisations', 'parties'] as const) {
    const orphelins = new Map<string, unknown>(interne[registre]);
    orphelins.set('constat absent des warnings', null);
    assert.throws(() => verifierLesRegistresDesConstats({ ...interne, [registre]: orphelins }), /constat orphelin/);
  }
});

test('la liste des champs de boîte du kit égale celle de la loi indépendante', () => {
  const source = readFileSync(join(__dirname, 'lois.ts'), 'utf8');
  const declaration = /const CHAMPS_DE_LA_BOITE = \[([^\]]+)\]/.exec(source);
  assert.ok(declaration, 'la loi garde son oracle indépendant');
  const champsDeLaLoi = [...declaration[1].matchAll(/'([^']+)'/g)].map(([, champ]) => champ);
  assert.deepEqual(CHAMPS_DE_BOITE, champsDeLaLoi);
});

for (const dessin of DESSINS) {
  test(`${dessin} : le contrat passe les lois des pièces, et le dessin s'accorde avec les pertes publiées`, async () => {
    const doc = dessinerLaboratoire(dessin);
    const contrat = await contratDe(doc);
    verifierLesLoisDesPieces(contrat, dessin);
    assert.deepEqual(ecartsDesConstatsDuDessin(doc, contrat), [], dessin);
  });
}

// ---- Critère de fin 1 : toutes les variantes et toutes les propriétés de la pièce ----------------------------------------------

test('une pièce à trois variantes dont l’hôte n’en pose qu’une publie les trois variantes et toutes ses propriétés', async () => {
  const contrat = await contratDe(dessinerLaboratoire('matrice-clairsemee'));
  const entree = contrat.pieces.Cellule;
  assert.deepEqual(entree.variants.map((v: any) => v.values), [
    { size: 'small', selected: 'false' }, { size: 'small', selected: 'true' }, { size: 'large', selected: 'false' },
  ]);
  const citees = contrat.variants.flatMap((v: any) => (v.pieces ?? []).map((r: any) => r.variant));
  assert.equal(new Set(citees).size, 1, 'l’hôte ne pose qu’une des trois');
  assert.ok(Object.keys(entree.props).length > 0);
  assert.equal(entree.variants.length, 3);
});

// ---- Critère de fin 2 : le renvoi cite sa variante sans recopier sa description ----------------------------------------------------

test('chaque renvoi ne porte que son identité, sa variante, sa vue et ses valeurs, sans la description de la variante citée', async () => {
  const contrat = await contratDe(dessinerLaboratoire('deux-expositions'));
  for (const renvoi of contrat.variants[0].pieces) {
    assert.deepEqual(Object.keys(renvoi).filter((cle) => !CLES_D_UN_RENVOI.has(cle)), []);
    assert.equal(renvoi.structure, undefined);
    assert.equal(renvoi.props, undefined);
  }
  const mutant = clone(contrat);
  mutant.variants[0].pieces[0].props = { copie: {} };
  assert.throws(() => verifierLesLoisDesPieces(mutant, 'recopie'), /recopie « props »/);
});

// ---- Cardinalité, occurrences masquées -----------------------------------------------------------------------------------------

test('une pièce masquée par une propriété garde son renvoi, une pièce masquée en dur n’en a aucun', async () => {
  const contrat = await contratDe(masqueeEnDur(masqueeParUneProp(dessinerLaboratoire('boite'))));
  const [premier, second] = contrat.variants;
  assert.deepEqual(premier.pieces.map((r: any) => r.slotPath), [['cellule']]);
  assert.equal(second.pieces, undefined);
  const structure = contrat.viewStructures[contrat.variantViews[premier.view].structure];
  assert.equal(structure.children[0].visibilityProp, 'voir');
  verifierLesLoisDesPieces(contrat, 'masquée');
});

test('la cardinalité refuse un renvoi manquant, un renvoi en trop et un doublon', async () => {
  const contrat = await contratDe(dessinerLaboratoire('icones'));
  assert.deepEqual(contrat.variants[0].pieces.map((r: any) => r.slotPath), [['cellule'], ['cellule-2']]);
  const manquant = clone(contrat);
  manquant.variants[0].pieces.pop();
  assert.throws(() => verifierLesLoisDesPieces(manquant, 'manquant'), /un renvoi par slot piece/);
  const double = clone(contrat);
  double.variants[0].pieces[1].slotPath = ['cellule'];
  assert.throws(() => verifierLesLoisDesPieces(double, 'double'), /un renvoi par slot piece/);
  const enTrop = clone(contrat);
  enTrop.variants[0].pieces.push({ ...enTrop.variants[0].pieces[0], slotPath: ['absent'] });
  assert.throws(() => verifierLesLoisDesPieces(enTrop, 'en trop'), /un renvoi par slot piece/);
});

// ---- Effacements -----------------------------------------------------------------------------------------------------------------

test('une occurrence qui efface le contour de sa variante publie une feuille sans contour, et la variante citée garde le sien', async () => {
  const contrat = await contratDe(dessinerLaboratoire('effacement'));
  const [renvoi] = contrat.variants[0].pieces;
  assert.equal(renvoi.strokes, undefined);
  assert.deepEqual(Object.keys(renvoi.tokens), ['depart']);
  const citee = contrat.pieces.Cellule.variants.find((v: any) => v.nodeId === renvoi.variant);
  assert.deepEqual(Object.keys(citee.strokes), ['contour']);
  const mutant = clone(contrat);
  mutant.variants[0].pieces[0].strokes = { contour: '{components.laboratoire.contour}' };
  assert.throws(() => verifierLesLoisDesPieces(mutant, 'contour recopié'), /strokes/);
  const vide = clone(contrat);
  vide.variants[0].pieces[0].tokens = {};
  assert.throws(() => verifierLesLoisDesPieces(vide, 'feuille vide'), /tokens vide/);
});

// ---- Boîte prioritaire -----------------------------------------------------------------------------------------------------------

test('la boîte posée par l’hôte est celle du slot, et la racine de la vue de l’occurrence ne la contredit pas', async () => {
  const contrat = await contratDe(dessinerLaboratoire('boite'));
  const structure = contrat.viewStructures[contrat.variantViews[contrat.variants[0].view].structure];
  const [slot] = structure.children;
  assert.deepEqual(
    { rotation: slot.rotation, opacity: slot.opacity, bounds: slot.bounds },
    { rotation: '12deg', opacity: '{components.laboratoire.opacite}', bounds: { maxWidth: '{components.laboratoire.borne}' } },
  );
  verifierLesLoisDesPieces(contrat, 'boîte');
  const vue = contrat.viewStructures[contrat.variantViews[contrat.variants[0].pieces[0].view].structure];
  assert.equal(vue.children.every((e: any) => e.piece === undefined), true);
  const racineDe = (c: any) => c.viewStructures[c.variantViews[c.variants[0].pieces[0].view].structure];
  const mutants: Array<[string, (c: any) => void, RegExp]> = [
    ['opacité de la racine changée', (c) => { racineDe(c).opacity = '0.5'; }, /opacity/],
    ['rotation ajoutée à la racine', (c) => { racineDe(c).rotation = '3deg'; }, /rotation/],
    ['bornes de la racine changées', (c) => { racineDe(c).bounds = { maxWidth: '1px' }; }, /bounds/],
  ];
  for (const [nom, muter, message] of mutants) {
    const mutant = clone(contrat);
    muter(mutant);
    assert.throws(() => verifierLesLoisDesPieces(mutant, nom), message, nom);
  }
});

// ---- Chaînes d'identifiants -----------------------------------------------------------------------------------------------------

test('un renvoi imbriqué prolonge l’identifiant de son parent, et la loi refuse une chaîne rompue', async () => {
  const contrat = await contratDe(dessinerLaboratoire('imbrique'));
  const [occurrence] = contrat.variants[0].pieces;
  assert.equal(occurrence.nodeId, 'pose');
  assert.deepEqual(occurrence.pieces.map((r: any) => r.nodeId), [idDeCopie('pose', 'interieur-0')]);
  const rompue = clone(contrat);
  rompue.variants[0].pieces[0].pieces[0].nodeId = 'ailleurs';
  assert.throws(() => verifierLesLoisDesPieces(rompue, 'chaîne rompue'), /ne prolonge pas/);
  const repetee = clone(contrat);
  repetee.variants[0].pieces.push(clone(repetee.variants[0].pieces[0]));
  assert.throws(() => verifierLesLoisDesPieces(repetee, 'identifiant répété'));
});

test('une perte de contour regroupée couvre les variantes de la pièce que l’hôte ne pose pas', async () => {
  const contrat = await contratDe(dessinerLaboratoire('perte-regroupee'));
  const posees = new Set(contrat.variants.flatMap((v: any) => (v.pieces ?? []).map((r: any) => r.variant)));
  assert.deepEqual([...posees], ['cellule-0']);
  const [perte] = contrat.meta.diagnostics.filter((d: any) => d.figma?.property === 'strokeWeight');
  assert.equal(perte.contractPath, 'pieces.Cellule.variants');
  assert.deepEqual(perte.slotPath, ['cadre']);
  assert.match(perte.message, /Dans 3 variantes\.$/);
  assert.equal(contrat.pieces.Cellule.variants.length, 4, 'les quatre variantes sont publiées, trois seulement portent le calque');
});

test('deux pièces de même nom de code bloquent l’export', async () => {
  await assert.rejects(() => contratDe(dessinerLaboratoire('collision-piece')), /même nom dans le code/);
});

// ---- Pertes ---------------------------------------------------------------------------------------------------------------------

test('la loi refuse une perte qui vise un variant, une pièce ou un renvoi inexistant, et une couverture complète malgré une perte', async () => {
  const contrat = await contratDe(dessinerLaboratoire('slot-piece'));
  assert.ok(contrat.meta.diagnostics.some((d: any) => d.contractPath === 'variants[0].pieces[0]'));
  for (const chemin of ['variants[99].pieces[0]', 'variants[0].pieces[7]', 'pieces.Absente.variants[0]', 'pieces.Cellule.variants[99]']) {
    const mutant = clone(contrat);
    mutant.meta.diagnostics.find((d: any) => d.contractPath === 'variants[0].pieces[0]').contractPath = chemin;
    assert.throws(() => verifierLesLoisDesPieces(mutant, chemin), /./, chemin);
  }
  const complet = clone(contrat);
  complet.meta.coverage.portable = 'complete';
  assert.throws(() => verifierLesLoisDesPieces(complet, 'couverture'), /couverture complète/);
});

test('un renvoi qui cite une variante absente de son entrée est refusé', async () => {
  const mutant = clone(await contratDe());
  mutant.variants[0].pieces[0].variant = 'inconnue';
  assert.throws(() => verifierLesLoisDesPieces(mutant, 'variante inconnue'), /cite « inconnue »/);
});

// ---- Accord entre les constats du dessin et les pertes publiées (§2.13, dernier paragraphe) ---------------------------------------

test('retirer la perte d’un SLOT rempli ou d’un mode forcé efficace laisse un constat du dessin', async () => {
  for (const [dessin, objet] of [['slot-piece', 'SLOT'], ['mode-efficace', 'explicitVariableModes']] as const) {
    const doc = dessinerLaboratoire(dessin);
    const contrat = await contratDe(doc);
    assert.deepEqual(ecartsDesConstatsDuDessin(doc, contrat), [], dessin);
    const sans = clone(contrat);
    sans.meta.diagnostics = sans.meta.diagnostics.filter((d: any) => objet === 'SLOT' ? !String(d.message).includes('slot') : d.figma?.property !== objet);
    assert.ok(sans.meta.diagnostics.length < contrat.meta.diagnostics.length, `${dessin} : une perte nomme ${objet}`);
    assert.ok(ecartsDesConstatsDuDessin(doc, sans).some((e) => e.identite.includes(objet)), `${dessin} : le constat manque`);
  }
});

/** Les contraintes relatives aux colonnes ou rangées reçoivent une perte, au maître ou au seul renvoi qui les change. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Contract, ContractDiagnostic } from '@ucm-kit/core/format';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, echanger, idDeCopie, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { copie } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { TABLE } from '../../plugin-socle/tests/couvertureFigma.table';
import { assemblerEnVerifiant } from './aides/documentDuBanc';

const COLONNES = { pattern: 'COLUMNS', alignment: 'STRETCH', count: 4, gutterSize: 8 };
const RANGEES = { ...COLONNES, pattern: 'ROWS' };
const GRILLE = { pattern: 'GRID', sectionSize: 8 };
const pertesDe = (contrat: Contract): ContractDiagnostic[] => (contrat.meta.diagnostics ?? []).filter((d) => d.figma?.property === 'layoutGrids');

function dessiner(grilles: Record<string, unknown>[], contraintes?: Record<string, string>, mode = 'NONE', variantes = ['cellule-0', 'cellule-1']): DocumentGenere {
  const doc = dessinerLaboratoire('contours');
  for (const variante of variantes) {
    poserUnCalque(doc, variante, { id: `repere-${variante}`, type: 'FRAME', name: 'Repère', props: { layoutMode: mode, layoutGrids: copie(grilles) } });
    if (contraintes) poserUnCalque(doc, `repere-${variante}`, {
      id: `enfant-${variante}`, type: 'FRAME', name: 'Enfant',
      props: { constraints: copie(contraintes), layoutSizingHorizontal: 'FIXED', boundVariables: { width: { type: 'VARIABLE_ALIAS', id: 'labo-largeur' } } },
    });
  }
  return doc;
}

function verifierLaPerte(contrat: Contract): void {
  const pertes = pertesDe(contrat);
  assert.equal(pertes.length, 1, JSON.stringify(pertes));
  assert.equal(pertes[0].code, 'UCM_PORTABLE_PROJECTION_WARNING');
  assert.equal(pertes[0].contractPath, 'pieces.Cellule.variants');
  assert.match(pertes[0].message, /^Layout grid n’est pas transmis au chemin du layer \["repère","enfant"\]/);
  assert.match(pertes[0].message, /Dans 2 variantes\.$/);
  assert.equal(contrat.meta.coverage.portable, 'partial');
}

test('une grille sans enfant contraint ne perd rien', async () => {
  for (const grille of [COLONNES, RANGEES, GRILLE]) {
    const { contrat15 } = await assemblerEnVerifiant(dessiner([grille]), 'grille seule');
    assert.deepEqual(pertesDe(contrat15), []);
  }
});

test('un enfant contraint aux colonnes reçoit une perte nommant layoutGrids', async () => {
  for (const horizontal of ['STRETCH', 'SCALE', 'MAX']) {
    const { contrat15 } = await assemblerEnVerifiant(dessiner([COLONNES], { horizontal, vertical: 'MIN' }), 'colonnes');
    verifierLaPerte(contrat15);
  }
});

test('une rangée compte sur l’axe vertical', async () => {
  const { contrat15 } = await assemblerEnVerifiant(dessiner([RANGEES], { horizontal: 'MIN', vertical: 'STRETCH' }), 'rangées');
  verifierLaPerte(contrat15);
});

test('une grille masquée compte', async () => {
  const { contrat15 } = await assemblerEnVerifiant(dessiner([{ ...COLONNES, visible: false }], { horizontal: 'MAX', vertical: 'MIN' }), 'colonnes masquées');
  verifierLaPerte(contrat15);
});

test('une grille GRID ne change pas les contraintes', async () => {
  const { contrat15 } = await assemblerEnVerifiant(dessiner([GRILLE], { horizontal: 'STRETCH', vertical: 'STRETCH' }), 'repérage GRID');
  assert.deepEqual(pertesDe(contrat15), []);
});

test('un enfant en auto layout n’est pas contraint', async () => {
  const { contrat15 } = await assemblerEnVerifiant(dessiner([COLONNES], { horizontal: 'STRETCH', vertical: 'MIN' }, 'HORIZONTAL'), 'en flux');
  assert.deepEqual(pertesDe(contrat15), []);
});

test('les deux axes ne produisent qu’une perte par enfant', async () => {
  const { contrat15 } = await assemblerEnVerifiant(dessiner([COLONNES, RANGEES], { horizontal: 'STRETCH', vertical: 'STRETCH' }), 'deux axes');
  verifierLaPerte(contrat15);
});

test('l’auto layout GRID garde ses pistes', async () => {
  const doc = dessiner([], { horizontal: 'STRETCH', vertical: 'STRETCH' }, 'GRID');
  for (const variante of ['cellule-0', 'cellule-1']) {
    Object.assign(calqueDe(doc, `repere-${variante}`).props, {
      gridColumnCount: 2, gridRowCount: 1,
      gridColumnSizes: [{ type: 'FLEX', value: 1 }, { type: 'FIXED', value: 120 }],
      gridRowSizes: [{ type: 'HUG' }],
      boundVariables: { gridColumnGap: { type: 'VARIABLE_ALIAS', id: 'labo-fin' }, gridRowGap: { type: 'VARIABLE_ALIAS', id: 'labo-fin' } },
    });
    delete calqueDe(doc, `repere-${variante}`).props.layoutGrids;
    Object.assign(calqueDe(doc, `enfant-${variante}`).props, { gridColumnSpan: 2, gridRowSpan: 1, gridColumnAnchorIndex: 0, gridRowAnchorIndex: 0 });
  }
  const { contrat15 } = await assemblerEnVerifiant(doc, 'auto layout GRID');
  assert.deepEqual(pertesDe(contrat15), []);
  const structures = Object.values(contrat15.viewStructures as Contract['viewStructures']);
  const repere = structures.flatMap((s) => s.children ?? []).find((s) => s.slot === 'repère');
  assert.ok(repere, JSON.stringify(structures));
  assert.deepEqual(repere.columnSizes, ['1fr', '120px']);
  assert.deepEqual(repere.rowSizes, ['fit-content(100%)']);
  assert.equal(repere.columnGap, '{components.laboratoire.fin}');
  assert.equal(repere.rowGap, '{components.laboratoire.fin}');
  assert.equal(repere.children?.[0].columnSpan, 2);
});

test('une variante non posée garde sa perte', async () => {
  const doc = dessiner([COLONNES], { horizontal: 'MAX', vertical: 'MIN' }, 'NONE', ['cellule-1']);
  echanger(doc, 'pose-seconde', 'cellule-0');
  const { contrat15 } = await assemblerEnVerifiant(doc, 'variante non posée');
  const pertes = pertesDe(contrat15);
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].contractPath, 'pieces.Cellule.variants[1]');
  assert.match(pertes[0].message, /\["repère","enfant"\]/);
});

test('une occurrence égale à sa variante n’a pas de perte de renvoi ; une grille ajoutée sur l’occurrence en a une', async () => {
  for (const changement of ['egal', 'ajout', 'changement']) {
    const doc = dessiner(changement === 'ajout' ? [] : [COLONNES], { horizontal: 'MAX', vertical: 'MIN' });
    echanger(doc, 'pose', 'cellule-0');
    echanger(doc, 'pose-seconde', 'cellule-1');
    if (changement !== 'egal') calqueDe(doc, idDeCopie('pose-seconde', 'repere-cellule-1')).props.layoutGrids = [{ ...COLONNES, count: changement === 'ajout' ? 4 : 6 }];
    const { contrat15 } = await assemblerEnVerifiant(doc, `occurrence ${changement}`);
    const pertes = pertesDe(contrat15).filter((d) => /^variants\[\d+\]\.pieces\[\d+\]$/.test(d.contractPath ?? ''));
    assert.equal(pertes.length, changement === 'egal' ? 0 : 1, JSON.stringify(pertesDe(contrat15)));
    if (changement !== 'egal') {
      assert.equal(pertes[0].contractPath, 'variants[0].pieces[1]');
      assert.match(pertes[0].message, /\["repère","enfant"\]/);
      assert.equal(pertes[0].code, 'UCM_PORTABLE_PROJECTION_WARNING');
    }
  }
});

test('les sous-champs des grilles ne se rendent pas seuls, sans retirer les propriétés voisines', () => {
  for (const type of ['RowsColsLayoutGrid', 'GridLayoutGrid']) {
    const entree = TABLE.find((e) => e.types !== 'noeuds' && e.types.includes(type));
    assert.equal(entree?.proprietes, '*');
    assert.equal(entree?.classe, 'sans-objet');
    assert.match(entree?.raison ?? '', /enfant contraint/);
  }
  const voisins = ['layoutGrids', 'gridAutoTracks', 'gridItemsPositioning', 'counterAxisAlignContent', 'targetAspectRatio'];
  for (const propriete of voisins) assert.ok(TABLE.some((e) => e.classe === 'perte' && e.proprietes !== '*' && e.proprietes.includes(propriete)), propriete);
});


test('gridStyleId est une donnée indirecte dont layoutGrids porte l’effet', async () => {
  const entree = TABLE.find(e => e.types === 'noeuds' && e.proprietes !== '*' && e.proprietes.includes('gridStyleId'));
  assert.equal(entree?.classe, 'sans-objet');
  assert.match(entree?.raison ?? '', /layoutGrids/);
  const doc = dessiner([]);
  calqueDe(doc, 'cellule-0').props.gridStyleId = 'style-grille-invente';
  const { contrat } = await assemblerEnVerifiant(doc, 'identifiant de grille seul');
  assert.ok(!(contrat.meta.diagnostics ?? []).some((d: ContractDiagnostic) => d.figma?.property === 'gridStyleId'));
});

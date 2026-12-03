/**
 * Les transformations et les types de nœuds du contrat 15.0 (P22, case 5.11c, FORME-CONTRAT-15 §2.14).
 *
 * Un `relativeTransform` en miroir ou cisaillé, un `scaleFactor` différent de 1, les proportions d'une contrainte `scale`, un nœud
 * `TEXT_PATH` et un nœud `TRANSFORM_GROUP` reçoivent chacun une perte qui nomme leur propriété. Une valeur neutre n'avertit pas. Chaque
 * propriété que la table de couverture classe « perte » des trois lignes de la table (transformation 2D, texte sur un tracé, groupe de transformation) produit la sienne. La 14.0 que le moteur publie, et les
 * avertissements que l'interface montre, ne changent pas : ces pertes ne vivent qu'en 15.0.
 *
 * Les dessins sont ceux des laboratoires, aux noms inventés ; aucun contrat commité.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Contract, ContractDiagnostic } from '@ucm-kit/core/format';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, poserUnCalque } from '../../plugin-socle/tests/generateur/capacites';
import { copie } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { TABLE } from '../../plugin-socle/tests/couvertureFigma.table';
import { assemblerEnVerifiant, exporterLeDocument } from './aides/documentDuBanc';

const PERTE = 'UCM_PORTABLE_PROJECTION_WARNING';
const VARIANTES = ['cellule-0', 'cellule-1'];

const diagnosticsDe = (contrat: Contract): ContractDiagnostic[] => contrat.meta.diagnostics ?? [];
const aLaPropriete = (propriete: string) => (diagnostic: ContractDiagnostic) => diagnostic.figma?.property === propriete;
const dansLaPiece = (diagnostic: ContractDiagnostic) => /^pieces\.Cellule(\.|$)/.test(diagnostic.contractPath ?? '');
const nomme = (nom: string) => (diagnostic: ContractDiagnostic) => new RegExp(`(^|[^A-Za-z0-9_])${nom}([^A-Za-z0-9_]|$)`).test(diagnostic.message);

/** Un calque enfant sous chaque variante de la pièce `.Cellule`, avec les propriétés données. */
function poserSousLesVariantes(doc: DocumentGenere, type: string, props: Record<string, unknown>): void {
  for (const variante of VARIANTES) poserUnCalque(doc, variante, { id: `enfant-${variante}`, type, name: 'Enfant', props: { ...copie(props) } });
}

/** Les variantes de la pièce deviennent des cadres libres : leurs enfants suivent leurs contraintes. */
function cadresLibres(doc: DocumentGenere): void {
  for (const variante of VARIANTES) Object.assign(calqueDe(doc, variante).props, { layoutMode: 'NONE' });
}

const MIROIR = [[-1, 0, 16], [0, 1, 0]];
const CISAILLEMENT = [[1, 0.5, 0], [0, 1, 0]];
const ROTATION_DE_QUARANTE_CINQ = [[Math.SQRT1_2, Math.SQRT1_2, 0], [-Math.SQRT1_2, Math.SQRT1_2, 0]];
const IDENTITE = [[1, 0, 0], [0, 1, 0]];

const pertesDe = (contrat: Contract, propriete: string) => diagnosticsDe(contrat).filter((perte) => dansLaPiece(perte) && aLaPropriete(propriete)(perte));

// ---- relativeTransform ------------------------------------------------------------------------------------------------------------------

test('un relativeTransform en miroir reçoit une perte nommant relativeTransform', async () => {
  const doc = dessinerLaboratoire('contours');
  poserSousLesVariantes(doc, 'FRAME', { relativeTransform: MIROIR });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'miroir');
  const pertes = pertesDe(contrat15, 'relativeTransform');
  assert.equal(pertes.length, 1, 'une classe regroupée');
  assert.equal(pertes[0].code, PERTE);
  assert.match(pertes[0].message, /^miroir ou inclinaison n’est pas transmis au chemin du layer \["enfant"\]/);
  assert.equal(contrat15.meta.coverage.portable, 'partial');
});

test('un relativeTransform cisaillé reçoit une perte nommant relativeTransform', async () => {
  const doc = dessinerLaboratoire('contours');
  poserSousLesVariantes(doc, 'FRAME', { relativeTransform: CISAILLEMENT });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'cisaillement');
  const pertes = pertesDe(contrat15, 'relativeTransform');
  assert.equal(pertes.length, 1);
  assert.match(pertes[0].message, /^miroir ou inclinaison n’est pas transmis au chemin du layer \["enfant"\]/);
});

test('une rotation, l’identité ou l’absence de relativeTransform n’avertit pas', async () => {
  const doc = dessinerLaboratoire('contours');
  poserUnCalque(doc, 'cellule-0', { id: 'enfant-tourne', type: 'FRAME', name: 'Tourné', props: { relativeTransform: ROTATION_DE_QUARANTE_CINQ, rotation: -45 } });
  poserUnCalque(doc, 'cellule-0', { id: 'enfant-droit', type: 'FRAME', name: 'Droit', props: { relativeTransform: IDENTITE } });
  poserUnCalque(doc, 'cellule-1', { id: 'enfant-nu', type: 'FRAME', name: 'Nu' });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'transformations neutres');
  assert.deepEqual(diagnosticsDe(contrat15).filter(aLaPropriete('relativeTransform')), []);
});

// ---- scaleFactor ------------------------------------------------------------------------------------------------------------------------

test('un scaleFactor différent de 1 sur un layer de la pièce reçoit une perte nommant scaleFactor', async () => {
  const doc = dessinerLaboratoire('contours');
  poserSousLesVariantes(doc, 'FRAME', { scaleFactor: 2 });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'scaleFactor sur un layer');
  const pertes = pertesDe(contrat15, 'scaleFactor');
  assert.equal(pertes.length, 1);
  assert.match(pertes[0].message, /^mise à l’échelle n’est pas transmis au chemin du layer \["enfant"\]/);
});

test('un scaleFactor différent de 1 sur une occurrence reçoit une perte à son renvoi, et seulement à celui-là', async () => {
  const doc = dessinerLaboratoire('contours');
  calqueDe(doc, 'pose-seconde').props.scaleFactor = 2;
  const { contrat15 } = await assemblerEnVerifiant(doc, 'scaleFactor sur une occurrence');
  const pertes = diagnosticsDe(contrat15).filter(aLaPropriete('scaleFactor'));
  assert.equal(pertes.length, 1, JSON.stringify(pertes));
  assert.match(pertes[0].contractPath ?? '', /^variants\[\d+\]\.pieces\[\d+\]$/);
  assert.equal(pertes[0].code, PERTE);
  assert.match(pertes[0].message, /^mise à l’échelle n’est pas transmis au chemin du layer \[\]/);
});

test('un scaleFactor de 1 n’avertit pas', async () => {
  const doc = dessinerLaboratoire('contours');
  poserSousLesVariantes(doc, 'FRAME', { scaleFactor: 1 });
  calqueDe(doc, 'pose-seconde').props.scaleFactor = 1;
  const { contrat15 } = await assemblerEnVerifiant(doc, 'scaleFactor neutre');
  assert.deepEqual(diagnosticsDe(contrat15).filter(aLaPropriete('scaleFactor')), []);
});

// ---- Contrainte scale -------------------------------------------------------------------------------------------------------------------

test('une contrainte scale d’un enfant de cadre libre reçoit une perte nommant constraints', async () => {
  const doc = dessinerLaboratoire('contours');
  cadresLibres(doc);
  poserSousLesVariantes(doc, 'FRAME', { constraints: { horizontal: 'SCALE', vertical: 'MIN' } });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'contrainte scale');
  const pertes = pertesDe(contrat15, 'constraints');
  assert.equal(pertes.length, 1);
  assert.match(pertes[0].message, /^Constraints n’est pas transmis au chemin du layer \["enfant"\]/);
  assert.match(pertes[0].message, /proportions/);
});

test('une contrainte scale verticale reçoit la même perte', async () => {
  const doc = dessinerLaboratoire('contours');
  cadresLibres(doc);
  poserSousLesVariantes(doc, 'FRAME', { constraints: { horizontal: 'CENTER', vertical: 'SCALE' } });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'contrainte scale verticale');
  assert.equal(pertesDe(contrat15, 'constraints').length, 1);
});

test('les autres contraintes, et une contrainte scale sous un auto layout, n’avertissent pas', async () => {
  const doc = dessinerLaboratoire('contours');
  cadresLibres(doc);
  for (const [rang, contrainte] of [['MIN', 'MAX'], ['STRETCH', 'CENTER']].entries()) {
    poserUnCalque(doc, 'cellule-0', { id: `libre-${rang}`, type: 'FRAME', name: `Libre ${rang}`, props: { constraints: { horizontal: contrainte[0], vertical: contrainte[1] } } });
  }
  // La contrainte ne s'applique pas sous un auto layout : Figma place l'enfant dans le flux.
  Object.assign(calqueDe(doc, 'cellule-1').props, { layoutMode: 'HORIZONTAL' });
  poserUnCalque(doc, 'cellule-1', { id: 'dans-le-flux', type: 'FRAME', name: 'Dans le flux', props: { constraints: { horizontal: 'SCALE', vertical: 'SCALE' } } });
  const { contrat15 } = await assemblerEnVerifiant(doc, 'contraintes neutres');
  assert.deepEqual(diagnosticsDe(contrat15).filter(aLaPropriete('constraints')), []);
});

// ---- TEXT_PATH et TRANSFORM_GROUP -------------------------------------------------------------------------------------------------------

const TEXTE_SUR_TRACE = { characters: 'Libellé', vectorPaths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 30 0' }], textPathStartData: { startSegment: 0, startPosition: 0, isFlipped: false } };
const GROUPE = { transformModifiers: [{ type: 'REPEAT', repeatType: 'LINEAR', count: 3 }] };

test('un nœud TEXT_PATH reçoit une perte qui nomme TEXT_PATH, vectorPaths et textPathStartData', async () => {
  const doc = dessinerLaboratoire('contours');
  poserSousLesVariantes(doc, 'TEXT_PATH', TEXTE_SUR_TRACE);
  const { contrat15 } = await assemblerEnVerifiant(doc, 'texte sur un tracé');
  const pertes = diagnosticsDe(contrat15).filter((perte) => dansLaPiece(perte) && aLaPropriete('vectorPaths')(perte));
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].code, PERTE);
  assert.equal(pertes[0].figma?.property, 'vectorPaths');
  assert.match(pertes[0].message, /^vector paths /);
  assert.doesNotMatch(pertes[0].message, /TEXT_PATH|vectorPaths|textPathStartData/);
  assert.match(pertes[0].message, /\["enfant"\]/);
});

test('un nœud TRANSFORM_GROUP reçoit une perte qui nomme transformModifiers', async () => {
  const doc = dessinerLaboratoire('contours');
  poserSousLesVariantes(doc, 'TRANSFORM_GROUP', GROUPE);
  const { contrat15 } = await assemblerEnVerifiant(doc, 'groupe de transformation');
  const pertes = pertesDe(contrat15, 'transformModifiers');
  assert.equal(pertes.length, 1);
  assert.equal(pertes[0].code, PERTE);
  assert.match(pertes[0].message, /^répétition linéaire ou radiale n’est pas transmis au chemin du layer \["enfant"\]/);
  assert.match(pertes[0].message, /répétition/);
});

// ---- Chaque propriété que la table classe « perte » --------------------------------------------------------------------------------------

const LIGNES = ['transformation-2d', 'texte-sur-trace', 'groupe-de-transformation'];

/** Les propriétés que la table classe « perte » sur ces trois lignes. */
const proprietesDeLaTable = (): string[] => TABLE
  .filter((entree) => entree.classe === 'perte' && entree.ligne !== undefined && LIGNES.includes(entree.ligne))
  .flatMap((entree) => (entree.proprietes === '*' ? [] : [...entree.proprietes]));

/** Pour chaque propriété, le calque que le double porte sous les variantes de la pièce. */
const CALQUES_PAR_PROPRIETE: Record<string, { type: string; props: Record<string, unknown> }> = {
  scaleFactor: { type: 'FRAME', props: { scaleFactor: 0.5 } },
  vectorPaths: { type: 'TEXT_PATH', props: TEXTE_SUR_TRACE },
  textPathStartData: { type: 'TEXT_PATH', props: TEXTE_SUR_TRACE },
  transformModifiers: { type: 'TRANSFORM_GROUP', props: GROUPE },
};

test('la liste des propriétés que ce test couvre est celle de la table', () => {
  assert.deepEqual(Object.keys(CALQUES_PAR_PROPRIETE).sort(), [...new Set(proprietesDeLaTable())].sort());
});

for (const [propriete, { type, props }] of Object.entries(CALQUES_PAR_PROPRIETE)) {
  test(`${propriete} reçoit sa perte, nommée, dans la pièce`, async () => {
    const doc = dessinerLaboratoire('contours');
    poserSousLesVariantes(doc, type, props);
    const { contrat15 } = await assemblerEnVerifiant(doc, `calque avec ${propriete}`);
    const pertes = diagnosticsDe(contrat15).filter((perte) => dansLaPiece(perte) && (aLaPropriete(propriete === 'textPathStartData' ? 'vectorPaths' : propriete)(perte)));
    assert.ok(pertes.length >= 1, `une perte nomme ${propriete}`);
    assert.ok(pertes.every((perte) => perte.code === PERTE));
    assert.equal(contrat15.meta.coverage.portable, 'partial');
  });
}

// ---- Le contrat publié et l'interface disent ces propriétés ----------------------------------------------------------------------------

/** Le contrat publié, sans l'heure d'export. */
async function publie(doc: DocumentGenere): Promise<Record<string, unknown>> {
  const { contrat } = await exporterLeDocument(doc);
  delete contrat.meta.exportedAt;
  return contrat;
}

test('le contrat publié ne diffère, avec ces propriétés, que par ses pertes', async () => {
  const doc = dessinerLaboratoire('contours');
  const sans = await publie(doc);
  const avec = dessinerLaboratoire('contours');
  Object.assign(calqueDe(avec, 'pose-seconde').props, { scaleFactor: 2 });
  for (const variante of VARIANTES) Object.assign(calqueDe(avec, variante).props, { relativeTransform: MIROIR });
  const sansPertes = (contrat: Record<string, unknown>) => {
    const { diagnostics: _diagnostics, coverage: _couverture, ...meta } = contrat.meta as Record<string, unknown>;
    return { ...contrat, meta };
  };
  const publieAvec = await publie(avec);
  assert.deepEqual(sansPertes(publieAvec), sansPertes(sans));
  const pertes = (publieAvec.meta as { diagnostics: ContractDiagnostic[] }).diagnostics;
  for (const propriete of ['relativeTransform', 'scaleFactor']) assert.ok(pertes.some(aLaPropriete(propriete)), propriete);
});

test('l’Exporter montre les pertes de ces propriétés, que la 14.0 taisait', async () => {
  const base = dessinerLaboratoire('contours');
  const marque = dessinerLaboratoire('contours');
  poserSousLesVariantes(base, 'FRAME', { constraints: { horizontal: 'MIN', vertical: 'MIN' } });
  poserSousLesVariantes(marque, 'FRAME', { constraints: { horizontal: 'SCALE', vertical: 'SCALE' }, relativeTransform: MIROIR, scaleFactor: 2 });
  cadresLibres(base);
  cadresLibres(marque);
  calqueDe(marque, 'pose-seconde').props.scaleFactor = 2;
  const montres = async (doc: DocumentGenere) => (await exporterLeDocument(doc)).sortie.warnings;
  const avertissements = await montres(base);
  assert.ok(avertissements.every((message) => !/relativeTransform|scaleFactor|constraints|miroir|cisaill|proportions/.test(message)));
  const montrees = await montres(marque);
  // L'interface montre les pertes de l'hôte : celle de la contrainte « Scale » du calque de l'hôte s'y ajoute. Celles des calques d'une
  // pièce se publient dans le contrat, à l'adresse de la pièce, et ne sont pas des messages de l'hôte.
  assert.ok(montrees.filter((message) => !avertissements.includes(message)).length >= 1, 'le designer voit la perte nouvelle de l’hôte');
  assert.ok(montrees.some((message) => /scale/i.test(message) && /pris en charge/.test(message)), 'la contrainte Scale est dite');
  // Le contrat publié les dit aussi.
  const { contrat15 } = await assemblerEnVerifiant(marque, 'transformations non neutres');
  for (const propriete of ['relativeTransform', 'scaleFactor', 'constraints']) assert.ok(diagnosticsDe(contrat15).some(aLaPropriete(propriete)), propriete);
});

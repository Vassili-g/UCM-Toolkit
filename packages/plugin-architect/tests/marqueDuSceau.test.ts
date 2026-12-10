/**
 * P34, lots 3.5 et 3.7 : après chaque message `sceau`, Architect pose un calque témoin verrouillé à côté du composant et la relaunch data du
 * composant. Les analyses sont celles du générateur commun sur `BaliseAction` ; le fichier est le double de `outils/marqueDeTest.ts`.
 * Le contrat que l'Exporter publie est le même avec et sans témoin : ce test est dans `packages/plugin-exporter/tests/`.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les messages du sandbox et les doubles de Figma dépassent les types du plugin */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { beforeEach } from 'node:test';
import vm from 'node:vm';

import { buildSync } from 'esbuild';

import type { Constat } from '@ucm-kit/core/controles';
import { ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { porteeDuChangement } from 'ucm-plugin-socle/src/composant/analyse/couverture';
import { raisonsDInvalidation } from 'ucm-plugin-socle/src/composant/analyse/invalidations';

import { COMMANDE_D_OUVERTURE, CLE_DU_TEMOIN, COULEURS_DE_LA_MARQUE, MESURES_DE_LA_MARQUE, svgALaTaille } from '../src/ecriture/marque-du-sceau';
import { analyseCourante, analyseFinaliseeNonPerimee, journalDesChangements, reinitialiserLAnalyse, sessionDesAnalyses, surChangementDuDocument } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { rangementDeFigma as rangementDesIgnores, traiterAvec as traiterLesIgnores } from '../src/sandbox/ignores';
import { constatsQuiRetiennentLeSceau, marqueDuMessage, TYPES_QUI_RETIENNENT_LE_SCEAU } from '../src/sandbox/sceau';
import { TEXTES_ANALYSE } from '../src/ui/textes/analyse';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { analyserDocument, type OptionsDAnalyse } from './generateur/analyserDocument';
import { analyserEtPoser } from './aides/analyserEtPoser';
import { baliseAction } from '../../plugin-socle/tests/generateur/baliseAction';
import { figmaDeLaMarque, SVG_DU_LOGO, type FigmaDeLaMarque, type OptionsDeLaMarque } from './outils/marqueDeTest';

const UCM = texteDeLArchitectureDuFichier(true);
const LIBRE = texteDeLArchitectureDuFichier(false);
const racine = path.resolve(__dirname, '..');
// eslint-disable-next-line @typescript-eslint/no-require-imports -- le script de build est du CommonJS sans types
const { optionsDuCode } = require('../scripts/build-code.cjs') as { optionsDuCode(): Record<string, unknown> };

const VALIDE = 'Validé pour l’export le 08/12/2026.';
const OUVERTS = (n: number) => `Pas encore validé pour l’export. ${n} ${n > 1 ? 'constats ouverts' : 'constat ouvert'}.`;
const NON_VALIDE = 'Pas validé pour l’export. Relancez l’analyse.';
/** Les textes du témoin (titre, puis détail) de chaque état. */
const TEMOIN = {
  valide: ['Validé pour l’export', '08/12/2026'],
  ouverts: (n: number) => ['Pas encore validé pour l’export', `${n} ${n > 1 ? 'constats ouverts' : 'constat ouvert'}`],
  nonValide: ['Pas validé pour l’export', 'Relancez l’analyse'],
};

beforeEach(() => reinitialiserLAnalyse());

async function constatsDeLAnalyse(): Promise<Constat[]> {
  return (await analyserDocument(baliseAction(), { declaration: UCM })).constats;
}
const sauf = (constats: readonly Constat[], ...gardes: readonly Constat[]): string[] => constats.map(({ id }) => id).filter((id) => !gardes.some((garde) => garde.id === id));
/** Les constats qui retiennent le sceau : les `n` premiers restent ouverts, les autres sont ignorés. */
const gardes = (constats: readonly Constat[], n: number): Constat[] => constats.filter((constat) => !constat.limite && TYPES_QUI_RETIENNENT_LE_SCEAU.has(constat.type)).slice(0, n);

const analyserEtMarquer = analyserEtPoser;

const fichierOuvert = async (options: OptionsDeLaMarque = {}, ouverts = 0) => {
  const constats = await constatsDeLAnalyse();
  const ignores = ouverts === 0 ? sauf(constats) : sauf(constats, ...gardes(constats, ouverts));
  return { fichier: figmaDeLaMarque({ ...options, ignores }), constats, ignores };
};

const hex = (code: string) => ({ r: parseInt(code.slice(1, 3), 16) / 255, g: parseInt(code.slice(3, 5), 16) / 255, b: parseInt(code.slice(5, 7), 16) / 255 });
const plein = (code: string) => [{ type: 'SOLID', color: hex(code) }];
const POINT = { tenu: '#14ae5c', verifier: '#f2994a' } as const;

/** Chaque valeur du design « D revue », écrite en clair : ce témoin est celui de la maquette validée, pas celui que les constantes du code décrivent. */
function verifierLeTemoin(temoin: any, ton: 'tenu' | 'verifier', textes: readonly string[], verrouille = true): void {
  assert.equal(temoin.type, 'FRAME');
  assert.equal(temoin.locked, verrouille);
  assert.equal(temoin.layoutMode, 'HORIZONTAL');
  assert.equal(temoin.primaryAxisSizingMode, 'AUTO');
  assert.equal(temoin.counterAxisSizingMode, 'FIXED');
  assert.equal(temoin.counterAxisAlignItems, 'CENTER');
  assert.equal(temoin.height, 32);
  assert.equal(temoin.itemSpacing, 8);
  assert.deepEqual([temoin.paddingLeft, temoin.paddingRight, temoin.paddingTop, temoin.paddingBottom], [6, 14, 0, 0]);
  assert.equal(temoin.cornerRadius, 16);
  assert.deepEqual(temoin.fills, plein('#1e1e1e'));
  assert.deepEqual(temoin.strokes, plein('#3a3a3a'));
  assert.equal(temoin.strokeWeight, 1);
  assert.equal(temoin.strokeAlign, 'INSIDE');
  const avecDetail = textes.length === 2;
  assert.deepEqual(temoin.children.map(({ type }: any) => type), avecDetail ? ['FRAME', 'ELLIPSE', 'TEXT', 'RECTANGLE', 'TEXT'] : ['FRAME', 'ELLIPSE', 'TEXT']);
  const [logo, point, titre, trait, detail] = temoin.children;
  assert.equal(logo.svg, svgALaTaille(SVG_DU_LOGO, 20), 'le logo vient du fichier SVG de la marque, aux dimensions du témoin');
  assert.deepEqual(logo.tailleALImport, { largeur: 20, hauteur: 20 }, 'Figma dessine le SVG à 20 px dès l’import, sans dépendre de resize');
  assert.deepEqual([logo.width, logo.height], [20, 20]);
  assert.deepEqual([point.width, point.height], [8, 8]);
  assert.deepEqual(point.fills, plein(POINT[ton]));
  assert.equal(titre.characters, textes[0]);
  assert.deepEqual(titre.fontName, { family: 'Inter', style: 'Semi Bold' });
  assert.equal(titre.fontSize, 13);
  assert.deepEqual(titre.lineHeight, { unit: 'PIXELS', value: 16 });
  assert.deepEqual(titre.fills, plein('#ffffff'));
  if (!avecDetail) return;
  assert.deepEqual([trait.width, trait.height], [1, 12]);
  assert.deepEqual(trait.fills, plein('#4a4a4a'));
  assert.equal(detail.characters, textes[1]);
  assert.deepEqual(detail.fontName, { family: 'Inter', style: 'Regular' });
  assert.equal(detail.fontSize, 13);
  assert.deepEqual(detail.lineHeight, { unit: 'PIXELS', value: 16 });
  assert.deepEqual(detail.fills, plein('#a3a3a3'));
}

const textesDe = (temoin: any): string[] => temoin.children.filter(({ type }: any) => type === 'TEXT').map(({ characters }: any) => characters);

test('(1) une pose crée un témoin verrouillé relié au composant, au texte et au ton du sceau posé, et la relaunch data du composant', async () => {
  const { fichier, ignores } = await fichierOuvert();
  const { sceaux } = await analyserEtMarquer(fichier, { ignores });
  assert.equal(sceaux[0].etat, 'pose');

  const temoins = fichier.temoins();
  assert.equal(temoins.length, 1);
  const [temoin] = temoins;
  verifierLeTemoin(temoin, 'tenu', TEMOIN.valide);
  assert.equal(temoin.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_TEMOIN), fichier.jeu.id, 'le témoin porte l’identifiant du composant');
  assert.equal(temoin.parent, fichier.jeu.parent, 'dans le parent du composant, ni instance ni descendant');
  assert.equal(temoin.name, TEXTES_ANALYSE.panneauDesConstats.sceau.marque.nomDuCalque);
  assert.equal(temoin.x, fichier.jeu.x, 'au coin haut gauche du composant');
  assert.equal(temoin.y, fichier.jeu.y - 32 - 36, 'à 32 px de haut, 36 px au-dessus du composant');
  assert.deepEqual(fichier.orphelins(), []);
  assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: VALIDE });
});

test('(2) des constats ouverts donnent le texte du refus avec leur nombre, puis une validation met à jour le même témoin', async () => {
  const constats = await constatsDeLAnalyse();
  const fichier = figmaDeLaMarque({ ignores: sauf(constats) });
  await analyserEtMarquer(fichier, { ignores: sauf(constats, ...gardes(constats, 2)) });
  const [temoin] = fichier.temoins();
  verifierLeTemoin(temoin, 'verifier', TEMOIN.ouverts(2));
  assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: OUVERTS(2) });

  await analyserEtMarquer(fichier, { ignores: sauf(constats, ...gardes(constats, 1)) });
  assert.deepEqual(textesDe(fichier.temoins()[0]), TEMOIN.ouverts(1), 'au singulier');

  await analyserEtMarquer(fichier, { ignores: sauf(constats) });
  assert.equal(fichier.temoins().length, 1, 'un seul témoin');
  verifierLeTemoin(fichier.temoins()[0], 'tenu', TEMOIN.valide);
  assert.deepEqual(fichier.orphelins(), []);
  assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: VALIDE });
});

test('(3) une seconde analyse identique n’écrit rien', async () => {
  const { fichier, ignores } = await fichierOuvert();
  await analyserEtMarquer(fichier, { ignores });
  const avant = [...fichier.journal];
  assert.ok(avant.length > 0);
  const { sceaux } = await analyserEtMarquer(fichier, { ignores });
  assert.equal(sceaux[0].etat, 'deja-valide');
  assert.deepEqual(fichier.journal, avant);
  assert.equal(fichier.temoins().length, 1);

  const ouverts = await fichierOuvert({}, 2);
  await analyserEtMarquer(ouverts.fichier, { ignores: ouverts.ignores });
  const apres = [...ouverts.fichier.journal];
  await analyserEtMarquer(ouverts.fichier, { ignores: ouverts.ignores });
  assert.deepEqual(ouverts.fichier.journal, apres, 'un refus identique n’écrit rien non plus');
});

test('(4) un témoin supprimé revient à la pose suivante, un témoin déplacé garde sa position', async () => {
  const { fichier, ignores } = await fichierOuvert();
  await analyserEtMarquer(fichier, { ignores });
  const [premier] = fichier.temoins();

  premier.x = 900; premier.y = -40;
  await analyserEtMarquer(fichier, { ignores });
  assert.deepEqual(fichier.temoins(), [premier], 'aucun second témoin');
  assert.deepEqual([premier.x, premier.y], [900, -40]);

  const ouverts = await constatsDeLAnalyse();
  await analyserEtMarquer(fichier, { ignores: sauf(ouverts, ...gardes(ouverts, 1)) });
  const [courant] = fichier.temoins();
  assert.equal(fichier.temoins().length, 1);
  assert.deepEqual([courant.x, courant.y], [900, -40], 'un texte qui change garde aussi la position');
  assert.deepEqual(textesDe(courant), TEMOIN.ouverts(1));

  courant.remove();
  assert.deepEqual(fichier.temoins(), []);
  await analyserEtMarquer(fichier, { ignores });
  const [revenu] = fichier.temoins();
  assert.ok(revenu && revenu !== courant, 'un nouveau témoin');
  assert.deepEqual(textesDe(revenu), TEMOIN.valide);
  assert.equal(revenu.x, fichier.jeu.x);
});

test('le témoin reste trouvé par sa donnée quand le designer le renomme ou le range dans une section', async () => {
  const { fichier, ignores } = await fichierOuvert();
  await analyserEtMarquer(fichier, { ignores });
  const [temoin] = fichier.temoins();
  temoin.name = 'Mon nom';
  await analyserEtMarquer(fichier, { ignores });
  assert.deepEqual(fichier.temoins(), [temoin]);
  assert.equal(fichier.page.children.filter(({ type }) => type === 'FRAME').length, 1);
});

for (const [libelle, declaration] of [['libre', LIBRE], ['sans déclaration', '']] as const) {
  test(`(5) un fichier ${libelle} ne reçoit ni témoin ni relaunch data`, async () => {
    const constats = await constatsDeLAnalyse();
    for (const ignores of [sauf(constats), []]) {
      const fichier = figmaDeLaMarque({ declaration, ignores });
      await analyserEtMarquer(fichier, { declaration, ignores });
      assert.deepEqual(fichier.temoins(), []);
      assert.deepEqual(fichier.journal, []);
      assert.deepEqual(fichier.jeu.getRelaunchData(), {});
    }
  });
}

test('(5) une pièce interne analysée seule ne reçoit ni témoin ni relaunch data', async () => {
  const doc = baliseAction();
  doc.selection = ['cellule'];
  const fichier = figmaDeLaMarque();
  const { sceaux } = await analyserEtMarquer(fichier, { doc, hotes: true });
  assert.deepEqual(sceaux, []);
  assert.deepEqual(fichier.temoins(), []);
  assert.deepEqual(fichier.journal, []);
  assert.deepEqual(fichier.jeu.getRelaunchData(), {});
});

test('(5) un composant jamais analysé ne porte aucune marque', async () => {
  const fichier = figmaDeLaMarque();
  assert.deepEqual(fichier.temoins(), []);
  assert.deepEqual(fichier.jeu.getRelaunchData(), {});
  const rangement = fichier.rangement();
  assert.equal(typeof rangement.marquer, 'function', 'le rangement du plugin sait marquer');
  assert.deepEqual(fichier.journal, [], 'construire le rangement n’écrit rien');
});

test('(5) une prélecture et une capture ne posent aucune marque', async () => {
  const { fichier, ignores } = await fichierOuvert();
  fichier.rangerLesIgnores(ignores);
  const { avecLaPoseDuSceau } = await import('../src/sandbox/sceau');
  const contexte: Contexte = { figma: {} as never, envoyer: () => {}, surveillerLeDocument() {} };
  await analyserDocument(baliseAction(), { declaration: UCM, ignores });
  const sansEffet = avecLaPoseDuSceau(async () => {}, fichier.rangement);
  for (const demande of [{ type: 'analyser', origine: 'prelecture' }, { type: 'analyser', capturer: true }] as const) await sansEffet(demande, contexte);
  assert.deepEqual(fichier.journal, []);
});

test('(6) une écriture refusée ne lève pas, ne laisse aucun témoin partiel et laisse l’état du sceau tel quel', async () => {
  const constats = await constatsDeLAnalyse();
  const ignores = sauf(constats);
  for (const options of [
    { refuserLaCreation: true }, { refuserLaPolice: true }, { refuserLaRelance: true }, { introuvable: true }, { refuserLeSceau: true },
    { refuserLaCreationDe: 'SVG' }, { refuserLaCreationDe: 'ELLIPSE' }, { refuserLaCreationDe: 'TEXT' }, { refuserLaCreationDe: 'RECTANGLE' }, { refuserLeRattachement: true },
  ] as OptionsDeLaMarque[]) {
    const fichier = figmaDeLaMarque({ ...options, ignores });
    const { sceaux, identite } = await analyserEtMarquer(fichier, { ignores });
    const cle = JSON.stringify(options);
    assert.equal(sceaux.length, 1, cle);
    if (options.refuserLeSceau || options.introuvable) assert.deepEqual(sceaux[0], { type: 'sceau', analyse: identite, etat: 'non-pose', raison: 'ecriture-refusee' }, cle);
    else assert.equal(sceaux[0].etat, 'pose', cle);
    const temoins = fichier.temoins();
    for (const temoin of temoins) assert.deepEqual(textesDe(temoin), options.refuserLeSceau ? TEMOIN.nonValide : TEMOIN.valide, cle);
    assert.equal(fichier.page.children.filter(({ type }) => type === 'FRAME').length, temoins.length, `${cle} : aucun cadre sans sa donnée`);
    if (options.refuserLaCreation || options.refuserLaCreationDe || options.refuserLeRattachement || options.refuserLaPolice || options.introuvable) assert.deepEqual(temoins, [], cle);
    assert.deepEqual(fichier.orphelins(), [], `${cle} : aucun enfant orphelin`);
    if (options.refuserLaRelance || options.introuvable) assert.deepEqual(fichier.jeu.getRelaunchData(), {}, cle);
    else assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: options.refuserLeSceau ? NON_VALIDE : VALIDE }, `${cle} : la relance ne dépend pas du témoin`);
    if (options.refuserLaPolice) assert.ok(!fichier.journal.includes('creer:FRAME'), 'aucun cadre créé sans la police');
    if (options.refuserLaRelance) assert.equal(temoins.length, 1, `${cle} : le témoin ne dépend pas de la relance`);
  }
});

test('un parent en mise en page automatique ne déplace pas le témoin dans la grille', async () => {
  const { fichier, ignores } = await fichierOuvert({ parentDuJeu: 'cadre-automatique' });
  await analyserEtMarquer(fichier, { ignores });
  const [temoin] = fichier.temoins();
  assert.equal(temoin.parent, fichier.jeu.parent);
  assert.equal(temoin.layoutPositioning, 'ABSOLUTE');
});

test('Ignorer le dernier constat ouvert met à jour le témoin', async () => {
  const constats = await constatsDeLAnalyse();
  const dernier = gardes(constats, 1)[0];
  const avant = sauf(constats, dernier);
  const fichier = figmaDeLaMarque({ ignores: avant });
  await analyserEtMarquer(fichier, { ignores: avant });
  assert.deepEqual(textesDe(fichier.temoins()[0]), TEMOIN.ouverts(1));

  const contexte: Contexte = { figma: {} as never, envoyer: () => {}, surveillerLeDocument() {} };
  const traiter = traiterLesIgnores(() => rangementDesIgnores(fichier.racineDuFichier.api), fichier.rangement);
  await traiter({ type: 'ignorer', analyse: analyseCourante()!, constat: dernier.id, portee: 'constat', justification: 'Raison.' }, contexte);
  assert.deepEqual(textesDe(fichier.temoins()[0]), TEMOIN.valide);
  assert.equal(fichier.temoins().length, 1);
});

test('la marque dit le sceau : titre, détail, relaunch data et ton de chaque message', () => {
  const analyse = {} as any;
  const date = '2026-12-08T12:00:00.000Z';
  const ton = (tonDuMessage: 'tenu' | 'verifier', textes: readonly string[], relance: string) => ({ titre: textes[0], detail: textes[1] ?? null, relance, ton: tonDuMessage });
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'pose', date }), ton('tenu', TEMOIN.valide, VALIDE));
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'deja-valide', date }), ton('tenu', TEMOIN.valide, VALIDE));
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'non-pose', raison: 'constats-ouverts', ouverts: 2 }), ton('verifier', TEMOIN.ouverts(2), OUVERTS(2)));
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'non-pose', raison: 'constats-ouverts', ouverts: 1 }), ton('verifier', TEMOIN.ouverts(1), OUVERTS(1)));
  for (const raison of ['analyse-partielle', 'lecture-echouee', 'ecriture-refusee'] as const) {
    assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'non-pose', raison }), ton('verifier', TEMOIN.nonValide, NON_VALIDE), raison);
  }
  const { details, relance } = TEXTES_ANALYSE.panneauDesConstats.sceau.marque;
  assert.equal(details.valide('2026-12-01T12:00:00.000Z'), '01/12/2026', 'jour et mois sur deux chiffres');
  assert.equal(relance.valide('2026-03-09T12:00:00.000Z'), 'Validé pour l’export le 09/03/2026.');
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'pose', date: 'pas une date' }), { titre: 'Validé pour l’export', detail: null, relance: 'Validé pour l’export.', ton: 'tenu' }, 'sans date lisible, ni détail ni date');
});

test('une analyse partielle et un contrat non assemblé donnent « Pas validé pour l’export. »', async () => {
  const constats = await constatsDeLAnalyse();
  const fichier = figmaDeLaMarque({ ignores: sauf(constats) });
  const lecteurs = { ignores: async () => { throw new Error('refusés'); } };
  await analyserDocument(baliseAction(), { declaration: UCM, sceau: fichier.rangement, lecteurs });
  assert.deepEqual(textesDe(fichier.temoins()[0]), TEMOIN.nonValide);
  assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: NON_VALIDE });
});

test('un sceau à la date illisible pose un témoin sans trait ni détail', async () => {
  const { fichier } = await fichierOuvert();
  const rangement = fichier.rangement();
  await rangement.marquer!({ noeud: 'jeu', titre: 'Validé pour l’export', detail: null, relance: 'Validé pour l’export.', ton: 'tenu', nomDuCalque: 'Validation UCM' }, () => true);
  const [temoin] = fichier.temoins();
  verifierLeTemoin(temoin, 'tenu', ['Validé pour l’export']);
  assert.equal(temoin.children.length, 3);
  assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: 'Validé pour l’export.' });
});

test('un jour à un chiffre s’écrit sur deux chiffres dans le témoin', async () => {
  const { fichier, ignores } = await fichierOuvert();
  const rangement = fichier.rangement();
  const date = '2026-03-09T12:00:00.000Z';
  await analyserEtMarquer(fichier, { ignores });
  await rangement.marquer!({ noeud: 'jeu', ...marqueDuMessage({ type: 'sceau', analyse: {} as any, etat: 'pose', date }), nomDuCalque: 'Validation UCM' }, () => true);
  verifierLeTemoin(fichier.temoins()[0], 'tenu', ['Validé pour l’export', '09/03/2026']);
});

/** Remplace le témoin posé par un témoin de l’état `ouverts` ou `non validé`, sans passer par l’analyse. */
const poserUnEtat = (fichier: FigmaDeLaMarque, titre: string, detail: string | null, ton: 'tenu' | 'verifier') =>
  fichier.rangement().marquer!({ noeud: 'jeu', titre, detail, relance: 'relance', ton, nomDuCalque: 'Validation UCM' }, () => true);

test('un témoin du lot 3.5 (un texte, fond coloré) est reconstruit à la même place, sous le même nom et avec le même verrou', async () => {
  const { fichier, ignores } = await fichierOuvert();
  await analyserEtMarquer(fichier, { ignores });
  const [neuf] = fichier.temoins();
  // L’ancienne pose : un seul texte de 24 px sur un fond vert pâle.
  const ancien = fichier.api.createFrame() as any;
  const texte = fichier.api.createText() as any;
  texte.fontName = { family: 'Inter', style: 'Semi Bold' };
  await fichier.api.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
  texte.characters = 'Validé pour l’export le 8 déc.';
  texte.fontSize = 24;
  ancien.appendChild(texte);
  ancien.fills = [{ type: 'SOLID', color: { r: 0x7f / 255, g: 0xdc / 255, b: 0x9c / 255 } }];
  ancien.setSharedPluginData(ESPACE_ARCHITECT, CLE_DU_TEMOIN, fichier.jeu.id);
  ancien.name = 'Mon nom';
  ancien.locked = false;
  neuf.remove();
  fichier.page.appendChild(ancien);
  ancien.x = 900; ancien.y = -40;

  await analyserEtMarquer(fichier, { ignores });
  const [remplace] = fichier.temoins();
  assert.equal(fichier.temoins().length, 1);
  assert.equal(ancien.removed, true, 'l’ancien témoin est retiré');
  verifierLeTemoin(remplace, 'tenu', TEMOIN.valide, false);
  assert.deepEqual([remplace.x, remplace.y], [900, -40], 'la position est gardée');
  assert.equal(remplace.name, 'Mon nom', 'le nom est gardé');
  assert.equal(remplace.locked, false, 'le verrou est gardé');
  assert.deepEqual(fichier.orphelins(), []);
});

test('un témoin conforme n’écrit rien, un témoin qui diffère par un seul enfant est remplacé', async () => {
  const { fichier, ignores } = await fichierOuvert();
  await analyserEtMarquer(fichier, { ignores });
  const avant = [...fichier.journal];
  const resultat = await poserUnEtat(fichier, TEMOIN.valide[0], TEMOIN.valide[1], 'tenu');
  assert.deepEqual(resultat, { temoin: 'inchange', relance: 'ecrite' });
  assert.deepEqual(fichier.journal.filter((ligne) => !ligne.startsWith('relance:')), avant.filter((ligne) => !ligne.startsWith('relance:')), 'le témoin n’écrit rien');

  const [premier] = fichier.temoins();
  premier.children[1].fills = [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }];
  assert.deepEqual((await poserUnEtat(fichier, TEMOIN.valide[0], TEMOIN.valide[1], 'tenu')).temoin, 'mis-a-jour', 'un point d’une autre couleur');
  verifierLeTemoin(fichier.temoins()[0], 'tenu', TEMOIN.valide);

  fichier.temoins()[0].children[4].characters = 'autre';
  assert.deepEqual((await poserUnEtat(fichier, TEMOIN.valide[0], TEMOIN.valide[1], 'tenu')).temoin, 'mis-a-jour', 'un détail changé');
  verifierLeTemoin(fichier.temoins()[0], 'tenu', TEMOIN.valide);

  assert.deepEqual((await poserUnEtat(fichier, TEMOIN.valide[0], null, 'tenu')).temoin, 'mis-a-jour', 'le détail disparaît');
  verifierLeTemoin(fichier.temoins()[0], 'tenu', ['Validé pour l’export']);
  assert.deepEqual((await poserUnEtat(fichier, TEMOIN.valide[0], null, 'verifier')).temoin, 'mis-a-jour', 'le ton change');
  verifierLeTemoin(fichier.temoins()[0], 'verifier', ['Validé pour l’export']);
  assert.equal(fichier.temoins().length, 1);
  assert.deepEqual(fichier.orphelins(), []);
});

test('un remplacement refusé laisse l’ancien témoin tel quel et ne laisse aucun orphelin', async () => {
  const constats = await constatsDeLAnalyse();
  const fichier = figmaDeLaMarque({ ignores: sauf(constats) });
  await analyserEtMarquer(fichier, { ignores: sauf(constats) });
  const [ancien] = fichier.temoins();
  const creer = fichier.api.createEllipse.bind(fichier.api);
  (fichier.api as any).createEllipse = () => { throw new Error('Figma refuse'); };
  const resultat = await poserUnEtat(fichier, 'Pas validé pour l’export', 'Relancez l’analyse', 'verifier');
  assert.equal(resultat.temoin, 'refuse');
  assert.deepEqual(fichier.temoins(), [ancien]);
  verifierLeTemoin(ancien, 'tenu', TEMOIN.valide);
  assert.deepEqual(fichier.orphelins(), []);
  (fichier.api as any).createEllipse = creer;
});

test('la fidélité à la maquette : chaque valeur des règles .pE du design « D revue » est une constante du code', () => {
  const maquette = fs.readFileSync(path.resolve(racine, '..', '..', 'docs', 'notes', 'Recherches', 'Sceau de validation', 'MAQUETTE-DESIGN-DE-LA-MARQUE.html'), 'utf8');
  const regle = (selecteur: string): string => {
    const motif = new RegExp(`${selecteur.replace(/[.\\s]/g, (c) => (c === ' ' ? '\\s+' : '\\' + c))}\\s*\\{([^}]*)\\}`);
    const corps = motif.exec(maquette)?.[1];
    assert.ok(corps, `la règle ${selecteur} de la maquette`);
    return corps;
  };
  const px = (corps: string, propriete: string): number[] => {
    const valeur = new RegExp(`(?:^|[;\\s])${propriete}:\\s*([^;]+)`).exec(corps)?.[1];
    assert.ok(valeur, `${propriete} dans la règle`);
    return [...valeur.matchAll(/(-?[\d.]+)px/g)].map(([, nombre]) => Number(nombre));
  };
  const couleur = (corps: string, propriete: string): string => {
    const valeur = new RegExp(`(?:^|[;\\s])${propriete}:\\s*([^;]*#[0-9a-f]{6})`, 'i').exec(corps)?.[1];
    assert.ok(valeur, `${propriete} dans la règle`);
    return /#[0-9a-f]{6}/i.exec(valeur)![0].toLowerCase();
  };
  const rgbDe = (code: string) => hex(code);
  const m = MESURES_DE_LA_MARQUE;
  const c = COULEURS_DE_LA_MARQUE;

  const pastille = regle('.pE');
  assert.deepEqual(px(pastille, 'height'), [m.hauteur]);
  assert.deepEqual(px(pastille, 'gap'), [m.ecart]);
  assert.deepEqual(/padding:\s*([^;]+)/.exec(pastille)![1].trim().split(/\s+/).map((valeur) => Number.parseFloat(valeur)), [0, m.margeDroite, 0, m.margeGauche], 'marges haut, droite, bas, gauche');
  assert.deepEqual(px(pastille, 'border-radius'), [m.rayon]);
  assert.deepEqual(rgbDe(couleur(pastille, 'background')), c.fond);
  assert.deepEqual(rgbDe(couleur(pastille, 'box-shadow')), c.contour);
  assert.match(pastille, /box-shadow:\s*inset 0 0 0 1px/, 'un contour intérieur de 1 px');
  assert.equal(m.contour, 1);
  assert.match(pastille, /align-items:\s*center/);

  const logo = regle('.pE img');
  assert.deepEqual([px(logo, 'width'), px(logo, 'height')], [[m.logo], [m.logo]]);
  const point = regle('.pE .point');
  assert.deepEqual([px(point, 'width'), px(point, 'height')], [[m.point], [m.point]]);
  assert.deepEqual(rgbDe(couleur(regle('.pE .point.tenu'), 'background')), c.point.tenu);
  assert.deepEqual(rgbDe(couleur(regle('.pE .point.verifier'), 'background')), c.point.verifier);

  const titre = regle('.pE .titre');
  assert.match(titre, new RegExp(`font:\\s*600 ${m.tailleDuTexte}px/${m.hauteurDeLigne}px Inter`));
  assert.deepEqual(rgbDe(couleur(titre, 'color')), c.titre);
  const detail = regle('.pE .detail');
  assert.match(detail, new RegExp(`font:\\s*400 ${m.tailleDuTexte}px/${m.hauteurDeLigne}px Inter`));
  assert.deepEqual(rgbDe(couleur(detail, 'color')), c.detail);
  const trait = regle('.pE .trait');
  assert.deepEqual([px(trait, 'width'), px(trait, 'height')], [[m.traitLargeur], [m.traitHauteur]]);
  assert.deepEqual(rgbDe(couleur(trait, 'background')), c.trait);
});

test('le build du sandbox embarque le SVG du logo lu dans docs/marque/logos, sans copie dans src/', () => {
  const { outputFiles } = buildSync({ ...optionsDuCode(), write: false, format: 'iife', logLevel: 'silent' } as never);
  const code = outputFiles[0].text;
  const trace = / d="([^"]{30})/.exec(SVG_DU_LOGO)![1];
  assert.ok(code.includes('<title>UCM Architect</title>') && code.includes(trace), 'dist/code.js contient le SVG du fichier');
  const copies = fs.readdirSync(path.join(racine, 'src'), { recursive: true, encoding: 'utf8' }).filter((chemin) => /\.(ts|svg)$/.test(chemin))
    .filter((chemin) => fs.readFileSync(path.join(racine, 'src', chemin), 'utf8').includes('id="decoupe"'));
  assert.deepEqual(copies, [], 'aucune copie du SVG dans src/');
});

test('(7) porteeDuChangement classe la création du témoin et ses données hors du sujet, et l’analyse reste à jour', async () => {
  const { fichier, ignores } = await fichierOuvert();
  const doc = baliseAction();
  const { identite } = await analyserEtMarquer(fichier, { doc, ignores });
  assert.ok(fichier.evenements.some(({ type }) => type === 'CREATE'), 'la pose a créé des nœuds');

  const sousLeJeu = new Set<string>(['jeu']);
  for (let change = true; change;) {
    change = false;
    for (const noeud of doc.noeuds) if (noeud.parent && sousLeJeu.has(noeud.parent) && !sousLeJeu.has(noeud.id)) { sousLeJeu.add(noeud.id); change = true; }
  }
  assert.ok(sousLeJeu.size > 3);
  assert.ok(sousLeJeu.has(calqueDe(doc, 'jeu').id));
  for (const evenement of fichier.evenements) {
    assert.deepEqual(porteeDuChangement(evenement, { noeuds: sousLeJeu, maitres: new Set() }), { portee: 'hors-sujet' }, `${evenement.type} ${evenement.id}`);
  }

  const contexte: Contexte = { figma: {} as never, envoyer: () => {}, surveillerLeDocument() {} };
  surChangementDuDocument(fichier.evenements, contexte);
  assert.equal(analyseFinaliseeNonPerimee(identite), true, 'ni le témoin ni sa donnée ne périment l’analyse');
});

/** Des dépendances où le jeu pose une instance d'un maître local de la page de l'analyse : l'analyse le suit, avec ses descendants. */
const avecUnMaitreLocal = (page: string): NonNullable<OptionsDAnalyse['lecteurs']> => ({
  dependances: async () => ({
    regles: null, collectionsLocales: [], variablesLocales: [], styles: [], instances: 1, imbriqueesNonLues: 0, calquesDesInstancesDistantes: [],
    maitres: [{ id: 'M:icone', instances: 1, remote: false, page, noeuds: ['M:icone', 'M:icone/fond'], instancesImbriquees: 0, nomsDeLaPage: [], liaisons: [null, null], definition: null }],
  }),
});

function contexteDuTest(): { contexte: Contexte; perimes: any[] } {
  const perimes: any[] = [];
  return { perimes, contexte: { figma: {} as never, envoyer: (message: any) => { if (message.type === 'perime') perimes.push(message); }, surveillerLeDocument() {} } };
}

test('(7b) la pose qui remplace un témoin non conforme ne périme pas l’analyse qui la pose, même avec un maître local suivi', async () => {
  const constats = await constatsDeLAnalyse();
  const fichier = figmaDeLaMarque({ ignores: sauf(constats) });
  const doc = baliseAction();
  await analyserEtMarquer(fichier, { doc, ignores: sauf(constats, ...gardes(constats, 2)), lecteurs: avecUnMaitreLocal(doc.page) });
  const [ancien] = fichier.temoins();
  assert.equal(textesDe(ancien)[0], TEMOIN.ouverts(2)[0], 'le premier témoin dit les constats ouverts');
  const avant = fichier.evenements.length;

  const { identite, sceaux } = await analyserEtMarquer(fichier, { doc, ignores: sauf(constats), lecteurs: avecUnMaitreLocal(doc.page) });
  assert.equal(sceaux[0].etat, 'pose');
  assert.notEqual(fichier.temoins()[0], ancien, 'le témoin non conforme est remplacé par un nouveau cadre');
  assert.equal(ancien.removed, true);
  const evenements = fichier.evenements.slice(avant);
  assert.equal(evenements.filter(({ type }) => type === 'DELETE').length, 1 + ancien.children.length, 'Figma supprime l’ancien témoin et chacun de ses enfants');
  assert.ok(evenements.some(({ type }) => type === 'CREATE'));
  assert.equal(sessionDesAnalyses().entree(identite.sujet)?.suivi.maitres?.has('M:icone/fond'), true, 'l’analyse suit un maître local : sans la correction, un DELETE hors inventaire est de portée inconnue');

  const { contexte, perimes } = contexteDuTest();
  surChangementDuDocument(evenements, contexte);
  assert.deepEqual(perimes, [], 'aucun message perime');
  assert.equal(analyseFinaliseeNonPerimee(identite), true);

  const entree = sessionDesAnalyses().entree(identite.sujet)!;
  assert.deepEqual(raisonsDInvalidation(entree.suivi, entree.suivi.curseur, journalDesChangements()!), [], 'la reprise sur la foi du journal voit les mêmes nœuds hors du sujet');
});

test('(7c) la suppression d’un nœud inconnu qui n’est pas un témoin périme toujours l’analyse d’un composant à maître local suivi', async () => {
  const constats = await constatsDeLAnalyse();
  const fichier = figmaDeLaMarque({ ignores: sauf(constats) });
  const doc = baliseAction();
  const { identite } = await analyserEtMarquer(fichier, { doc, ignores: sauf(constats), lecteurs: avecUnMaitreLocal(doc.page) });
  const { contexte, perimes } = contexteDuTest();
  surChangementDuDocument([{ type: 'DELETE', id: 'inconnu', node: { id: 'inconnu', removed: true } }], contexte);
  assert.equal(perimes.length, 1);
  assert.equal(perimes[0].cause, 'document');
  assert.deepEqual(perimes[0].detail, { source: 'noeud', type: 'DELETE', id: 'inconnu', portee: 'inconnue', raison: 'parent-de-suppression-inconnu' });
  assert.equal(analyseFinaliseeNonPerimee(identite), false);
});

test('(8) manifest.json déclare le bouton « Ouvrir dans UCM Architect », sous la commande que la marque écrit', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(racine, 'manifest.json'), 'utf8')) as { relaunchButtons?: { command: string; name: string }[] };
  assert.deepEqual(manifest.relaunchButtons, [{ command: COMMANDE_D_OUVERTURE, name: TEXTES_ANALYSE.panneauDesConstats.sceau.marque.boutonDeRelance }]);
});

test('(8) figma.command à la commande du bouton ouvre l’interface d’Architect comme un lancement ordinaire', async () => {
  const { outputFiles } = buildSync({ entryPoints: [path.join(racine, 'src', 'code.ts')], bundle: true, write: false, platform: 'browser', target: 'chrome80', format: 'iife', logLevel: 'silent' });
  const code = outputFiles[0].text;
  async function lancer(commande: string): Promise<string[]> {
    const appels: string[] = [];
    const noeudVide = { id: '0:0', type: 'PAGE', name: 'Page', children: [], selection: [], on() {}, off() {}, findAll: () => [], findAllWithCriteria: () => [], getSharedPluginData: () => '' };
    const figma = {
      command: commande,
      showUI: (html: string, options: any) => appels.push(`showUI ${html} ${JSON.stringify(options)}`),
      ui: { postMessage: (message: any) => appels.push(`message ${message.type}`), onmessage: null, resize: () => appels.push('resize'), show: () => appels.push('show'), on() {}, off() {} },
      on: (evenement: string) => appels.push(`on ${evenement}`), off() {},
      currentPage: noeudVide, root: { ...noeudVide, type: 'DOCUMENT', documentColorProfile: 'SRGB' },
      clientStorage: { getAsync: async () => undefined, setAsync: async () => {} },
      skipInvisibleInstanceChildren: false,
      variables: {}, getLocalPaintStylesAsync: async () => [], getLocalTextStylesAsync: async () => [],
    };
    const contexte: Record<string, unknown> = { figma, __html__: '<html></html>', console, setTimeout, clearTimeout, Promise, Date, Math, JSON };
    vm.createContext(contexte);
    vm.runInContext(code, contexte);
    await new Promise((resolve) => setTimeout(resolve, 20));
    return appels;
  }
  const ordinaire = await lancer('');
  const parLeBouton = await lancer(COMMANDE_D_OUVERTURE);
  assert.ok(ordinaire.some((appel) => appel.startsWith('showUI')), 'le lancement ordinaire ouvre l’interface');
  assert.ok(ordinaire.includes('show'), 'et l’affiche');
  assert.deepEqual(parLeBouton, ordinaire);
});

test('(loi) seul src/ecriture/ écrit la relaunch data et crée le témoin', () => {
  const fichiers = (dossier: string): string[] => fs.readdirSync(dossier, { withFileTypes: true }).flatMap((entree) => {
    const chemin = path.join(dossier, entree.name);
    return entree.isDirectory() ? (entree.name === 'ecriture' ? [] : fichiers(chemin)) : chemin.endsWith('.ts') ? [chemin] : [];
  });
  const fautes = fichiers(path.join(racine, 'src')).filter((fichier) => /setRelaunchData|createFrame|loadFontAsync/.test(fs.readFileSync(fichier, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')));
  assert.deepEqual(fautes.map((fichier) => path.relative(racine, fichier)), []);
});

test('le message du sceau compte les constats ouverts comme la marque les dit', async () => {
  const constats = await constatsDeLAnalyse();
  const ignores = sauf(constats, ...gardes(constats, 3));
  assert.equal(constatsQuiRetiennentLeSceau(constats, ignores).length, 3);
  const fichier = figmaDeLaMarque({ ignores });
  await analyserEtMarquer(fichier, { ignores });
  assert.deepEqual(textesDe(fichier.temoins()[0]), TEMOIN.ouverts(3));
});

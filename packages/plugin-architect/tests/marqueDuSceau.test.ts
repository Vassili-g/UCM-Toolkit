/**
 * P34, lot 3.5 : après chaque message `sceau`, Architect pose un calque témoin verrouillé à côté du composant et la relaunch data du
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

import { COMMANDE_D_OUVERTURE, CLE_DU_TEMOIN, COULEURS_DE_LA_MARQUE } from '../src/ecriture/marque-du-sceau';
import { analyseCourante, analyseFinaliseeNonPerimee, reinitialiserLAnalyse, surChangementDuDocument } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { rangementDeFigma as rangementDesIgnores, traiterAvec as traiterLesIgnores } from '../src/sandbox/ignores';
import { constatsQuiRetiennentLeSceau, marqueDuMessage, TYPES_QUI_RETIENNENT_LE_SCEAU } from '../src/sandbox/sceau';
import { TEXTES_ANALYSE } from '../src/ui/textes/analyse';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { analyserDocument } from './generateur/analyserDocument';
import { analyserEtPoser } from './aides/analyserEtPoser';
import { baliseAction } from './outils/baliseAction';
import { figmaDeLaMarque, type FigmaDeLaMarque, type OptionsDeLaMarque } from './outils/marqueDeTest';

const UCM = texteDeLArchitectureDuFichier(true);
const LIBRE = texteDeLArchitectureDuFichier(false);
const racine = path.resolve(__dirname, '..');

const VALIDE = 'Validé pour l’export le 8 déc.';
const OUVERTS = (n: number) => `Pas encore validé pour l’export. ${n} ${n > 1 ? 'constats ouverts' : 'constat ouvert'}.`;
const NON_VALIDE = 'Pas validé pour l’export.';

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

const textesDe = (temoin: any): string[] => temoin.children.filter(({ type }: any) => type === 'TEXT').map(({ characters }: any) => characters);

test('(1) une pose crée un témoin verrouillé relié au composant, au texte et au ton du sceau posé, et la relaunch data du composant', async () => {
  const { fichier, ignores } = await fichierOuvert();
  const { sceaux } = await analyserEtMarquer(fichier, { ignores });
  assert.equal(sceaux[0].etat, 'pose');

  const temoins = fichier.temoins();
  assert.equal(temoins.length, 1);
  const [temoin] = temoins;
  assert.equal(temoin.locked, true);
  assert.equal(temoin.getSharedPluginData(ESPACE_ARCHITECT, CLE_DU_TEMOIN), fichier.jeu.id, 'le témoin porte l’identifiant du composant');
  assert.deepEqual(textesDe(temoin), [VALIDE]);
  assert.deepEqual(temoin.fills, [{ type: 'SOLID', color: COULEURS_DE_LA_MARQUE.tenu }]);
  assert.equal(temoin.parent, fichier.jeu.parent, 'dans le parent du composant, ni instance ni descendant');
  assert.equal(temoin.type, 'FRAME');
  assert.equal(temoin.name, TEXTES_ANALYSE.panneauDesConstats.sceau.marque.nomDuCalque);
  assert.equal(temoin.x, fichier.jeu.x, 'au coin haut gauche du composant');
  assert.ok(temoin.y + temoin.height <= fichier.jeu.y, 'au-dessus du composant');
  assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: VALIDE });
});

test('(2) des constats ouverts donnent le texte du refus avec leur nombre, puis une validation met à jour le même témoin', async () => {
  const constats = await constatsDeLAnalyse();
  const fichier = figmaDeLaMarque({ ignores: sauf(constats) });
  await analyserEtMarquer(fichier, { ignores: sauf(constats, ...gardes(constats, 2)) });
  const [temoin] = fichier.temoins();
  assert.deepEqual(textesDe(temoin), [OUVERTS(2)]);
  assert.deepEqual(temoin.fills, [{ type: 'SOLID', color: COULEURS_DE_LA_MARQUE.verifier }]);
  assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: OUVERTS(2) });

  await analyserEtMarquer(fichier, { ignores: sauf(constats, ...gardes(constats, 1)) });
  assert.deepEqual(textesDe(fichier.temoins()[0]), [OUVERTS(1)], 'au singulier');

  await analyserEtMarquer(fichier, { ignores: sauf(constats) });
  assert.deepEqual(fichier.temoins(), [temoin], 'le même témoin');
  assert.deepEqual(textesDe(temoin), [VALIDE]);
  assert.deepEqual(temoin.fills, [{ type: 'SOLID', color: COULEURS_DE_LA_MARQUE.tenu }]);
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
  assert.deepEqual([premier.x, premier.y], [900, -40], 'un texte qui change garde aussi la position');
  assert.deepEqual(textesDe(premier), [OUVERTS(1)]);

  premier.remove();
  assert.deepEqual(fichier.temoins(), []);
  await analyserEtMarquer(fichier, { ignores });
  const [revenu] = fichier.temoins();
  assert.ok(revenu && revenu !== premier, 'un nouveau témoin');
  assert.deepEqual(textesDe(revenu), [VALIDE]);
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
  for (const options of [{ refuserLaCreation: true }, { refuserLaPolice: true }, { refuserLaRelance: true }, { introuvable: true }, { refuserLeSceau: true }] as OptionsDeLaMarque[]) {
    const fichier = figmaDeLaMarque({ ...options, ignores });
    const { sceaux, identite } = await analyserEtMarquer(fichier, { ignores });
    const cle = JSON.stringify(options);
    assert.equal(sceaux.length, 1, cle);
    if (options.refuserLeSceau || options.introuvable) assert.deepEqual(sceaux[0], { type: 'sceau', analyse: identite, etat: 'non-pose', raison: 'ecriture-refusee' }, cle);
    else assert.equal(sceaux[0].etat, 'pose', cle);
    const temoins = fichier.temoins();
    for (const temoin of temoins) assert.deepEqual(textesDe(temoin), [options.refuserLeSceau ? NON_VALIDE : VALIDE], cle);
    assert.equal(fichier.page.children.filter(({ type }) => type === 'FRAME').length, temoins.length, `${cle} : aucun cadre sans sa donnée`);
    if (options.refuserLaCreation || options.refuserLaPolice || options.introuvable) assert.deepEqual(temoins, [], cle);
    if (options.refuserLaRelance || options.introuvable) assert.deepEqual(fichier.jeu.getRelaunchData(), {}, cle);
    else assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: options.refuserLeSceau ? NON_VALIDE : VALIDE }, `${cle} : la relance ne dépend pas du témoin`);
    if (options.refuserLaPolice) assert.ok(!fichier.journal.includes('creer:FRAME'), 'aucun cadre créé sans la police');
    if (options.refuserLaRelance) assert.equal(temoins.length, 1, `${cle} : le témoin ne dépend pas de la relance`);
  }
});

test('un texte que Figma refuse en cours de création retire le cadre déjà créé', async () => {
  const { fichier, ignores } = await fichierOuvert();
  const creer = fichier.api.createText.bind(fichier.api);
  (fichier.api as any).createText = () => { creer(); throw new Error('Figma refuse'); };
  await analyserEtMarquer(fichier, { ignores });
  assert.deepEqual(fichier.temoins(), []);
  assert.equal(fichier.page.children.length, 1, 'la page garde le seul jeu');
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
  assert.deepEqual(textesDe(fichier.temoins()[0]), [OUVERTS(1)]);

  const contexte: Contexte = { figma: {} as never, envoyer: () => {}, surveillerLeDocument() {} };
  const traiter = traiterLesIgnores(() => rangementDesIgnores(fichier.racineDuFichier.api), fichier.rangement);
  await traiter({ type: 'ignorer', analyse: analyseCourante()!, constat: dernier.id, portee: 'constat' }, contexte);
  assert.deepEqual(textesDe(fichier.temoins()[0]), [VALIDE]);
  assert.equal(fichier.temoins().length, 1);
});

test('la marque dit le sceau : texte et ton de chaque message', () => {
  const analyse = {} as any;
  const date = '2026-12-08T12:00:00.000Z';
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'pose', date }), { texte: VALIDE, ton: 'tenu' });
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'deja-valide', date }), { texte: VALIDE, ton: 'tenu' });
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'non-pose', raison: 'constats-ouverts', ouverts: 2 }), { texte: OUVERTS(2), ton: 'verifier' });
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'non-pose', raison: 'constats-ouverts', ouverts: 1 }), { texte: OUVERTS(1), ton: 'verifier' });
  for (const raison of ['analyse-partielle', 'sans-contrat', 'ecriture-refusee'] as const) {
    assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'non-pose', raison }), { texte: NON_VALIDE, ton: 'verifier' }, raison);
  }
  const { marque } = TEXTES_ANALYSE.panneauDesConstats.sceau;
  assert.equal(marque.valide('2026-12-01T12:00:00.000Z'), 'Validé pour l’export le 1er déc.');
  assert.deepEqual(marqueDuMessage({ type: 'sceau', analyse, etat: 'pose', date: 'pas une date' }), { texte: 'Validé pour l’export.', ton: 'tenu' }, 'sans date lisible, la phrase seule');
});

test('une analyse partielle et un contrat non assemblé donnent « Pas validé pour l’export. »', async () => {
  const constats = await constatsDeLAnalyse();
  const fichier = figmaDeLaMarque({ ignores: sauf(constats) });
  const lecteurs = { ignores: async () => { throw new Error('refusés'); } };
  await analyserDocument(baliseAction(), { declaration: UCM, sceau: fichier.rangement, lecteurs });
  assert.deepEqual(textesDe(fichier.temoins()[0]), [NON_VALIDE]);
  assert.deepEqual(fichier.jeu.getRelaunchData(), { [COMMANDE_D_OUVERTURE]: NON_VALIDE });
});

test('les couleurs du témoin sont celles des tons tenu et verifier de langage.css', () => {
  const css = fs.readFileSync(path.join(racine, '..', 'plugin-socle', 'src', 'ui', 'langage.css'), 'utf8');
  const rgb = (ton: string) => {
    const hex = new RegExp(`--ton-${ton}:\\s*#([0-9a-f]{6})`, 'i').exec(css)?.[1];
    assert.ok(hex, `--ton-${ton} dans langage.css`);
    return { r: parseInt(hex.slice(0, 2), 16) / 255, g: parseInt(hex.slice(2, 4), 16) / 255, b: parseInt(hex.slice(4, 6), 16) / 255 };
  };
  assert.deepEqual(COULEURS_DE_LA_MARQUE.tenu, rgb('tenu'));
  assert.deepEqual(COULEURS_DE_LA_MARQUE.verifier, rgb('verifier'));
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
  assert.deepEqual(textesDe(fichier.temoins()[0]), [OUVERTS(3)]);
});

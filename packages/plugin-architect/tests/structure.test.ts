/**
 * L'écriture des corrections de structure du mode Tokens (scopes, cible d'alias par mode), leur journal et leur annulation, la
 * défaite d'une création de variable, et le domaine `structure` du sandbox qui les aiguille.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { collectionsDeReference, controlerLesAliasAttendus, type CatalogueDeReference, type Correction, type VariableDuCatalogue } from '@ucm-kit/core/controles';
import { VARIABLES_DE_PALETTE, cranDeLaVariable, type ModeDuTheme } from '@ucm-kit/core/emplois';
import type { EcritureChoisie } from '@ucm-kit/core/protocoles';
import { CLES_D_ARCHITECT, CLES_PARTAGEES_DE_PALETTES, ESPACE_ARCHITECT, ESPACE_PARTAGE, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { catalogueDuFichier } from '../src/catalogue';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { CLE_JOURNAL_DE_STRUCTURE, journaliserLesCreations, lireLeJournalDeStructure, rangerLeJournalDeStructure, type PortDeRegles } from '../src/ecriture/journal';
import type { PluginMessage } from '../src/messages';
import type { VariableRelevee } from '../src/modele';
import { oublierLesPassagesDuModeTokens, passagesDuModeTokens } from '../src/lecture';
import { commencerUneAnalyse, prendreLaPlaceDUneEcriture, reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { commencerUneAcquisition, pendantUneEcriture } from '../src/sandbox/acquisition';
import type { DemandeDeStructure } from '../src/messages/structure';
import { ACCES_DE_FIGMA, estDeStructure, oublierLaLectureGardee, traiterAvec, type Acces } from '../src/sandbox/structure';
import { atelierDEcriture, type OptionsDeLEcriture, type VariableDEcriture } from './figmaDeTest';
import { constructeur, couleur } from './fixtures';

const COLLECTION = 'C:1';
const CLAIR = 'C:1:light';
const SOMBRE = 'C:1:dark';
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

test('un constat relie la seconde copie de library par son identifiant sans import', async () => {
  const fichier = constructeur();
  fichier.collection('source', 'Surfaces', ['clair']);
  fichier.collection('cible', 'Nuancier', ['clair'], { distante: true });
  const premiere = 'VariableID:marine/1:1';
  const seconde = 'VariableID:marine/1:2';
  const valeur = { r: 0x44 / 255, g: 0x55 / 255, b: 0x66 / 255, a: 1 };
  fichier.variable(premiere, 'cible', 'Marine/500', 'COLOR', { clair: couleur('#112233') }, { cle: 'marine' });
  fichier.variable(seconde, 'cible', 'Marine/500', 'COLOR', { clair: couleur('#445566') }, { cle: 'marine' });
  fichier.variable('v', 'source', 'fond', 'COLOR', { clair: couleur('#445566') });
  const catalogue = catalogueDuFichier(fichier.releve(), 'libre');
  const constats = controlerLesAliasAttendus(catalogue, [{ source: 'Surfaces', cible: 'Nuancier', type: 'COLOR' }]);
  const corrections = constats.flatMap(c => c.corrections ?? []);
  assert.equal(corrections.length, 1);
  assert.equal(corrections[0]!.apres.cle, seconde);
  const m = monde({
    locales: [{ id: 'v', key: 'cle-v', name: 'fond', collection: 'source', valuesByMode: { 'source:clair': valeur } }],
    lisibles: [
      { id: premiere, key: 'marine', name: 'Marine/500', remote: true, scopes: [] },
      { id: seconde, key: 'marine', name: 'Marine/500', remote: true, scopes: [] },
    ],
    importables: [{ id: premiere, key: 'marine', name: 'Marine/500', remote: true }],
  });
  assert.deepEqual(await m.ecrire(corrections), { ecrites: [corrections[0]!.id], sautees: [], sansAnnulation: [] });
  assert.deepEqual(m.a.variable('v')!.valuesByMode['source:clair'], alias(seconde));
  assert.equal(m.a.journal.some(l => l.startsWith('import:')), false);
});

test('la relecture d’un alias de mode distingue deux copies de même clé', async () => {
  const premiere = 'VariableID:marine/1:1';
  const seconde = 'VariableID:marine/1:2';
  const m = monde({
    locales: [{ ...defaut(), valuesByMode: { [CLAIR]: alias(seconde) } }, sombre()],
    lisibles: [{ id: seconde, key: 'marine', name: 'Marine/500', remote: true }],
  });
  const correction: Correction = { ...versLeSombre(), cible: { variable: 'k-defaut', mode: CLAIR }, aRelire: { regle: 'Alias lu.', avant: seconde } };
  assert.deepEqual((await m.ecrire([correction])).ecrites, [correction.id]);
  const autre = monde({ locales: [{ ...defaut(), valuesByMode: { [CLAIR]: alias(premiere) } }], lisibles: [{ id: premiere, key: 'marine', name: 'Marine/500', remote: true }] });
  assert.deepEqual((await autre.ecrire([correction])).sautees, [{ id: correction.id, motif: 'fait-faux' }]);
});

const defaut = (): VariableDEcriture => ({
  id: 'V:1', key: 'k-defaut', name: 'success/surface/default', scopes: ['TEXT_FILL'], collection: COLLECTION,
  valuesByMode: { [CLAIR]: alias('V:10'), [SOMBRE]: alias('V:10') },
});
const primitive = (id: string, nom: string): VariableDEcriture => ({ id, key: `k-${id.slice(2)}`, name: nom, scopes: [], valuesByMode: {}, collection: 'C:2' });
const clair = (): VariableDEcriture => primitive('V:10', 'brands/success/light/600');
const sombre = (): VariableDEcriture => primitive('V:11', 'brands/success/dark/600');

const scope = (extras: Partial<Correction> = {}): Correction => ({
  id: 'C63:k-defaut:scopes', sorte: 'scope', cible: { variable: 'k-defaut' }, avant: 'TEXT_FILL', apres: { nom: 'FRAME_FILL,SHAPE_FILL' },
  aRelire: { regle: 'Le chemin success/surface/default déclare les scopes.', avant: 'TEXT_FILL' }, ...extras,
});
const versLeSombre = (extras: Partial<Correction> = {}): Correction => ({
  id: `C60:k-defaut:${SOMBRE}`, sorte: 'alias-de-mode', cible: { variable: 'k-defaut', mode: SOMBRE }, avant: 'k-10', apres: { cle: 'k-11', nom: 'brands/success/dark/600' },
  aRelire: { axes: { mode: 'dark' }, regle: 'La cible suit le mode.', avant: 'k-10' }, ...extras,
});

/** Un stockage en mémoire ; `refuser` fait lever l'écriture des clés qu'il retient. */
function stockageEnMemoire(refuser: (cle: string) => boolean = () => false) {
  const donnees = new Map<string, string>();
  const port: PortDeRegles = {
    cles: () => [...donnees.keys()],
    lire: (cle) => donnees.get(cle) ?? '',
    ecrire: (cle, texte) => {
      if (refuser(cle)) throw new Error('Figma refuse');
      donnees.set(cle, texte);
    },
    effacer: (cle) => { donnees.delete(cle); },
  };
  return { donnees, port };
}

function monde(options: OptionsDeLEcriture = {}, refuser?: (cle: string) => boolean) {
  const a = atelierDEcriture({ locales: [defaut(), clair(), sombre()], ...options });
  const { port, donnees } = stockageEnMemoire(refuser);
  const api = a.api as unknown as ApiDeStructure;
  let rang = 0;
  const choix = { api, stockage: port, heure: () => 'h', lot: () => `lot${rang++}` };
  return {
    a, port, donnees,
    ecrire: (corrections: readonly Correction[]) => ecrireLaStructure(corrections, choix),
    annuler: () => annulerLeDernierLotDeStructure(choix),
    ecritures: () => a.journal.filter((ligne) => /^(scopes|mode|supprimer):/u.test(ligne)),
    points: () => a.journal.filter((ligne) => ligne === 'commitUndo').length,
  };
}

// L'écriture : scopes

test('un renommage de vocabulaire garde la clé et entre dans le journal de structure', async () => {
  const m = monde({ locales: [{ ...defaut(), name: 'Bouton/Size/rayon', type: 'FLOAT' }], collections: [{ id: COLLECTION, name: 'components', modes: ['light'] }] });
  const correction: Correction = {
    id: 'vocabulaire', sorte: 'variable', cible: { variable: 'k-defaut' }, avant: 'Bouton/Size/rayon',
    apres: { nom: 'Bouton/Size/radius' }, aRelire: { avant: 'Bouton/Size/rayon', regle: 'Le nom emploie le terme validé.' },
  };
  assert.deepEqual((await m.ecrire([correction])).ecrites, ['vocabulaire']);
  assert.equal(lireLeJournalDeStructure(m.port)?.lignes[0]?.sorte, 'nom');
  assert.equal(m.a.variable('V:1')?.key, 'k-defaut');
  assert.equal(m.a.variable('V:1')?.name, 'Bouton/Size/radius');
  assert.equal((await m.annuler()).defaites, 1);
  assert.equal(m.a.variable('V:1')?.name, 'Bouton/Size/rayon');
});

test('un renommage de vocabulaire respecte la protection de Palettes', async () => {
  const m = monde({ locales: [{ ...defaut(), name: 'Bouton/Size/rayon' }], collections: [{ id: COLLECTION, name: 'components', modes: ['light'] }] });
  const variable = m.a.variable('V:1') as unknown as { setSharedPluginData(espace: string, cle: string, valeur: string): void };
  variable.setSharedPluginData(ESPACE_PARTAGE, CLES_PARTAGEES_DE_PALETTES.palette, 'palette-exemple');
  const correction: Correction = { id: 'protegee', sorte: 'variable', cible: { variable: 'k-defaut' }, avant: 'Bouton/Size/rayon',
    apres: { nom: 'Bouton/Size/radius' }, aRelire: { avant: 'Bouton/Size/rayon', regle: 'Le segment emploie le terme validé.' } };
  assert.deepEqual((await m.ecrire([correction])).ecrites, []);
  assert.equal(m.a.variable('V:1')?.name, 'Bouton/Size/rayon');
});

test('scope : les scopes attendus s’écrivent, le journal garde les scopes d’avant, un seul point d’annulation', async () => {
  const m = monde();
  assert.deepEqual(await m.ecrire([scope()]), { ecrites: ['C63:k-defaut:scopes'], sautees: [], sansAnnulation: [] });
  assert.deepEqual(m.a.variable('V:1')!.scopes, ['FRAME_FILL', 'SHAPE_FILL']);
  assert.deepEqual(m.ecritures(), ['scopes:V:1:FRAME_FILL,SHAPE_FILL']);
  assert.deepEqual(lireLeJournalDeStructure(m.port)?.lignes, [{ sorte: 'scopes', variable: 'V:1', nom: 'success/surface/default', avant: ['TEXT_FILL'], apres: ['FRAME_FILL', 'SHAPE_FILL'] }]);
  assert.equal(m.points(), 1);
});

test('scope : des scopes qui ont changé depuis l’analyse sont sautés en fait-faux, sans écriture ni journal', async () => {
  const m = monde({ locales: [{ ...defaut(), scopes: ['ALL_SCOPES'] }, clair(), sombre()] });
  assert.deepEqual(await m.ecrire([scope()]), { ecrites: [], sautees: [{ id: 'C63:k-defaut:scopes', motif: 'fait-faux' }], sansAnnulation: [] });
  assert.deepEqual(m.ecritures(), []);
  assert.equal(m.points(), 0);
  assert.deepEqual(m.port.cles(), []);
});

test('scope : une variable disparue est sautée en objet-change', async () => {
  const m = monde();
  const rendu = await m.ecrire([scope({ cible: { variable: 'k-absente' } })]);
  assert.deepEqual(rendu.sautees, [{ id: 'C63:k-defaut:scopes', motif: 'objet-change' }]);
  assert.deepEqual(m.ecritures(), []);
});

test('scope : une écriture que Figma refuse saute erreur, les autres s’écrivent et seules elles entrent au journal', async () => {
  const autre: VariableDEcriture = { id: 'V:5', key: 'k-autre', name: 'success/surface/foreground', scopes: ['TEXT_FILL'], valuesByMode: {}, collection: COLLECTION };
  const m = monde({ locales: [defaut(), autre], refusees: new Set(['V:1']) });
  const rendu = await m.ecrire([scope(), scope({ id: 'C63:k-autre:scopes', cible: { variable: 'k-autre' } })]);
  assert.deepEqual(rendu, { ecrites: ['C63:k-autre:scopes'], sautees: [{ id: 'C63:k-defaut:scopes', motif: 'erreur' }], sansAnnulation: [] });
  assert.deepEqual(lireLeJournalDeStructure(m.port)?.lignes.map((ligne) => ligne.variable), ['V:5']);
  assert.equal(m.points(), 1);
});

test('scope : sans écriture, le journal précédent reste en place et aucun point d’annulation n’est posé', async () => {
  const m = monde({ refusees: new Set(['V:1']) });
  rangerLeJournalDeStructure(m.port, { heure: 'avant', lignes: [{ sorte: 'creation', variable: 'V:99', nom: 'x', collection: 'C:2' }] }, 'ancien');
  const rendu = await m.ecrire([scope()]);
  assert.deepEqual(rendu.sautees, [{ id: 'C63:k-defaut:scopes', motif: 'erreur' }]);
  assert.equal(lireLeJournalDeStructure(m.port)?.heure, 'avant');
  assert.equal(m.points(), 0);
});

// L'écriture : cible d'alias par mode

test('alias-de-mode : le mode pointe vers la nouvelle cible, le journal garde l’ancienne', async () => {
  const m = monde();
  assert.deepEqual(await m.ecrire([versLeSombre()]), { ecrites: [`C60:k-defaut:${SOMBRE}`], sautees: [], sansAnnulation: [] });
  assert.deepEqual(m.a.variable('V:1')!.valuesByMode[SOMBRE], alias('V:11'));
  assert.deepEqual(m.a.variable('V:1')!.valuesByMode[CLAIR], alias('V:10'), 'l’autre mode ne bouge pas');
  assert.deepEqual(m.ecritures(), [`mode:V:1:${SOMBRE}:V:11`]);
  assert.deepEqual(lireLeJournalDeStructure(m.port)?.lignes, [{ sorte: 'alias-de-mode', variable: 'V:1', nom: 'success/surface/default', mode: SOMBRE, avant: 'V:10', apres: 'V:11' }]);
  assert.equal(m.points(), 1);
});

test('alias-de-mode : un alias qui a changé depuis l’analyse est sauté en fait-faux', async () => {
  const m = monde();
  const rendu = await m.ecrire([versLeSombre({ aRelire: { axes: { mode: 'dark' }, regle: 'r', avant: 'k-autre' } })]);
  assert.deepEqual(rendu.sautees, [{ id: `C60:k-defaut:${SOMBRE}`, motif: 'fait-faux' }]);
  assert.deepEqual(m.ecritures(), []);
});

test('alias-de-mode : une valeur qui n’est plus un alias exact est sautée en fait-faux', async () => {
  const brute: VariableDEcriture = { ...defaut(), valuesByMode: { [CLAIR]: alias('V:10'), [SOMBRE]: { r: 1, g: 0, b: 0, a: 1 } } };
  const m = monde({ locales: [brute, clair(), sombre()] });
  assert.deepEqual((await m.ecrire([versLeSombre()])).sautees, [{ id: `C60:k-defaut:${SOMBRE}`, motif: 'fait-faux' }]);
});

test('alias-de-mode : un mode disparu est sauté en objet-change, une cible absente en cible-introuvable', async () => {
  const m = monde();
  assert.deepEqual((await m.ecrire([versLeSombre({ cible: { variable: 'k-defaut', mode: 'C:1:disparu' } })])).sautees[0]?.motif, 'objet-change');
  assert.deepEqual((await m.ecrire([versLeSombre({ apres: { cle: 'k-absente', nom: 'brands/success/dark/600' } })])).sautees[0]?.motif, 'cible-introuvable');
  assert.deepEqual(m.ecritures(), []);
});

// L'écriture : garde-fous

test('hors UCM, seul l’alias de mode s’écrit : le scope saute non-ucm', async () => {
  const m = monde({ declaration: texteDeLArchitectureDuFichier(false) });
  const rendu = await m.ecrire([scope(), versLeSombre()]);
  assert.deepEqual(rendu.sautees, [{ id: scope().id, motif: 'non-ucm' }]);
  assert.deepEqual(rendu.ecrites, [versLeSombre().id]);
  assert.deepEqual(m.a.variable('V:1')!.valuesByMode[SOMBRE], alias('V:11'));
  assert.equal(lireLeJournalDeStructure(m.port)?.lignes.length, 1);
});

test('un fichier qui ne peut pas garder le journal : aucune écriture, journal-impossible', async () => {
  const m = monde({}, () => true);
  const rendu = await m.ecrire([scope(), versLeSombre()]);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'C63:k-defaut:scopes', motif: 'journal-impossible' }, { id: `C60:k-defaut:${SOMBRE}`, motif: 'journal-impossible' }], sansAnnulation: [] });
  assert.deepEqual(m.ecritures(), []);
  assert.equal(m.points(), 0);
});

test('un lot de scopes et d’alias pose un seul point d’annulation, et les autres sortes sont ignorées', async () => {
  const m = monde();
  const liaison: Correction = { id: 'L', sorte: 'liaison', cible: { layer: '1:1' }, avant: null, apres: { nom: 'x' }, aRelire: { regle: 'r', avant: null } };
  const rendu = await m.ecrire([scope(), versLeSombre(), liaison]);
  assert.equal(rendu.ecrites.length, 2);
  assert.deepEqual(rendu.sautees, []);
  assert.equal(m.points(), 1);
  assert.equal(lireLeJournalDeStructure(m.port)?.lignes.length, 2);
});

// L'annulation : scopes

test('annuler des scopes : les scopes d’avant reviennent, le journal s’efface, un point d’annulation de plus', async () => {
  const m = monde();
  await m.ecrire([scope()]);
  const rendu = await m.annuler();
  assert.deepEqual(rendu, { journal: 'lu', defaites: 1, sautees: [], restantes: 0, limiteDesUsages: false });
  assert.deepEqual(m.a.variable('V:1')!.scopes, ['TEXT_FILL']);
  assert.deepEqual(m.port.cles(), []);
  assert.equal(m.points(), 2);
});

test('annuler des scopes changés depuis : la ligne est sautée en objet-change et reste au journal', async () => {
  const m = monde();
  await m.ecrire([scope()]);
  m.a.variable('V:1')!.scopes = ['ALL_SCOPES'];
  const rendu = await m.annuler();
  assert.deepEqual(rendu.sautees, [{ variable: 'V:1', sorte: 'scopes', motif: 'objet-change' }]);
  assert.equal(rendu.defaites, 0);
  assert.equal(rendu.restantes, 1);
  assert.deepEqual(m.a.variable('V:1')!.scopes, ['ALL_SCOPES']);
  assert.equal(lireLeJournalDeStructure(m.port)?.lignes.length, 1);
  assert.equal(m.points(), 1, 'sans défaite, pas de point d’annulation');
});

// L'annulation : cible d'alias par mode

test('annuler une cible d’alias : le mode reprend l’alias d’avant', async () => {
  const m = monde();
  await m.ecrire([versLeSombre()]);
  const rendu = await m.annuler();
  assert.equal(rendu.defaites, 1);
  assert.deepEqual(m.a.variable('V:1')!.valuesByMode[SOMBRE], alias('V:10'));
  assert.deepEqual(m.port.cles(), []);
});

test('annuler une cible d’alias changée depuis : la ligne est sautée', async () => {
  const m = monde();
  await m.ecrire([versLeSombre()]);
  m.a.variable('V:1')!.setValueForMode(SOMBRE, alias('V:12'));
  const rendu = await m.annuler();
  assert.deepEqual(rendu.sautees, [{ variable: 'V:1', sorte: 'alias-de-mode', motif: 'objet-change' }]);
  assert.deepEqual(m.a.variable('V:1')!.valuesByMode[SOMBRE], alias('V:12'));
});

// L'annulation : création

const creation = { variable: 'V:20', nom: 'button/size/md', collection: 'C:2' };
const creee = (extras: Partial<VariableDEcriture> = {}): VariableDEcriture => ({ id: 'V:20', key: 'k-20', name: 'button/size/md', scopes: [], valuesByMode: {}, collection: 'C:2', ...extras });

test('annuler une création : la variable sans usage est supprimée, la limite des autres fichiers est dite', async () => {
  const m = monde({ locales: [defaut(), clair(), creee()] });
  assert.equal(journaliserLesCreations(m.port, [creation], { heure: () => 'h', lot: () => 'creation' }), true);
  const rendu = await m.annuler();
  assert.equal(rendu.defaites, 1);
  assert.equal(rendu.limiteDesUsages, true);
  assert.equal(m.a.variable('V:20'), undefined);
  assert.deepEqual(m.ecritures(), ['supprimer:V:20']);
  assert.deepEqual(m.port.cles(), []);
});

test('annuler une création : une variable qui a gagné un alias n’est pas supprimée', async () => {
  const autre: VariableDEcriture = { ...defaut(), valuesByMode: { [CLAIR]: alias('V:10'), [SOMBRE]: alias('V:20') } };
  const m = monde({ locales: [autre, clair(), creee()] });
  journaliserLesCreations(m.port, [creation]);
  const rendu = await m.annuler();
  assert.deepEqual(rendu.sautees, [{ variable: 'V:20', sorte: 'creation', motif: 'usage-ajoute' }]);
  assert.equal(rendu.limiteDesUsages, true);
  assert.ok(m.a.variable('V:20'));
  assert.deepEqual(m.ecritures(), []);
  assert.equal(lireLeJournalDeStructure(m.port)?.lignes.length, 1);
});

test('annuler une création : une variable qu’un layer du fichier utilise n’est pas supprimée', async () => {
  const m = monde({ locales: [defaut(), creee()] });
  m.a.layer('1:1', 'FRAME', { boundVariables: { paddingLeft: alias('V:20') } });
  journaliserLesCreations(m.port, [creation]);
  const rendu = await m.annuler();
  assert.deepEqual(rendu.sautees.map(({ motif }) => motif), ['usage-ajoute']);
  assert.ok(m.a.variable('V:20'));
});

test('annuler une création : un texte illisible conserve la variable et le journal', async () => {
  const m = monde({ locales: [defaut(), creee()] });
  const texte = m.a.layer('1:1', 'TEXT');
  texte.getStyledTextSegments = () => { throw new Error('segments illisibles'); };
  journaliserLesCreations(m.port, [creation]);

  const rendu = await m.annuler();

  assert.deepEqual(rendu.sautees, [{ variable: 'V:20', sorte: 'creation', motif: 'usage-illisible' }]);
  assert.ok(m.a.variable('V:20'));
  assert.equal(lireLeJournalDeStructure(m.port)?.lignes.length, 1);
  assert.deepEqual(m.ecritures(), []);
});

test('annuler une création : une peinture liée compte comme un usage', async () => {
  const m = monde({ locales: [defaut(), creee()] });
  m.a.layer('1:1', 'FRAME', { fills: [{ type: 'SOLID', boundVariables: { color: alias('V:20') } }] });
  journaliserLesCreations(m.port, [creation]);
  assert.deepEqual((await m.annuler()).sautees.map(({ motif }) => motif), ['usage-ajoute']);
});

for (const [nom, lecture, style] of [
  ['de peinture', 'getLocalPaintStylesAsync', { paints: [{ type: 'SOLID', boundVariables: { color: alias('V:20') } }] }],
  ['d’effet', 'getLocalEffectStylesAsync', { effects: [{ type: 'DROP_SHADOW', boundVariables: { radius: alias('V:20') } }] }],
  ['de texte', 'getLocalTextStylesAsync', { boundVariables: { fontSize: [alias('V:20')] } }],
  ['de grille', 'getLocalGridStylesAsync', { layoutGrids: [{ boundVariables: { gutterSize: alias('V:20') } }] }],
] as const) test(`annuler une création : une variable liée à un style ${nom} est conservée`, async () => {
  const m = monde({ locales: [defaut(), creee()] });
  Object.assign(m.a.api, { [lecture]: async () => [style] });
  journaliserLesCreations(m.port, [creation]);
  assert.deepEqual((await m.annuler()).sautees, [{ variable: 'V:20', sorte: 'creation', motif: 'usage-ajoute' }]);
  assert.ok(m.a.variable('V:20'));
});

test('annuler une création : un style lié pendant la lecture des variables conserve la variable', async () => {
  const m = monde({ locales: [defaut(), creee()] });
  const style = { boundVariables: {} };
  const lire = m.a.api.variables.getLocalVariablesAsync;
  Object.assign(m.a.api, { getLocalTextStylesAsync: async () => [style] });
  Object.assign(m.a.api.variables, { getLocalVariablesAsync: async () => { style.boundVariables = { fontSize: [alias('V:20')] }; return lire(); } });
  journaliserLesCreations(m.port, [creation]);
  assert.deepEqual((await m.annuler()).sautees.map(({ motif }) => motif), ['usage-ajoute']);
  assert.ok(m.a.variable('V:20'));
});

test('annuler une création : des styles illisibles conservent la variable', async () => {
  const m = monde({ locales: [defaut(), creee()] });
  Object.assign(m.a.api, { getLocalPaintStylesAsync: async () => { throw new Error('styles illisibles'); } });
  journaliserLesCreations(m.port, [creation]);
  assert.deepEqual((await m.annuler()).sautees.map(({ motif }) => motif), ['usage-illisible']);
  assert.ok(m.a.variable('V:20'));
});

test('annuler une création : une variable renommée depuis est sautée en objet-change', async () => {
  const m = monde({ locales: [defaut(), creee({ name: 'button/size/lg' })] });
  journaliserLesCreations(m.port, [creation]);
  assert.deepEqual((await m.annuler()).sautees.map(({ motif }) => motif), ['objet-change']);
  assert.ok(m.a.variable('V:20'));
});

test('annuler une création : une variable déjà supprimée sort du journal sans écriture', async () => {
  const m = monde({ locales: [defaut()] });
  journaliserLesCreations(m.port, [creation]);
  const rendu = await m.annuler();
  assert.equal(rendu.defaites, 0);
  assert.equal(rendu.restantes, 0);
  assert.deepEqual(m.port.cles(), []);
  assert.equal(m.points(), 0);
});

test('annuler un lot : l’alias revient avant que la variable créée soit retirée, et seule la ligne sautée reste', async () => {
  const visant: VariableDEcriture = { ...defaut(), valuesByMode: { [CLAIR]: alias('V:10'), [SOMBRE]: alias('V:20') } };
  const m = monde({ locales: [visant, clair(), creee()] });
  rangerLeJournalDeStructure(m.port, {
    heure: 'h',
    lignes: [{ sorte: 'creation', ...creation }, { sorte: 'alias-de-mode', variable: 'V:1', nom: 'success/surface/default', mode: SOMBRE, avant: 'V:10', apres: 'V:20' }],
  }, 'lot-b8');
  const rendu = await m.annuler();
  assert.equal(rendu.defaites, 2);
  assert.deepEqual(m.ecritures(), [`mode:V:1:${SOMBRE}:V:10`, 'supprimer:V:20']);
  assert.deepEqual(m.port.cles(), []);
});

test('annuler un lot dont une ligne est sautée : les autres sont défaites et le journal ne garde que celle-là', async () => {
  const autre: VariableDEcriture = { ...defaut(), scopes: ['FRAME_FILL', 'SHAPE_FILL'], valuesByMode: { [CLAIR]: alias('V:10'), [SOMBRE]: alias('V:20') } };
  const m = monde({ locales: [autre, creee()] });
  rangerLeJournalDeStructure(m.port, {
    heure: 'h',
    lignes: [{ sorte: 'creation', ...creation }, { sorte: 'scopes', variable: 'V:1', nom: 'success/surface/default', avant: ['TEXT_FILL'], apres: ['FRAME_FILL', 'SHAPE_FILL'] }],
  }, 'lot-b8');
  const rendu = await m.annuler();
  assert.equal(rendu.defaites, 1);
  assert.equal(rendu.restantes, 1);
  assert.deepEqual(lireLeJournalDeStructure(m.port)?.lignes.map(({ sorte }) => sorte), ['creation']);
  assert.deepEqual(m.a.variable('V:1')!.scopes, ['TEXT_FILL']);
});

test('sans journal rien ne bouge ; un journal illisible reste tel quel', async () => {
  const m = monde();
  assert.equal((await m.annuler()).journal, 'absent');
  m.port.ecrire(CLE_JOURNAL_DE_STRUCTURE, 'pas du json');
  assert.equal((await m.annuler()).journal, 'illisible');
  assert.equal(m.port.lire(CLE_JOURNAL_DE_STRUCTURE), 'pas du json');
  assert.equal(m.points(), 0);
});

// Le domaine du sandbox

function contexteDeTest() {
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => envoyes.push(message), surveillerLeDocument: () => {} };
  return { contexte, envoyes };
}

const catalogueAvecUnScopeFaux = (): CatalogueDeReference => ({
  version: 1,
  library: null,
  collections: [{ cle: COLLECTION, nom: 'theme', role: 'theme', modes: [{ id: CLAIR, nom: 'light' }], etat: 'lue' }],
  variables: [{ cle: 'k-defaut', nom: 'success/surface/default', collection: COLLECTION, type: 'COLOR', etat: 'presente', scopes: ['TEXT_FILL'], valeurs: { [CLAIR]: { valeur: '#ffffff' } } }],
});

type Reglages = Awaited<ReturnType<Acces['reglages']>>;

function acces(
  catalogue: CatalogueDeReference | null, ecrire: Acces['ecrire'] = async () => ({ ecrites: [], sautees: [], sansAnnulation: [] }), reglages: Reglages = { ecriture: null, cles: [] },
): Acces & { appels: Correction[][] } {
  const appels: Correction[][] = [];
  return {
    appels,
    catalogue: async () => catalogue,
    reglages: async () => reglages,
    ecrire: async (corrections) => { appels.push([...corrections]); return ecrire(corrections); },
    rangement: () => ({
      ignorerUnConstat: () => ({ ecrit: false, cles: [], motif: 'erreur' }),
      nePlusIgnorer: () => ({ ecrit: false, cles: [], motif: 'erreur' }),
      ignorerUnRole: () => ({ ecrit: false, cles: [], motif: 'erreur' }),
      retablirUnRole: () => ({ ecrit: false, cles: [], motif: 'erreur' }),
    }),
  };
}

test('lire-structure rend les constats du kit et leurs corrections ; hors UCM, des listes vides', async () => {
  const { contexte, envoyes } = contexteDeTest();
  await traiterAvec(acces(catalogueAvecUnScopeFaux()))({ type: 'lire-structure', demande: 3 }, contexte);
  const message = envoyes[0] as Extract<PluginMessage, { type: 'structure' }>;
  assert.equal(message.demande, 3);
  assert.deepEqual(message.constats.filter(({ code }) => code !== 'C82').map(({ code }) => code), ['C63'], 'le thème partiel reçoit aussi des C82');
  assert.deepEqual(message.corrections.map(({ id, sorte }) => [id, sorte]), [['C63:k-defaut:scopes', 'scope']]);
  const hors = contexteDeTest();
  await traiterAvec({ ...acces(null), horsUcm: () => true })({ type: 'lire-structure', demande: 4 }, hors.contexte);
  assert.deepEqual(hors.envoyes, [{ type: 'structure', demande: 4, constats: [], corrections: [], ignores: { constats: [], roles: [] } }]);
});

test('appliquer-structure n’écrit que les corrections du dernier constat lu, puis les oublie', async () => {
  const { contexte, envoyes } = contexteDeTest();
  const double = acces(catalogueAvecUnScopeFaux(), async (corrections) => ({ ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: [] }));
  const traiter = traiterAvec(double);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  await traiter({ type: 'appliquer-structure', demande: 2, ids: ['C63:k-defaut:scopes', 'inconnue', 'C63:k-defaut:scopes'] }, contexte);
  assert.deepEqual(envoyes[1], { type: 'structure-appliquee', demande: 2, ecrites: 1, sautees: [{ id: 'inconnue', motif: 'correction-inconnue' }], sansAnnulation: [] });
  assert.equal(double.appels.length, 1);
  assert.deepEqual(double.appels[0]!.map(({ id }) => id), ['C63:k-defaut:scopes']);
  await traiter({ type: 'appliquer-structure', demande: 3, ids: ['C63:k-defaut:scopes'] }, contexte);
  assert.deepEqual(envoyes[2], { type: 'structure-appliquee', demande: 3, ecrites: 0, sautees: [{ id: 'C63:k-defaut:scopes', motif: 'correction-inconnue' }], sansAnnulation: [] });
  assert.equal(double.appels.length, 1, 'une correction oubliée n’est pas écrite');
});

test('la réponse de vocabulaire prépare le renommage, puis Appliquer écrit cette seule correction', async () => {
  const { contexte, envoyes } = contexteDeTest();
  const catalogue: CatalogueDeReference = { version: 1, library: null,
    collections: [{ cle: COLLECTION, nom: 'components', role: 'components', modes: [], etat: 'lue' }],
    variables: [{ cle: 'k-mesure', nom: 'Bouton/Size/mesure', collection: COLLECTION, type: 'FLOAT', etat: 'presente', scopes: ['ALL_SCOPES'] }] };
  const double = acces(catalogue, async (corrections) => ({ ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: [] }));
  const traiter = traiterAvec(double);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const lu = envoyes.at(-1) as Extract<PluginMessage, { type: 'structure' }>;
  const question = lu.constats.find(({ code }) => code === 'C94');
  assert.ok(question?.question);
  assert.equal(lu.corrections.some(({ id }) => id === question.id), false);
  await traiter({ type: 'repondre-au-lien', demande: 2, constat: question.id, choix: 'Bouton/Size/radius' }, contexte);
  const reponse = envoyes.at(-1) as Extract<PluginMessage, { type: 'structure' }>;
  const correction = reponse.corrections.find(({ id }) => id === question.id);
  assert.equal(correction?.apres.nom, 'Bouton/Size/radius');
  assert.equal(correction?.cible.variable, 'k-mesure');
  assert.equal(double.appels.length, 0);
  await traiter({ type: 'appliquer-structure', demande: 3, ids: [question.id] }, contexte);
  assert.deepEqual(double.appels[0], [correction]);
});

test('appliquer-structure porte les noms des variables créées que l’Historique ne pourra pas annuler', async () => {
  const { contexte, envoyes } = contexteDeTest();
  const traiter = traiterAvec(acces(catalogueAvecUnScopeFaux(), async (corrections) => ({ ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: ['primary/surface/subtle'] })));
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  await traiter({ type: 'appliquer-structure', demande: 2, ids: ['C63:k-defaut:scopes'] }, contexte);
  assert.deepEqual(envoyes[1], { type: 'structure-appliquee', demande: 2, ecrites: 1, sautees: [], sansAnnulation: ['primary/surface/subtle'] });
});

test('appliquer-structure : une écriture qui lève saute tout en erreur, une opération en cours rend occupe', async () => {
  const { contexte, envoyes } = contexteDeTest();
  const traiter = traiterAvec(acces(catalogueAvecUnScopeFaux(), async () => { throw new Error('Figma'); }));
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  await traiter({ type: 'appliquer-structure', demande: 2, ids: ['C63:k-defaut:scopes'] }, contexte);
  assert.deepEqual(envoyes[1], { type: 'structure-appliquee', demande: 2, ecrites: 0, sautees: [{ id: 'C63:k-defaut:scopes', motif: 'erreur' }], sansAnnulation: [] });

  await traiter({ type: 'lire-structure', demande: 3 }, contexte);
  const place = await prendreLaPlaceDUneEcriture({ sujet: 'autre', generation: 1 });
  assert.ok('liberer' in place);
  await traiter({ type: 'appliquer-structure', demande: 4, ids: ['C63:k-defaut:scopes'] }, contexte);
  assert.deepEqual(envoyes.at(-1), { type: 'structure-appliquee', demande: 4, ecrites: 0, sautees: [{ id: 'C63:k-defaut:scopes', motif: 'occupe' }], sansAnnulation: [] });
  place.liberer();
});

test('appliquer-structure périme l’analyse du composant quand une correction s’écrit', async () => {
  reinitialiserLAnalyse();
  const { contexte, envoyes } = contexteDeTest();
  const traiter = traiterAvec(acces(catalogueAvecUnScopeFaux(), async (corrections) => ({ ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: [] })));
  commencerUneAnalyse('jeu', ['1:1'], contexte);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  await traiter({ type: 'appliquer-structure', demande: 2, ids: ['C63:k-defaut:scopes'] }, contexte);
  assert.ok(envoyes.some((message) => message.type === 'perime' && message.cause === 'ecriture'));
  reinitialiserLAnalyse();
});

test('le catalogue du fichier nomme la cible d’un alias par sa clé, comme les corrections du kit', () => {
  const lues: VariableRelevee[] = [
    { id: 'V:1', nom: 'success/surface/default', description: '', cle: 'k-defaut', distante: false, masqueeALaPublication: false, collection: COLLECTION, type: 'COLOR', portees: ['TEXT_FILL'], syntaxe: {}, valeurs: { [CLAIR]: { nature: 'alias' as const, cible: 'V:10' } } },
    { id: 'V:10', nom: 'brands/success/light/600', description: '', cle: 'k-10', distante: false, masqueeALaPublication: false, collection: 'C:2', type: 'COLOR', portees: [], syntaxe: {}, valeurs: {} },
  ];
  const catalogue = catalogueDuFichier({ collections: [], variables: lues }, 'ucm');
  assert.deepEqual(catalogue.variables[0]!.valeurs, { [CLAIR]: { alias: 'k-10' } });
});

// La structure du thème UCM : C82 et sa création

const MODES_DU_THEME: readonly ModeDuTheme[] = ['light', 'dark'];
const ID_DU_MODE: Record<ModeDuTheme, string> = { light: 'M:light', dark: 'M:dark' };
const ECRITURE: EcritureChoisie = { groupes: { casse: 'minuscules', separateur: 'tiret' }, variables: { casse: 'minuscules', separateur: 'tiret' } };

/** Un thème UCM dont les groupes (`primary` seul par défaut) n'ont ni `surface/subtle` ni `surface/divider`, mais toutes leurs autres variables, en alias. */
function catalogueSansSubtle(palettes: readonly string[] = ['primary']): CatalogueDeReference {
  const variable = (collection: string, nom: string, valeurs?: Record<string, { alias: string }>): VariableDuCatalogue =>
    ({ cle: `${collection}|${nom}`, nom, collection, type: 'COLOR', etat: 'presente', ...(valeurs ? { valeurs } : {}) });
  const crans = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
  const rampe = palettes.flatMap((palette) => MODES_DU_THEME.flatMap((mode) => crans.map((cran) => variable('brands', `${palette}/${mode}/${cran}`))));
  const blancs = MODES_DU_THEME.map((mode) => variable('utility', `neutral/${mode}/white`));
  const roles = VARIABLES_DE_PALETTE.filter((role) => role !== 'surface/subtle' && role !== 'surface/divider');
  const theme = palettes.flatMap((palette) => roles.map((role) => variable('theme', `${palette}/${role}`, Object.fromEntries(MODES_DU_THEME.map((mode) => [
    ID_DU_MODE[mode],
    { alias: role === 'solid/foreground' ? `utility|neutral/${mode}/white` : `brands|${palette}/${mode}/${cranDeLaVariable(role, mode, mode === 'light' ? 'normal' : 'inverse')}` },
  ])))));
  const collections = collectionsDeReference([
    { cle: 'theme', nom: 'theme', modes: MODES_DU_THEME.map((mode) => ({ id: ID_DU_MODE[mode], nom: mode })), etat: 'lue' },
    { cle: 'brands', nom: 'brands', modes: [{ id: 'M:marque', nom: 'Marque' }], etat: 'lue' },
    { cle: 'utility', nom: 'utility', modes: [{ id: 'M:utility', nom: 'Mode 1' }], etat: 'lue' },
  ], 'ucm');
  return { version: 1, library: null, collections, variables: [...rampe, ...blancs, ...theme] };
}

const ID_SUBTLE = 'C82:variable-absente:theme:primary/surface/subtle';
const ID_DIVIDER = 'C82:variable-absente:theme:primary/surface/divider';

test('lire-structure : un thème sans surface/subtle rend un C82 et sa correction de création', async () => {
  const { contexte, envoyes } = contexteDeTest();
  await traiterAvec(acces(catalogueSansSubtle(), undefined, { ecriture: ECRITURE, cles: [] }))({ type: 'lire-structure', demande: 1 }, contexte);
  const message = envoyes[0] as Extract<PluginMessage, { type: 'structure' }>;
  const constat = message.constats.find(({ id }) => id === ID_SUBTLE);
  assert.equal(constat?.code, 'C82');
  assert.equal(constat?.correction?.sorte, 'variable');
  assert.equal(constat?.correction?.creation?.nom, 'primary/surface/subtle');
  assert.deepEqual(Object.keys(constat?.correction?.creation?.alias ?? {}).sort(), [ID_DU_MODE.dark, ID_DU_MODE.light]);
  assert.ok(message.corrections.some(({ id, sorte }) => id === ID_SUBTLE && sorte === 'variable'));
  assert.equal(new Set(message.constats.map(({ id }) => id)).size, message.constats.length, 'aucun identifiant en double');
});

test('lire-structure : sans écriture choisie, le C82 est rendu sans correction', async () => {
  const { contexte, envoyes } = contexteDeTest();
  await traiterAvec(acces(catalogueSansSubtle()))({ type: 'lire-structure', demande: 1 }, contexte);
  const message = envoyes[0] as Extract<PluginMessage, { type: 'structure' }>;
  const constat = message.constats.find(({ id }) => id === ID_SUBTLE);
  assert.equal(constat?.faits.raison, 'sans-ecriture');
  assert.equal(constat?.correction, undefined);
  assert.ok(!message.corrections.some(({ id }) => id === ID_SUBTLE));
});

test('lire-structure : un constat ignoré par identifiant n’est pas envoyé, sa correction n’est pas retenue', async () => {
  const { contexte, envoyes } = contexteDeTest();
  const double = acces(catalogueSansSubtle(), async (corrections) => ({ ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: [] }), { ecriture: ECRITURE, cles: [ID_SUBTLE] });
  const traiter = traiterAvec(double);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const message = envoyes[0] as Extract<PluginMessage, { type: 'structure' }>;
  assert.ok(!message.constats.some(({ id }) => id === ID_SUBTLE));
  assert.ok(!message.corrections.some(({ id }) => id === ID_SUBTLE));
  assert.ok(message.constats.some(({ id }) => id === ID_DIVIDER), 'les autres constats restent');
  await traiter({ type: 'appliquer-structure', demande: 2, ids: [ID_SUBTLE] }, contexte);
  assert.deepEqual(envoyes[1], { type: 'structure-appliquee', demande: 2, ecrites: 0, sautees: [{ id: ID_SUBTLE, motif: 'correction-inconnue' }], sansAnnulation: [] });
});

test('lire-structure : « ne plus proposer » garde le constat et retire sa correction', async () => {
  const { contexte, envoyes } = contexteDeTest();
  await traiterAvec(acces(catalogueSansSubtle(), undefined, { ecriture: ECRITURE, cles: [`proposition:${ID_SUBTLE}`] }))({ type: 'lire-structure', demande: 1 }, contexte);
  const message = envoyes[0] as Extract<PluginMessage, { type: 'structure' }>;
  const constat = message.constats.find(({ id }) => id === ID_SUBTLE);
  assert.ok(constat, 'le constat reste');
  assert.equal(constat.correction, undefined);
  assert.ok(!message.corrections.some(({ id }) => id === ID_SUBTLE));
});

test('appliquer-structure : une correction variable retenue part à l’écriture', async () => {
  const { contexte, envoyes } = contexteDeTest();
  const double = acces(catalogueSansSubtle(), async (corrections) => ({ ecrites: corrections.map(({ id }) => id), sautees: [], sansAnnulation: [] }), { ecriture: ECRITURE, cles: [] });
  const traiter = traiterAvec(double);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  await traiter({ type: 'appliquer-structure', demande: 2, ids: [ID_SUBTLE, ID_DIVIDER] }, contexte);
  assert.deepEqual(envoyes[1], { type: 'structure-appliquee', demande: 2, ecrites: 2, sautees: [], sansAnnulation: [] });
  assert.deepEqual(double.appels[0]!.map(({ id, sorte }) => [id, sorte]), [[ID_SUBTLE, 'variable'], [ID_DIVIDER, 'variable']]);
});

test('le domaine écrit les sortes scope, alias-de-mode et variable, pas les autres', () => {
  const liaison: Correction = { id: 'L', sorte: 'liaison', cible: { layer: '1:1' }, avant: null, apres: { nom: 'x' }, aRelire: { regle: 'r', avant: null } };
  const creee: Correction = { ...liaison, sorte: 'variable' };
  assert.deepEqual([scope(), versLeSombre(), creee, liaison].map((correction) => estDeStructure(correction)), [true, true, true, false]);
});

// Ignorer dans le mode Tokens (Q6)

const ID_SUBTLE_SECONDARY = 'C82:variable-absente:theme:secondary/surface/subtle';
const CLES_RANGEES = `${ESPACE_ARCHITECT}/${CLES_D_ARCHITECT.ignorer}`;

function bancDIgnorer(declaration?: string) {
  reinitialiserLAnalyse();
  oublierLaLectureGardee();
  const a = atelierDEcriture(declaration === undefined ? {} : { declaration });
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: a.api as never, envoyer: (message) => envoyes.push(message), surveillerLeDocument: () => {} };
  const traiter = traiterAvec({ ...ACCES_DE_FIGMA, catalogue: async () => catalogueSansSubtle(['primary', 'secondary']) });
  const derniere = (): Extract<PluginMessage, { type: 'structure' }> => envoyes.at(-1) as Extract<PluginMessage, { type: 'structure' }>;
  const rangees = (): string[] => JSON.parse(a.donnees.get(CLES_RANGEES) ?? '[]');
  const subtles = (): string[] => derniere().constats.filter(({ faits }) => faits.variable === 'surface/subtle').map(({ id }) => id);
  return { a, envoyes, contexte, traiter, derniere, rangees, subtles };
}

test('Ignorer un rôle dans tout le fichier : plus aucune palette ne le cite, et la réponse le dit', async () => {
  const b = bancDIgnorer();
  await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  assert.deepEqual(b.subtles(), [ID_SUBTLE, ID_SUBTLE_SECONDARY]);
  await b.traiter({ type: 'ignorer-role', demande: 2, role: 'surface/subtle' }, b.contexte);
  assert.deepEqual(b.rangees(), [], 'sans justification, rien n’est rangé');
  assert.deepEqual(b.subtles(), [ID_SUBTLE, ID_SUBTLE_SECONDARY]);
  await b.traiter({ type: 'ignorer-role', demande: 3, role: 'surface/subtle', justification: 'Justification écrite.' }, b.contexte);
  assert.deepEqual(b.rangees(), ['role-ucm:surface/subtle']);
  assert.equal(b.derniere().demande, 3);
  assert.deepEqual(b.subtles(), []);
  assert.equal(b.derniere().ignores.justificationsDesRoles?.['surface/subtle'], 'Justification écrite.');
  assert.deepEqual(b.derniere().ignores.roles, ['surface/subtle']);
  assert.deepEqual(b.derniere().ignores.constats, []);
  assert.ok(b.derniere().constats.some(({ id }) => id === ID_DIVIDER), 'les autres rôles restent');
});

test('Rétablir un rôle le fait revenir à la lecture suivante', async () => {
  const b = bancDIgnorer();
  await b.traiter({ type: 'ignorer-role', demande: 1, role: 'surface/subtle', justification: 'Justification écrite.' }, b.contexte);
  assert.deepEqual(b.rangees(), ['role-ucm:surface/subtle']);
  await b.traiter({ type: 'retablir-role', demande: 2, role: 'surface/subtle' }, b.contexte);
  assert.deepEqual(b.rangees(), []);
  assert.equal(b.derniere().ignores.justificationsDesRoles, undefined, 'rétablir retire aussi la justification');
  assert.deepEqual(b.subtles(), [ID_SUBTLE, ID_SUBTLE_SECONDARY]);
  assert.deepEqual(b.derniere().ignores.roles, []);
});

test('Ignorer pour une palette laisse les autres palettes, et Rétablir le rend', async () => {
  const b = bancDIgnorer();
  await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  await b.traiter({ type: 'ignorer-constat-de-structure', demande: 2, constat: ID_SUBTLE }, b.contexte);
  assert.deepEqual(b.rangees(), [], 'sans justification, rien n’est rangé');
  await b.traiter({ type: 'ignorer-constat-de-structure', demande: 2, constat: ID_SUBTLE, justification: 'Justification écrite.' }, b.contexte);
  assert.deepEqual(b.rangees(), [ID_SUBTLE]);
  assert.deepEqual(b.subtles(), [ID_SUBTLE_SECONDARY]);
  assert.deepEqual(b.derniere().ignores.constats.map(({ id }) => id), [ID_SUBTLE]);
  assert.equal(b.derniere().ignores.constats[0]!.correction, undefined);
  await b.traiter({ type: 'retablir-constat-de-structure', demande: 3, constat: ID_SUBTLE }, b.contexte);
  assert.deepEqual(b.rangees(), []);
  assert.deepEqual(b.subtles(), [ID_SUBTLE, ID_SUBTLE_SECONDARY]);
  assert.deepEqual(b.derniere().ignores.constats, []);
});

test('Ignorer hors UCM n’écrit rien et relit quand même', async () => {
  const b = bancDIgnorer(texteDeLArchitectureDuFichier(false));
  await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  await b.traiter({ type: 'ignorer-role', demande: 2, role: 'surface/subtle' }, b.contexte);
  await b.traiter({ type: 'ignorer-constat-de-structure', demande: 3, constat: ID_SUBTLE }, b.contexte);
  assert.deepEqual(b.a.journal, []);
  assert.deepEqual(b.rangees(), []);
  assert.equal(b.derniere().demande, 3);
});

test('un rôle hors du référentiel ou un constat que la dernière lecture n’a pas envoyé n’écrit rien', async () => {
  const b = bancDIgnorer();
  await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  await b.traiter({ type: 'ignorer-role', demande: 2, role: 'surface/inconnu' }, b.contexte);
  await b.traiter({ type: 'ignorer-constat-de-structure', demande: 3, constat: 'C82:variable-absente:theme:autre/surface/subtle' }, b.contexte);
  assert.deepEqual(b.rangees(), []);
  assert.deepEqual(b.subtles(), [ID_SUBTLE, ID_SUBTLE_SECONDARY]);
});

test('lire-structure range sa durée, celle de la lecture du catalogue et celles des deux contrôles, sans nom de variable', async () => {
  oublierLesPassagesDuModeTokens();
  const { contexte } = contexteDeTest();
  const double: Acces = {
    ...acces(catalogueAvecUnScopeFaux()),
    catalogue: async (_contexte, appels) => { if (appels) appels.getLocalVariablesAsync = 1; return catalogueAvecUnScopeFaux(); },
  };
  await traiterAvec(double)({ type: 'lire-structure', demande: 1 }, contexte);
  const passages = passagesDuModeTokens();
  assert.deepEqual(passages.map(({ phase }) => phase), ['lire-le-catalogue', 'controler-le-catalogue', 'controler-l-integrite', 'lire-structure']);
  assert.deepEqual(passages[0]!.appels, { getLocalVariablesAsync: 1 });
  assert.deepEqual(passages[3]!.appels, { getLocalVariablesAsync: 1 }, 'lire-structure reprend les appels de la lecture du catalogue');
  assert.ok(passages.every(({ ms }) => ms >= 0));
  assert.ok(!JSON.stringify(passages).includes('success'), 'aucun nom de variable dans les passages');
  oublierLesPassagesDuModeTokens();
});

// Ignorer sans relire Figma (D4a)

/** Un banc d'Ignorer dont le catalogue compte ses lectures et dont l'écriture est choisie, pour que C82 porte une création. */
function bancSansRelecture() {
  const b = bancDIgnorer();
  let lectures = 0;
  const traiter = traiterAvec({
    ...ACCES_DE_FIGMA,
    catalogue: async () => { lectures += 1; return catalogueSansSubtle(['primary', 'secondary']); },
    reglages: async () => ({ ecriture: ECRITURE, cles: b.rangees() }),
  });
  return { ...b, traiter, lectures: () => lectures };
}

const sansNumero = (message: Extract<PluginMessage, { type: 'structure' }>) => ({ ...message, demande: 0 });

const GESTES: readonly { nom: string; avant?: DemandeDeStructure; geste: DemandeDeStructure }[] = [
  { nom: 'Ignorer un constat', geste: { type: 'ignorer-constat-de-structure', demande: 2, constat: ID_SUBTLE } },
  { nom: 'Ne plus ignorer un constat', avant: { type: 'ignorer-constat-de-structure', demande: 2, constat: ID_SUBTLE }, geste: { type: 'retablir-constat-de-structure', demande: 3, constat: ID_SUBTLE } },
  { nom: 'Ignorer un rôle', geste: { type: 'ignorer-role', demande: 2, role: 'surface/subtle' } },
  { nom: 'Rétablir un rôle', avant: { type: 'ignorer-role', demande: 2, role: 'surface/subtle' }, geste: { type: 'retablir-role', demande: 3, role: 'surface/subtle' } },
];

for (const { nom, avant, geste } of GESTES) {
  test(`${nom} : le message structure est celui d'une lecture complète, sans lire de variable`, async () => {
    const b = bancSansRelecture();
    await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
    if (avant) await b.traiter(avant, b.contexte);
    const lecturesAvant = b.lectures();
    oublierLesPassagesDuModeTokens();
    await b.traiter(geste, b.contexte);
    const passages = passagesDuModeTokens();
    assert.equal(b.lectures(), lecturesAvant, 'le catalogue n’est pas relu');
    assert.ok(!passages.some(({ phase }) => phase === 'lire-le-catalogue'));
    assert.deepEqual(passages.find(({ phase }) => phase === 'lire-structure')?.appels, {});
    const filtre = sansNumero(b.derniere());
    await b.traiter({ type: 'lire-structure', demande: 9 }, b.contexte);
    assert.equal(b.lectures(), lecturesAvant + 1, 'la lecture complète relit le catalogue');
    assert.deepEqual(filtre, sansNumero(b.derniere()), 'constats, corrections, ignorés et ordre identiques');
    oublierLesPassagesDuModeTokens();
  });
}

test('Ignorer un rôle recalcule C82 : plus aucune création de ce rôle n’est proposée, et Rétablir la rend', async () => {
  const b = bancSansRelecture();
  await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  assert.ok(b.derniere().corrections.some(({ id }) => id === ID_SUBTLE));
  await b.traiter({ type: 'ignorer-role', demande: 2, role: 'surface/subtle', justification: 'Justification écrite.' }, b.contexte);
  assert.ok(!b.derniere().constats.some(({ code, faits }) => code === 'C82' && faits.variable === 'surface/subtle'));
  assert.ok(!b.derniere().corrections.some(({ id }) => id === ID_SUBTLE));
  assert.ok(b.derniere().constats.some(({ id }) => id === ID_DIVIDER));
  await b.traiter({ type: 'retablir-role', demande: 3, role: 'surface/subtle' }, b.contexte);
  assert.ok(b.derniere().corrections.some(({ id }) => id === ID_SUBTLE));
  assert.equal(b.lectures(), 1);
});

test('Après une écriture de variable, ou sans lecture gardée, Ignorer relit le catalogue', async () => {
  const b = bancSansRelecture();
  await b.traiter({ type: 'ignorer-role', demande: 1, role: 'surface/subtle' }, b.contexte);
  assert.equal(b.lectures(), 1, 'rien n’est gardé : lecture complète');
  await b.traiter({ type: 'ignorer-constat-de-structure', demande: 2, constat: ID_DIVIDER }, b.contexte);
  assert.equal(b.lectures(), 1, 'la lecture gardée sert');
  pendantUneEcriture(() => undefined);
  await b.traiter({ type: 'retablir-constat-de-structure', demande: 3, constat: ID_DIVIDER }, b.contexte);
  assert.equal(b.lectures(), 2, 'une écriture est passée : le catalogue est relu');
  await b.traiter({ type: 'ignorer-constat-de-structure', demande: 4, constat: ID_DIVIDER }, b.contexte);
  assert.equal(b.lectures(), 2, 'la lecture refaite est gardée à son tour');
  const c = commencerUneAcquisition();
  c.annuler();
  await b.traiter({ type: 'retablir-constat-de-structure', demande: 5, constat: ID_DIVIDER }, b.contexte);
  assert.equal(b.lectures(), 3, 'un nouvel Actualiser périme la lecture gardée');
});

for (const [nom, declaration] of [['illisible', '{'], ['future', '{"version":2,"ucm":true}']] as const) {
  test(`déclaration ${nom} : le mode Tokens juge le fichier en UCM, comme l’analyse d’un composant`, async () => {
    const m = monde({ declaration });
    const figma = m.a.api as unknown as PluginAPI;
    assert.equal(ACCES_DE_FIGMA.horsUcm!({ figma } as Contexte), false);
    assert.notEqual(await ACCES_DE_FIGMA.catalogue({ figma } as Contexte), null);
  });
}

const COLLECTION_DE_DOUBLONS = 'C:1';

test('(audit architect-ecriture-026) deux corrections C94 du même nom : le renommage effectué reste annoncé et annulable', async () => {
  const a = atelierDEcriture({
    locales: [{ id: 'V:1', key: 'k-defaut', name: 'body/md/fontsize', type: 'FLOAT', scopes: [], collection: COLLECTION_DE_DOUBLONS, valuesByMode: { 'C:1:light': 16 } }],
    collections: [{ id: COLLECTION_DE_DOUBLONS, name: 'typography', modes: ['light'] }],
  });
  const port = stockageEnMemoire().port;
  const api = a.api as unknown as ApiDeStructure;
  let rang = 0;
  const choix = { api, stockage: port, heure: () => 'h', lot: () => `lot${rang++}` };
  const premiere: Correction = {
    id: 'C94:k-defaut:1', sorte: 'variable', cible: { variable: 'k-defaut' }, avant: 'body/md/fontsize',
    apres: { nom: 'body/medium/fontsize' }, aRelire: { avant: 'body/md/fontsize', regle: 'Le nom emploie le terme validé.' },
  };
  const seconde: Correction = {
    id: 'C94:k-defaut:2', sorte: 'variable', cible: { variable: 'k-defaut' }, avant: 'body/md/fontsize',
    apres: { nom: 'body/md/font-size' }, aRelire: { avant: 'body/md/fontsize', regle: 'Le nom emploie le terme validé.' },
  };
  const resultat = await ecrireLaStructure([premiere, seconde], choix);
  const nom = a.variable('V:1')?.name;
  assert.equal(nom, 'body/medium/fontsize');
  {
    assert.ok(resultat.ecrites.length > 0, 'le nom a changé mais aucune correction n’est annoncée écrite');
    assert.ok(lireLeJournalDeStructure(port), 'le nom a changé mais le journal de structure a disparu');
    await annulerLeDernierLotDeStructure(choix);
    assert.equal(a.variable('V:1')?.name, 'body/md/fontsize', 'l’annulation ne rend pas le nom initial');
  }
});

test('le mode Tokens dit une lecture refusée des ignorés au lieu de tout montrer à faire', async () => {
  const b = bancDIgnorer();
  b.a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer, '{"version":2,"cles":["C63:x"]}');
  await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  assert.equal(b.derniere().echec, 'lecture-levee');
  b.a.api.root.setSharedPluginData(ESPACE_ARCHITECT, CLES_D_ARCHITECT.ignorer, '[]');
  await b.traiter({ type: 'lire-structure', demande: 2 }, b.contexte);
  assert.equal(b.derniere().echec, undefined, 'témoin : une liste lisible ne déclare aucun échec');
});

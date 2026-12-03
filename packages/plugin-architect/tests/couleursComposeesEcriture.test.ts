/**
 * Lot 18.3 de la case 18 de P36 : l'écriture des couleurs composées `{ color, opacity }`. Une correction d'alias de mode ne réécrit que `color`
 * et garde l'opacité (nombre ou alias) ; le journal garde la valeur d'avant entière et l'annulation la remet ; une fusion retargete la couleur
 * ou l'opacité qui visait une variable retirée ; la création et la lecture de la nomenclature voient la cible de `color`.
 * Les valeurs de Figma sont celles que rend `valuesByMode` : un alias simple n'a que `type` et `id`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLaStructure, type CatalogueDeReference, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { lireLeJournalDeStructure, rangerLeJournalDeStructure, type PortDeRegles } from '../src/ecriture/journal';
import { annulerLeDernierLotDeStructure, ecrireLaStructure, fusionnerLesVariables, type ApiDeStructure, type DemandeDeFusion } from '../src/ecriture/structure';
import { creerLesVariables, type ApiDeVariables } from '../src/ecriture/variables';
import { lecteurDeVariablesFigma } from '../src/nomenclature/lectureFigma';
import type { PluginMessage } from '../src/messages';
import type { PreparationRangee } from '../src/preparations';
import type { Contexte } from '../src/sandbox/contexte';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import { traiterAvec } from '../src/sandbox/corrections';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
/** Écrit dans un mode d'une variable de l'atelier, comme le ferait le designer entre deux gestes. */
const poser = (variable: VariableDEcriture | undefined, mode: string, valeur: unknown): void => (variable as unknown as { setValueForMode(m: string, v: unknown): void }).setValueForMode(mode, valeur);

// Le geste Appliquer, jusqu'à l'écriture

const MODES = [{ id: 'light', nom: 'Light' }, { id: 'dark', nom: 'Dark' }];
const TOKEN = 'Boite/color/secondary/contained/default/background';

/** Le catalogue que l'analyse lit : le token vise `brands` en Dark, ce que le C63 corrige vers `theme`. */
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: (['components', 'brands', 'theme'] as const).map((role) => ({ cle: role, nom: role, role, modes: MODES, etat: 'lue' as const })),
  variables: [
    { cle: 'token', nom: TOKEN, collection: 'components', type: 'COLOR', etat: 'presente', valeurs: { dark: { alias: 'brand' } } },
    { cle: 'brand', nom: 'secondary/light/700', collection: 'brands', type: 'COLOR', etat: 'presente' },
    { cle: 'theme', nom: 'secondary/solid/default', collection: 'theme', type: 'COLOR', etat: 'presente' },
  ],
};

const releve: ReleveDeComposant = { version: 1, jeu: { cle: 'boite', id: 'boite', nom: 'Boite' }, proprietes: [
  { nom: 'Palette', type: 'VARIANT', valeurs: ['secondary'], defaut: 'secondary' },
  { nom: 'Style', type: 'VARIANT', valeurs: ['contained'], defaut: 'contained' },
  { nom: 'State', type: 'VARIANT', valeurs: ['default'], defaut: 'default' },
], variants: [], lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb' };

/** Le fichier : `token` porte `valeur` en Dark ; `brand`, `theme` et la variable d'opacité sont locales. */
function fichier(valeur: unknown) {
  const a = atelierDEcriture({ locales: [
    { id: 'id-token', key: 'token', name: TOKEN, collection: 'components', type: 'COLOR', valuesByMode: { dark: valeur } },
    { id: 'id-brand', key: 'brand', name: 'secondary/light/700', collection: 'brands', type: 'COLOR' },
    { id: 'id-theme', key: 'theme', name: 'secondary/solid/default', collection: 'theme', type: 'COLOR' },
    { id: 'id-opacite', key: 'opacite', name: 'opacity/70', collection: 'layout', type: 'FLOAT', valuesByMode: { default: 70 } },
  ] });
  return { a, options: { api: a.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(a.api as unknown as PluginAPI) } };
}

async function appliquerLeC63(valeur: unknown) {
  reinitialiserLAnalyse();
  const constat = controlerLaStructure(releve, catalogue).find(({ code }) => code === 'C63')!;
  assert.ok(constat.correction);
  const f = fichier(valeur);
  const messages: PluginMessage[] = [];
  const contexte = { figma: f.a.api, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const analyse = commencerUneAnalyse('boite', ['boite'], contexte);
  retenirLesCorrections(analyse, [constat], releve);
  const traiter = traiterAvec({
    lot: async () => { throw new Error('alias attendu'); }, selectionner: async () => {},
    structure: (cs, nomsLus) => ecrireLaStructure(cs, { ...f.options, nomsLus }),
  });
  await traiter({ type: 'appliquer-corrections', analyse, ids: [constat.correction.id] }, contexte);
  const resultat = messages.filter((m) => m.type === 'corrections-appliquees').at(-1);
  assert.ok(resultat?.type === 'corrections-appliquees');
  return { ...f, resultat };
}

test('un C63 sur une couleur composée à opacité en nombre n’écrit que color : l’opacité reste 70', async () => {
  const { a, resultat } = await appliquerLeC63({ color: alias('id-brand'), opacity: 70 });
  assert.equal(resultat.ecrites, 1, JSON.stringify(resultat));
  assert.deepEqual(a.variable('id-token')!.valuesByMode.dark, { color: alias('id-theme'), opacity: 70 });
});

test('un C63 sur une couleur composée à opacité aliasée garde l’alias de l’opacité', async () => {
  const { a, resultat } = await appliquerLeC63({ color: alias('id-brand'), opacity: alias('id-opacite') });
  assert.equal(resultat.ecrites, 1, JSON.stringify(resultat));
  assert.deepEqual(a.variable('id-token')!.valuesByMode.dark, { color: alias('id-theme'), opacity: alias('id-opacite') });
});

test('le journal garde l’opacité d’avant, et l’annulation rend la valeur d’avant exacte', async () => {
  for (const opacity of [70, alias('id-opacite')]) {
    const avant = { color: alias('id-brand'), opacity };
    const { a, options } = await appliquerLeC63(avant);
    const [ligne] = lireLeJournalDeStructure(options.stockage)?.lignes ?? [];
    assert.deepEqual(ligne, { sorte: 'alias-de-mode', variable: 'id-token', nom: TOKEN, mode: 'dark', avant: 'id-brand', apres: 'id-theme', opacite: typeof opacity === 'number' ? 70 : { alias: 'id-opacite' } });
    const rendu = await annulerLeDernierLotDeStructure(options);
    assert.deepEqual([rendu.defaites, rendu.sautees], [1, []]);
    assert.deepEqual(a.variable('id-token')!.valuesByMode.dark, avant);
    assert.deepEqual(options.stockage.cles(), []);
  }
});

test('une opacité changée depuis l’écriture saute la ligne : l’annulation ne la remet pas à celle d’avant', async () => {
  const { a, options } = await appliquerLeC63({ color: alias('id-brand'), opacity: 70 });
  poser(a.variable('id-token'), 'dark', { color: alias('id-theme'), opacity: 40 });
  const rendu = await annulerLeDernierLotDeStructure(options);
  assert.deepEqual([rendu.defaites, rendu.sautees.map(({ motif }) => motif)], [0, ['objet-change']]);
  assert.deepEqual(a.variable('id-token')!.valuesByMode.dark, { color: alias('id-theme'), opacity: 40 });
});

test('une ligne de journal ancienne, sans opacité, se défait encore en alias simple', async () => {
  const a = atelierDEcriture({ locales: [
    { id: 'id-token', key: 'token', name: TOKEN, collection: 'components', type: 'COLOR', valuesByMode: { dark: alias('id-theme') } },
    { id: 'id-brand', key: 'brand', name: 'secondary/light/700', collection: 'brands', type: 'COLOR' },
  ] });
  const options = { api: a.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(a.api as unknown as PluginAPI) };
  rangerLeJournalDeStructure(options.stockage, { heure: 'h', lignes: [{ sorte: 'alias-de-mode', variable: 'id-token', nom: TOKEN, mode: 'dark', avant: 'id-brand', apres: 'id-theme' }] }, 'lot1');
  const rendu = await annulerLeDernierLotDeStructure(options);
  assert.equal(rendu.defaites, 1);
  assert.deepEqual(a.variable('id-token')!.valuesByMode.dark, alias('id-brand'));
});

test('une ligne de journal avec une opacité invalide rend le journal illisible', () => {
  const donnees = new Map<string, string>();
  const port: PortDeRegles = { cles: () => [...donnees.keys()], lire: (cle) => donnees.get(cle) ?? '', ecrire: (cle, texte) => { donnees.set(cle, texte); }, effacer: (cle) => { donnees.delete(cle); } };
  rangerLeJournalDeStructure(port, { heure: 'h', lignes: [{ sorte: 'alias-de-mode', variable: 'V:1', nom: 'n', mode: 'm', avant: 'V:2', apres: 'V:3', opacite: { alias: 'V:4' } }] }, 'lot1');
  const cle = [...donnees.keys()].find((c) => c.startsWith('journal-structure:'))!;
  donnees.set(cle, donnees.get(cle)!.replace('"alias":"V:4"', '"alias":""'));
  assert.equal(lireLeJournalDeStructure(port), undefined);
});

// La fusion

const CLAIR = 'm-light';
const SOMBRE = 'm-dark';
const demande: DemandeDeFusion = { garde: { cle: 'k-1', nom: 'primary/surface/background' }, autres: [{ cle: 'k-2', nom: 'primary/surface/bg' }] };
const demandeDOpacite: DemandeDeFusion = { garde: { cle: 'k-31', nom: 'opacity/soft' }, autres: [{ cle: 'k-32', nom: 'opacity/soft-bis' }] };

function fichierDeFusion(valeurs: Record<string, unknown>, extra: VariableDEcriture[] = []) {
  const a = atelierDEcriture({ locales: [
    { id: 'V:1', key: 'k-1', name: 'primary/surface/background', scopes: [], collection: 'C:3', valuesByMode: { [CLAIR]: alias('V:10'), [SOMBRE]: alias('V:10') } },
    { id: 'V:2', key: 'k-2', name: 'primary/surface/bg', scopes: [], collection: 'C:3', valuesByMode: { [CLAIR]: alias('V:11'), [SOMBRE]: alias('V:11') } },
    { id: 'V:10', key: 'k-10', name: 'brands/primary/light/50', scopes: [], collection: 'C:2', valuesByMode: {} },
    { id: 'V:11', key: 'k-11', name: 'brands/primary/light/100', scopes: [], collection: 'C:2', valuesByMode: {} },
    { id: 'V:31', key: 'k-31', name: 'opacity/soft', scopes: [], collection: 'C:5', type: 'FLOAT', valuesByMode: { d: alias('V:33') } },
    { id: 'V:32', key: 'k-32', name: 'opacity/soft-bis', scopes: [], collection: 'C:5', type: 'FLOAT', valuesByMode: { d: alias('V:33') } },
    { id: 'V:33', key: 'k-33', name: 'opacity/base', scopes: [], collection: 'C:6', type: 'FLOAT', valuesByMode: { d: 30 } },
    { id: 'V:20', key: 'k-20', name: 'Alert/color/background', scopes: [], collection: 'C:4', valuesByMode: valeurs },
    ...extra,
  ] });
  const options = { api: a.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(a.api as unknown as PluginAPI) };
  return { a, options };
}

test('la fusion d’une variable visée par la couleur d’une couleur composée garde l’opacité, nombre ou alias', async () => {
  const { a, options } = fichierDeFusion({ [CLAIR]: { color: alias('V:2'), opacity: 70 }, [SOMBRE]: { color: alias('V:2'), opacity: alias('V:31') } });
  const rendu = await fusionnerLesVariables(demande, options);
  assert.equal(rendu.ecrite, true, JSON.stringify(rendu));
  assert.deepEqual(a.variable('V:20')!.valuesByMode, { [CLAIR]: { color: alias('V:1'), opacity: 70 }, [SOMBRE]: { color: alias('V:1'), opacity: alias('V:31') } });
  const annulation = await annulerLeDernierLotDeStructure(options);
  assert.deepEqual(annulation.sautees, []);
  assert.deepEqual(a.variable('V:20')!.valuesByMode, { [CLAIR]: { color: alias('V:2'), opacity: 70 }, [SOMBRE]: { color: alias('V:2'), opacity: alias('V:31') } }, 'la valeur d’avant, opacité comprise');
});

test('la fusion d’une variable FLOAT visée par l’opacité d’une couleur composée remplace l’opacité et garde la couleur', async () => {
  const { a, options } = fichierDeFusion({ [CLAIR]: { color: alias('V:10'), opacity: alias('V:32') }, [SOMBRE]: { color: { r: 1, g: 0, b: 0, a: 1 }, opacity: alias('V:32') } });
  const rendu = await fusionnerLesVariables(demandeDOpacite, options);
  assert.equal(rendu.ecrite, true, JSON.stringify(rendu));
  assert.deepEqual(a.variable('V:20')!.valuesByMode, { [CLAIR]: { color: alias('V:10'), opacity: alias('V:31') }, [SOMBRE]: { color: { r: 1, g: 0, b: 0, a: 1 }, opacity: alias('V:31') } });
  const annulation = await annulerLeDernierLotDeStructure(options);
  assert.deepEqual(annulation.sautees, []);
  assert.deepEqual(a.variable('V:20')!.valuesByMode, { [CLAIR]: { color: alias('V:10'), opacity: alias('V:32') }, [SOMBRE]: { color: { r: 1, g: 0, b: 0, a: 1 }, opacity: alias('V:32') } });
});

test('la fusion refuse une gardée dont une couleur composée vise la variable retirée', async () => {
  const { a, options } = fichierDeFusion({});
  poser(a.variable('V:1'), CLAIR, { color: alias('V:2'), opacity: 50 });
  const rendu = await fusionnerLesVariables(demande, options);
  assert.deepEqual([rendu.ecrite, rendu.motif], [false, 'fait-faux']);
});

test('la fusion refuse une variable retirée dont une valeur est une couleur composée', async () => {
  const { a, options } = fichierDeFusion({});
  poser(a.variable('V:2'), CLAIR, { color: alias('V:11'), opacity: 50 });
  const rendu = await fusionnerLesVariables(demande, options);
  assert.deepEqual([rendu.ecrite, rendu.motif], [false, 'fait-faux']);
});

test('une couleur composée qui ne vise aucune variable retirée reste telle quelle', async () => {
  const { a, options } = fichierDeFusion({ [CLAIR]: { color: alias('V:10'), opacity: 70 } });
  const avant = a.variable('V:20')!.valuesByMode;
  await fusionnerLesVariables(demande, options);
  assert.deepEqual(a.variable('V:20')!.valuesByMode, avant);
});

test('un layer dont une peinture porte la variable retirée dans une couleur composée est repéré, et la fusion le refuse sans rien écrire', async () => {
  const { a, options } = fichierDeFusion({});
  a.layer('L1', 'FRAME', { name: 'Fond', fills: [{ type: 'SOLID', boundVariables: { color: { color: alias('V:2'), opacity: 70 } } }] });
  const rendu = await fusionnerLesVariables(demande, options);
  assert.deepEqual([rendu.ecrite, rendu.motif, rendu.touchee], [false, 'non-pris-en-charge', false]);
  assert.deepEqual(a.journal.filter((ligne) => ligne.startsWith('mode:')), []);
});

// La création : aliasVise voit la cible de color

const THEME = 'C:1';
const COMPOSANTS = 'C:3';
const CLAIR_C = `${COMPOSANTS}:Light`;
const FOND = 'components/alert/color/danger/soft/background';
const nomFigma = (chemin: string) => chemin.split('/').slice(1).join('/');
const preparation = (): PreparationRangee => ({
  id: 'prep-1', creeLe: '2026-10-23T10:00:00.000Z', regles: [],
  source: { fichier: 'Composants', cleDuFichier: 'abc', jeu: { cle: 'jeu', nom: 'Alert' } },
  variables: [{ nom: FOND, type: 'COLOR', cibles: { Light: 'theme/danger/soft/surface/default' }, layers: [] }],
});

function fichierDeCreation(existante: unknown) {
  const a = atelierDEcriture({
    collections: [{ id: THEME, name: 'theme', modes: ['light'] }, { id: COMPOSANTS, name: 'components', modes: ['Light'] }],
    locales: [
      { id: 'V:1', key: 'k-V:1', name: 'danger/soft/surface/default', valuesByMode: {}, collection: THEME, type: 'COLOR' },
      { id: 'V:2', key: 'k-V:2', name: 'danger/soft/surface/foreground', valuesByMode: {}, collection: THEME, type: 'COLOR' },
      { id: 'V:20', key: 'k-20', name: nomFigma(FOND), collection: COMPOSANTS, type: 'COLOR', valuesByMode: { [CLAIR_C]: existante } },
    ],
  });
  const donnees = new Map<string, string>();
  const stockage: PortDeRegles = { cles: () => [...donnees.keys()], lire: (cle) => donnees.get(cle) ?? '', ecrire: (cle, v) => { donnees.set(cle, v); }, effacer: (cle) => { donnees.delete(cle); } };
  let rang = 0;
  return { a, stockage, creer: (reponse?: string) => creerLesVariables(preparation(), { api: a.api as unknown as ApiDeVariables, stockage, heure: () => 'h', lot: () => `lot${rang++}`, ...(reponse ? { reponses: { [`existante:${FOND}`]: reponse } } : {}) }) };
}

test('une variable dont la couleur composée vise la cible n’est pas « existe-identique » : son opacité la distingue', async () => {
  const m = fichierDeCreation({ color: alias('V:1'), opacity: 60 });
  const rendu = await m.creer();
  assert.deepEqual(Object.values(rendu.etats), ['existe-divergente']);
});

test('remplacer une couleur composée pose l’alias simple et l’annulation remet la couleur et l’opacité', async () => {
  for (const vise of ['V:1', 'V:2']) {
    const avant = { color: alias(vise), opacity: 60 };
    const m = fichierDeCreation(avant);
    const rendu = await m.creer('remplacer');
    assert.deepEqual([Object.values(rendu.etats), rendu.echecs], [['creee'], []], vise);
    assert.deepEqual(m.a.variable('V:20')!.valuesByMode[CLAIR_C], alias('V:1'));
    const [ligne] = lireLeJournalDeStructure(m.stockage)?.lignes ?? [];
    assert.deepEqual(ligne, { sorte: 'alias-de-mode', variable: 'V:20', nom: nomFigma(FOND), mode: CLAIR_C, avant: vise, apres: 'V:1', opacite: 60 });
    const annulation = await annulerLeDernierLotDeStructure({ api: m.a.api as unknown as ApiDeStructure, stockage: m.stockage });
    assert.equal(annulation.defaites, 1);
    assert.deepEqual(m.a.variable('V:20')!.valuesByMode[CLAIR_C], avant);
  }
});

// La lecture de la nomenclature : cibleAlias

test('cibleAlias rend la variable de la couleur d’une couleur composée, et rien pour une couleur brute', () => {
  const variable = (id: string, valeur: unknown) => ({ id, valuesByMode: { m: valeur }, getSharedPluginData: () => '' }) as unknown as Variable;
  const lues = [variable('V:1', alias('V:9')), variable('V:2', { color: alias('V:8'), opacity: 70 }), variable('V:3', { color: alias('V:8'), opacity: alias('V:7') }), variable('V:4', { color: { r: 1, g: 0, b: 0 }, opacity: alias('V:7') }), variable('V:5', { r: 1, g: 0, b: 0, a: 1 })];
  const api = { root: { getSharedPluginData: () => '' } } as unknown as PluginAPI;
  const lecteur = lecteurDeVariablesFigma(api, lues);
  assert.deepEqual(lues.map((v) => lecteur.cibleAlias({ id: v.id } as never)), ['V:9', 'V:8', 'V:8', undefined, undefined]);
});

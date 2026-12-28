/** P58, 1.2. Les dossiers gardent leurs identifiants et leurs alias après renommage et annulation. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesPairesDeGroupes, corrigerLaQuestionDeDossier } from '../../kit/src/controles/pairesDeGroupes';
import type { CatalogueDeReference } from '../../kit/src/controles/catalogue';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { atelierDEcriture } from './figmaDeTest';
import { creerPortDeRegles, renommerLesVariablesLocales } from '../src/ecriture/noms';
import { ecrireLaStructure, annulerLeDernierLotDeStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { lireLesConstats, lireLesCorrections } from '../src/ui/structure/lecture';
import { carteDeModes } from '../src/ui/structure/carte';
import { accesDeStructure } from './outils/accesDeStructure';
import { oublierLaLectureGardee, traiterAvec } from '../src/sandbox/structure';
import { reinitialiserLAnalyse } from '../src/sandbox/analyse';
import type { PluginMessage } from '../src/messages';
import type { Contexte } from '../src/sandbox/contexte';

const regle = 'C63:renommage-de-dossier';
const choix = { collection: 'Nuage', a: 'a', b: 'b', choix: 'comparer' as const, exceptions: [] };
function preparer(declaration = texteDeLArchitectureDuFichier(false), ambigu = false, nombre = 2, total = 0) {
  const noms = [...['a', 'b'].flatMap(g => (ambigu ? (g === 'a' ? ['f', 'g'] : ['h', 'j']) : [g === 'a' ? 'f' : 'h']).flatMap(d => Array.from({ length: nombre }, (_, i) => `${g}/p/${d}/n${i}`))), ...Array.from({ length: total }, (_, i) => `reserve/n${i}`)];
  const atelier = atelierDEcriture({ declaration, collections: [{ id: 'c', name: 'Nuage', modes: ['m'] }], locales: noms.map((name, i) => ({ id: `v${i}`, key: `k${i}`, name, collection: 'c', type: 'FLOAT', valuesByMode: { 'c:m': { type: 'VARIABLE_ALIAS', id: 'v0' } } })) });
  const catalogue: CatalogueDeReference = { version: 1, library: null, architecture: 'libre', collections: [{ cle: 'c', nom: 'Nuage', role: null, etat: 'lue', modes: [{ id: 'c:m', nom: 'm' }] }], variables: noms.map((nom, i) => ({ cle: `k${i}`, nom, collection: 'c', type: 'FLOAT', etat: 'presente' })) };
  const constat = controlerLesPairesDeGroupes(catalogue, [choix]).find(c => c.faits.genre === 'dossier-d-un-seul-cote')!;
  const options = { api: atelier.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(atelier.api as unknown as PluginAPI) };
  const nomsLus = { nom: (cle: string) => catalogue.variables.find(v => v.cle === cle)?.nom ?? null, cle: () => null };
  return { atelier, catalogue, constat, options, nomsLus };
}
test('la carte de dossier arrive décochée avec Garder les noms actuels', () => {
  const { constat, nomsLus } = preparer();
  const [carte] = lireLesCorrections(constat.corrections!, nomsLus, [constat]).modes;
  assert.equal(carte.cocheeParDefaut, false);
  const rendue = carteDeModes(carte, { cochees: new Set(), inactif: false });
  assert.ok(rendue.actions?.some(a => a.libelle === 'Garder les noms actuels'));
  assert.equal(rendue.quoi!.map((m: any) => m.texte).join(''), 'a dit f, b dit h. Les liens ne changent pas. Le nom du token change dans le code.');
  assert.equal(rendue.titre!.map((m: any) => m.texte).join(''), 'Un même dossier a deux noms dans a et b');
  assert.equal(rendue.actions!.find(a => a.libelle === 'Garder les noms actuels')!.nomAccessible, 'Garder les noms actuels : Nuage/a/p/f');
  assert.equal((rendue.encart as any).lignes.length, 1);
  assert.equal((rendue.encart as any).lignes[0].cochee, false);
});
test('la question expose quatre couples pour repondre-au-lien', () => {
  const { constat, nomsLus } = preparer(undefined, true);
  const [carte] = lireLesConstats([constat], nomsLus);
  assert.equal(carte.choix.length, 4);
  assert.equal(carte.statut, 'Les liens restent identiques. Le nom publié change.');
  assert.ok(carte.choix.every(c => c.lien?.constat === constat.id && c.lien.choix));
});
test('la réponse puis Appliquer et Historique conservent identifiants et alias', async () => {
  const { atelier, catalogue, constat, options } = preparer(undefined, true);
  const corrections = corrigerLaQuestionDeDossier(catalogue, constat, constat.question!.candidats[0].cle!);
  const avant = catalogue.variables.map(v => ({ id: atelier.variable(v.cle.replace('k', 'v'))!.id, nom: v.nom, valeurs: JSON.stringify(atelier.variable(v.cle.replace('k', 'v'))!.valuesByMode) }));
  const resultat = await ecrireLaStructure(corrections, options);
  assert.equal(resultat.ecrites.length, 4);
  assert.notEqual(atelier.variable('v0')!.name, avant[0].nom);
  const retour = await annulerLeDernierLotDeStructure(options);
  assert.equal(retour.sautees.length, 0);
  avant.forEach(v => { assert.equal(atelier.variable(v.id)!.name, v.nom); assert.equal(JSON.stringify(atelier.variable(v.id)!.valuesByMode), v.valeurs); });
});
test('un alias et un renommage de la même variable s’écrivent dans le même Appliquer, et l’Historique rend les deux', async () => {
  const { atelier, constat, options } = preparer();
  const alias = { id: 'alias', sorte: 'alias-de-mode' as const, cible: { variable: 'k1', mode: 'c:m' }, avant: 'k0', apres: { cle: 'k2', nom: 'b/p/h/n0' }, aRelire: { regle: 'r', avant: 'k0' } };
  const nomsLus = new Map([['alias', 'a/p/f/n1'], ...constat.corrections!.map(c => [c.id, c.avant!] as const)]);
  const r = await ecrireLaStructure([...constat.corrections!, alias], { ...options, nomsLus });
  assert.deepEqual(r.sautees, []);
  assert.equal(r.ecrites.length, 3);
  assert.equal(atelier.variable('v1')!.name, 'a/p/h/n1');
  assert.deepEqual(atelier.variable('v1')!.valuesByMode, { 'c:m': { type: 'VARIABLE_ALIAS', id: 'v2' } });
  const retour = await annulerLeDernierLotDeStructure(options);
  assert.deepEqual(retour.sautees, []);
  assert.equal(atelier.variable('v1')!.name, 'a/p/f/n1');
  assert.deepEqual(atelier.variable('v1')!.valuesByMode, { 'c:m': { type: 'VARIABLE_ALIAS', id: 'v0' } });
});
test('un nom que Figma refuse saute sa variable et n’est pas compté', async () => {
  const { atelier, constat, options } = preparer();
  Object.defineProperty(atelier.variable('v0')!, 'name', { get: () => 'a/p/f/n0', set: () => { throw new Error('refus'); }, configurable: true });
  const r = await ecrireLaStructure(constat.corrections!, options);
  assert.ok(!r.ecrites.includes(constat.corrections![0].id));
  assert.ok(r.sautees.some(({ id }) => id === constat.corrections![0].id));
});
test('une variable renommée entre analyse et écriture est sautée', async () => {
  const { atelier, constat, options } = preparer();
  (atelier.variable('v0') as any).name = 'changee';
  const r = await ecrireLaStructure(constat.corrections!, options);
  assert.equal(r.ecrites.length, 1);
  assert.equal(r.sautees[0].motif, 'objet-change');
});
test('les autres renommages restent refusés hors UCM', async () => {
  const { constat, options } = preparer();
  const r = await ecrireLaStructure(constat.corrections!.map(c => ({ ...c, aRelire: { ...c.aRelire, regle: 'autre' } })), options);
  assert.equal(r.ecrites.length, 0);
  assert.ok(r.sautees.every(s => s.motif === 'non-ucm'));
});
test('une déclaration illisible refuse le renommage du dossier', async () => {
  const { constat, options } = preparer('{');
  const r = await ecrireLaStructure(constat.corrections!, options);
  assert.equal(r.ecrites.length, 0);
});
test('le sandbox répond au couple et Appliquer utilise les corrections retenues', async () => {
  reinitialiserLAnalyse();
  oublierLaLectureGardee();
  const { atelier, catalogue, options } = preparer(undefined, true);
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma: atelier.api as unknown as PluginAPI, envoyer: m => { messages.push(m); }, surveillerLeDocument: () => {} };
  const acces = accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => catalogue,
    choixDePaires: () => [choix],
    ecrire: corrections => ecrireLaStructure(corrections, options) });
  const traiter = traiterAvec(acces);
  const derniere = () => messages.filter((m): m is Extract<PluginMessage, { type: 'structure' }> => m.type === 'structure').at(-1)!;
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const carte = derniere().constats.find(c => c.faits.genre === 'dossier-d-un-seul-cote')!;
  await traiter({ type: 'repondre-au-lien', demande: 2, constat: carte.id, choix: carte.question!.candidats[0].cle! }, contexte);
  const corrections = derniere().constats.find(c => c.id === carte.id)!.corrections!;
  assert.equal(atelier.variable('v0')!.name, 'a/p/f/n0');
  assert.equal(corrections.length, 4);
  await traiter({ type: 'appliquer-structure', demande: 3, ids: corrections.map(c => c.id) }, contexte);
  const resultat = messages.find(m => m.type === 'structure-appliquee') as Extract<PluginMessage, { type: 'structure-appliquee' }>;
  assert.equal(resultat.ecrites, 4);
  assert.notEqual(atelier.variable('v0')!.name, 'a/p/f/n0');
  await annulerLeDernierLotDeStructure(options);
  assert.equal(atelier.variable('v0')!.name, 'a/p/f/n0');
});
test('Appliquer mesure soixante renommages dans deux mille variables', async () => {
  const { constat, options } = preparer(undefined, false, 60, 1880);
  assert.ok(constat.corrections!.every(c => c.aRelire.regle === regle));
  const debut = performance.now();
  const r = await ecrireLaStructure(constat.corrections!, options);
  const duree = performance.now() - debut;
  console.log(`MESURE_P58_1_2 ${duree.toFixed(1)} ms`);
  assert.equal(r.ecrites.length, 60);
  assert.ok(duree < 2000, `Appliquer ${duree} ms`);
  const retour = performance.now();
  const annulation = await annulerLeDernierLotDeStructure(options);
  const dureeRetour = performance.now() - retour;
  console.log(`MESURE_HISTORIQUE_P58_1_2 ${dureeRetour.toFixed(1)} ms`);
  assert.equal(annulation.defaites, 60);
  assert.ok(dureeRetour < 2000, `Historique ${dureeRetour} ms`);
});
test('le lot ne reconstruit pas l’inventaire pour chaque demande', async () => {
  const { options } = preparer(undefined, false, 60, 1880);
  const variables = await options.api.variables.getLocalVariablesAsync();
  const collections = await options.api.variables.getLocalVariableCollectionsAsync();
  const sentinelle = variables.at(-1)!;
  const nom = sentinelle.name;
  let lectures = 0;
  Object.defineProperty(sentinelle, 'name', { get: () => { lectures++; return nom; }, configurable: true });
  const demandes = variables.slice(0, 60).map(variable => ({ variable, ancienNom: variable.name, nouveauNom: variable.name.replace('/f/', '/h/') }));
  renommerLesVariablesLocales(demandes.slice(0, 1), variables, collections, options.api);
  const uneDemande = lectures;
  lectures = 0;
  renommerLesVariablesLocales(demandes, variables, collections, options.api);
  assert.ok(uneDemande > 0);
  assert.equal(lectures, uneDemande);
});

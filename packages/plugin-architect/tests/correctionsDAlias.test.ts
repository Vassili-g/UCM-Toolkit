/** Les propositions K2 passent par la carte, Appliquer, l'écriture et l'annulation. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesAliasAttendus, corrigerLaQuestionDAlias, type CatalogueDeReference, type ChoixDePaire, type Constat, type RegleDAlias } from '@ucm-kit/core/controles';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { atelierDEcriture } from './figmaDeTest';
import { collection, variable } from './outils/cataloguesDAlias';
import { accesDeStructure } from './outils/accesDeStructure';
import { oublierLaLectureGardee, traiterAvec } from '../src/sandbox/structure';
import { ecrireLaStructure, annulerLeDernierLotDeStructure, type ApiDeStructure } from '../src/ecriture/structure';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { casesDesAlias, lireLesCartesDAlias } from '../src/ui/structure/alias';
import { monterLePanneauDesTokens } from '../src/ui/tokens/panneau';
import { monterStructure } from '../src/ui/structure';
import { SANS_RENOMMAGES } from '../src/ui/tokens/cochage';
import type { Coquille } from '../src/ui/nomenclature/coquille';
import type { PluginMessage } from '../src/messages';
import type { DemandeDeStructure } from '../src/messages/structure';
import { creerControlesDistants } from '../src/nomenclature/controlesDistants';
import { chaineDuWorker } from './outils/travailleurRelie';

poserLeDom();
const couleur = { r: 0.2, g: 0.4, b: 0.7, a: 1 };
const regles: RegleDAlias[] = [{ source: 'S', cible: 'T', type: 'COLOR' }];
const paire: ChoixDePaire = { collection: 'T', a: 'p', b: 'q', choix: 'comparer', exceptions: [] };
function fichier(sorte: 'A' | 'B' | 'C') {
  const cat: CatalogueDeReference = { version: 1, architecture: 'libre', library: null,
    collections: [collection('S', ['u', 'v', 'w'].map(nom => ({ id: `S:${nom}`, nom }))), collection('T', [{ id: 'T:m', nom: 'm' }]), collection('F', [{ id: 'F:m', nom: 'm' }])],
    variables: [variable('x', 'x', 'S', { 'S:u': { valeur: couleur }, 'S:v': { alias: 'a' }, 'S:w': { alias: 'a' } }),
      variable('a', 'p/feuille', 'T', { 'T:m': { valeur: couleur } }), variable('b', 'q/feuille', 'T', { 'T:m': { valeur: couleur } }), variable('f', 'f', 'F', { 'F:m': { valeur: couleur } })] };
  if (sorte === 'B') { cat.variables[0].valeurs = { 'S:u': { alias: 'f' } }; cat.variables[1].valeurs!['T:m'] = { alias: 'f' }; }
  if (sorte === 'C') {
    cat.variables[0].valeurs = { 'S:u': { alias: 'f' }, 'S:v': { alias: 'b' } };
    cat.variables.push(...Array.from({ length: 3 }, (_, i) => variable(`j${i}`, `j${i}`, 'S', { 'S:u': { alias: 'a' }, 'S:v': { alias: 'b' } })));
  }
  const atelier = atelierDEcriture({ declaration: '', collections: cat.collections.map(c => ({ id: c.cle, name: c.nom, modes: c.modes.map(m => m.nom) })),
    locales: cat.variables.map(v => ({ id: `V:${v.cle}`, key: v.cle, name: v.nom, collection: v.collection,
      valuesByMode: Object.fromEntries(Object.entries(v.valeurs ?? {}).map(([m, e]) => [m, 'alias' in e ? { type: 'VARIABLE_ALIAS', id: `V:${e.alias}` } : e.valeur])) })) });
  return { cat, atelier };
}

for (const sorte of ['A', 'B', 'C'] as const) for (const changee of [false, true]) test(`${sorte}, variable changée ${changee}, Appliquer puis annuler`, async () => {
  const { cat, atelier } = fichier(sorte);
  oublierLaLectureGardee();
  const options = { api: atelier.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(atelier.api as unknown as PluginAPI) };
  const acces = accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => cat, reglesDAlias: () => regles, choixDePaires: () => sorte === 'C' ? [paire] : [],
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { ...options, nomsLus }) });
  const messages: PluginMessage[] = [];
  const contexte = { figma: atelier.api as unknown as PluginAPI, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} };
  const traiter = traiterAvec(acces);
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  const lecture = messages.find((m): m is Extract<PluginMessage, { type: 'structure' }> => m.type === 'structure')!;
  const constat = lecture.constats.find(c => c.faits.cle === 'x' && c.faits.genre === 'alias-attendu')!;
  assert.equal(constat.corrections?.[0].apres.cle, 'a');
  const envoyes: DemandeDeStructure[] = [];
  const hote = () => document.createElement('div');
  const tokens = monterLePanneauDesTokens({ racine: hote(), nomenclature: { questions: hote(), renommages: hote(), remises: hote() }, auChangement() {} });
  const structure = monterStructure({ pied: hote(), tokens, renommages: () => SANS_RENOMMAGES } as unknown as Coquille,
    { envoyer: m => envoyes.push(m), noms: { nom: cle => cat.variables.find(v => v.cle === cle)?.nom ?? null, cle: () => null }, horsUcm: () => true });
  structure.demander();
  structure.recevoir(lecture);
  const avant = structuredClone(atelier.variable('V:x')!.valuesByMode!['S:u']);
  if (changee) (atelier.variable('V:x') as unknown as { setValueForMode(m: string, v: unknown): void }).setValueForMode('S:u', { type: 'VARIABLE_ALIAS', id: 'V:b' });
  const appliquer = comme(tokens.pied).querySelectorAll('button').find(b => b.classList.contains('btn-primary'))!;
  assert.equal(comme(tokens.hote('alias')).querySelectorAll('input')[0].checked, true);
  appliquer.clic();
  const demande = envoyes.find((m): m is Extract<DemandeDeStructure, { type: 'appliquer-structure' }> => m.type === 'appliquer-structure')!;
  assert.ok(demande?.ids.includes(constat.corrections![0].id));
  await traiter(demande, contexte);
  if (changee) {
    assert.deepEqual(atelier.variable('V:x')!.valuesByMode!['S:u'], { type: 'VARIABLE_ALIAS', id: 'V:b' });
    assert.equal((await annulerLeDernierLotDeStructure(options)).defaites, 0);
  } else {
    assert.deepEqual(atelier.variable('V:x')!.valuesByMode!['S:u'], { type: 'VARIABLE_ALIAS', id: 'V:a' });
    assert.equal((await annulerLeDernierLotDeStructure(options)).defaites, 1);
    assert.deepEqual(atelier.variable('V:x')!.valuesByMode!['S:u'], avant);
  }
});

test('le cochage sépare les rendus différents, les scopes incertains et les dossiers déclarés', () => {
  const correction = { id: 'k', sorte: 'alias-de-mode' as const, cible: { variable: 'x', mode: 'u' }, avant: null, apres: { cle: 'a', nom: 'a' }, aRelire: { regle: 'r', avant: null } };
  const constat: Constat = { id: 'c', code: 'C63', type: 'corriger', famille: 'liaisons', layers: [], variants: [], corrections: [correction], faits: { genre: 'alias-attendu', collection: 'S', renduIdentique: 'oui' } };
  const liste = [constat, ...['renduIdentique', 'sansVoisineEnRegle', 'parDossierDeMode'].map((fait, i) => ({ ...constat, id: `c${i}`, corrections: [{ ...correction, id: `k${i}` }], faits: { ...constat.faits, [fait]: fait === 'renduIdentique' ? 'non' : 'oui' } }))];
  const noms = { nom: () => null, cle: () => null };
  const cartes = lireLesCartesDAlias(liste, [], noms);
  // La correction qui change la couleur est une question ; les trois autres ne diffèrent que par leur case.
  assert.deepEqual(cartes.map(({ etat, constats }) => [etat, constats.length]), [['question', 1], ['correction', 3]]);
  assert.deepEqual(casesDesAlias(cartes, noms).map(l => l.cocheeParDefaut), [true, false, false]);
  const sansPreuve = { ...constat, faits: { genre: 'alias-attendu' } };
  assert.deepEqual(lireLesCartesDAlias([sansPreuve], [], noms).map(({ etat }) => etat), ['question'], 'sans preuve d’une couleur identique, le designer choisit');
});

test('C reçoit les mêmes choix et rend les mêmes constats par le Worker et le sandbox', async () => {
  const { cat } = fichier('C');
  const entree = { catalogue: cat, regles, paires: [paire], jeux: null, styles: [] };
  const { port } = chaineDuWorker();
  const worker = await creerControlesDistants({ port }).controlerHorsUcm(1, entree);
  const sandbox = await creerControlesDistants({ port: null }).controlerHorsUcm(1, entree);
  assert.equal(worker.voie, 'worker');
  assert.equal(sandbox.voie, 'sandbox');
  assert.deepEqual(worker.constats, sandbox.constats);
  assert.equal(worker.constats.find(c => c.faits.cle === 'x' && c.faits.genre === 'alias-attendu')?.corrections?.[0].apres.cle, 'a');
});

test('B garde sa question visible quand un autre mode possède déjà sa correction', () => {
  const { cat } = fichier('B');
  const blanc = { r: 1, g: 1, b: 1, a: 1 };
  cat.variables[0].valeurs!['S:v'] = { valeur: blanc };
  cat.variables[2].valeurs!['T:m'] = { alias: 'f' };
  cat.variables.push(variable('c', 'c', 'T', { 'T:m': { valeur: blanc } }));
  const constat = controlerLesAliasAttendus(cat, regles).find(c => c.faits.cle === 'x')!;
  const noms = { nom: () => null, cle: () => null };
  assert.equal(constat.corrections?.length, 1);
  const [carte] = lireLesCartesDAlias([constat], [], noms);
  assert.equal(carte.defauts[0].reponses.length, 2);
  assert.deepEqual(casesDesAlias([carte], noms), [], 'la correction de l’autre mode attend la réponse');
  const reponse = { ...constat, question: undefined, corrections: corrigerLaQuestionDAlias(cat, constat, 'b') };
  assert.equal(reponse.corrections.length, 2);
  assert.deepEqual(lireLesCartesDAlias([reponse], [], noms).map(({ constats }) => constats.length), [1], 'une variable, une ligne');
});

test('répondre à la question garde la correction du mode qui suit la paire déclarée', async () => {
  const { cat } = fichier('C');
  const blanc = { r: 1, g: 1, b: 1, a: 1 };
  cat.variables[0].valeurs!['S:w'] = { valeur: blanc };
  cat.variables.push(variable('c1', 'un', 'T', { 'T:m': { valeur: blanc } }), variable('c2', 'deux', 'T', { 'T:m': { valeur: blanc } }));
  oublierLaLectureGardee();
  const traiter = traiterAvec(accesDeStructure({ horsUcm: () => true, catalogueLibre: async () => cat, reglesDAlias: () => regles, choixDePaires: () => [paire] }));
  const messages: PluginMessage[] = [];
  const contexte = { figma: {} as PluginAPI, envoyer: (m: PluginMessage) => messages.push(m), surveillerLeDocument() {} };
  const x = () => messages.filter((m): m is Extract<PluginMessage, { type: 'structure' }> => m.type === 'structure').at(-1)!.constats.find(c => c.faits.cle === 'x')!;
  await traiter({ type: 'lire-structure', demande: 1 }, contexte);
  assert.deepEqual(x().question?.candidats.map(k => k.cle), ['c1', 'c2']);
  await traiter({ type: 'repondre-au-lien', demande: 2, constat: x().id, choix: 'c2' }, contexte);
  assert.equal(x().question, undefined);
  assert.deepEqual(x().corrections?.map(k => [k.cible.mode, k.apres.cle]), [['S:u', 'a'], ['S:w', 'c2']]);
});


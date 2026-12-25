/**
 * Hors structure UCM (déclaration absente ou libre), Appliquer écrit les corrections de sorte `liaison` et `delier`.
 * Le test rejoue la demande d'Appliquer du domaine corrections jusqu'à `src/ecriture/` : l'analyse courante porte les corrections, le lot
 * passe par `ecrituresDeFigma` et le double de Figma des écritures.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, Constat, Correction } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { creerPortDeRegles } from '../src/ecriture/noms';
import { ecrireLaStructure, type ApiDeStructure } from '../src/ecriture/structure';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { ecrituresDeFigma, traiterAvec } from '../src/sandbox/corrections';
import { oublierLaLectureGardee, traiterAvec as traiterLaStructureAvec } from '../src/sandbox/structure';
import { atelierDEcriture, type VariableDEcriture } from './figmaDeTest';
import { accesDeStructure } from './outils/accesDeStructure';

const couleur: VariableDEcriture = { id: 'V:2', key: 'k-couleur', name: 'carte/accent/fond' };

const liaison: Correction = {
  id: 'l1', sorte: 'liaison', cible: { layer: '1:1', champ: 'fills', indice: 0 }, avant: null, apres: { cle: couleur.key, nom: couleur.name }, aRelire: { regle: 'liaisons', avant: null },
};
const delier: Correction = {
  id: 'd1', sorte: 'delier', cible: { layer: '1:1', champ: 'cornerRadius', variable: 'k-rayon' }, avant: 'rayon', apres: { nom: '', valeur: 0 }, aRelire: { regle: 'r', avant: 'rayon' },
};
const nomDeValeur: Correction = {
  id: 'n1', sorte: 'nom-de-valeur', cible: { layer: 'jeu', champ: 'Size' }, avant: 'Medium', apres: { nom: 'md' }, aRelire: { regle: 'valeurs', avant: 'Medium' },
};
const constatDe = (c: Correction): Constat => ({ id: `constat:${c.id}`, code: 'C25', type: 'corriger', famille: 'liaisons', variants: [], layers: ['1:1'], faits: {}, correction: c });

beforeEach(() => reinitialiserLAnalyse());

for (const [nom, declaration] of [['déclaré libre', texteDeLArchitectureDuFichier(false)], ['sans déclaration', '']] as const) {
  test(`${nom} : Appliquer écrit la liaison, relue ensuite, et saute les autres sortes non-ucm`, async () => {
    const rayon: VariableDEcriture = { id: 'V:3', key: 'k-rayon', name: 'rayon' };
    const a = atelierDEcriture({ locales: [couleur, rayon], importables: [], declaration });
    const rectangle = a.layer('1:1', 'RECTANGLE', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: {} }] });
    const nu = a.layer('1:2', 'RECTANGLE', { cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: { type: 'VARIABLE_ALIAS', id: rayon.id } } });
    const retirer = { ...delier, cible: { ...delier.cible, layer: '1:2' } };
    const envoyes: PluginMessage[] = [];
    const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
    const analyse = commencerUneAnalyse('Carte', ['jeu', 'variant'], contexte);
    retenirLesCorrections(analyse, [liaison, retirer, nomDeValeur].map(constatDe));

    await traiterAvec(ecrituresDeFigma({ liaisons: a.api as unknown as ApiDeLiaisons }))({ type: 'appliquer-corrections', analyse, ids: ['l1', 'd1', 'n1'] }, contexte);

    const [rendu] = envoyes.filter((m) => m.type === 'corrections-appliquees') as Array<Extract<PluginMessage, { type: 'corrections-appliquees' }>>;
    assert.equal(rendu.ecrites, 2);
    assert.deepEqual(rendu.sautees, [{ id: 'n1', motif: 'non-ucm' }]);
    assert.deepEqual(nu.boundVariables, {});
    assert.equal(nu.cornerRadius, 0);
    const fills = rectangle.fills as Array<{ boundVariables: { color?: { type: string; id: string } } }>;
    assert.deepEqual(fills[0].boundVariables.color, { type: 'VARIABLE_ALIAS', id: 'V:2' }, 'la liaison se relit sur le calque');
    assert.equal(a.journal.filter((ligne) => ligne === 'commitUndo').length, 1, 'un point d’annulation pour le lot');
    assert.ok(envoyes.some((m) => m.type === 'perime'), 'l’analyse est périmée après l’écriture');
  });
}

test('une liaison dont la variable cible est introuvable est sautée comme en structure UCM', async () => {
  const a = atelierDEcriture({ locales: [], importables: [], declaration: texteDeLArchitectureDuFichier(false) });
  a.layer('1:1', 'RECTANGLE', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 }, boundVariables: {} }] });
  const rendu = await ecrireLeLot([liaison], {}, a.api as unknown as ApiDeLiaisons);
  assert.deepEqual(rendu, { ecrites: [], sautees: [{ id: 'l1', motif: 'cible-introuvable' }] });
});

type Structure = Extract<PluginMessage, { type: 'structure' }>;
type Appliquee = Extract<PluginMessage, { type: 'structure-appliquee' }>;

function bancDeStructure(atelier: ReturnType<typeof atelierDEcriture>, catalogue: CatalogueDeReference, collection: string, a: string, b: string) {
  reinitialiserLAnalyse();
  oublierLaLectureGardee();
  const options = { api: atelier.api as unknown as ApiDeStructure, stockage: creerPortDeRegles(atelier.api as unknown as PluginAPI) };
  const messages: PluginMessage[] = [];
  const contexte: Contexte = { figma: atelier.api as unknown as PluginAPI, envoyer: (m) => { messages.push(m); }, surveillerLeDocument: () => {} };
  const traiter = traiterLaStructureAvec(accesDeStructure({
    horsUcm: () => true, catalogueLibre: async () => catalogue, styles: async () => [],
    choixDePaires: () => [{ collection, a, b, choix: 'comparer', exceptions: [] }],
    // Comme ACCES_DE_FIGMA.ecrire : les noms lus par l'analyse vont à l'écriture.
    ecrire: (corrections, nomsLus) => ecrireLaStructure(corrections, { ...options, nomsLus }),
  }));
  const derniere = () => messages.filter((m): m is Structure => m.type === 'structure').at(-1)!;
  const appliquee = () => messages.filter((m): m is Appliquee => m.type === 'structure-appliquee').at(-1)!;
  return { traiter, contexte, derniere, appliquee };
}

test('alias-entre-groupes : une variable intacte s’écrit, sans objet-change', async () => {
  const noms = ['p/a', 'p/x', 'q/a', 'q/x'];
  const id = (nom: string) => `v-${nom.replace('/', '-')}`;
  const cle = (nom: string) => `k-${nom.replace('/', '-')}`;
  const atelier = atelierDEcriture({ declaration: texteDeLArchitectureDuFichier(false), collections: [{ id: 'c', name: 'T', modes: ['m'] }], locales: noms.map((name) => ({
    id: id(name), key: cle(name), name, collection: 'c', type: 'FLOAT', valuesByMode: { 'c:m': name === 'p/a' ? { type: 'VARIABLE_ALIAS', id: id('q/x') } : 1 },
  })) });
  const catalogue: CatalogueDeReference = { version: 1, library: null, architecture: 'libre', collections: [{ cle: 'c', nom: 'T', role: null, etat: 'lue', modes: [{ id: 'c:m', nom: 'm' }] }],
    variables: noms.map((nom) => ({ cle: cle(nom), nom, collection: 'c', type: 'FLOAT', etat: 'presente', valeurs: { 'c:m': nom === 'p/a' ? { alias: cle('q/x') } : { valeur: 1 } } })) };
  const b = bancDeStructure(atelier, catalogue, 'T', 'p', 'q');
  await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  const carte = b.derniere().constats.find((c) => c.faits.genre === 'alias-entre-groupes');
  assert.ok(carte?.corrections?.length, 'la carte alias-entre-groupes porte une correction');
  await b.traiter({ type: 'appliquer-structure', demande: 2, ids: carte.corrections.map((c) => c.id) }, b.contexte);
  assert.deepEqual(b.appliquee().sautees, []);
  assert.equal(b.appliquee().ecrites, carte.corrections.length);
  assert.deepEqual(atelier.variable(id('p/a'))!.valuesByMode, { 'c:m': { type: 'VARIABLE_ALIAS', id: id('p/x') } });
});

test('dossier-d-un-seul-cote : la réponse puis Appliquer renomment les variables intactes, sans objet-change', async () => {
  const noms = ['a', 'b'].flatMap((g) => (g === 'a' ? ['f', 'g'] : ['h', 'j']).flatMap((d) => [0, 1].map((i) => `${g}/p/${d}/n${i}`)));
  const atelier = atelierDEcriture({ declaration: texteDeLArchitectureDuFichier(false), collections: [{ id: 'c', name: 'Nuage', modes: ['m'] }], locales: noms.map((name, i) => ({ id: `v${i}`, key: `k${i}`, name, collection: 'c', type: 'FLOAT', valuesByMode: { 'c:m': { type: 'VARIABLE_ALIAS', id: 'v0' } } })) });
  const catalogue: CatalogueDeReference = { version: 1, library: null, architecture: 'libre', collections: [{ cle: 'c', nom: 'Nuage', role: null, etat: 'lue', modes: [{ id: 'c:m', nom: 'm' }] }], variables: noms.map((nom, i) => ({ cle: `k${i}`, nom, collection: 'c', type: 'FLOAT', etat: 'presente' })) };
  const b = bancDeStructure(atelier, catalogue, 'Nuage', 'a', 'b');
  await b.traiter({ type: 'lire-structure', demande: 1 }, b.contexte);
  const carte = b.derniere().constats.find((c) => c.faits.genre === 'dossier-d-un-seul-cote')!;
  assert.ok(carte.question, 'la carte porte sa question de couple');
  await b.traiter({ type: 'repondre-au-lien', demande: 2, constat: carte.id, choix: carte.question.candidats[0].cle! }, b.contexte);
  const corrections = b.derniere().constats.find((c) => c.id === carte.id)!.corrections!;
  assert.equal(corrections.length, 4);
  await b.traiter({ type: 'appliquer-structure', demande: 3, ids: corrections.map((c) => c.id) }, b.contexte);
  assert.deepEqual(b.appliquee().sautees, []);
  assert.equal(b.appliquee().ecrites, 4);
  assert.notEqual(atelier.variable('v0')!.name, 'a/p/f/n0');
});

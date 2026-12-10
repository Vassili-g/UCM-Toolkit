/**
 * Régressions de la passe de vérification de P37 (tour 1, paquet A), côté Architect : les règles `@icons` illisibles (A-2), la validation
 * de la saisie sur chaque calque de la cible (A-4), la Préparation qui ne renomme pas un calque cité (A-7), l'identifiant des constats de deux
 * pièces homonymes (A-8) et la carte de C90 dont la propriété porte une parenthèse (A-9). Composants inventés.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { controlerLeNommageDesCalques, type CatalogueDeReference, type LayerLu, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';

import { ecrireLeLot } from '../src/ecriture/liaisons';
import type { PluginMessage } from '../src/messages';
import { cleDeCible } from '../src/messages/questions';
import type { ReleveDesRegles } from '../src/regles';
import { reinitialiserLAnalyse, traiterAvec as traiterLAnalyse, type Lecteurs, type SujetAAnalyser } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { traiterAvec as traiterLaPreparation, type Acces } from '../src/sandbox/preparation';
import { traiter as traiterLesQuestions } from '../src/sandbox/questions';
import { poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { atelierDEcriture } from './figmaDeTest';
import { racineEnUcm } from './outils/declarationDuFichier';

poserLeDom();

const catalogueVide: CatalogueDeReference = { version: 1, library: null, collections: [], variables: [] };
const dims = { x: 0, y: 0, largeur: 100, hauteur: 40 };
const layer = (id: string, parent: string | null, nom: string, type: string, extra: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons: [], valeursEnDur: [], ...extra,
});
const moteurVide = { warnings: [], parties: new Map(), localisations: new Map(), couverture: { etat: 'complete' } } as unknown as ResultatInterne;
const moteurPartiel = { ...moteurVide, couverture: { etat: 'partielle' } } as unknown as ResultatInterne;
const reglesDe = (nom: string, iconesCitees: string[]) => async () => ({
  composant: { id: 'jeu', nom }, instancePresente: true, modele: { nom, sections: [] }, manquantes: { nom, sections: [] }, proprietes: [], documentees: [], presentes: [], iconesCitees,
}) as unknown as ReleveDesRegles;

function lecteursDe(releve: ReleveDeComposant, noeuds: string[], options: { regles?: Lecteurs['regles']; moteur?: ResultatInterne; catalogue?: CatalogueDeReference } = {}): Lecteurs {
  return {
    async sujet() { return { cle: releve.jeu.cle, noeud: { id: releve.jeu.id } as never, noeuds } satisfies SujetAAnalyser; },
    async releve() { return { statut: 'lu', releve }; },
    async catalogue() { return options.catalogue ?? catalogueVide; },
    moteur: async () => ({ etat: 'calculee', interne: options.moteur ?? moteurVide }),
    ...(options.regles ? { regles: options.regles } : {}),
  };
}

function nouveauContexte(envoyes: PluginMessage[], extras: Record<string, unknown> = {}): Contexte {
  return { figma: { root: racineEnUcm, ...extras } as unknown as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
}

async function analyser(lecteurs: Lecteurs, contexte: Contexte, envoyes: PluginMessage[]): Promise<Extract<PluginMessage, { type: 'analyse' }>> {
  await traiterLAnalyse(lecteurs)({ type: 'analyser', demande: 1 }, contexte);
  const final = envoyes.find((m): m is Extract<PluginMessage, { type: 'analyse' }> => m.type === 'analyse');
  assert.ok(final);
  return final;
}

beforeEach(() => reinitialiserLAnalyse());

// A-2 : un cadre que `@icons Frame 7` peut citer.
const releveDuCadre = {
  version: 1, jeu: { cle: 'x-pastille', id: 'jeu', nom: 'x-pastille' }, proprietes: [], espaceDeCouleur: 'srgb',
  lecture: { layersLus: 2, layersNonLus: 0, variantsNonLus: [], manquees: [] },
  variants: [{ id: 'v1', nom: 'Size=sm', valeurs: { Size: 'sm' }, modesEffectifs: {}, layers: [
    layer('v1-racine', null, 'Root', 'FRAME', { autoLayout: true }), layer('v1-cadre', 'v1-racine', 'Frame 7', 'FRAME'),
  ] }],
} as unknown as ReleveDeComposant;

async function c89DuCadre(options: Parameters<typeof lecteursDe>[2]) {
  const envoyes: PluginMessage[] = [];
  const final = await analyser(lecteursDe(releveDuCadre, ['jeu', 'v1'], options), nouveauContexte(envoyes), envoyes);
  return final.constats.find((c) => c.code === 'C89');
}

test('A-2 : règles lues, le cadre cité ne reçoit aucune question', async () => {
  const constat = await c89DuCadre({ regles: reglesDe('x-pastille', ['Frame 7']) });
  assert.equal(constat?.question, undefined);
  assert.equal(constat?.faits.reglesIcones, 'Frame 7');
});

test('A-2 : règles illisibles, le cadre qu une règle @icons peut citer ne reçoit ni question ni proposition, et le constat le dit', async () => {
  const constat = await c89DuCadre({ regles: async () => { throw new Error('lecture des règles refusée'); } });
  assert.equal(constat?.question, undefined);
  assert.equal(constat?.corrections, undefined);
  assert.equal(constat?.faits.reglesIconesNonLues, 'Frame 7');
  assert.equal(constat?.faits.reglesIcones, undefined);
});

test('A-2 : moteur partiel, les règles ne sont pas lues et le cadre ne reçoit aucune question', async () => {
  const constat = await c89DuCadre({ regles: reglesDe('x-pastille', []), moteur: moteurPartiel });
  assert.equal(constat?.question, undefined);
  assert.equal(constat?.faits.reglesIconesNonLues, 'Frame 7');
});

test('A-2 : sans lecteur de règles, aucune règle n est connue et le cadre reçoit la saisie', async () => {
  const constat = await c89DuCadre({});
  assert.deepEqual(constat?.question?.saisie?.cibles.map(({ layers }) => layers), [['v1-cadre']]);
  assert.equal(constat?.faits.reglesIconesNonLues, undefined);
});

// A-4 : une cible qui réunit une frame et un rectangle.
test('A-4 : « Rectangle » saisi pour une cible qui contient un rectangle est refusé, un nom valable est admis pour les deux calques', async () => {
  const variant = (id: string, nom: string, type: string) => ({
    id, nom: `Size=${id}`, valeurs: { Size: id }, modesEffectifs: {},
    layers: [layer(`${id}-racine`, null, 'Root', 'FRAME', { autoLayout: true }), layer(`${id}-point`, `${id}-racine`, nom, type, { references: { visible: 'Afficher#3:0' } })],
  });
  const releve = {
    version: 1, jeu: { cle: 'x-pastille', id: 'jeu', nom: 'x-pastille' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 4, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [variant('v1', 'Pastille', 'FRAME'), variant('v2', 'Point', 'RECTANGLE')],
  } as unknown as ReleveDeComposant;
  const envoyes: PluginMessage[] = [];
  const contexte = nouveauContexte(envoyes);
  const final = await analyser(lecteursDe(releve, ['jeu', 'v1', 'v2']), contexte, envoyes);
  const c91 = final.constats.find((c) => c.code === 'C91')!;
  assert.deepEqual(c91.question?.saisie?.cibles[0].layers, ['v1-point', 'v2-point']);
  const repondre = async (reponse: string) => {
    const avant = envoyes.length;
    await traiterLesQuestions({ type: 'repondre', analyse: final.analyse, question: cleDeCible(c91.question!.id, 0), reponse }, contexte);
    return envoyes.slice(avant).find((m): m is Extract<PluginMessage, { type: 'question-repondue' }> => m.type === 'question-repondue');
  };
  const refusee = await repondre('Rectangle');
  assert.equal(refusee?.correction, null);
  assert.equal(refusee?.refus, 'nom-par-defaut');
  const admise = await repondre('pastille');
  assert.deepEqual(admise?.correction?.cible.layers, ['v1-point', 'v2-point']);
});

// A-7 : la Préparation et l'analyse lisent la même règle `@icons`.
test('A-7 : la Préparation ne renomme pas un calque qu une règle @icons cite, comme l analyse', async () => {
  const PALETTES = ['danger', 'success'];
  const rouge = { r: 1, g: 0, b: 0, a: 1 };
  const calque = (id: string, nom: string, type: string, parent: string | null): LayerLu => ({
    ...layer(id, parent, nom, type), peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: rouge }],
  });
  const releve = {
    version: 1, jeu: { cle: 'jeu-1', id: 'jeu-1', nom: 'Alert' },
    proprietes: [{ nom: 'Palette', type: 'VARIANT', valeurs: PALETTES, defaut: 'danger' }, { nom: 'Style', type: 'VARIANT', valeurs: ['soft'], defaut: 'soft' }],
    variants: PALETTES.map((palette) => ({ id: `v-${palette}`, nom: `Palette=${palette}`, valeurs: { Palette: palette, Style: 'soft' }, modesEffectifs: {}, layers: [
      { ...calque(`v-${palette}`, `Palette=${palette}`, 'COMPONENT', null), peintures: [] },
      calque(`${palette}:f`, 'Frame 12', 'FRAME', `v-${palette}`),
    ] })),
    lecture: { layersLus: 4, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  } as unknown as ReleveDeComposant;
  const catalogue: CatalogueDeReference = {
    version: 1, library: null,
    collections: (['theme', 'layout', 'components'] as const).map((role) => ({ cle: role, nom: role, role, modes: role === 'components' ? [{ id: 'l', nom: 'Light' }, { id: 'd', nom: 'Dark' }] : [], etat: 'lue' as const })),
    variables: PALETTES.flatMap((statut) => ['surface/default', 'surface/foreground', 'surface/border', 'solid/default'].map((fin) => `theme/${statut}/soft/${fin}`))
      .map((nom, rang) => ({ cle: `v${rang}`, nom, collection: 'theme', type: 'COLOR' as const, etat: 'presente' as const })),
  };
  const atelier = atelierDEcriture();
  const jeu = atelier.layer('jeu-1', 'COMPONENT_SET', { name: 'Alert' });
  for (const palette of PALETTES) atelier.layer(`${palette}:f`, 'FRAME', { name: 'Frame 12' }, atelier.layer(`v-${palette}`, 'COMPONENT', { name: `Palette=${palette}` }, jeu));
  const stockage = new Map<string, unknown>();
  const envoyes: PluginMessage[] = [];
  const figma = {
    clientStorage: { async getAsync(cle: string) { return stockage.get(cle); }, async setAsync(cle: string, valeur: unknown) { stockage.set(cle, valeur); } },
    root: { getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : '') },
  };
  const contexte: Contexte = { figma: figma as unknown as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const final = await analyser(lecteursDe(releve, ['jeu-1', 'v-danger', 'v-success'], { regles: reglesDe('Alert', ['Frame 12']), catalogue }), contexte, envoyes);
  const c89 = final.constats.find((c) => c.code === 'C89');
  assert.equal(c89?.faits.reglesIcones, 'Frame 12', 'l analyse retient le calque cité');
  assert.equal(c89?.question, undefined);

  const renommes: string[] = [];
  const acces: Acces = {
    catalogue: async () => catalogue, publiees: async () => new Map(),
    creer: async () => { throw new Error('non appelé'); },
    renommer: async (corrections) => { renommes.push(...corrections.map(({ cible, apres }) => `${(cible.layers ?? []).join('+')}=>${apres.nom}`)); return ecrireLeLot(corrections, {}, atelier.api as never); },
    fichier: () => ({ nom: 'Composants', cle: 'abc' }), identifiant: () => 'prep-1', maintenant: () => '2026-12-05T10:00:00.000Z',
  };
  const ouvert = envoyes.length;
  await traiterLaPreparation(acces)({ type: 'preparer', analyse: final.analyse, reponses: { 'dossier:soft': 'surface', 'nom:Frame 12': 'pastille' }, ranger: true }, contexte);
  const plan = envoyes.slice(ouvert).find((m): m is Extract<PluginMessage, { type: 'plan-de-preparation' }> => m.type === 'plan-de-preparation');
  assert.deepEqual(plan?.plan?.nomsRefuses, [{ question: 'nom:Frame 12', raison: 'regle-icone' }]);
  assert.deepEqual(renommes, [], 'la Préparation ne renomme pas le calque que la règle @icons cite');
  assert.deepEqual(atelier.journal, [], 'aucune écriture dans le document');
});

// A-8 : deux pièces distinctes de même nom.
test('A-8 : la saisie pour la pièce p1 renomme le calque de p1, pas celui de p2', async () => {
  const piece = (id: string, nomDuCadre: string) => ({
    id, cle: `cle-${id}`, nom: '.Puce', proprietes: [], expose: false,
    variants: [{ id: `${id}-v`, nom: 'Default', valeurs: {}, liaisons: [], modesEffectifs: {}, layers: [
      layer(`${id}-r`, null, '.Puce', 'COMPONENT', { autoLayout: true }), layer(`${id}-cadre`, `${id}-r`, nomDuCadre, 'FRAME'),
    ] }],
  });
  const releve = {
    version: 1, jeu: { cle: 'x-carte', id: 'jeu', nom: 'x-carte' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 6, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [{ id: 'v1', nom: 'Size=sm', valeurs: { Size: 'sm' }, modesEffectifs: {}, layers: [
      layer('v1-r', null, 'Root', 'FRAME', { autoLayout: true }),
      layer('v1-p1', 'v1-r', '.Puce', 'INSTANCE', { sorte: 'piece-interne' as never }),
      layer('v1-p2', 'v1-r', '.Puce', 'INSTANCE', { sorte: 'piece-interne' as never }),
    ] }],
    wrappers: [piece('p1', 'Frame 3'), piece('p2', 'Frame 8')],
  } as unknown as ReleveDeComposant;
  const envoyes: PluginMessage[] = [];
  const contexte = nouveauContexte(envoyes);
  const final = await analyser(lecteursDe(releve, ['jeu', 'v1']), contexte, envoyes);
  const c89 = final.constats.filter((c) => c.code === 'C89');
  assert.equal(new Set(c89.map((c) => c.id)).size, c89.length, 'deux constats C89 portent le même identifiant');
  const vers = async (cadre: string) => {
    const constat = c89.find((c) => c.question?.saisie?.cibles[0].layers[0] === cadre);
    assert.ok(constat, `le panneau montre un C89 dont la cible 0 est ${cadre}`);
    const avant = envoyes.length;
    await traiterLesQuestions({ type: 'repondre', analyse: final.analyse, question: cleDeCible(constat.question!.id, 0), reponse: 'pastille' }, contexte);
    return envoyes.slice(avant).find((m): m is Extract<PluginMessage, { type: 'question-repondue' }> => m.type === 'question-repondue')?.correction?.cible.layers;
  };
  assert.deepEqual(await vers('p1-cadre'), ['p1-cadre']);
  assert.deepEqual(await vers('p2-cadre'), ['p2-cadre']);
});

// A-9 : la carte de C90 lit le nom et la propriété dans deux faits.
test('A-9 : la carte de C90 nomme le texte quand la propriété porte une parenthèse', async () => {
  const { carteDAFaire } = await import('../src/ui/ignores/modele');
  const releve: ReleveDeComposant = {
    version: 1, jeu: { cle: 'k', id: '1', nom: 'Bandeau' }, proprietes: [], wrappers: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [{ id: 'a', nom: 'Size=a', valeurs: { Size: 'a' }, modesEffectifs: {}, layers: [
      layer('r', null, 'Root', 'FRAME', { autoLayout: true }),
      layer('t', 'r', 'Bonjour', 'TEXT', { texte: { style: null, plages: [], autoRename: true }, references: { characters: 'Libellé (court)#4:0' } }),
    ] }],
  };
  const c90 = controlerLeNommageDesCalques(releve).find((c) => c.code === 'C90')!;
  const carte = carteDAFaire(c90, { composant: 'Bandeau', variants: [{ id: 'a', nom: 'Size=a' }], layers: new Map() });
  assert.ok(carte.phrase.includes('Bonjour'), `la carte perd le texte visé : « ${carte.phrase} »`);
  assert.ok(carte.phrase.includes('Libellé (court)'), `la carte perd la propriété : « ${carte.phrase} »`);
});

test('A-9 : la carte de C91 garde des noms de variants qui finissent par une parenthèse', async () => {
  const { carteDAFaire } = await import('../src/ui/ignores/modele');
  const ref = { references: { visible: 'Afficher#3:0' } };
  const variants = [{ id: 'a', nom: 'Size=a (x)' }, { id: 'b', nom: 'Size=b' }];
  const releve: ReleveDeComposant = {
    version: 1, jeu: { cle: 'k', id: '1', nom: 'Bandeau' }, proprietes: [], wrappers: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 0, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: variants.map(({ id, nom }) => ({ id, nom, valeurs: { Size: nom }, modesEffectifs: {}, layers: [
      layer(`${id}-r`, null, 'Root', 'FRAME', { autoLayout: true }), layer(`${id}-c`, `${id}-r`, id === 'a' ? 'Glyphe (gauche)' : 'Glyphe', 'FRAME', ref),
    ] })),
  };
  const c91 = controlerLeNommageDesCalques(releve).find((c) => c.code === 'C91')!;
  const carte = carteDAFaire(c91, { composant: 'Bandeau', variants, layers: new Map() });
  assert.ok(carte.phrase.includes('Glyphe (gauche)'), carte.phrase);
});

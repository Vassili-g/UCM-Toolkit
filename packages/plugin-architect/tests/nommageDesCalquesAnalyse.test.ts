/** Le nommage des calques dans l'analyse : C89, C90 et C91 du kit arrivent au panneau, et le nom saisi pour une cible devient une correction. */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, Constat, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';
import type { ResultatInterne } from 'ucm-plugin-socle/src/composant/analyse/resultat';
import { phraseDe, type PointACorriger } from 'ucm-plugin-socle/src/composant/contract/localisation';

import type { PluginMessage } from '../src/messages';
import { cleDeCible } from '../src/messages/questions';
import type { ReleveDesRegles } from '../src/regles';
import { commencerUneAnalyse, correctionsDeLAnalyse, reinitialiserLAnalyse, retenirLesCorrections, traiterAvec, type Lecteurs, type SujetAAnalyser } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { traiterAvec as traiterLesCorrections } from '../src/sandbox/corrections';
import { traiter as traiterLesQuestions } from '../src/sandbox/questions';

const catalogueVide: CatalogueDeReference = { version: 1, library: null, collections: [], variables: [] };
const dims = { x: 0, y: 0, largeur: 100, hauteur: 40 };
const layer = (id: string, parent: string | null, nom: string, type: string, extra: Partial<LayerLu> = {}): LayerLu => ({
  id, nom, type, parent, visible: true, opacite: 1, dimensions: dims, peintures: [], liaisons: [], valeursEnDur: [], ...extra,
});

/** Un composant inventé, en deux variants : deux frames aux noms par défaut, un texte qui suit son contenu, une icône nommée autrement d'un variant à l'autre. */
function composantInvente(): ReleveDeComposant {
  const variant = (id: string, nom: string, taille: string, icone: string) => ({
    id, nom, valeurs: { Size: taille }, modesEffectifs: {},
    layers: [
      layer(`${id}-racine`, null, 'Root', 'FRAME', { autoLayout: true }),
      layer(`${id}-frame`, `${id}-racine`, 'Frame 12', 'FRAME'),
      layer(`${id}-texte`, `${id}-racine`, 'Click me', 'TEXT', { texte: { style: null, autoRename: true, plages: [] }, references: { characters: 'Label#234:0' } }),
      layer(`${id}-icone`, `${id}-racine`, icone, 'FRAME', { references: { visible: 'Show icon#9:0' } }),
    ],
  });
  return {
    version: 1, jeu: { cle: 'x-badge', id: 'jeu', nom: 'x-badge' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: 8, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: [variant('v1', 'Size=sm', 'sm', 'Icon left'), variant('v2', 'Size=lg', 'lg', 'Icon')],
  } as unknown as ReleveDeComposant;
}

const moteurVide = { warnings: [], parties: new Map(), localisations: new Map(), couverture: { etat: 'complete' } } as unknown as ResultatInterne;

function lecteurs(releve: ReleveDeComposant, reglesLues?: Partial<ReleveDesRegles>, moteur: ResultatInterne = moteurVide, libre = false): Lecteurs {
  return {
    async sujet() {
      return { cle: 'x-badge', noeud: { id: 'jeu' } as never, noeuds: ['jeu', 'v1', 'v2'] } satisfies SujetAAnalyser;
    },
    async releve() {
      return { statut: 'lu', releve };
    },
    async catalogue() {
      return libre ? { ...catalogueVide, architecture: 'libre' } : catalogueVide;
    },
    moteur: async () => ({ etat: 'calculee', interne: moteur }),
    ...(reglesLues === undefined ? {} : { regles: async () => ({ composant: { id: 'jeu', nom: 'x-badge' }, instancePresente: true, modele: { nom: 'x-badge', sections: [] }, manquantes: { nom: 'x-badge', sections: [] }, proprietes: [], documentees: [], presentes: [], ...reglesLues }) as unknown as ReleveDesRegles }),
  };
}

async function analyser(options: { architecture?: 'ucm' | 'absente'; releve?: ReleveDeComposant; regles?: Partial<ReleveDesRegles>; moteur?: ResultatInterne } = {}) {
  const envoyes: PluginMessage[] = [];
  const declaration = options.architecture === 'absente' ? '' : JSON.stringify({ version: 1, ucm: true });
  const contexte: Contexte = { figma: { root: { getSharedPluginData: () => declaration } } as unknown as PluginAPI, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  await traiterAvec(lecteurs(options.releve ?? composantInvente(), options.regles, options.moteur, options.architecture === 'absente'))({ type: 'analyser', demande: 1 }, contexte);
  const final = envoyes.find((message): message is Extract<PluginMessage, { type: 'analyse' }> => message.type === 'analyse');
  assert.ok(final, 'l’analyse se termine');
  const constat = (code: string): Constat => {
    const trouve = final.constats.find((candidat) => candidat.code === code);
    assert.ok(trouve, `le constat ${code}`);
    return trouve;
  };
  return { envoyes, contexte, analyse: final.analyse, constats: final.constats, constat };
}

beforeEach(() => reinitialiserLAnalyse());

test('une analyse d’un composant aux noms par défaut rend C89 avec ses lignes, C90 et C91', async () => {
  const { constat } = await analyser();
  const c89 = constat('C89');
  assert.equal(c89.famille, 'export');
  assert.equal(c89.faits.proprietaire, 'x-badge');
  assert.equal(c89.faits.calques, 1);
  assert.equal(c89.faits.calque1, 'Frame 12');
  assert.equal(c89.faits.type1, 'FRAME');
  assert.equal(c89.faits.variants1, 'Size=sm, Size=lg');
  assert.deepEqual([...c89.layers].sort(), ['v1-frame', 'v2-frame']);
  assert.equal(constat('C90').faits.texte1, 'Click me');
  assert.equal(constat('C90').faits.reference1, 'Label#234:0');
  assert.equal(constat('C91').faits.reference1, 'Show icon#9:0');
});

test('hors structure UCM, les constats de nom de layer partent : C89 sans candidat, C90 en correction exacte, C91 en question (P46, 5.3)', async () => {
  const { constats, constat } = await analyser({ architecture: 'absente' });
  assert.deepEqual(constats.filter(({ code }) => code === 'C89' || code === 'C90' || code === 'C91').map(({ code }) => code).sort(), ['C89', 'C90', 'C91']);
  assert.equal(constat('C89').corrections, undefined);
  assert.deepEqual(constat('C89').question?.candidats, []);
  assert.deepEqual(constat('C90').corrections?.map(({ apres }) => apres), [{ nom: 'Label' }]);
  assert.deepEqual(constat('C91').question?.candidats, []);
  assert.equal(constat('C91').corrections, undefined);
});

test('sans catalogue, C89 garde une question sans candidat d’élément : une cible par frame, rien de proposé d’avance', async () => {
  const { constat } = await analyser();
  const c89 = constat('C89');
  assert.equal(c89.corrections, undefined);
  assert.deepEqual(c89.question?.candidats, []);
  assert.deepEqual(c89.question?.saisie?.cibles.map(({ layers, type, propose }) => [layers, type, propose]), [[['v1-frame'], 'FRAME', undefined], [['v2-frame'], 'FRAME', undefined]]);
});

test('C90 rend une correction exacte que l’analyse retient, et C91 une question sans candidat', async () => {
  const { analyse, constat } = await analyser();
  const c90 = constat('C90');
  assert.equal(c90.corrections?.length, 1);
  assert.deepEqual(c90.corrections?.[0].apres, { nom: 'Label' });
  assert.equal(c90.corrections?.[0].sorte, 'nom-de-calque');
  assert.equal(correctionsDeLAnalyse(analyse)?.get(c90.corrections![0].id), c90.corrections![0]);
  assert.deepEqual(constat('C91').question?.candidats, []);
  assert.equal(constat('C91').question?.saisie?.cibles.length, 1);
});

test('un nom que la règle @icons cite n’est proposé à aucune cible et le constat le dit', async () => {
  const { constat } = await analyser({ regles: { iconesCitees: ['Frame 12'] } });
  const c89 = constat('C89');
  assert.equal(c89.faits.reglesIcones, 'Frame 12');
  assert.equal(c89.question, undefined);
});

test('Appliquer envoie une correction nom-de-calque cochée au lot d’écriture et compte les layers renommés', async () => {
  const { analyse, contexte, envoyes, constat } = await analyser();
  const correction = constat('C90').corrections![0];
  const recues: string[][] = [];
  await traiterLesCorrections({
    async lot(corrections) { recues.push(corrections.map(({ id: ecrite }) => ecrite)); return { ecrites: [correction.id], sautees: [], calques: 2 }; },
    async selectionner() {},
  })({ type: 'appliquer-corrections', analyse, ids: [correction.id] }, contexte);
  assert.deepEqual(recues, [[correction.id]]);
  const bilan = envoyes.find((message): message is Extract<PluginMessage, { type: 'corrections-appliquees' }> => message.type === 'corrections-appliquees');
  assert.deepEqual(bilan?.sautees, []);
  assert.equal(bilan?.ecrites, 1);
  assert.equal(bilan?.resume, '2 layers renommés');
});

/** La réponse du sandbox à `repondre` pour la cible `rang` du constat C89. */
async function repondre(banc: Awaited<ReturnType<typeof analyser>>, code: string, rang: number, reponse: string) {
  const question = banc.constat(code).question!.id;
  const avant = banc.envoyes.length;
  await traiterLesQuestions({ type: 'repondre', analyse: banc.analyse, question: cleDeCible(question, rang), reponse }, banc.contexte);
  return { cle: cleDeCible(question, rang), message: banc.envoyes.slice(avant).find((message): message is Extract<PluginMessage, { type: 'question-repondue' }> => message.type === 'question-repondue') };
}

test('un nom saisi pour une cible arrive jusqu’à la correction de l’analyse, avec les calques de la cible', async () => {
  const banc = await analyser();
  const { cle, message } = await repondre(banc, 'C89', 0, '  badge ');
  assert.equal(message?.question, cle);
  assert.equal(message?.correction?.sorte, 'nom-de-calque');
  assert.deepEqual(message?.correction, {
    id: cle, sorte: 'nom-de-calque', cible: { layer: 'v1-frame', layers: ['v1-frame'] }, avant: 'Frame 12', apres: { nom: 'badge' },
    aRelire: { regle: 'Le designer a écrit ce nom pour ce layer.', avant: 'Frame 12' },
  });
  assert.equal(correctionsDeLAnalyse(banc.analyse)?.get(cle), message?.correction);
});

test('la réponse à C91 porte la propriété qui pilote les calques, pour que l’écriture relise chaque cible', async () => {
  const banc = await analyser();
  const { message } = await repondre(banc, 'C91', 0, 'icon');
  assert.deepEqual(message?.correction?.cible.layers, ['v1-icone', 'v2-icone']);
  assert.equal(message?.correction?.aRelire.reference, 'Show icon#9:0');
  assert.equal(message?.correction?.avant, 'Icon left');
});

test('une question sans candidat ni saisie rejette toujours la réponse', async () => {
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (message) => envoyes.push(message), surveillerLeDocument() {} };
  const sansSaisie: Constat = { id: 'C12:sans', code: 'C12', type: 'corriger', famille: 'variants', variants: [], layers: [], faits: {}, question: { id: 'C12:sans', candidats: [] } };
  const identite = commencerUneAnalyse('autre', [], contexte);
  retenirLesCorrections(identite, [sansSaisie], composantInvente());
  await traiterLesQuestions({ type: 'repondre', analyse: identite, question: 'C12:sans', reponse: 'badge' }, contexte);
  assert.equal((envoyes.at(-1) as Extract<PluginMessage, { type: 'question-repondue' }>).correction, null);
});

test('une question à saisie sans candidat accepte la réponse au lieu de la rejeter', async () => {
  const { message } = await repondre(await analyser(), 'C89', 1, 'carte');
  assert.equal(message?.correction?.apres.nom, 'carte');
});

test('un refus de saisie n’enregistre rien et dit sa raison', async () => {
  const banc = await analyser();
  for (const [saisie, raison] of [['a/b', 'barre-oblique'], ['   ', 'vide'], ['Frame 3', 'nom-par-defaut']] as const) {
    const { cle, message } = await repondre(banc, 'C89', 0, saisie);
    assert.equal(message?.correction, null, saisie);
    assert.equal(message?.refus, raison, saisie);
    assert.equal(correctionsDeLAnalyse(banc.analyse)?.has(cle), false, saisie);
  }
});

test('une cible absente du constat ou une analyse sans relevé ne donne aucune correction', async () => {
  const banc = await analyser();
  const { message } = await repondre(banc, 'C89', 7, 'badge');
  assert.equal(message?.correction, null);
  assert.equal(message?.refus, undefined);
});

test('Annuler la réponse retire la correction saisie', async () => {
  const banc = await analyser();
  const { cle } = await repondre(banc, 'C89', 0, 'badge');
  await traiterLesQuestions({ type: 'annuler-reponse', analyse: banc.analyse, question: cle }, banc.contexte);
  assert.equal(correctionsDeLAnalyse(banc.analyse)?.has(cle), false);
  assert.equal((banc.envoyes.at(-1) as Extract<PluginMessage, { type: 'question-repondue' }>).correction, null);
});

// P46, 5.3 : C30, C31, C35 et C83 partent aussi en structure libre.

function moteurAvec(points: readonly PointACorriger[], noeuds: Record<number, string[]> = {}): ResultatInterne {
  const phrases = points.map(phraseDe);
  return {
    ...moteurVide, warnings: phrases, parties: new Map(points.map((point, rang) => [phrases[rang], point])),
    localisations: new Map(Object.entries(noeuds).map(([rang, ids]) => [phrases[Number(rang)], ids])),
  } as unknown as ResultatInterne;
}
const point = (famille: PointACorriger['famille'], titre: string): PointACorriger => ({ famille, titre, impact: 'Impact.', action: 'Action.' });
const codesDe = (constats: readonly Constat[]): string[] => constats.map(({ code }) => code);
const axe = (nom: string, valeurs: string[]): ReleveDeComposant['proprietes'][number] => ({ nom, type: 'VARIANT', valeurs, defaut: valeurs[0] });

test('C30 : en structure libre, un fait de l’Exporter sur un champ que C25 ne juge pas donne C30, sans correction ni blocage', async () => {
  const moteur = moteurAvec([point('variables', 'Layer « Bordure » : son stroke n’est relié à aucune variable.')], { 0: ['v1-frame'] });
  const { constats } = await analyser({ architecture: 'absente', moteur });
  const c30 = constats.filter(({ code }) => code === 'C30');
  assert.equal(c30.length, 1);
  assert.notEqual(c30[0].type, 'bloquant');
  assert.equal(c30[0].correction, undefined);
  assert.equal(c30[0].corrections, undefined);
  assert.equal(c30[0].question, undefined);
});

test('C30 : le champ que C25 juge déjà ne donne pas de second constat, en structure libre', async () => {
  const releve = composantInvente() as unknown as { variants: { layers: LayerLu[] }[] };
  const fond = releve.variants[0].layers.find(({ id }) => id === 'v1-frame')!;
  fond.peintures = [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 0.1, g: 0.2, b: 0.3, a: 1 } }];
  const moteur = moteurAvec([point('variables', 'Layer « Frame 12 » : son fill n’est relié à aucune variable.')], { 0: ['v1-frame'] });
  const { constats } = await analyser({ architecture: 'absente', releve: releve as unknown as ReleveDeComposant, moteur });
  assert.ok(constats.some(({ code, layers }) => code === 'C25' && layers.includes('v1-frame')), 'témoin : C25 juge ce fill');
  assert.deepEqual(constats.filter(({ code }) => code === 'C30'), []);
});

test('C35 : en structure libre, le point du moteur sur un calque masqué donne C35 ; un calque masqué sans point n’en donne pas', async () => {
  const moteur = moteurAvec([point('disposition', 'Layer « Icône » : il est masqué, et aucune propriété ne pilote sa visibilité.')], { 0: ['v1-icone'] });
  assert.deepEqual(codesDe((await analyser({ architecture: 'absente', moteur })).constats.filter(({ code }) => code === 'C35')), ['C35']);
  const releve = composantInvente() as unknown as { variants: { layers: LayerLu[] }[] };
  releve.variants[0].layers.find(({ id }) => id === 'v1-frame')!.visible = false;
  assert.deepEqual((await analyser({ architecture: 'absente', releve: releve as unknown as ReleveDeComposant })).constats.filter(({ code }) => code === 'C35'), []);
});

test('C31 : en structure libre, une matrice à deux propriétés de deux options et trois variants donne C31 sur la combinaison absente', async () => {
  const releve = composantInvente() as unknown as ReleveDeComposant & { variants: { id: string; nom: string; valeurs: Record<string, string>; layers: LayerLu[] }[] };
  releve.proprietes = [axe('Ton', ['Clair', 'Sombre']), axe('Taille', ['Petite', 'Grande'])];
  const [v1, v2] = releve.variants;
  const v3 = { ...v1, id: 'v3', nom: 'Ton=Sombre, Taille=Petite', valeurs: { Ton: 'Sombre', Taille: 'Petite' } };
  Object.assign(v1, { valeurs: { Ton: 'Clair', Taille: 'Petite' } }); Object.assign(v2, { valeurs: { Ton: 'Clair', Taille: 'Grande' } });
  releve.variants.push(v3);
  const { constats } = await analyser({ architecture: 'absente', releve });
  const c31 = constats.filter(({ code }) => code === 'C31');
  assert.deepEqual(c31.map(({ id }) => id), ['C31:Ton=Sombre,Taille=Grande']);
  assert.equal(c31[0].correction, undefined);
});

test('C83 : en structure libre, un axe de la pièce que l’hôte n’expose pas donne C83, une question sans réponse cochée', async () => {
  const releve = composantInvente() as unknown as ReleveDeComposant & { variants: { layers: LayerLu[] }[] };
  releve.proprietes = [axe('Taille', ['sm', 'lg'])];
  (releve as { wrappers?: unknown }).wrappers = [{
    id: 'jeu-piece', cle: 'cle-piece', nom: '.anneau', expose: false, variants: [{ id: 'w1', nom: 'w1', valeurs: {}, liaisons: [] }],
    proprietes: [axe('Teinte', ['A', 'B'])],
  }];
  releve.variants[0].layers.push(layer('v1-anneau', 'v1-racine', 'anneau', 'INSTANCE', { instanceDe: { cle: 'cle-piece', nom: '.anneau', distante: false, pilotee: null } }));
  const { constat } = await analyser({ architecture: 'absente', releve });
  const c83 = constat('C83');
  assert.equal(c83.faits.proprietes, 'Teinte');
  assert.equal(c83.correction, undefined);
  assert.equal(c83.corrections, undefined);
});

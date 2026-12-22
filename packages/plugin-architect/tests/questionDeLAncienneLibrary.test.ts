/** C86 : la question à un candidat du groupe devient, à la réponse du designer, une correction de liaison sur l'ancienne variable. */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { controlerLaStructure, type CatalogueDeReference, type Constat, type ReleveDeComposant } from '@ucm-kit/core/controles';

import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, correctionsDeLAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { traiter } from '../src/sandbox/questions';
import { TEXTES } from '../src/ui/textes';
import { carteDeQuestion } from '../src/ui/questions/modele';
import { regrouperLesCartes } from '../src/ui/questions/modele';
import { monterLesQuestions } from '../src/ui/questions';
import { traiterAvec as appliquerAvec } from '../src/sandbox/corrections';
import { ecrireLeLot, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { atelierDEcriture } from './figmaDeTest';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

const ROUGE = { r: 1, g: 0, b: 0, a: 1 };
const ancienne = { id: 'VariableID:old/1:1', cle: 'old', nom: 'Boite/Info/Colors/Text-color-Tag', collection: 'Components', distante: true, collectionCle: 'ancienne' };
const releve = {
  version: 1, jeu: { cle: 'Boite', id: 'jeu', nom: 'Boite' }, proprietes: [], espaceDeCouleur: 'srgb',
  lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] },
  variants: [{
    id: 'v1', nom: 'Size=0', valeurs: { Size: '0' }, modesEffectifs: {},
    layers: [{
      id: 'L1', nom: 'fond', type: 'RECTANGLE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 1, hauteur: 1 },
      peintures: [{ champ: 'fills', indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: ROUGE }],
      liaisons: [{ champ: 'fills', indice: 0, porteur: 'L1', variable: ancienne }], valeursEnDur: [],
    }],
  }],
} as unknown as ReleveDeComposant;
const catalogue: CatalogueDeReference = {
  version: 1, library: null,
  collections: [{ cle: 'active', nom: 'Components', role: null, modes: [{ id: 'm', nom: 'Default' }], etat: 'lue' }],
  variables: [{ cle: 'repli', nom: 'Boite/Info/Color/text-tag', collection: 'active', type: 'COLOR', etat: 'presente', valeurs: { m: { valeur: ROUGE } } }],
  librariesActives: {
    collections: [{ cle: 'active', nom: 'Components', library: 'Library Neuve', lue: true }],
    variables: [{ cle: 'repli', nom: 'Boite/Info/Color/text-tag', type: 'COLOR', collection: 'active' }],
  },
};

beforeEach(() => reinitialiserLAnalyse());

function constatC86(): Constat {
  const constat = controlerLaStructure(releve, catalogue).find(({ code }) => code === 'C86');
  assert.ok(constat);
  return constat;
}

test('C86 pose une question à un candidat : le titre nomme le layer, la ligne dit l’ancienne variable et pourquoi ce candidat', () => {
  const constat = constatC86();
  assert.equal(constat.correction, undefined);
  assert.deepEqual(constat.question?.candidats, [{ cle: 'repli', nom: 'Boite/Info/Color/text-tag' }]);
  const carte = carteDeQuestion(constat, { composant: 'Boite', layers: new Map([['L1', 'fond']]), variants: [{ id: 'v1', nom: 'Size=0' }] } as never);
  assert.equal(carte?.titreEnTexte, 'Lier le layer fond à Info/Color/text-tag ?');
  assert.equal(carte?.meta, `Le layer fond est lié à \`Info/Colors/Text-color-Tag\`. ${TEXTES.questionsDuComposant.seuleDuGroupe}`);
  assert.doesNotMatch(carte?.meta ?? '', /Cochez/);
});

test('répondre à la question C86 retient une correction de liaison qui remplace l’ancienne variable', async () => {
  const constat = constatC86();
  const envoyes: PluginMessage[] = [];
  const contexte: Contexte = { figma: {} as PluginAPI, envoyer: (m) => envoyes.push(m), surveillerLeDocument() {} };
  const analyse = commencerUneAnalyse('Boite', ['jeu'], contexte);
  retenirLesCorrections(analyse, [constat], releve);
  await traiter({ type: 'repondre', analyse, question: constat.question!.id, reponse: 'repli' }, contexte);
  const correction = correctionsDeLAnalyse(analyse)?.get(constat.question!.id);
  assert.equal(correction?.sorte, 'liaison');
  assert.equal(correction?.avant, ancienne.nom);
  assert.deepEqual(correction?.apres, { cle: 'repli', nom: 'Boite/Info/Color/text-tag' });
  assert.deepEqual(correction?.cible, { layer: 'L1', champ: 'fills', indice: 0, variable: 'old' });
});

for (const distante of [false, true]) test(`le bouton Lier de C86 écrit le candidat ${distante ? 'importé par clé' : 'local'} après une réponse annulée`, async () => {
  poserLeDom();
  const cible = { id: 'id-repli', key: 'repli', name: 'Boite/Info/Color/text-tag' };
  const a = atelierDEcriture({ locales: distante ? [] : [cible], importables: distante ? [cible] : [], lisibles: [{ id: ancienne.id, key: ancienne.cle, name: ancienne.nom }] });
  const jeu = a.jeuDeVariants('jeu', ['Size=0']);
  const layer = a.layer('L1', 'RECTANGLE', { name: 'fond', fills: [{ type: 'SOLID', color: ROUGE, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: ancienne.id } } }] }, (jeu.children as Record<string, unknown>[])[0]);
  const constat = constatC86();
  const envoyes: PluginMessage[] = [];
  const contexte = { figma: a.api, envoyer: (m: PluginMessage) => envoyes.push(m), surveillerLeDocument() {} } as unknown as Contexte;
  const analyse = commencerUneAnalyse('Boite', ['jeu'], contexte);
  retenirLesCorrections(analyse, [constat], releve);
  const carte = carteDeQuestion(constat, { composant: 'Boite', layers: new Map([['L1', 'fond']]), variants: releve.variants })!;
  const demandes: { question: string; reponse: string }[] = [];
  const questions = monterLesQuestions({ repondre: (question, reponse) => demandes.push({ question, reponse }), annuler() {}, selectionner() {}, ignorer() {}, nePlusProposer() {}, reponse: () => document.createElement('div'), redessiner() {} });
  questions.poser({ identite: analyse, statut: 'complete', perimee: false, repondues: {}, variants: releve.variants, ecriture: null } as never);
  const [element] = questions.cartes(regrouperLesCartes([carte], {})).map(comme);
  assert.equal(element.querySelectorAll('input').length, 1);
  assert.equal(element.querySelectorAll('input')[0].checked, true);
  assert.doesNotMatch(element.textContent, /`/);
  assert.ok(element.querySelectorAll('[aria-label]').every((e) => !e.getAttribute('aria-label')?.includes('`')));
  comme(element.querySelectorAll('button').find((b) => b.textContent === 'Lier')).clic();
  assert.deepEqual(demandes, [{ question: constat.question!.id, reponse: 'repli' }]);
  const repondre = () => traiter({ type: 'repondre', analyse, ...demandes[0] }, contexte);
  await repondre();
  await traiter({ type: 'annuler-reponse', analyse, question: constat.question!.id }, contexte);
  assert.equal(correctionsDeLAnalyse(analyse)?.has(constat.question!.id), false);
  assert.deepEqual(a.journal, []);
  await repondre();
  const appliquer = appliquerAvec({ lot: (corrections) => ecrireLeLot(corrections, {}, a.api as unknown as ApiDeLiaisons), selectionner: async () => {} });
  await appliquer({ type: 'appliquer-corrections', analyse, ids: [constat.question!.id] }, contexte);
  const resultat = envoyes.filter((m) => m.type === 'corrections-appliquees').at(-1);
  assert.ok(resultat?.type === 'corrections-appliquees');
  assert.equal(resultat.ecrites, 1);
  assert.deepEqual(resultat.sautees, []);
  assert.deepEqual((layer.fills as { boundVariables: unknown }[])[0].boundVariables, { color: { type: 'VARIABLE_ALIAS', id: cible.id } });
  assert.equal(a.journal.filter((ligne) => ligne === 'import:repli').length, distante ? 1 : 0);
  assert.equal(a.journal.filter((ligne) => ligne === 'commitUndo').length, 1);
});

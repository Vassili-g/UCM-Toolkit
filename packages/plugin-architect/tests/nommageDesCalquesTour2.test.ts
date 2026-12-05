/**
 * Tour 2 de P37 (zone Architect, C89 à C91) : A-T2-1 (la référence d'une cible survit au retrait d'une cible @icons), A-T2-2 (les règles
 * @icons d'une pièce protègent ses calques dans l'analyse de son hôte), A-T2-4 (le nom de l'hôte n'est pas l'identifiant d'une pièce)
 * et N-T2-3 (une réponse sur un relevé borné n'écrit rien). Les parcours vont du contrôle du kit jusqu'à `ecrireLesNomsDeCalques`.
 * Composants inventés ; le document de A-T2-2 vient du générateur du socle.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import { controlerLeNommageDesCalques } from '@ucm-kit/core/controles';

import { ecrireLesNomsDeCalques } from '../src/ecriture/noms-de-calques';
import { lireLesRegles } from '../src/regles';
import { cleDeCible } from '../src/messages/questions';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import { traiter as repondre } from '../src/sandbox/questions';
import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { ajouterUneRegleIcone, dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { analyserDocument } from './generateur/analyserDocument';

const layer = (id: string, parent: string | null, nom: string, reference?: string) => ({
  id, parent, nom, type: 'FRAME', visible: true, opacite: 1, autoLayout: true,
  dimensions: { x: 0, y: 0, largeur: 100, hauteur: 40 }, peintures: [], liaisons: [], valeursEnDur: [],
  ...(reference ? { references: { visible: reference } } : {}),
});

const lecture = { layersLus: 6, layersNonLus: 0, variantsNonLus: [] as string[], manquees: [] };
const sandbox = () => {
  const messages: any[] = [];
  const contexte: any = { envoyer: (m: any) => messages.push(m), figma: {}, surveillerLeDocument() {} };
  return { messages, contexte };
};
const noeudsDe = (variants: any[]) => new Map(variants.flatMap((v) => v.layers.map((l: any) => [l.id, {
  id: l.id, name: l.nom, type: l.type, componentPropertyReferences: l.references,
}])));

beforeEach(() => reinitialiserLAnalyse());

test('A-T2-1 : la réponse pour la cible qui suit une cible @icons s’écrit sur ses deux calques', async () => {
  const variant = (id: string, suffixe: string) => ({
    id, nom: `Size=${id}`, valeurs: { Size: id }, modesEffectifs: {}, layers: [
      layer(`${id}-r`, null, 'Root'),
      layer(`${id}-icone`, `${id}-r`, `Glyphe ${suffixe}`, 'Icone#1:0'),
      layer(`${id}-fond`, `${id}-r`, `Fond ${suffixe}`, 'Fond#2:0'),
    ],
  });
  const releve: any = { version: 1, jeu: { id: 'jeu', cle: 'k', nom: 'Pastille' }, proprietes: [], variants: [variant('a', 'gauche'), variant('b', 'droite')], espaceDeCouleur: 'srgb', lecture };
  const constats = controlerLeNommageDesCalques(releve, { nomsDesIcones: ['Glyphe gauche'] });
  const c91 = constats.find((c) => c.code === 'C91')!;
  assert.deepEqual(c91.question!.saisie!.cibles[0].layers, ['a-fond', 'b-fond']);
  const { messages, contexte } = sandbox();
  const identite = commencerUneAnalyse('k', [], contexte);
  retenirLesCorrections(identite, constats, releve);
  await repondre({ type: 'repondre', analyse: identite, question: cleDeCible(c91.id, 0), reponse: 'Surface' }, contexte);
  const correction = messages.find((m) => m.type === 'question-repondue')?.correction;
  assert.ok(correction);
  assert.equal(correction.aRelire.reference, 'Fond#2:0');
  const noeuds = noeudsDe(releve.variants);
  const bilan = await ecrireLesNomsDeCalques([correction], { getNodeByIdAsync: async (id) => noeuds.get(id) as any });
  assert.deepEqual(bilan.ecrites, [correction.id]);
  assert.deepEqual(bilan.sautees, []);
});

test('A-T2-4 : la réponse pour l’hôte nommé comme une pièce renomme le calque de l’hôte', async () => {
  const releve: any = { version: 1, jeu: { id: '1:1', cle: 'hote', nom: '12:34' }, proprietes: [],
    variants: [{ id: '2:1', nom: 'Default', valeurs: {}, modesEffectifs: {}, layers: [layer('2:1', null, 'Root'), layer('2:2', '2:1', 'Frame 12')] }],
    wrappers: [{ id: '12:34', cle: 'piece', nom: '.Cellule', proprietes: [], variants: [
      { id: '12:35', nom: 'Default', valeurs: {}, liaisons: [], layers: [layer('12:35', null, 'Root'), layer('12:36', '12:35', 'Frame 7')] },
    ] }], espaceDeCouleur: 'srgb', lecture };
  const constats = controlerLeNommageDesCalques(releve);
  assert.equal(new Set(constats.map((c) => c.id)).size, 2);
  const { messages, contexte } = sandbox();
  const identite = commencerUneAnalyse('hote', [], contexte);
  retenirLesCorrections(identite, constats, releve);
  const deLHote = constats.find((c) => c.faits.proprietaire === '12:34')!;
  await repondre({ type: 'repondre', analyse: identite, question: cleDeCible(deLHote.id, 0), reponse: 'Surface' }, contexte);
  const correction = messages.find((m) => m.type === 'question-repondue').correction;
  assert.deepEqual(correction.cible.layers, ['2:2']);
  const noeuds = noeudsDe([...releve.variants, ...releve.wrappers.flatMap((p: any) => p.variants)]);
  await ecrireLesNomsDeCalques([correction], { getNodeByIdAsync: async (id) => noeuds.get(id) as any });
  assert.equal((noeuds.get('2:2') as any).name, 'Surface');
  assert.equal((noeuds.get('12:36') as any).name, 'Frame 7');
});

test('A-T2-2 : la règle @icons d’une pièce protège son calque, et le contrat de l’hôte garde l’icône', async () => {
  const doc = dessinerLaboratoire('imbrique');
  for (const n of doc.noeuds) if (n.id === 'cadre-0' || n.id.endsWith(';cadre-0')) n.name = 'Image';
  ajouterUneRegleIcone(doc, '.Cellule', 'Image');
  const double = doubleDuDocument(doc);
  const avant = (globalThis as any).figma;
  (globalThis as any).figma = double.figma;
  try {
    const piece = await double.figma.getNodeByIdAsync('cellule');
    const lues = await lireLesRegles(piece as any, { props: {}, stateModel: undefined, imbriques: { auParent: [] } } as any);
    assert.deepEqual(lues.iconesCitees, ['Image']);
  } finally { (globalThis as any).figma = avant; }
  const publiees = (x: any): any[] => (!x || typeof x !== 'object' ? [] : [...(x.figmaName === 'Image' ? [x] : []), ...Object.values(x).flatMap(publiees)]);
  const contrat = await analyserLeDessin(doc);
  assert.ok(publiees((contrat as any).contrat).length > 0, 'témoin : le contrat publie l’icône Image');
  const messages: any[] = [];
  const resultat = await analyserDocument(doc, { messages });
  const c89 = resultat.constats.find((c: any) => c.code === 'C89' && c.layers.includes('cadre-0'))!;
  assert.ok(c89, 'le constat nomme toujours le calque');
  assert.equal(c89.faits.reglesIcones, 'Image');
  const cibles = c89.question?.saisie?.cibles ?? [];
  assert.ok(!cibles.some((cible: any) => cible.layers.includes('cadre-0')), 'le calque cité ne reçoit pas de saisie');
  assert.ok(!(c89.corrections ?? []).some((c: any) => c.cible.layers.includes('cadre-0')), 'ni de correction');
});

test('N-T2-3 : une analyse bornée ne porte aucune saisie de nom, et la réponse rend null', async () => {
  const variant = (id: string) => ({ id, nom: `Size=${id}`, valeurs: { Size: id }, modesEffectifs: {}, layers: [layer(`${id}-r`, null, 'Root'), layer(`${id}-f`, `${id}-r`, 'Frame 12')] });
  const complet: any = { version: 1, jeu: { id: 'jeu', cle: 'k', nom: 'Pastille' }, proprietes: [], variants: [variant('a'), variant('b')], espaceDeCouleur: 'srgb', lecture };
  const borne = { ...complet, lecture: { ...lecture, layersNonLus: 2, variantsNonLus: ['c'] } };
  const constats = controlerLeNommageDesCalques(borne);
  assert.equal(constats[0].question, undefined);
  // Un constat complet fabriqué, relu sur un relevé borné : la réponse ne s'écrit pas.
  const avecSaisie = controlerLeNommageDesCalques(complet)[0];
  assert.ok(avecSaisie.question?.saisie);
  const { messages, contexte } = sandbox();
  const identite = commencerUneAnalyse('k', [], contexte);
  retenirLesCorrections(identite, [avecSaisie], borne);
  await repondre({ type: 'repondre', analyse: identite, question: cleDeCible(avecSaisie.id, 0), reponse: 'Surface' }, contexte);
  assert.equal(messages.find((m) => m.type === 'question-repondue').correction, null);
});

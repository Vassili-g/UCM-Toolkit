/**
 * P41, lot 3.2 : une pièce interne analysée seule se juge dans le contexte de son hôte. Les dessins sont ceux des laboratoires du socle
 * (hôte `Lanternon`, pièce `.Cellule`, hôte `Girouette`), analysés par Architect avec une recherche d'hôtes qui lit le document décrit.
 *
 * Le jugement est celui de l'hôte (`jugerLesCouleursDesPieces`) : la pièce seule en rend les mêmes verdicts, sans le recopier.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import type { Constat, CouleurDePieceJugee, ReleveDeComposant } from '@ucm-kit/core/controles';

import { sansLesCouleursJugeesParLHote } from '../src/couleursDesPieces';
import type { HotesDeLAnalyse } from '../src/messages/analyse';
import type { HotesDeLaPiece } from '../src/sandbox/hotesDeLaPiece';
import { analyserDocument } from './generateur/analyserDocument';

type ConstatDeTest = { code: string; id: string; type: string; layers: string[]; faits: Record<string, string | number> };
type MessageDeTest = { type: string; constats?: ConstatDeTest[]; hotes?: HotesDeLAnalyse };

/** Les variables du laboratoire portent le nom `Laboratoire`, l'hôte s'appelle `Lanternon` : les tokens de l'hôte prennent son nom. */
function tokensDeLHote(doc: DocumentGenere): DocumentGenere {
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  return doc;
}

/** Le dessin, analysé depuis la pièce `id` seule. */
const dessinDeLaPiece = (dessin: DessinLaboratoire, id: string): DocumentGenere => {
  const doc = tokensDeLHote(dessinerLaboratoire(dessin));
  doc.selection = [id];
  return doc;
};

const codes = (constats: readonly ConstatDeTest[], ...voulus: string[]): ConstatDeTest[] => constats.filter(({ code }) => voulus.includes(code));
const finale = (messages: MessageDeTest[]): MessageDeTest => messages.find(({ type }) => type === 'analyse') as MessageDeTest;
/** Les constats de couleur qu'une pièce sans hôte ne reçoit pas : C49 et C50 mesurés, C66 de couleur, C87, C88 et C92. */
const constatsDeCouleur = (constats: readonly ConstatDeTest[]): ConstatDeTest[] =>
  constats.filter(({ code, faits }) => ['C49', 'C50', 'C87', 'C88', 'C92'].includes(code) || (code === 'C66' && String(faits.motif).startsWith('couleur')));

test('P41 3.2 (1) : les verdicts de la pièce sont les mêmes depuis l’hôte et depuis la pièce seule', async () => {
  const depuisLHote = await analyserDocument(tokensDeLHote(dessinerLaboratoire('apercu-sans-instance')), { hotes: true });
  const seule: MessageDeTest[] = [];
  const depuisLaPiece = await analyserDocument(dessinDeLaPiece('apercu-sans-instance', 'cellule'), { hotes: true, messages: seule });
  // La pièce porte le layer dans l'analyse de l'hôte, pas dans la pièce seule : la mention du layer est la seule différence voulue.
  const sansMention = (constats: readonly ConstatDeTest[]): ConstatDeTest[] => constats.map(({ faits: { mentionDuLayer: _mention, ...faits }, ...reste }) => ({ ...reste, faits }));
  const attendu = codes(depuisLHote.constats, 'C87');
  assert.equal(attendu.length, 1);
  assert.equal(depuisLaPiece.statut, 'complete');
  assert.deepEqual(sansMention(codes(depuisLaPiece.constats, 'C87')), sansMention(attendu));
  assert.deepEqual(finale(seule).hotes, { statut: 'unique', hote: { id: 'jeu', nom: 'Lanternon' }, choix: [{ id: 'jeu', nom: 'Lanternon' }], instancesMasqueesIgnorees: false });
});

test('P41 3.2 (2) : deux hôtes aux tokens différents rendent deux verdicts, et le choix se garde d’une analyse à l’autre', async () => {
  const sansChoix: MessageDeTest[] = [];
  const premiere = await analyserDocument(dessinDeLaPiece('partage', 'cellule-0'), { hotes: true, messages: sansChoix });
  assert.deepEqual(constatsDeCouleur(premiere.constats), [], 'sans choix, aucune couleur ne se juge');
  const { hotes } = finale(sansChoix);
  assert.equal(hotes?.statut, 'plusieurs');
  assert.equal(hotes?.hote, undefined);
  assert.deepEqual(hotes?.choix?.map(({ nom }) => nom).sort(), ['Girouette', 'Lanternon']);

  const lanternon = await analyserDocument(dessinDeLaPiece('partage', 'cellule-0'), { hotes: true, hote: 'jeu' });
  assert.deepEqual(codes(lanternon.constats, 'C87'), [], 'le fond est un token de Lanternon');
  const chez: MessageDeTest[] = [];
  const girouette = await analyserDocument(dessinDeLaPiece('partage', 'cellule-0'), { hotes: true, hote: 'autre-hote', messages: chez });
  const [c87] = codes(girouette.constats, 'C87');
  assert.equal(codes(girouette.constats, 'C87').length, 1, 'le même fond n’est pas un token de Girouette et aucune occurrence ne le remplace');
  assert.equal(c87.faits.hote, 'Girouette');
  assert.deepEqual(finale(chez).hotes?.statut, 'choisi');
  assert.equal(finale(chez).hotes?.hote?.nom, 'Girouette');

  // L'analyse suivante, sans nouveau choix, garde l'hôte choisi tant qu'il pose la pièce.
  const encore: MessageDeTest[] = [];
  await analyserDocument(dessinDeLaPiece('partage', 'cellule-0'), { hotes: true, garderLaSession: true, messages: encore });
  assert.equal(finale(encore).hotes?.statut, 'choisi');
  assert.equal(finale(encore).hotes?.hote?.nom, 'Girouette');
});

test('P41 3.2 (3) : les gris d’aperçu repeints ne rendent ni C49, ni C66, ni C87', async () => {
  const messages: MessageDeTest[] = [];
  const resultat = await analyserDocument(dessinDeLaPiece('apercus-remplaces', 'cellule'), { hotes: true, messages });
  assert.equal(resultat.statut, 'complete');
  assert.equal(finale(messages).hotes?.statut, 'unique');
  assert.deepEqual(constatsDeCouleur(resultat.constats), []);
});

test('P41 3.2 (3) : seul un verdict d’aperçu retire le C66 de couleur d’un calque ; les autres le gardent', async () => {
  // `icone-droite` est repeinte dans le maître de la pièce avec un token de l’hôte : son verdict est réel, et l’hôte affiche cette liaison,
  // que C66 juge comme sur l’hôte (E-1). `icone-gauche` n’est repeinte par aucune occurrence : aucun verdict d’aperçu non plus.
  const sansHote = await analyserDocument(dessinDeLaPiece('icones-bouton', 'cellule-0'));
  assert.deepEqual(codes(sansHote.constats, 'C66').filter(({ faits }) => String(faits.motif).startsWith('couleur')), [], 'sans hôte, aucun C66 de couleur');
  const avecHote = await analyserDocument(dessinDeLaPiece('icones-bouton', 'cellule-0'), { hotes: true });
  const couleurs = codes(avecHote.constats, 'C66').filter(({ faits }) => String(faits.motif).startsWith('couleur'));
  assert.deepEqual(couleurs.map(({ layers }) => layers), [['icone-gauche'], ['icone-droite']]);
  // Aucune mesure ni C87 : l'hôte est lu, et sa chaîne de fonds transparente laisse le moteur au fond de repli qu'il applique à tout composant (lot 3.4).
  assert.deepEqual(codes(avecHote.constats, 'C49', 'C50', 'C87'), []);
});

const constatDeCouleur = (calque: string, motif = 'couleur-sans-variable'): Constat => ({
  id: `C66:${calque}:${motif}`, code: 'C66', type: 'verifier', famille: 'typographie', variants: ['Default'], layers: [calque], faits: { calque, motif },
});
/** Un calque dont chaque peinture visible est une peinture libre : C66 `couleur-sans-variable` la juge à son champ et à son indice. */
const calqueDeTest = (id: string, indices: readonly number[] = [0]) => ({
  id, peintures: indices.map((indice) => ({ champ: 'fills', indice, type: 'SOLID', visible: true, opacite: 1 })), liaisons: [],
});
const releveDeTest = { variants: [{ id: 'maitre-1', nom: 'Default', layers: ['apercu', 'reel', 'anomalie', 'imbrique', 'inconnu', 'deux'].map((id) => calqueDeTest(id, id === 'deux' ? [0, 1] : [0])) }] } as unknown as Pick<ReleveDeComposant, 'variants'>;
const jugee = (noeud: string, verdict: CouleurDePieceJugee['verdict'], indice = 0): CouleurDePieceJugee => ({ variant: 'maitre-1', noeuds: [noeud], champ: 'fills', token: 'components.lanternon.depart', verdict, enDur: true, indice });

test('P41 3.2 (3) : seul un verdict d’aperçu remplace C66 de couleur ; ni un verdict réel ou en anomalie, ni un autre motif, ni un calque non cité', () => {
  const constats = [constatDeCouleur('apercu'), constatDeCouleur('reel'), constatDeCouleur('anomalie'), constatDeCouleur('imbrique'), constatDeCouleur('inconnu'), constatDeCouleur('apercu', 'autre-composant')]
    .map((constat) => (constat.faits.motif === 'autre-composant' ? { ...constat, id: 'C66:apercu:autre' } : constat));
  const couleurs = [jugee('apercu', 'apercu'), jugee('reel', 'reelle'), jugee('anomalie', 'anomalie'), jugee('Iimbrique;trace', 'apercu')];
  const gardes = sansLesCouleursJugeesParLHote(constats, couleurs, releveDeTest).map(({ id }) => id);
  // Le verdict d'un tracé sous le calque `imbrique` ne dit rien de la peinture du calque lui-même : C66 la juge à sa propre adresse.
  assert.deepEqual(gardes, ['C66:reel:couleur-sans-variable', 'C66:anomalie:couleur-sans-variable', 'C66:imbrique:couleur-sans-variable', 'C66:inconnu:couleur-sans-variable', 'C66:apercu:autre']);
  assert.equal(sansLesCouleursJugeesParLHote(constats, [], releveDeTest).length, constats.length, 'sans verdict, rien ne se retire');
  const melange = [jugee('deux', 'apercu', 0), jugee('deux', 'reelle', 1)];
  assert.equal(sansLesCouleursJugeesParLHote([constatDeCouleur('deux')], melange, releveDeTest).length, 1, 'un calque dont une peinture n’est pas un aperçu garde C66');
  assert.equal(sansLesCouleursJugeesParLHote([constatDeCouleur('deux')], [jugee('deux', 'apercu', 0), jugee('deux', 'apercu', 1)], releveDeTest).length, 0, 'chaque peinture d’aperçu : C66 se retire');
});

test('P41 3.2 (4) : une couleur liée à un token de l’hôte ne rend pas de C87 sur la pièce', async () => {
  const resultat = await analyserDocument(dessinDeLaPiece('liaison', 'cellule'), { hotes: true });
  assert.equal(resultat.statut, 'complete');
  assert.deepEqual(codes(resultat.constats, 'C87'), []);
});

test('P41 3.2 (5) : ni l’analyse provisoire ni la finale ne montrent les faux constats, avec ou sans hôte', async () => {
  const sansPose = dessinDeLaPiece('icones-bouton', 'cellule-0');
  for (const noeud of sansPose.noeuds) if (noeud.main === 'cellule-0') noeud.main = 'maitre-absent';
  const cas: Array<[string, DocumentGenere, HotesDeLAnalyse['statut']]> = [
    ['hôte unique', dessinDeLaPiece('apercus-remplaces', 'cellule'), 'unique'],
    ['aucun hôte', sansPose, 'aucun'],
  ];
  for (const [nom, doc, statut] of cas) {
    const messages: MessageDeTest[] = [];
    await analyserDocument(doc, { hotes: true, messages });
    const analyses = messages.filter(({ type }) => type === 'analyse' || type === 'analyse-provisoire');
    assert.ok(analyses.length >= 2, `${nom} : un provisoire et un résultat`);
    for (const message of analyses) {
      assert.deepEqual(constatsDeCouleur(message.constats ?? []).map(({ code }) => code), [], `${nom}, ${message.type}`);
      assert.equal(codes(message.constats ?? [], 'C85').length, 1, `${nom}, ${message.type} : C85 reste`);
    }
    assert.equal(finale(messages).hotes?.statut, statut, nom);
  }
});

test('P41 3.2 (5) : le provisoire d’une pièce à hôte attend les verdicts avant ses C66 de couleur', async () => {
  const messages: MessageDeTest[] = [];
  await analyserDocument(dessinDeLaPiece('icones-bouton', 'cellule-0'), { hotes: true, messages });
  const provisoire = messages.find(({ type }) => type === 'analyse-provisoire') as MessageDeTest;
  assert.deepEqual(codes(provisoire.constats ?? [], 'C66').filter(({ faits }) => String(faits.motif).startsWith('couleur')), []);
  assert.equal(provisoire.hotes?.statut, 'unique');
  assert.equal(codes(finale(messages).constats ?? [], 'C66').filter(({ faits }) => String(faits.motif).startsWith('couleur')).length, 2);
});

test('P41 3.2 : une recherche interrompue ne rend jamais « aucun hôte », et les gardes du lot 2 s’appliquent', async () => {
  const interrompue = async (): Promise<HotesDeLaPiece> => ({ statut: 'incomplet', hotes: [], raison: 'borne', cycle: false, instancesMasqueesIgnorees: true, instancesLues: 1000, lues: { noeuds: [], pages: [] } });
  const messages: MessageDeTest[] = [];
  const resultat = await analyserDocument(dessinDeLaPiece('apercu-sans-instance', 'cellule'), { lecteurDHotes: interrompue, messages });
  assert.deepEqual(constatsDeCouleur(resultat.constats), []);
  assert.deepEqual(finale(messages).hotes, { statut: 'incomplet', raison: 'borne', instancesMasqueesIgnorees: true });
});

test('P41 3.2 : une recherche d’hôtes qui lève rend « incomplet », jamais « aucun »', async () => {
  const messages: MessageDeTest[] = [];
  const refusee = async (): Promise<HotesDeLaPiece> => { throw new Error('lecture refusée'); };
  const resultat = await analyserDocument(dessinDeLaPiece('apercu-sans-instance', 'cellule'), { lecteurDHotes: refusee, messages });
  assert.equal(resultat.statut, 'complete');
  assert.deepEqual(constatsDeCouleur(resultat.constats), []);
  assert.deepEqual(finale(messages).hotes, { statut: 'incomplet', raison: 'lecture', instancesMasqueesIgnorees: false });
});

test('P41 3.2 : un composant qui n’est pas une pièce n’a ni recherche d’hôtes ni champ `hotes`', async () => {
  const messages: MessageDeTest[] = [];
  let recherches = 0;
  const lecteurDHotes = async (): Promise<HotesDeLaPiece> => { recherches++; throw new Error('jamais lu'); };
  await analyserDocument(tokensDeLHote(dessinerLaboratoire('apercu-sans-instance')), { lecteurDHotes, messages });
  assert.equal(recherches, 0);
  assert.equal(finale(messages).hotes, undefined);
});

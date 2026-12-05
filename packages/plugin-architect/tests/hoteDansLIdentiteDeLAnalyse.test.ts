/**
 * P41, lot 3.3 : l'hôte choisi entre dans l'identité de l'analyse d'une pièce interne. Un changement d'hôte, un repeint modifié dans
 * l'hôte ou un hôte ajouté ne se rendent jamais avec le verdict du contexte précédent.
 *
 * Deux niveaux. Une demande Analyser relance toujours la recherche d'hôtes et compare les entrées de la session : le choix d'un autre
 * hôte, un repeint changé et un hôte ajouté se voient aux sorties de la demande. Sans demande, l'analyse affichée se périme et son entrée
 * de session s'invalide quand le journal touche ce que la recherche a lu : l'hôte, les pièces intermédiaires, leurs occurrences et leurs
 * pages.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- les doubles de Figma dépassent les types du plugin */
import assert from 'node:assert/strict';
import test from 'node:test';

import { idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire, type DessinLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import type { ChangementRecu, NoeudDEvenement } from 'ucm-plugin-socle/src/composant/analyse/couverture';

import type { HotesDeLAnalyse } from '../src/messages/analyse';
import { etatDeLEntree, surChangementDuDocument } from '../src/sandbox/analyse';
import { analyserDocument } from './generateur/analyserDocument';
import { lecteurDHotesDuDocument } from './outils/hotesDuDocument';

type ConstatDeTest = { code: string; layers: string[]; faits: Record<string, string | number> };
type MessageDeTest = { type: string; hotes?: HotesDeLAnalyse };

/** Les variables du laboratoire portent le nom `Laboratoire`, l'hôte s'appelle `Lanternon` : les tokens de l'hôte prennent son nom. */
function dessinDeLaPiece(dessin: DessinLaboratoire, piece: string): DocumentGenere {
  const doc = dessinerLaboratoire(dessin);
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.selection = [piece];
  return doc;
}

const c87 = (constats: readonly ConstatDeTest[]): ConstatDeTest[] => constats.filter(({ code }) => code === 'C87');
const finale = (messages: MessageDeTest[]): MessageDeTest => messages.find(({ type }) => type === 'analyse') as MessageDeTest;

/** Le changement que Figma émet pour une propriété du nœud `id` : ses ancêtres viennent de l'arbre décrit. */
function changement(doc: DocumentGenere, id: string, properties: string[]): ChangementRecu {
  const parents: string[] = [];
  for (let parent = doc.noeuds.find((n) => n.id === id)?.parent; parent; parent = doc.noeuds.find((n) => n.id === parent)?.parent) parents.push(parent);
  const chaine = parents.reduceRight<NoeudDEvenement | null>((parent, courant) => ({ id: courant, parent }), null);
  return { type: 'PROPERTY_CHANGE', id, properties, node: { id, parent: chaine } };
}

/** Un contexte qui garde les messages de péremption que le sandbox envoie à l'interface. */
function contexteDesEvenements(): { contexte: any; perimes: any[] } {
  const perimes: any[] = [];
  return { perimes, contexte: { figma: {}, envoyer: (m: any) => { if (m.type === 'perime') perimes.push(m); }, surveillerLeDocument: () => [] } };
}

const CLE_DE_LA_PIECE = (id: string): string => `cle-${id}`;

// --- Une demande Analyser : les sorties suivent l'hôte choisi ------------------------------------------------------------------------

test('P41 3.3 (1) : le choix d’un autre hôte, avec les mêmes identifiants de pièce, rend le verdict du nouvel hôte', async () => {
  const choisi = async (hote: string, garder: boolean): Promise<{ constats: ConstatDeTest[]; hotes?: HotesDeLAnalyse }> => {
    const messages: MessageDeTest[] = [];
    const resultat = await analyserDocument(dessinDeLaPiece('partage', 'cellule-0'), { hotes: true, hote, garderLaSession: garder, messages });
    return { constats: resultat.constats as ConstatDeTest[], hotes: finale(messages).hotes };
  };
  const lanternon = await choisi('jeu', false);
  assert.deepEqual(c87(lanternon.constats), [], 'le fond est un token de Lanternon');
  const girouette = await choisi('autre-hote', true);
  assert.equal(c87(girouette.constats).length, 1, 'le même fond n’est pas un token de Girouette');
  assert.equal(c87(girouette.constats)[0].faits.hote, 'Girouette');
  assert.equal(girouette.hotes?.hote?.nom, 'Girouette');
  const retour = await choisi('jeu', true);
  assert.deepEqual(c87(retour.constats), [], 'le retour à Lanternon rend son verdict, pas celui de Girouette');
  assert.equal(retour.hotes?.hote?.nom, 'Lanternon');
});

test('P41 3.3 (2) : un repeint retiré de l’hôte entre deux analyses rend le verdict d’une analyse neuve', async () => {
  const avant = dessinDeLaPiece('apercus-remplaces', 'cellule');
  const messages: MessageDeTest[] = [];
  const reperinte = await analyserDocument(avant, { hotes: true, messages });
  assert.deepEqual(c87(reperinte.constats as ConstatDeTest[]), [], 'l’hôte repeint le fond dans chaque occurrence');

  // Le repeint de la seconde occurrence disparaît : le Halo qu'elle montre reprend le gris de la pièce.
  const apres = dessinDeLaPiece('apercus-remplaces', 'cellule');
  const halo = apres.noeuds.find((n) => n.id === idDeCopie('pose-bis', 'halo-1'))!;
  halo.props.fills = structuredClone(apres.noeuds.find((n) => n.id === 'halo-1')!.props.fills);
  const reprise = await analyserDocument(apres, { hotes: true, garderLaSession: true });
  const neuve = await analyserDocument(structuredClone(apres), { hotes: true });
  assert.equal(c87(neuve.constats as ConstatDeTest[]).length > 0, true, 'le repeint retiré rend un C87');
  assert.deepEqual(c87(reprise.constats as ConstatDeTest[]), c87(neuve.constats as ConstatDeTest[]));
});

test('P41 3.3 (3) : un hôte ajouté au fichier fait apparaître le choix à l’analyse suivante', async () => {
  const sansAutre = dessinDeLaPiece('partage', 'cellule-0');
  sansAutre.noeuds = sansAutre.noeuds.filter((n) => n.id !== 'autre-pose');
  for (const noeud of sansAutre.noeuds) noeud.children = noeud.children.filter((enfant) => enfant !== 'autre-pose');
  const seul: MessageDeTest[] = [];
  await analyserDocument(sansAutre, { hotes: true, messages: seul });
  assert.equal(finale(seul).hotes?.statut, 'unique');

  const ajoute: MessageDeTest[] = [];
  const resultat = await analyserDocument(dessinDeLaPiece('partage', 'cellule-0'), { hotes: true, garderLaSession: true, messages: ajoute });
  assert.equal(finale(ajoute).hotes?.statut, 'plusieurs');
  assert.deepEqual(finale(ajoute).hotes?.choix?.map(({ nom }) => nom).sort(), ['Girouette', 'Lanternon']);
  assert.deepEqual((resultat.constats as ConstatDeTest[]).filter(({ code }) => ['C87', 'C88', 'C92'].includes(code)), [], 'sans choix, aucun verdict de couleur du premier hôte ne reste');
});

// --- Sans demande : le journal touche ce que la recherche a lu -------------------------------------------------------------------------

test('P41 3.3 (4) : un repeint modifié dans l’hôte périme l’analyse de la pièce et invalide son entrée', async () => {
  const doc = dessinDeLaPiece('apercus-remplaces', 'cellule');
  await analyserDocument(doc, { hotes: true });
  assert.equal(etatDeLEntree(CLE_DE_LA_PIECE('cellule')).etat, 'utilisable');
  const { contexte, perimes } = contexteDesEvenements();
  surChangementDuDocument([changement(doc, idDeCopie('pose-bis', 'halo-1'), ['fills'])], contexte);
  assert.equal(perimes.length, 1, 'l’interface apprend que l’analyse est périmée');
  const etat = etatDeLEntree(CLE_DE_LA_PIECE('cellule'));
  assert.equal(etat.etat, 'invalide');
  assert.ok(etat.etat === 'invalide' && etat.raisons.includes('sujet-touche'));
});

test('P41 3.3 (4) : un changement sans rapport avec la pièce et ses hôtes ne périme rien', async () => {
  const doc = dessinDeLaPiece('apercus-remplaces', 'cellule');
  await analyserDocument(doc, { hotes: true });
  const { contexte, perimes } = contexteDesEvenements();
  const page = doc.noeuds.find((n) => n.type === 'PAGE')!.id;
  surChangementDuDocument([{ type: 'PROPERTY_CHANGE', id: 'ailleurs', properties: ['fills'], node: { id: 'ailleurs', parent: { id: page, parent: null } } }], contexte);
  assert.deepEqual(perimes, []);
  assert.equal(etatDeLEntree(CLE_DE_LA_PIECE('cellule')).etat, 'utilisable');
});

test('P41 3.3 (4) : un hôte que la recherche a trouvé sans le choisir se suit aussi', async () => {
  const doc = dessinDeLaPiece('partage', 'cellule-0');
  await analyserDocument(doc, { hotes: true, hote: 'jeu' });
  const { contexte, perimes } = contexteDesEvenements();
  surChangementDuDocument([changement(doc, 'autre-pose', ['fills'])], contexte);
  assert.equal(perimes.length, 1, 'Girouette peut devenir l’hôte choisi : son repeint compte');
  assert.equal(etatDeLEntree(CLE_DE_LA_PIECE('cellule-0')).etat, 'invalide');
});

test('P41 3.3 (4) : une pièce intermédiaire entre la pièce et l’hôte se suit comme l’hôte', async () => {
  const doc = dessinDeLaPiece('intermediaire', 'perle-0');
  const messages: MessageDeTest[] = [];
  await analyserDocument(doc, { hotes: true, messages });
  assert.equal(finale(messages).hotes?.statut, 'unique', 'la recherche remonte de .Perle par .Pastille jusqu’à l’hôte');
  assert.equal(etatDeLEntree(CLE_DE_LA_PIECE('perle-0')).etat, 'utilisable');
  const { contexte, perimes } = contexteDesEvenements();
  surChangementDuDocument([changement(doc, 'pastille-0', ['fills'])], contexte);
  assert.equal(perimes.length, 1);
  assert.equal(etatDeLEntree(CLE_DE_LA_PIECE('perle-0')).etat, 'invalide');
});

test('P41 3.3 (4) : un hôte sur une page que le plugin n’écoute pas rend l’entrée à relire, jamais utilisable', async () => {
  const doc = dessinDeLaPiece('apercus-remplaces', 'cellule');
  const lire = lecteurDHotesDuDocument(doc);
  const surUneAutrePage: NonNullable<Parameters<typeof analyserDocument>[1]>['lecteurDHotes'] = async (...args) => {
    const trouves = await lire(...args);
    return { ...trouves, lues: { noeuds: trouves.lues.noeuds, pages: ['page-ailleurs'] } };
  };
  await analyserDocument(doc, { lecteurDHotes: surUneAutrePage });
  const etat = etatDeLEntree(CLE_DE_LA_PIECE('cellule'));
  assert.equal(etat.etat, 'a-relire');
  assert.ok(etat.etat === 'a-relire' && etat.raisons.includes('couverture-incomplete'));
});

// --- Tour 1 de la passe de vérification, paquet F : faille F-6 --------------------------------------------------------------------------

/** L'analyse de `cellule-0` sous un hôte unique, dans un fichier où `Lanternon` est le seul à poser la pièce. */
async function analyseSousUnHoteUnique(): Promise<{ doc: DocumentGenere; page: string }> {
  const doc = dessinDeLaPiece('partage', 'cellule-0');
  doc.noeuds = doc.noeuds.filter((n) => n.id !== 'autre-pose');
  for (const n of doc.noeuds) n.children = n.children.filter((id) => id !== 'autre-pose');
  const messages: MessageDeTest[] = [];
  await analyserDocument(doc, { hotes: true, messages });
  assert.equal(finale(messages).hotes?.statut, 'unique');
  return { doc, page: doc.noeuds.find((n) => n.type === 'PAGE')!.id };
}

test('P41 3.3 (F-6) : une instance créée dans un autre composant périme l’analyse affichée d’une pièce', async () => {
  const { page } = await analyseSousUnHoteUnique();
  const { contexte, perimes } = contexteDesEvenements();
  const cree: NoeudDEvenement = { id: 'autre-pose', parent: { id: 'autre-hote', parent: { id: page, parent: null } } };
  surChangementDuDocument([{ type: 'CREATE', id: 'autre-pose', node: cree }], contexte);
  assert.equal(perimes.length, 1, 'un nouvel hôte peut changer le choix : l’interface apprend que l’analyse est périmée');
});

test('P41 3.3 (F-6) : un texte ou une forme créés ailleurs sur la page ne périment pas l’analyse d’une pièce', async () => {
  const { page } = await analyseSousUnHoteUnique();
  const { contexte, perimes } = contexteDesEvenements();
  const texte = { id: 'note', type: 'TEXT', parent: { id: page, parent: null } } as NoeudDEvenement;
  surChangementDuDocument([{ type: 'CREATE', id: 'note', node: texte }], contexte);
  assert.deepEqual(perimes, []);
});

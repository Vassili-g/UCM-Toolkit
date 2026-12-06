/** Les couleurs posées dans une dépendance gardent leur adresse pour les contrôles de la pièce et le contraste. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '@ucm-kit/core/controles';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { couleursDeLaPiece } from '../src/couleursDesPieces';
import { occurrencesDeContraste } from '../src/contrasteDeLaPiece';
import { analyserDocument } from './generateur/analyserDocument';

const VARIANTES = new Set(['cellule-0']);
const TRACE = 'Iicone-gauche;glyphe-0;lune-trace';

const peinture = (id: string) => ({
  type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL',
  color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias(id) },
});

function dessin(surchargeDuMaitre: boolean): DocumentGenere {
  const doc = dessinerLaboratoire('icones-bouton');
  for (const variable of doc.variables) variable.name = variable.name.replace(/^Laboratoire\//, 'Lanternon/');
  for (const id of ['propre', 'apercu']) doc.variables.push({
    id, key: `cle-${id}`, name: `Signe/color/${id}`, variableCollectionId: 'c', resolvedType: 'COLOR',
    scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } },
  });
  for (const noeud of doc.noeuds) {
    if (!/(^|;)(signe-[01]|icone-gauche|icone-droite)$/.test(noeud.id)) continue;
    noeud.props.fills = [peinture(surchargeDuMaitre && /(^|;)icone-gauche$/.test(noeud.id) ? 'apercu' : 'propre')];
    noeud.props.boundVariables = {};
  }
  for (const instance of ['pose', 'pose-bis']) surcharger(doc, instance, `I${instance};icone-gauche`, 'fills', [peintureLaboratoire('impose')]);
  return doc;
}

async function analyserLaPiece(doc: DocumentGenere) {
  doc.selection = ['cellule-0'];
  const resultat = await analyserDocument(doc, { hotes: true });
  assert.equal(resultat.statut, 'complete');
  return resultat.constats as Constat[];
}

for (const surchargeDuMaitre of [false, true]) {
  test(`${surchargeDuMaitre ? 'R3-1 : couleur posée par la pièce' : 'témoin : couleur héritée'} repeinte partout, indice 0 et aucun C66`, async () => {
    const doc = dessin(surchargeDuMaitre);
    const { interne } = await analyserLeDessin(doc);
    const verdicts = couleursDeLaPiece(interne, VARIANTES).filter(({ noeuds }) => noeuds.includes('icone-gauche'));
    const constats = await analyserLaPiece(doc);
    assert.deepEqual({
      verdicts: verdicts.map(({ indice, verdict }) => ({ indice, verdict })),
      c66: constats.filter((c) => c.code === 'C66' && String(c.faits.motif).startsWith('couleur') && c.layers.includes('icone-gauche')),
    }, { verdicts: [{ indice: 0, verdict: 'apercu' }], c66: [] });
  });
}

/** Le fond de l'icône et son tracé portent le même token posé par la pièce. L'hôte repeint seulement le fond. */
function deuxCalques(): DocumentGenere {
  const doc = dessin(true);
  for (const noeud of doc.noeuds) if (noeud.id === TRACE || /^Ipose(-bis)?;icone-gauche;glyphe-0;lune-trace$/.test(noeud.id)) {
    noeud.props.fills = [peinture('apercu')];
    noeud.props.boundVariables = {};
  }
  return doc;
}

test('le tracé affiché reçoit C92 seul, sans C87, et le fond repeint de la même instance n’a aucun constat, avec le même token', async () => {
  const doc = deuxCalques();
  const { interne } = await analyserLeDessin(doc);
  const verdicts = couleursDeLaPiece(interne, VARIANTES).filter(({ noeuds }) => noeuds.includes('icone-gauche') || noeuds.includes(TRACE));
  assert.deepEqual(verdicts.map(({ noeuds, indice, verdict }) => ({ noeuds, indice, verdict })), [
    { noeuds: ['icone-gauche'], indice: 0, verdict: 'apercu' },
    { noeuds: [TRACE], indice: 0, verdict: 'anomalie' },
  ]);
  const constats = await analyserLaPiece(doc);
  // Un tracé d'icône est jugé par C92 : C87 en ferait une seconde carte pour la même peinture (T4-A-2).
  const cartes = constats.filter((c) => (c.code === 'C87' || c.code === 'C92') && c.id.includes(TRACE));
  assert.deepEqual(cartes.map(({ code, faits }) => ({ code, indice: faits.indice })), [{ code: 'C92', indice: 0 }]);
  assert.deepEqual(constats.filter((c) => c.code === 'C87' && c.layers.includes('icone-gauche')), []);
});

test('C92 conserve le tracé hérité quand seul le fond de la même icône est un aperçu', async () => {
  const doc = dessin(true);
  doc.noeuds.find((n) => n.id === 'signe')!.name = 'Icon';
  for (const noeud of doc.noeuds) if (noeud.type === 'TEXT' && noeud.props.characters === 'Signe') noeud.props.characters = 'Icon';
  for (const noeud of doc.noeuds) if (noeud.type === 'VECTOR') {
    noeud.props.fills = [peinture('propre')];
    noeud.props.boundVariables = {};
  }
  doc.variables.find((v) => v.id === 'propre')!.name = 'Icon/color/icon';
  const constats = await analyserLaPiece(doc);
  const c92 = constats.filter((c) => c.code === 'C92' && c.id.startsWith('C92:cellule-0:icone-gauche:'));
  assert.deepEqual(c92.map(({ faits }) => faits.surcharge), [TRACE]);
});

test('le contraste pose le repeint sur le fond et laisse le tracé voisin de la même instance intact', async () => {
  const doc = deuxCalques();
  const { interne } = await analyserLeDessin(doc);
  const occurrences = await occurrencesDeContraste(interne, VARIANTES, async (id) => `cle-${id}`);
  assert.equal(occurrences.length, 2);
  for (const occurrence of occurrences) {
    assert.deepEqual(occurrence.repeints.filter(({ calque }) => calque === 'icone-gauche' || calque === TRACE), [
      { variante: 'cellule-0', calque: 'icone-gauche', champ: 'fills', indice: 0, pose: { genre: 'liee', variable: 'cle-labo-impose', opacite: 1 } },
    ]);
    assert.deepEqual(occurrence.incertains, []);
  }
});

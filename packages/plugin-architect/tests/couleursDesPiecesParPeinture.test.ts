/**
 * Le jugement des couleurs d'une pièce se fait par peinture, à l'indice (T4-A-1), et chaque peinture reçoit une seule carte (T4-A-2).
 * Le tracé Lune de l'icône gauche de `.Cellule` porte `[propre, second]` dans son maître. Une peinture tenue du maître n'a que C92 ;
 * un tracé d'icône que la pièce repeint reçoit C92 et jamais C87, alors qu'une peinture qui n'est pas un tracé d'icône reçoit C87.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import { DOSSIER_DES_COMPOSANTS_UCM, type CouleurDePieceJugee, type LayerLu, type ReleveDeComposant } from '@ucm-kit/core/controles';
import { constatsDesPieces } from '../src/couleursDesPieces';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { jugerLesCouleursDesPieces } from '../../plugin-socle/src/composant/contract/jugementDesCouleurs';
import { analyserDocument } from './generateur/analyserDocument';

const TRACE = 'Iicone-gauche;glyphe-0;lune-trace';
const peinture = (id: string) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias(id) } });

/**
 * `tracePiece` : les peintures du tracé dans le maître de la pièce et ses copies d'occurrence. Le maître Lune garde `[propre, second]`
 * quand `deuxPeintures`, `[propre]` sinon. Chaque occurrence repeint le fond de l'icône gauche, jamais le tracé. `type` : celui du tracé.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
function dessin(tracePiece: readonly string[], deuxPeintures: boolean, type = 'VECTOR'): any {
  const doc: any = dessinerLaboratoire('icones-bouton');
  for (const v of doc.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  for (const id of ['propre', 'apercu', 'second']) doc.variables.push({ id, key: `cle-${id}`, name: `Signe/color/${id}`, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  for (const n of doc.noeuds) {
    if (!/(^|;)(signe-[01]|icone-gauche|icone-droite)$/.test(n.id)) continue;
    n.props.fills = [peinture(/(^|;)icone-gauche$/.test(n.id) ? 'apercu' : 'propre')];
    n.props.boundVariables = {};
  }
  for (const i of ['pose', 'pose-bis']) surcharger(doc, i, `I${i};icone-gauche`, 'fills', [peintureLaboratoire('impose')]);
  for (const n of doc.noeuds) if (/(^|;)lune-trace$/.test(n.id)) {
    const dansLaPiece = n.id === TRACE || /^Ipose(-bis)?;icone-gauche;glyphe-0;lune-trace$/.test(n.id);
    n.type = type;
    n.props.fills = (dansLaPiece ? tracePiece : deuxPeintures ? ['propre', 'second'] : ['propre']).map(peinture);
    n.props.boundVariables = {};
  }
  return doc;
}

async function cartesParPeinture(doc: any, selection: string): Promise<Record<string, string[]>> {
  doc.selection = [selection];
  const r: any = await analyserDocument(doc, { hotes: true });
  assert.equal(r.statut, 'complete');
  const parPeinture: Record<string, string[]> = {};
  for (const c of r.constats) {
    if ((c.code !== 'C87' && c.code !== 'C92') || !c.id.includes(TRACE)) continue;
    (parPeinture[`${c.faits.champ}:${c.faits.indice}`] ??= []).push(c.code);
  }
  for (const codes of Object.values(parPeinture)) codes.sort();
  return parPeinture;
}

test('un tracé que la pièce ne change pas garde seulement son C92 à chaque indice', async () => {
  assert.deepEqual(await cartesParPeinture(dessin(['propre', 'second'], true), 'cellule-0'), { 'fills:0': ['C92'], 'fills:1': ['C92'] });
});

test('la pièce change l\'indice 0 du tracé : l\'indice 1, tenu du maître, n\'a que C92, et l\'indice 0 n\'a pas de C87', async () => {
  assert.deepEqual(await cartesParPeinture(dessin(['apercu', 'second'], true), 'cellule-0'), { 'fills:0': ['C92'], 'fills:1': ['C92'] });
});

test('le socle juge l’héritage par peinture : l’indice 1, tenu du maître, est tenu, l’indice 0 repeint par la pièce ne l’est pas', async () => {
  const { interne } = await analyserLeDessin(dessin(['apercu', 'second'], true));
  const { couleursParAdresse, tenues } = jugerLesCouleursDesPieces(interne, { dossierDesComposants: DOSSIER_DES_COMPOSANTS_UCM });
  const duTrace = (liste: readonly { noeuds: readonly string[]; indice?: number }[]) => liste.filter(({ noeuds }) => noeuds.includes(TRACE)).map(({ indice }) => indice).sort();
  assert.deepEqual({ jugees: duTrace(couleursParAdresse), tenues: duTrace(tenues) }, { jugees: [0], tenues: [1] });
});

for (const [sujet, selection] of [['la pièce analysée seule', 'cellule-0'], ['l\'hôte Lanternon', 'jeu']] as const) {
  test(`${sujet} : le tracé lié au token d'aperçu de Signe reçoit une seule carte, C92`, async () => {
    assert.deepEqual(await cartesParPeinture(dessin(['apercu'], false), selection), { 'fills:0': ['C92'] });
  });
}

/** Une pièce `Piece` à une variante `p0` : une instance `nom` de sorte `sorte`, dont le calque `type` porte une couleur en dur que la pièce a posée. */
function pieceAvecUnCalquePeint(nom: string, sorte: 'dependance' | 'piece-interne', type: string): ReleveDeComposant {
  const peinture = { champ: 'fills' as const, indice: 0, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: { r: 1, g: 0, b: 0, a: 1 } };
  const instance: LayerLu = {
    id: 'inst', nom, type: 'INSTANCE', parent: null, visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 16, hauteur: 16 }, peintures: [], valeursEnDur: [], liaisons: [],
    sorte, instanceDe: { cle: 'x', nom, distante: false, pilotee: null },
    peinturesDInstance: [{ calque: { id: 'Iinst;calque', nom: 'Calque', type }, champ: 'fills', indice: 0, posee: { peinture, liaison: null }, attendue: null }],
  };
  return {
    version: 1, jeu: { cle: 'hote', id: 'hote', nom: 'Hote' }, proprietes: [], variants: [],
    wrappers: [{ id: 'piece', nom: 'Piece', variants: [{ id: 'p0', nom: 'p0', valeurs: {}, layers: [instance], modesEffectifs: {} }] }],
    lecture: { layersLus: 1, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
  } as unknown as ReleveDeComposant;
}

const ANOMALIE: CouleurDePieceJugee = { variant: 'p0', noeuds: ['Iinst;calque'], champ: 'fills', token: 'sans-token', verdict: 'anomalie', enDur: true, indice: 0 };

test('C87 vise une peinture qui n’est pas un tracé d’icône, et laisse à C92 le tracé d’une icône', () => {
  const dependance = constatsDesPieces(pieceAvecUnCalquePeint('Badge', 'dependance', 'RECTANGLE'), [ANOMALIE], true);
  assert.deepEqual(dependance.map(({ code, layers }) => [code, layers]), [['C87', ['Iinst;calque']]]);
  const icone = constatsDesPieces(pieceAvecUnCalquePeint('Icon', 'piece-interne', 'VECTOR'), [ANOMALIE], true);
  assert.deepEqual(icone, []);
});

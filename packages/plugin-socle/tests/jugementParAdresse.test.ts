/**
 * Tour 2, lot K : le jugement des couleurs d'une pièce range chaque peinture à son adresse (calque peint, champ, indice), liaisons, peintures
 * libres et couleurs qu'une icône tient de sa dépendance comprises. Hôte `Lanternon`, pièce `.Cellule`, icône `Icon`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { jugerLesCouleursDesPieces, suffixesDe } from '../src/composant/contract/jugementDesCouleurs';
import { analyserLeDessin } from './generateur/analyse';
import { surcharger } from './generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from './generateur/dessinsLaboratoires';
import { enDur, repeindre } from './generateur/enDur';
import { alias } from './generateur/modele';

/* eslint-disable @typescript-eslint/no-explicit-any */
const jugement = async (doc: any) => jugerLesCouleursDesPieces((await analyserLeDessin(doc)).interne, { dossierDesComposants: 'components' });
const deLIcone = <T extends { noeuds: string[] }>(liste: readonly T[]) => liste.filter(({ noeuds }) => noeuds.some((noeud) => /(^|;)(icone-gauche|signe-0|lune-trace|etoile-trace)$/.test(noeud)));

test('E-1 : deux fills liés au même token se jugent chacun à leur indice', async () => {
  const gris = { ...peintureLaboratoire('depart'), boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'gris' } } };
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [gris, gris]);
  for (const instance of ['pose', 'pose-bis']) repeindre(doc, instance, 'fills', [peintureLaboratoire('impose'), gris]);
  const { couleurs } = await jugement(doc);
  const halo = couleurs.filter((c) => c.variant === 'cellule-0' && c.noeuds.includes('halo-0') && c.champ === 'fills');
  assert.deepEqual(halo.map((c) => [c.indice, c.verdict]), [[0, 'apercu'], [1, 'anomalie']]);
});

test('E-3 : le stroke qu’une icône tient de sa dépendance se juge comme son fill', async () => {
  const doc: any = dessinerLaboratoire('icones-bouton');
  for (const v of doc.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.variables.push({ id: 'signe-icon', key: 'cle-signe-icon', name: 'Signe/color/icon', variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  const propre = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias('signe-icon') } };
  for (const n of doc.noeuds) if (/(^|;)(signe-[01]|icone-gauche|icone-droite)$/.test(n.id)) { n.props.fills = []; n.props.strokes = [structuredClone(propre)]; n.props.strokeWeight = 1; n.props.boundVariables = {}; }
  for (const n of doc.noeuds.filter((x: any) => /^Ipose(-bis)?;icone-gauche$/.test(x.id))) surcharger(doc, n.id.startsWith('Ipose-bis;') ? 'pose-bis' : 'pose', n.id, 'strokes' as any, [peintureLaboratoire('impose')]);
  const { tenues } = await jugement(doc);
  const gauche = tenues.filter(({ noeuds }) => noeuds.includes('icone-gauche'));
  assert.ok(gauche.length > 0 && gauche.every(({ champ, verdict }) => champ === 'strokes' && verdict === 'apercu'), JSON.stringify(gauche));
});

test('B2-3 : une peinture libre qu’une icône tient de sa dépendance se juge à l’adresse du tracé', async () => {
  const doc: any = dessinerLaboratoire('icones-bouton');
  const noir = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0 } };
  for (const n of doc.noeuds) if (n.type === 'VECTOR') { n.props.fills = [structuredClone(noir)]; n.props.boundVariables = {}; }
  for (const n of doc.noeuds.filter((x: any) => /^Ipose(-bis)?;icone-gauche;glyphe-0;lune-trace$/.test(x.id))) surcharger(doc, n.id.startsWith('Ipose-bis;') ? 'pose-bis' : 'pose', n.id, 'fills', [peintureLaboratoire('impose')]);
  const { tenues } = await jugement(doc);
  const tracés = tenues.filter(({ noeuds }) => noeuds.some((noeud) => noeud.endsWith('lune-trace') || noeud.endsWith('etoile-trace')));
  assert.deepEqual(tracés.map(({ noeuds, enDur: libre, indice, verdict }) => [noeuds[0], libre, indice, verdict]), [
    ['Iicone-gauche;glyphe-0;lune-trace', true, 0, 'apercu'],
    ['Iicone-droite;glyphe-0;etoile-trace', true, 0, 'anomalie'],
  ]);
  assert.deepEqual(deLIcone(tenues).length, tracés.length);
});

test('F-T2-1 : un calque d’instance porte le même chemin que son contenu, la position dans l’instance les sépare', () => {
  const chemins = new Map<string, string[]>([['icone', ['icon']], ['Iicone;glyphe;trace', ['icon']], ['Iicone;glyphe', ['icon']], ['texte', ['label']]]);
  assert.deepEqual([...suffixesDe(chemins)], [['icone', ''], ['Iicone;glyphe;trace', 'glyphe;trace'], ['Iicone;glyphe', 'glyphe'], ['texte', '']]);
  const copies = new Map<string, string[]>([['Ipose;icone', ['icon']], ['Ipose;icone;glyphe;trace', ['icon']]]);
  assert.deepEqual([...suffixesDe(copies)], [['Ipose;icone', ''], ['Ipose;icone;glyphe;trace', 'glyphe;trace']], 'la copie garde la position du maître');
});

/**
 * Passe de vérification T1-B (B-8) : dans l'analyse de l'hôte, le C92 du maître d'une pièce se tait quand chaque occurrence repeint l'icône
 * (verdict d'aperçu du jugement des pièces) ; sans repeint, il reste. Le dessin est le laboratoire `icones-bouton` : hôte `Lanternon`, pièce
 * `.Cellule`, icône `Icon` dont les instances gardent le token `Icon/color/icon`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import { analyserDocument } from './generateur/analyserDocument';

/* eslint-disable @typescript-eslint/no-explicit-any -- le document du générateur est un double non typé */
function dessin(repeint: boolean): any {
  const doc: any = dessinerLaboratoire('icones-bouton');
  for (const v of doc.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.noeuds.find((n: any) => n.id === 'signe').name = 'Icon';
  for (const n of doc.noeuds) if (n.type === 'TEXT' && n.props.characters === 'Signe') n.props.characters = 'Icon';
  doc.variables.push({ id: 'signe-icon', key: 'cle-signe-icon', name: 'Icon/color/icon', variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  const propre = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias('signe-icon') } };
  for (const n of doc.noeuds) if (n.type === 'VECTOR') { n.props.fills = [structuredClone(propre)]; n.props.boundVariables = {}; }
  if (repeint) for (const n of doc.noeuds.filter((x: any) => /^Ipose(-bis)?;icone-gauche;glyphe-0;lune-trace$/.test(x.id))) surcharger(doc, n.id.startsWith('Ipose-bis;') ? 'pose-bis' : 'pose', n.id, 'fills', [peintureLaboratoire('impose')]);
  for (const n of doc.noeuds) if (n.type === 'INSTANCE' && /(^|;)icone-(gauche|droite)$/.test(n.id)) n.name = n.name.replace('icone', 'icon');
  doc.selection = ['jeu'];
  return doc;
}

/** Les C92 du maître de la pièce `.Cellule`, par identifiant. */
async function c92DuMaitre(repeint: boolean): Promise<string[]> {
  const { constats } = await analyserDocument(dessin(repeint), { hotes: true });
  return constats.filter(({ code, faits }: any) => code === 'C92' && faits.piece === '.Cellule').map(({ id }: any) => id).sort();
}

test('B-8 : le maître d’une pièce garde son aperçu sans C92 quand chaque occurrence le repeint, et seulement alors', async () => {
  assert.deepEqual(await c92DuMaitre(false), ['C92:cellule-0:icone-droite:Iicone-droite;glyphe-0;etoile-trace:fills:0', 'C92:cellule-0:icone-gauche:Iicone-gauche;glyphe-0;lune-trace:fills:0']);
  // L'icône de gauche est repeinte dans les deux occurrences : son aperçu ne s'affiche jamais. Celle de droite ne l'est pas.
  assert.deepEqual(await c92DuMaitre(true), ['C92:cellule-0:icone-droite:Iicone-droite;glyphe-0;etoile-trace:fills:0']);
});

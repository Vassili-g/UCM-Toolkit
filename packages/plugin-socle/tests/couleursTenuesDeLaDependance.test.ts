/**
 * P41, passe de vérification (E-5) : une icône posée garde la couleur de son composant (`Signe/color/icon`). Le jugement des pièces lui
 * rend un verdict à l'emplacement de l'instance de l'icône (`tenues`), par `verdictDeLaCouleur`, sans l'ajouter à `couleurs` ni aux
 * feuilles que le contrat publie.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { jugerLesCouleursDesPieces } from '../src/composant/contract/jugementDesCouleurs';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire, peintureLaboratoire } from './generateur/dessinsLaboratoires';
import { surcharger } from './generateur/capacites';
import { alias } from './generateur/modele';

const dessin = (repeint: boolean) => {
  const doc: any = dessinerLaboratoire('icones-bouton');
  for (const v of doc.variables) v.name = v.name.replace(/^Laboratoire\//, 'Lanternon/');
  doc.variables.push({ id: 'signe-icon', key: 'cle-signe-icon', name: 'Signe/color/icon', variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'], valuesByMode: { 'c:Valeur': { r: 0.4, g: 0.4, b: 0.4, a: 1 } } });
  const propre = { type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.4, g: 0.4, b: 0.4 }, boundVariables: { color: alias('signe-icon') } };
  for (const n of doc.noeuds) if (/(^|;)(signe-[01]|icone-gauche|icone-droite)$/.test(n.id)) { n.props.fills = [structuredClone(propre)]; n.props.boundVariables = {}; }
  if (repeint) for (const n of doc.noeuds.filter((x: any) => /^Ipose(-bis)?;icone-gauche$/.test(x.id))) surcharger(doc, n.id.startsWith('Ipose-bis;') ? 'pose-bis' : 'pose', n.id, 'fills', [peintureLaboratoire('impose')]);
  return doc;
};
const deLIcone = <T extends { noeuds: string[] }>(jugements: readonly T[]) => jugements.filter(({ noeuds }) => noeuds.includes('icone-gauche'));

test('E-5 : la couleur qu’une icône tient de sa dépendance est un aperçu quand chaque occurrence la repeint', async () => {
  const { interne } = await analyserLeDessin(dessin(true));
  const jugement = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' });
  const tenues = deLIcone(jugement.tenues);
  assert.ok(tenues.length > 0, 'l’icône a un verdict');
  assert.ok(tenues.every(({ verdict, champ }) => verdict === 'apercu' && champ === 'fills'), JSON.stringify(tenues));
  assert.deepEqual(deLIcone(jugement.couleurs), [], 'le verdict de l’icône n’entre pas dans les couleurs jugées');
});

test('E-5 : sans repeint, la couleur tenue n’est pas un aperçu ; elle n’entre jamais dans la feuille publiée', async () => {
  const { interne } = await analyserLeDessin(dessin(false));
  const jugement = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' });
  const tenues = deLIcone(jugement.tenues);
  assert.ok(tenues.length > 0, 'l’icône a un verdict');
  assert.ok(tenues.every(({ verdict }) => verdict === 'anomalie'), JSON.stringify(tenues));
  const { matrix, extracted } = interne.pourLaPublication;
  for (const { component } of matrix.variants) {
    const feuille = extracted.vuesParVariant.get(component)?.feuille;
    assert.equal(feuille?.paints.some(({ token }) => token.includes('Signe')), false, 'la feuille ne publie pas la couleur tenue');
  }
});

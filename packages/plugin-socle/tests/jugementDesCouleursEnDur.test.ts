/** Une peinture en dur du maître d'une pièce se juge par variante, chemin, champ et indice, comme une couleur liée (P41, lot 2.3). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { jugerLesCouleursDesPieces } from '../src/composant/contract/jugementDesCouleurs';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { enDur, repeindre } from './generateur/enDur';
import type { DocumentGenere } from './generateur/types';

const libre = (r: number) => ({ type: 'SOLID', visible: true, opacity: 1, color: { r, g: 0.5, b: 0.5 } });
const GRIS = 0.5;
const dossier = { dossierDesComposants: 'components' };

const jugerEnDur = async (doc: DocumentGenere, options: { dossierDesComposants?: string } = dossier) => {
  const { interne } = await analyserLeDessin(doc);
  return jugerLesCouleursDesPieces(interne, options).couleurs.filter((c: any) => c.enDur === true);
};

test('un fill en dur repeint par chaque occurrence est un aperçu, et sa variante sans occurrence une anomalie', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [libre(GRIS)]);
  repeindre(doc, 'pose', 'fills', [libre(0.1)]);
  repeindre(doc, 'pose-bis', 'fills', [libre(0.2)]);
  const couleurs = await jugerEnDur(doc);
  const verdicts = Object.fromEntries(couleurs.map((c: any) => [c.variant, [c.verdict, c.champ, c.indice]]));
  assert.deepEqual(verdicts, { 'cellule-0': ['apercu', 'fills', 0], 'cellule-1': ['anomalie', 'fills', 0] });
});

test('un fill en dur que seule une occurrence repeint reste une anomalie', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [libre(GRIS)]);
  repeindre(doc, 'pose', 'fills', [libre(0.1)]);
  const couleurs = await jugerEnDur(doc);
  assert.equal(couleurs.find((c: any) => c.variant === 'cellule-0')?.verdict, 'anomalie');
});

test('une occurrence qui repeint avec la même couleur en dur ne la remplace pas', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [libre(GRIS)]);
  const couleurs = await jugerEnDur(doc);
  assert.equal(couleurs.find((c: any) => c.variant === 'cellule-0')?.verdict, 'anomalie');
});

test('un stroke en dur repeint par chaque occurrence est un aperçu', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'strokes', [libre(GRIS)]);
  repeindre(doc, 'pose', 'strokes', [libre(0.1)]);
  repeindre(doc, 'pose-bis', 'strokes', [libre(0.2)]);
  const couleurs = (await jugerEnDur(doc)).filter((c: any) => c.champ === 'strokes');
  assert.deepEqual(couleurs.map((c: any) => [c.variant, c.verdict]).sort(), [['cellule-0', 'apercu'], ['cellule-1', 'anomalie']]);
});

test('deux peintures empilées se jugent chacune à leur indice', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [libre(GRIS), libre(0.3)]);
  repeindre(doc, 'pose', 'fills', [libre(0.1), libre(0.3)]);
  repeindre(doc, 'pose-bis', 'fills', [libre(0.2), libre(0.3)]);
  const couleurs = (await jugerEnDur(doc)).filter((c: any) => c.variant === 'cellule-0');
  assert.deepEqual(couleurs.map((c: any) => [c.indice, c.verdict]).sort(), [[0, 'apercu'], [1, 'anomalie']]);
});

test('une peinture que l’occurrence retire remplace celle du maître', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [libre(GRIS)]);
  repeindre(doc, 'pose', 'fills', []);
  repeindre(doc, 'pose-bis', 'fills', []);
  const couleurs = await jugerEnDur(doc);
  assert.equal(couleurs.find((c: any) => c.variant === 'cellule-0')?.verdict, 'apercu');
});

test('sans dossier désigné, une peinture en dur ne reçoit aucun jugement (F17)', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [libre(GRIS)]);
  assert.deepEqual(await jugerEnDur(doc, {}), []);
});

test('une peinture en dur jugée n’entre jamais dans les feuilles publiées', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-sans-instance'), 'fills', [libre(GRIS)]);
  const { interne } = await analyserLeDessin(doc);
  const jugement = jugerLesCouleursDesPieces(interne, dossier);
  for (const feuille of jugement.feuilles.values()) assert.equal(feuille.paints.some(({ nodeIds }) => nodeIds?.some((id) => id.startsWith('halo'))), false);
});

test('la preuve de P41 : le Halo en dur de la variante que la seconde occurrence cite sans le repeindre est une anomalie', async () => {
  const doc = enDur(dessinerLaboratoire('apercu-poses-separees'), 'fills', [libre(GRIS)], ['halo-1']);
  const couleurs = await jugerEnDur(doc);
  assert.deepEqual(couleurs.map((c: any) => [c.variant, c.verdict, c.noeuds, c.indice]), [['cellule-1', 'anomalie', ['halo-1'], 0]]);
});

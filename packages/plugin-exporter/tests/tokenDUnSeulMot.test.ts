/** Une variable du même nom que sa collection garde son token publié, et l'export demande d'allonger son nom. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { collection, exporterLeFichier, rgba, variable } from './fichierDeVariables';

const exporter = async (nom: string) => {
  const brand = collection('brand', 'Brand', ['Base']);
  const couleur = variable(brand, 'v1', nom, 'COLOR', [rgba(1, 0, 0, 1)]);
  const { content, warnings } = await exporterLeFichier({ fichier: { collections: [brand], variables: [couleur], textStyles: [] } });
  return { tokens: JSON.parse(content), points: (warnings as string[]).filter((point) => point.includes('un seul mot')) };
};

test('Brand dans Brand reste publié sous brand, avec un point qui le nomme', async () => {
  const { tokens, points } = await exporter('Brand');
  assert.equal(tokens.brand.$type, 'color');
  assert.equal(points.length, 1);
  assert.match(points[0], /Variable « Brand »/);
});

test('le nom que le point propose ne reçoit plus de point', async () => {
  const { tokens, points } = await exporter('Brand/default');
  assert.equal(tokens.brand.default.$type, 'color');
  assert.deepEqual(points, []);
});

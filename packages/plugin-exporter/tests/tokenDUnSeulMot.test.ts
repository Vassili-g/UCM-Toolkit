/** Deux points sur le nom ou le texte d'une variable : un token d'un seul mot, et un texte qui se lit comme un lien. Le token part tel quel. */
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

const exporterUnTexte = async (...textes: string[]) => {
  const primitives = collection('primitives', 'Primitives', textes.map((_, rang) => `Mode ${rang + 1}`));
  const note = variable(primitives, 'note', 'note', 'STRING', textes);
  const { content, warnings } = await exporterLeFichier({ fichier: { collections: [primitives], variables: [note], textStyles: [] } });
  return { feuille: JSON.parse(content).primitives.note, points: (warnings as string[]).filter((point) => point.includes('Variable « note »')) };
};

test('un texte entre accolades part tel quel, avec un point qui demande de retirer les accolades', async () => {
  const { feuille, points } = await exporterUnTexte('{primitives.fond}');
  assert.equal(feuille.$value, '{primitives.fond}');
  assert.equal(points.length, 1);
  assert.match(points[0], /« \{primitives\.fond\} » est entre accolades/);
});

test('un seul mode entre accolades suffit, et un texte que le format ne lit pas comme un lien ne reçoit pas de point', async () => {
  assert.equal((await exporterUnTexte('Bonjour', '{marque}')).points.length, 1);
  assert.deepEqual((await exporterUnTexte('Bonjour {prénom}', '{un texte libre}')).points, []);
});

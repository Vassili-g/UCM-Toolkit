/** Deux points sur le nom ou le texte d'une variable : un token d'un seul mot, et un texte qui se lit comme un lien. Le token part tel quel. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { cocherUneCollection, rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { alias, collection, exporterLeFichier, extension, rgba, variable } from './fichierDeVariables';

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

/** exporter-tokens-calcul-031 : une surcharge d'extension écrite telle quelle dans `$extensions` reçoit le même point qu'un mode. */
test('une surcharge d’extension entre accolades reçoit le point qui demande de retirer les accolades', async () => {
  const primitives = collection('primitives', 'Primitives', ['Light', 'Dark']);
  const note = variable(primitives, 'note', 'note', 'STRING', ['Bonjour', 'Salut']);
  const marque = extension('marque', 'Marque', primitives, primitives, { note: { 0: '{primitives.fond}' } });
  const { content, warnings } = await exporterLeFichier({ fichier: { collections: [primitives, marque], variables: [note], textStyles: [] } });
  assert.match(JSON.stringify(JSON.parse(content).primitives.note.$extensions), /\{primitives\.fond\}/);
  const points = (warnings as string[]).filter((point) => point.includes('entre accolades'));
  assert.equal(points.length, 1, `avertissements reçus : ${JSON.stringify(warnings)}`);
});

/** exporter-tokens-calcul-037 : le texte qu'écrit la chaîne D2 depuis une variable exclue se lit aussi comme un lien. */
test('un texte entre accolades publié par une variable qui cite une variable exclue reçoit le point qui demande de retirer les accolades', () => {
  const sources = collection('sources', 'Sources', ['Base']);
  const textes = collection('textes', 'Textes', ['Base']);
  const source = variable(sources, 'message-source', 'message-source', 'STRING', ['{textes.cible}']);
  const cible = variable(textes, 'cible', 'cible', 'STRING', ['Autre texte']);
  const publie = variable(textes, 'message-publie', 'message-publie', 'STRING', [alias(source.id)]);
  const lecture = lectureDuFichier(avecDesCles({ collections: [sources, textes], variables: [source, cible, publie], textStyles: [] }));
  const sortie = construireLesTokens(lecture, cocherUneCollection(rapprocherLeChoix(releverLesCollections(lecture), null), 'sources', false));
  assert.equal(JSON.parse(sortie.content).textes['message-publie'].$value, '{textes.cible}');
  const points = (sortie.warnings as string[]).filter((point) => point.includes('entre accolades'));
  assert.equal(points.length, 1, `avertissements reçus : ${JSON.stringify(sortie.warnings)}`);
  assert.match(points[0], /Variable « message-publie »/);
});

/** Un alias entrant vers une opacité doit prendre le type de sa racine (FORMAT.md, point 4). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { alias, collection, exporterLeFichier, rgba, variable } from './fichierDeVariables';

test('un relais vers une opacité citée par une couleur composée ne sort pas en dimension sans constat', async () => {
  const c = collection('c', 'Tokens', ['Clair']);
  const sortie = await exporterLeFichier({ fichier: { collections: [c], textStyles: [], variables: [
    variable(c, 'o', 'taux', 'FLOAT', [70]),
    variable(c, 'r', 'relais', 'FLOAT', [alias('o')]),
    variable(c, 'b', 'base', 'COLOR', [rgba(0.2, 0.3, 0.4, 0.8)]),
    variable(c, 'v', 'voile', 'COLOR', [{ color: alias('b'), opacity: alias('o') } as unknown as VariableValue]),
  ] } });
  const document = JSON.parse(sortie.content);
  assert.equal(document.tokens.taux.$type, 'number');
  assert.equal(document.tokens.taux.$value, 0.7);
  assert.equal(document.tokens.relais.$value, '{tokens.taux}');
  const constate = JSON.stringify([...sortie.parties.values()]).includes('relais');
  assert.ok(document.tokens.relais.$type === 'number' || constate,
    `relais sort en ${document.tokens.relais.$type} et cite un token number, sans constat`);
});

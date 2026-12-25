import assert from 'node:assert/strict';
import test from 'node:test';
import { mentionDeCollection, mentionDeVariable } from '../src/referentiel/mentions.js';
import { svgDuSigne } from '../src/referentiel/signes.js';

// toString, valueOf et hasOwnProperty passent en minuscules et ne touchent pas le prototype ; constructor et __proto__ restent des clés du prototype.
for (const nom of ['Constructor', '__proto__', 'toString']) {
  test(`une collection nommée « ${nom} » prend le signe du thème`, () => {
    const signe = mentionDeCollection(nom).segments[0]!.signe;
    assert.equal(signe, 'couche-theme', String(signe));
    assert.doesNotThrow(() => svgDuSigne(signe as string));
  });
}

test('le signe rendu pour « Constructor » fait échouer le tracé du signe', () => {
  const signe = mentionDeCollection('Constructor').segments[0]!.signe;
  assert.doesNotThrow(() => svgDuSigne(signe as unknown as string));
});

test('une variable de la collection « Constructor » prend le signe du thème', () => {
  const signe = mentionDeVariable('Constructor', 'color/primary').segments[0]!.signe;
  assert.equal(signe, 'couche-theme', String(signe));
});

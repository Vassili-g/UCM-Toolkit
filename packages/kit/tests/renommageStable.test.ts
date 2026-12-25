/** Le nom proposé par `normaliserLesNoms` ne se renomme pas une seconde fois. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { normaliserLesNoms } from '../src/referentiel/index.js';
import type { ConventionsParCategorie } from '../src/referentiel/index.js';

const camel = { casse: 'camelCase', separateur: 'camelCase' } as const;
const conventions: ConventionsParCategorie = { variables: camel };
const renommer = (nom: string): string | undefined =>
  normaliserLesNoms([{ id: 'a', nom, portee: 'p', categorie: 'variables' }], conventions).propositions[0]?.nouveauNom;

test('le renommage public normaliserLesNoms est idempotent (invariant referentiel.md, N-01)', () => {
  const premier = renommer('toolbar/@media (orientation: landscape)/min-height');
  assert.ok(premier, 'le premier passage propose un nom');
  assert.equal(renommer(premier!), undefined, `le second passage renomme encore ${premier}`);
});

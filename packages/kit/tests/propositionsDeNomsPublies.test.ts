import assert from 'node:assert/strict';
import test from 'node:test';
import { nomsSelonLesReglesSync } from '../src/nommage/calcul';
import type { Inventaire } from '../src/nommage/inventaire';
import { tokenCssVariable } from '../src/format/names';
import { joinTokenPath } from '../src/format/chemins-de-tokens';
import { lireReglesDeNommage } from '../src/protocoles/nommage';

const neutre = { casse: 'inchangee', separateur: 'inchange' };
const regles = lireReglesDeNommage([
  ['architecture', JSON.stringify({ version: 1, ucm: false })],
  ['ecriture', JSON.stringify({ version: 1, groupes: neutre, variables: neutre, signalerNomsPublies: true })],
])!;

function calculer(nom: string) {
  const inventaire: Inventaire = { entrees: [
    { nom: { id: 'collection:c', categorie: 'collections', portee: 'document', nom: 'Couleurs' },
      cible: { type: 'collection', collectionId: 'c' }, renommable: true, protegee: false },
    { nom: { id: 'variable:v', categorie: 'variables', portee: 'collection:c', nom,
        categoriesDesSegments: ['variables'] },
      contexte: { collection: 'Couleurs' },
      cible: { type: 'variable', variableId: 'v', collectionId: 'c' }, renommable: true, protegee: false },
  ] };
  assert.equal(regles.architecture, 'libre');
  const bilan = nomsSelonLesReglesSync(inventaire, regles, []);
  assert.equal(bilan.resultat.renommages.length, 0);
  assert.equal(bilan.nomsPublies.length, 1);
  const signalement = bilan.nomsPublies[0];
  assert.equal(signalement.sorte, 'caracteres');
  assert.equal(signalement.publie, tokenCssVariable(joinTokenPath('Couleurs', nom)));
  return signalement;
}

test('Le témoin ASCII reçoit une proposition qui conserve le nom CSS publié', () => {
  const signalement = calculer('taille+grande');
  assert.equal(signalement.propose, 'taille-grande');
  assert.equal(tokenCssVariable(joinTokenPath('Couleurs', signalement.propose)), signalement.publie);
});

for (const nom of ['cœur bleu', '日本 x']) {
  test(`La proposition pour « ${nom} » conserve le nom CSS publié ou reste absente`, () => {
    const signalement = calculer(nom);
    if (signalement.propose === undefined) return;
    assert.equal(
      tokenCssVariable(joinTokenPath('Couleurs', signalement.propose)),
      signalement.publie,
      `La proposition « ${signalement.propose} » doit garder le nom CSS de « ${nom} ».`,
    );
  });
}

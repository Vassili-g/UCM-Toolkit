/** Un renommage qui retire un groupe de tête ne doit pas montrer comme retirés les segments qui restent. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, ElementDeTest, poserLeDom } from '../tests/aides/domDeTest';
import { creerLigneDeChangement } from '../src/ui/Changement';

poserLeDom();

const cheminDe = (ancienNom: string, nom: string): ElementDeTest => {
  const ligne = comme(creerLigneDeChangement({ nature: 'renommee', signe: 'type-color', nom, ancienNom }));
  return ligne.children[0].children[1];
};
const segments = (chemin: ElementDeTest): [string, string][] =>
  chemin.children.map((segment) => [[...segment.classes].join('+'), segment.textContent]);

test('retirer le groupe de tête ne barre que ce groupe', () => {
  const chemin = cheminDe('couleur/marque/500', 'marque/500');
  const anciens = segments(chemin).filter(([classe]) => classe === 'seg-ancien').map(([, texte]) => texte);
  const nouveaux = segments(chemin).filter(([classe]) => classe === 'seg-nouveau').map(([, texte]) => texte);
  assert.ok(!anciens.includes('500'), `le segment final « 500 » reste dans le nouveau nom mais est barré : ${JSON.stringify(segments(chemin))}`);
  assert.deepEqual(anciens, ['couleur'], `seul « couleur » part : ${JSON.stringify(segments(chemin))}`);
  assert.deepEqual(nouveaux, [], `aucun segment n'arrive : ${JSON.stringify(segments(chemin))}`);
});

test('témoin : le cas couvert par le dépôt reste exact', () => {
  assert.deepEqual(segments(cheminDe('a/x', 'a/b/c')), [['seg-ancien', 'x'], ['seg-nouveau', 'b'], ['seg-nouveau', 'c']]);
});

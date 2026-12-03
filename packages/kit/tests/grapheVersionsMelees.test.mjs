/** Graphe de contrats aux versions mêlées, sans accès à une forge. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { contrat140 } from './contrats-fabriques.mjs';
import { contratDeBase15 } from './banc/contrats-15.mjs';
import { validerGrapheDesContrats, refusDuGrapheDesContrats } from '../src/lecteurs/validation-graphe-contrats.mjs';
import { verdictDeVersion } from '../src/lecteurs/version-contrat.mjs';
import { resoudreVueDuVariant } from '../src/lecteurs/variant-views.mjs';

const document = (contrat) => ({ chemin: `${contrat.name}.contract.json`, contrat });
function relier(hote, cible) {
  hote.composes = [{ component: cible.name, figmaLayer: cible.name }];
  hote.viewStructures[hote.structure.view].children = [{ slot: 'dependance', composes: cible.name }];
  const vue = hote.variants[0].view;
  hote.viewComposes = { c: hote.composes };
  hote.variantViews[vue].composes = 'c';
}
const messages = (documents) => [...validerGrapheDesContrats(documents).values()].flat();

for (const versions of [[15, 14], [14, 15]]) {
  test(`un hôte ${versions[0]}.0 peut dépendre d'un contrat ${versions[1]}.0`, () => {
    const hote = versions[0] === 15 ? contratDeBase15() : contrat140();
    const cible = versions[1] === 15 ? contratDeBase15() : contrat140();
    hote.name = 'Lanterne'; cible.name = 'Flambeau';
    relier(hote, cible);
    assert.equal(verdictDeVersion(hote.meta.contractVersion), 'ok');
    assert.equal(verdictDeVersion(cible.meta.contractVersion), 'ok');
    assert.deepEqual(messages([document(hote), document(cible)]), []);
    assert.deepEqual(refusDuGrapheDesContrats([document(hote), document(cible)]), { refus: [], incomplets: [] });
    assert.ok(resoudreVueDuVariant(hote, hote.variants[0]));
  });
}

test('une dépendance absente produit un constat nommé', () => {
  const hote = contratDeBase15(); relier(hote, { name: 'Absent' });
  assert.match(messages([document(hote)]).join('\n'), /Absent/);
});

test('un cycle de composition est nommé sur ses deux contrats', () => {
  const a = contratDeBase15(); a.name = 'Lanterne';
  const b = contrat140(); b.name = 'Flambeau';
  relier(a, b); relier(b, a);
  const erreurs = validerGrapheDesContrats([document(a), document(b)]);
  for (const liste of erreurs.values()) assert.match(liste.join('\n'), /Cycle.*Lanterne|Cycle.*Flambeau/);
});

test('un cycle de valeurs préférées ne provoque aucune récursion', () => {
  const a = contratDeBase15(); a.name = 'Lanterne'; a.meta.figma.componentKey = 'cle-a';
  const b = contrat140(); b.name = 'Flambeau'; b.meta.figma.componentKey = 'cle-b';
  a.props.choix = { type: 'instance-swap', preferredValues: [{ type: 'COMPONENT_SET', key: 'cle-b' }] };
  b.props = { choix: { type: 'instance-swap', preferredValues: [{ type: 'COMPONENT_SET', key: 'cle-a' }] } };
  assert.deepEqual(messages([document(a), document(b)]), []);
  assert.ok(resoudreVueDuVariant(a, a.variants[0]));
});

test('un contrat autonome homonyme d’une pièce ne remplace pas son propriétaire local', () => {
  const hote = contratDeBase15();
  const cible = contrat140(); cible.name = 'Volet';
  assert.deepEqual(messages([document(hote), document(cible)]), []);
  assert.equal(hote.pieces.Volet.name, '.Volet');
});

test('deux contrats peuvent déclarer chacun leur pièce Volet', () => {
  const a = contratDeBase15(); a.name = 'Lanterne';
  const b = contratDeBase15(); b.name = 'Flambeau';
  b.pieces.Volet.nodeId = 'autre-piece';
  assert.deepEqual(messages([document(a), document(b)]), []);
});

test('la version 16.0 est refusée par la porte de version avant résolution', () => {
  const hote = contratDeBase15(); hote.meta.contractVersion = '16.0';
  assert.equal(verdictDeVersion(hote.meta.contractVersion), 'recent');
});

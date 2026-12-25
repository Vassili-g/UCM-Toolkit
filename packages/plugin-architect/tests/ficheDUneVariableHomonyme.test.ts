/** Le lien « Afficher ces N variables » de la fiche d'une variable homonyme montre les N variables comptées. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexer } from '../src/indexation';
import { creerResolveur } from '../src/resolution';
import { modeleDeLaFiche } from '../src/ui/fiche/modele';
import { variablesTrouvees } from '../src/ui/recherche/resultats';
import type { Application } from '../src/ui/application';
import { alias, constructeur, couleur } from './fixtures';

// Deux variables homonymes `color/primary` dans deux collections ; X vise A, Y1 et Y2 visent B.
function releve() {
  const c = constructeur('Homonymes');
  c.collection('prim', 'Primitives', ['Valeur']);
  c.collection('theme', 'Theme', ['Valeur']);
  c.collection('usage', 'Usage', ['Valeur']);
  c.variable('A', 'prim', 'color/primary', 'COLOR', { Valeur: couleur('#FF0000') });
  c.variable('B', 'theme', 'color/primary', 'COLOR', { Valeur: couleur('#00FF00') });
  c.variable('X', 'usage', 'x', 'COLOR', { Valeur: alias('A') });
  c.variable('Y1', 'usage', 'y1', 'COLOR', { Valeur: alias('B') });
  c.variable('Y2', 'usage', 'y2', 'COLOR', { Valeur: alias('B') });
  return c.releve();
}

test('le lien « Afficher ces N variables » de la fiche montre exactement les N variables comptées', () => {
  const index = indexer(releve());
  const resolveur = creerResolveur(index);
  const app = {
    etat: { index, releveProvisoire: false },
    resultat: (id: string) => resolveur.resoudre(id, {}),
    renommages: { de: () => undefined },
  } as unknown as Application;
  const fiche = modeleDeLaFiche(app, 'A');
  assert.ok(fiche);
  assert.equal(fiche.utilisee.total, 1);
  const montrees = variablesTrouvees(index, fiche.utilisee.recherche, () => true, (v: { nom: string }) => v.nom).map((v) => v.id);
  assert.deepEqual(montrees, ['X'], `la fiche compte ${fiche.utilisee.total}, le tableau montre ${montrees.join(', ')}`);
});

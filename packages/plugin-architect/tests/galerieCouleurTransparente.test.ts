import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { ETATS } = require('../galerie/etats/styles.cjs');

for (const id of ['t-couleur-transparente', 't-couleur-transparente-gardee']) {
  test(`${id} : le relevé de l'explorateur garde bordure/assistant transparente, comme le constat`, () => {
    const etat = ETATS.find((candidat: { id: string }) => candidat.id === id);
    assert.ok(etat, `état ${id} absent`);
    const releve = etat.atteinte.find((pas: { message?: { type?: string } }) => pas.message?.type === 'releve').message.releve;
    const variable = releve.variables.find((candidate: { nom: string }) => candidate.nom === 'bordure/assistant');
    assert.ok(variable, 'bordure/assistant absente du relevé');
    const valeurs = Object.values(variable.valeurs) as Array<{ nature: string; couleur: { r: number; g: number; b: number; a: number } }>;
    assert.equal(valeurs.length, 4);
    for (const valeur of valeurs) {
      assert.equal(valeur.nature, 'couleur');
      assert.equal(valeur.couleur.a, 0, `le relevé montre bordure/assistant avec l'alpha ${valeur.couleur.a}, alors que la carte la dit transparente`);
    }
    const structure = etat.atteinte.at(-1).message;
    const tous = [...structure.constats, ...(structure.ignores.gardes ?? [])];
    assert.ok(tous.length > 0, 'le contrôle du kit doit produire le constat de couleur transparente');
  });
}

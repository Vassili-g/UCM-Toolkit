/** Le coût de lecture des tailles d'une library libre, avant le choix du chargement de P46 (3.7). */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { CatalogueDeReference } from '@ucm-kit/core/controles';
import { chargerLesTaillesLibres, chargerLesValeurs } from '../src/catalogue';
import { variableFigma } from './figmaDeTest';

test('3.7 mesure 3 000 variables dont 1 000 FLOAT, à froid et après prélecture', async (t) => {
  const variables = Array.from({ length: 3_000 }, (_, rang) => {
    const type = rang < 1_000 ? 'FLOAT' : 'COLOR';
    return variableFigma(`v${rang}`, 'mesures', `Tuile/${rang}`, type,
      { clair: type === 'FLOAT' ? rang + 1 : { r: 0, g: 0, b: 0, a: 1 } }, true);
  });
  const catalogue: CatalogueDeReference = {
    version: 1, architecture: 'libre', library: { nom: 'Atelier', cle: 'atelier' },
    collections: [{ cle: 'mesures', nom: 'Mesures', role: null, etat: 'lue', modes: [{ id: 'clair', nom: 'Clair' }] }],
    variables: variables.map((v) => ({
      cle: v.key, nom: v.name, collection: 'mesures', type: v.resolvedType as 'FLOAT' | 'COLOR', etat: 'non-chargee',
    })),
  };
  const parCle = new Map(variables.map((v) => [v.key, v]));
  const parId = new Map(variables.map((v) => [v.id, v]));
  let imports = 0;
  let identifiants = 0;
  const port = {
    async importVariableByKeyAsync(cle: string) {
      imports += 1;
      const variable = parCle.get(cle);
      assert.ok(variable);
      return variable;
    },
    async getVariableByIdAsync(id: string) {
      identifiants += 1;
      return parId.get(id) ?? null;
    },
  };
  const tailles = catalogue.variables.filter((v) => v.type === 'FLOAT').map((v) => v.cle);
  const froid = await chargerLesValeurs(port, catalogue, tailles);
  assert.equal(imports, 1_000);
  assert.equal(identifiants, 0);
  t.diagnostic(`À froid, FLOAT seuls : ${imports} imports, ${identifiants} lectures par identifiant.`);

  imports = 0;
  const relu = await chargerLesValeurs(port, froid.catalogue, tailles);
  assert.equal(imports + identifiants, 0);
  assert.deepEqual(relu.catalogue, froid.catalogue);
  t.diagnostic('Catalogue déjà chargé réutilisé : 0 appel supplémentaire, après les 1 000 appels initiaux.');

  let evites = 0;
  const prelecture = await chargerLesValeurs(port, catalogue, tailles, undefined, undefined,
    { sansImport: true, importsEvites: (n) => { evites += n; } });
  assert.equal(imports + identifiants, 0);
  assert.equal(evites, 1_000);
  assert.equal(prelecture.catalogue.variables.filter((v) => v.type === 'FLOAT' && v.etat === 'non-chargee').length, 1_000);
  t.diagnostic('Prélecture sans identifiants et sans import : 0 appel, 1 000 FLOAT non lus.');

  await chargerLesValeurs(port, catalogue, tailles, new Map(variables.map((v) => [v.key, v.id])));
  assert.equal(imports, 0);
  assert.equal(identifiants, 1_000);
  t.diagnostic(`Identifiants tous connus : ${imports} imports, ${identifiants} lectures par identifiant.`);

  imports = 0; identifiants = 0;
  const bornee = await chargerLesTaillesLibres(port, catalogue, new Map(variables.map((v) => [v.key, v.id])));
  assert.equal(imports, 0);
  assert.equal(identifiants, 200);
  assert.equal(bornee.variables.filter((v) => v.etat === 'presente').length, 200);
  assert.equal(bornee.variables.filter((v) => v.type === 'FLOAT' && v.etat === 'non-chargee').length, 800);
  t.diagnostic(`3.7 borné : ${imports} imports, ${identifiants} lectures par identifiant, 800 FLOAT non lus.`);

  identifiants = 0;
  const inconnue = await chargerLesTaillesLibres(port, catalogue, new Map());
  assert.equal(imports + identifiants, 0);
  assert.equal(inconnue.variables.filter((v) => v.etat === 'presente').length, 0);

  identifiants = 0;
  const refusee = await chargerLesTaillesLibres({ ...port, async getVariableByIdAsync() { identifiants += 1; throw new Error('Refus Figma'); } },
    catalogue, new Map(variables.map((v) => [v.key, v.id])));
  assert.equal(identifiants, 200);
  assert.equal(imports, 0);
  assert.equal(refusee.variables.filter((v) => v.etat === 'presente').length, 0);
  t.diagnostic('Identifiants refusés : 200 lectures, 0 import de repli.');
});

test('3.7 borne aussi les lectures des cibles d’alias hors du catalogue', async () => {
  const variables = Array.from({ length: 200 }, (_, rang) => variableFigma(`v${rang}`, 'mesures', `Tuile/${rang}`, 'FLOAT',
    { clair: { type: 'VARIABLE_ALIAS', id: `cible${rang}` } }, true));
  const catalogue: CatalogueDeReference = {
    version: 1, architecture: 'libre', library: { nom: 'Atelier', cle: 'atelier' }, collections: [],
    variables: variables.map((v) => ({ cle: v.key, nom: v.name, collection: 'mesures', type: 'FLOAT', etat: 'non-chargee' })),
  };
  const parId = new Map(variables.map((v) => [v.id, v]));
  let lectures = 0;
  const port = {
    async getVariableByIdAsync(id: string) { lectures += 1; return parId.get(id) ?? null; },
    async importVariableByKeyAsync(): Promise<never> { throw new Error('Import interdit'); },
  };
  await chargerLesTaillesLibres(port, catalogue, new Map(variables.map((v) => [v.key, v.id])));
  assert.equal(lectures, 200);
});

/** Vérifie le volume et les relations du fichier inventé destiné aux exports filtrés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { exporterLeFichier } from './fichierDeVariables';
import { fichierDeTaille } from './aides/fichierDeTaille';

function cibles(valeur: unknown): string[] {
  if (!valeur || typeof valeur !== 'object') return [];
  if ('type' in valeur && valeur.type === 'VARIABLE_ALIAS' && 'id' in valeur) {
    return [String(valeur.id)];
  }
  return Object.values(valeur).flatMap(cibles);
}

test('les comptes de la fixture correspondent aux collections, modes, types et alias', () => {
  const { fichier, collectionsDistantes, variablesDistantes, comptes } = fichierDeTaille();
  const variables = [...fichier.variables, ...variablesDistantes];
  assert.equal(fichier.variables.length, 3000);
  assert.deepEqual(fichier.collections.filter((entree) => !entree.isExtension).map((entree) => entree.modes.length), [5, 2, 4, 1, 1]);
  assert.deepEqual(collectionsDistantes.map((entree) => entree.modes.length), [1, 2]);
  assert.equal(variablesDistantes.length, comptes.variablesDistantes);
  const parCollection: Record<string, number> = {};
  const parMode: Record<string, number> = {};
  const parType: Record<string, number> = {};
  let aliases = 0;
  let chaines = 0;
  const parId = new Map(variables.map((entree) => [entree.id, entree]));
  for (const entree of variables) {
    parCollection[entree.variableCollectionId] = (parCollection[entree.variableCollectionId] ?? 0) + 1;
    parType[entree.resolvedType] = (parType[entree.resolvedType] ?? 0) + 1;
    for (const [mode, valeur] of Object.entries(entree.valuesByMode)) {
      parMode[mode] = (parMode[mode] ?? 0) + 1;
      for (const cible of cibles(valeur)) {
        aliases++;
        if (Object.values(parId.get(cible)?.valuesByMode ?? {}).some((suite) => cibles(suite).length > 0)) chaines++;
      }
    }
  }
  assert.deepEqual(parCollection, comptes.parCollection);
  assert.deepEqual(parMode, comptes.parMode);
  assert.deepEqual(parType, comptes.parType);
  assert.equal(aliases, comptes.alias);
  assert.equal(chaines, comptes.chaines);
  const extensions = fichier.collections.filter((entree) => entree.isExtension);
  assert.equal(extensions.length, 2);
  const descendante = extensions[1];
  assert.ok('parentVariableCollectionId' in descendante);
  assert.ok('rootVariableCollectionId' in descendante);
  assert.equal(descendante.parentVariableCollectionId, extensions[0].id);
  assert.equal(descendante.rootVariableCollectionId, 'theme');
  assert.equal(fichier.variables.filter((entree) => entree.name === 'color/collision').length, 2);
  assert.ok(fichier.variables.some((entree) => entree.resolvedType === 'FLOAT' && entree.scopes.includes('WIDTH_HEIGHT')));
  assert.ok(fichier.variables.some((entree) => entree.resolvedType === 'FLOAT' && entree.scopes.includes('ALL_SCOPES')));
  assert.deepEqual(cibles(parId.get('brands-30')!.valuesByMode['brands:0']), []);
  assert.deepEqual(cibles(parId.get('brands-30')!.valuesByMode['brands:1']), ['primitives-30']);
  assert.ok(fichier.textStyles.length > 0);
  for (const style of fichier.textStyles) {
    for (const id of cibles(style.boundVariables)) assert.ok(parId.has(id));
  }
});

test('deux constructions de la fixture sont égales', () => {
  assert.deepEqual(fichierDeTaille(), fichierDeTaille());
  assert.deepEqual(fichierDeTaille({ cibleIllisible: true }), fichierDeTaille({ cibleIllisible: true }));
});

test('les alias citent des variables connues, sauf la cible illisible activée', () => {
  for (const cibleIllisible of [false, true]) {
    const { fichier, variablesDistantes, cibleIllisibleId } = fichierDeTaille({ cibleIllisible });
    const parId = new Map([...fichier.variables, ...variablesDistantes].map((entree) => [entree.id, entree]));
    let absentes = 0;
    for (const entree of parId.values()) {
      for (const cible of cibles(entree.valuesByMode)) {
        const variable = parId.get(cible);
        if (!variable) {
          assert.equal(cibleIllisible, true);
          assert.equal(cible, cibleIllisibleId);
          absentes++;
        } else if (variablesDistantes.includes(variable)) {
          assert.equal(variable.remote, true);
          assert.ok(variable.key);
        }
      }
    }
    assert.equal(absentes, cibleIllisible ? 1 : 0);
    assert.equal(parId.has(cibleIllisibleId), false);
    for (const entree of variablesDistantes) assert.ok(entree.remote && entree.key);
  }
});

test('la chaîne de library fait deux sauts et finit sur une valeur', () => {
  const { variablesDistantes, chaineLibrary } = fichierDeTaille();
  const parId = new Map(variablesDistantes.map((entree) => [entree.id, entree]));
  assert.equal(chaineLibrary.length, 3);
  chaineLibrary.forEach((id, rang) => {
    const entree = parId.get(id)!;
    assert.equal(entree.remote, true);
    const valeur = Object.values(entree.valuesByMode)[0];
    assert.deepEqual(cibles(valeur), rang < 2 ? [chaineLibrary[rang + 1]] : []);
    if (rang === 2) assert.ok(valeur && typeof valeur === 'object' && 'r' in valeur);
  });
});

test('le moteur exporte la fixture sans exception', async (t) => {
  const { fichier } = fichierDeTaille();
  const debut = performance.now();
  const sortie = await exporterLeFichier({ fichier });
  t.diagnostic(`Export de 3 000 variables : ${(performance.now() - debut).toFixed(1)} ms`);
  assert.ok(sortie);
  await exporterLeFichier({ fichier: fichierDeTaille({ cibleIllisible: true }).fichier });
});

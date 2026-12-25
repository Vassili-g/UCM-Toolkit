import assert from 'node:assert/strict';
import test from 'node:test';
import { performance } from 'node:perf_hooks';
import { controlerLesAliasAttendus } from '../src/controles/aliasEntreCollections.js';
import type { CatalogueDeReference, VariableDuCatalogue } from '../src/controles/catalogue.js';

const modes = Array.from({ length: 5 }, (_, i) => ({ id: 'm' + i, nom: 'M' + i }));
function fichier(nombre = 500): CatalogueDeReference {
  const couleur = (i: number) => ({ r: (i % 256) / 255, g: Math.floor(i / 256) / 255, b: 0, a: 1 });
  const variables: VariableDuCatalogue[] = [];
  for (let i = 0; i < nombre; i++) variables.push({ cle: 'p' + i, nom: 'P' + i, collection: 'p', type: 'COLOR', etat: 'presente', valeurs: { m0: { valeur: couleur(i) } } });
  for (let i = 0; i < nombre * 3; i++) variables.push({ cle: 's' + i, nom: 'S' + i, collection: 's', type: 'COLOR', etat: 'presente', valeurs: Object.fromEntries(modes.map(({ id }) => [id, i < nombre ? { alias: 's' + (i + nombre) } : i < nombre * 2 ? { valeur: couleur(i - nombre) } : { alias: 'p' + (i - nombre * 2) }])) });
  return { version: 1, library: null, architecture: 'libre', collections: [{ cle: 'p', nom: 'P', role: null, etat: 'lue', modes: [modes[0]] }, { cle: 's', nom: 'S', role: null, etat: 'lue', modes }], variables };
}
const regles = [{ source: 'S', cible: 'P', type: 'COLOR' as const }, { source: 'S', cible: 'S', type: 'COLOR' as const }];
test('2000 variables et cinq modes restent sous 500 ms', () => {
  const catalogue = fichier();
  // Le meilleur de trois passages : une machine chargée ralentit un passage, un calcul devenu lent les ralentit tous.
  let ms = Infinity;
  let constats: ReturnType<typeof controlerLesAliasAttendus> = [];
  for (let passage = 0; passage < 3; passage += 1) {
    const debut = performance.now();
    constats = controlerLesAliasAttendus(catalogue, regles);
    ms = Math.min(ms, performance.now() - debut);
  }
  console.log('controlerLesAliasAttendus ms', ms);
  assert.equal(constats.length, 500);
  assert.ok(ms < 500, String(ms));
});
test('le calcul simple retrouve les candidats et retire les cycles internes', () => {
  const catalogue = fichier(4);
  const constats = controlerLesAliasAttendus(catalogue, regles);
  const saisies = catalogue.variables.filter(v => v.collection === 's' && Object.values(v.valeurs ?? {}).some(e => 'valeur' in e));
  assert.deepEqual(constats.map(c => c.faits.cle), saisies.map(v => v.cle));
  const resoudre = (cle: string, mode: string): unknown => {
    const variable = catalogue.variables.find(v => v.cle === cle)!;
    const entree = variable.valeurs?.[variable.collection === 'p' ? 'm0' : mode];
    return entree && ('valeur' in entree ? entree.valeur : resoudre(entree.alias, mode));
  };
  const reference = saisies.map(source => {
    const candidats = catalogue.variables.filter(cible => cible.cle !== source.cle && modes.every(mode => JSON.stringify(resoudre(cible.cle, mode.id)) === JSON.stringify(resoudre(source.cle, mode.id))));
    const atteint = (cle: string, vus = new Set<string>()): boolean => {
      if (cle === source.cle) return true;
      if (vus.has(cle)) return false;
      vus.add(cle);
      const variable = catalogue.variables.find(v => v.cle === cle)!;
      return Object.values(variable.valeurs ?? {}).some(e => 'alias' in e && atteint(e.alias, vus));
    };
    const duBas = candidats.filter(c => Object.values(c.valeurs ?? {}).every(e => 'valeur' in e));
    return (duBas.length ? duBas : candidats).filter(c => !atteint(c.cle)).map(c => c.cle);
  });
  for (const [i, constat] of constats.entries()) {
    assert.equal(constat.question, undefined);
    assert.deepEqual(constat.corrections?.map(c => c.apres.cle), modes.map(() => reference[i][0]));
  }
});

/** P58, 1.2. Renommages de dossiers dans une paire déclarée, sur des noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as controles from '../src/controles/index.js';
import type { CatalogueDeReference, ChoixDePaire, Constat } from '../src/controles/index.js';

const choix: ChoixDePaire = { collection: 'Nuage', a: 'a', b: 'b', choix: 'comparer', exceptions: [] };
function catalogue(dossiers = ['ancien'], candidats = ['nouveau'], parents = ['p'], feuilles = 15): CatalogueDeReference {
  return { version: 1, library: null, architecture: 'libre', collections: [{ cle: 'c', nom: 'Nuage', role: null, etat: 'lue', modes: [{ id: 'm', nom: 'Valeur' }] }],
    variables: parents.flatMap(parent => [['a', dossiers], ['b', candidats]].flatMap(([g, ds]) => (ds as string[]).flatMap(d => Array.from({ length: feuilles }, (_, i) => ({
      cle: `${g}/${parent}/${d}/${i}`, nom: `${g}/${parent}/${d}/f${i}`, collection: 'c', type: 'FLOAT' as const, etat: 'presente' as const, valeurs: { m: { valeur: i } },
    }))))) };
}
const cartes = (c: CatalogueDeReference, ch = choix) => controles.controlerLesPairesDeGroupes(c, [ch], { gardes: true }).filter(x => x.faits.genre === 'dossier-d-un-seul-cote');
const repondre = (c: CatalogueDeReference, carte: Constat, cle: string) => {
  const fn = (controles as any).corrigerLaQuestionDeDossier;
  assert.equal(typeof fn, 'function');
  return fn(c, carte, cle) as NonNullable<Constat['corrections']>;
};
test('un dossier de quinze feuilles donne quinze renommages exacts', () => {
  const [carte] = cartes(catalogue());
  assert.equal(carte.corrections?.length, 15);
  for (const [i, correction] of carte.corrections!.entries()) {
    assert.equal(correction.sorte, 'variable');
    assert.equal(correction.avant, `a/p/ancien/f${i}`);
    assert.equal(correction.aRelire.avant, correction.avant);
    assert.equal(correction.apres.nom, `a/p/nouveau/f${i}`);
  }
});
test('deux parents partagent une carte et trente corrections', () => {
  const lues = cartes(catalogue(['ancien'], ['nouveau'], ['p', 'q']));
  assert.equal(lues.length, 1);
  assert.equal(lues[0].corrections?.length, 30);
});
test('deux dossiers et deux candidats donnent quatre couples puis deux dossiers corrigés', () => {
  const c = catalogue(['f', 'g'], ['h', 'j'], ['p', 'q']);
  const [carte] = cartes(c);
  assert.equal(carte.question?.candidats.length, 4);
  assert.equal(carte.corrections, undefined);
  assert.equal(repondre(c, carte, carte.question!.candidats[0].cle!).length, 60);
  assert.deepEqual(repondre(c, carte, 'inconnu'), []);
});
test('deux dossiers et un candidat ne corrigent que le dossier choisi', () => {
  const c = catalogue(['f', 'g'], ['h']);
  const [carte] = cartes(c);
  assert.equal(carte.question?.candidats.length, 2);
  assert.equal(repondre(c, carte, carte.question!.candidats[0].cle!).length, 15);
});
test('sans feuille commune de même type, aucune proposition', () => {
  for (const types of [false, true]) {
    const c = catalogue();
    for (const v of c.variables.filter(v => v.nom.startsWith('b/'))) {
      if (types) v.type = 'STRING'; else v.nom += 'z';
    }
    const [carte] = cartes(c);
    assert.equal(carte.corrections, undefined);
    assert.equal(carte.question, undefined);
  }
});
test('un nom occupé retire le dossier entier', () => {
  const c = catalogue();
  c.variables.push({ ...c.variables[0], cle: 'occupee', nom: 'a/p/nouveau/f0' });
  const lues = cartes(c);
  assert.ok(lues.every(carte => !carte.corrections?.length && !carte.question));
});
test('un constat gardé ne propose rien', () => {
  const c = catalogue();
  const [carte] = cartes(c);
  const [gardee] = cartes(c, { ...choix, exceptions: [String(carte.faits.exception)] });
  assert.equal(gardee.corrections, undefined);
  assert.equal(gardee.question, undefined);
});
test('le renommage bijectif des segments conserve le nombre des propositions', () => {
  for (const ds of [['f'], ['f', 'g']]) {
    const c = catalogue(ds, ['h', 'j']);
    let ch = choix;
    const compter = () => cartes(c, ch).map(x => [x.corrections?.length ?? 0, x.question?.candidats.length ?? 0]);
    const avant = compter();
    for (const v of c.variables) v.nom = v.nom.split('/').map(s => `z${s}`).join('/');
    c.collections[0].nom = 'zNuage';
    ch = { ...choix, collection: 'zNuage', a: 'za', b: 'zb' };
    assert.deepEqual(compter(), avant);
  }
});
test('plus de douze couples ne donnent pas de question', () => {
  const [carte] = cartes(catalogue(['f', 'g', 'h', 'j'], ['k', 'l', 'n', 'o']));
  assert.equal(carte.question, undefined);
  assert.equal(carte.corrections, undefined);
});

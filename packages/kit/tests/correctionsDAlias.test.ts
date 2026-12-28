/** Les priorités d'alias K2 se prouvent sur des collections et des noms inventés. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesAliasAttendus, corrigerLaQuestionDAlias } from '../src/controles/aliasEntreCollections.js';
import { controlerLesPairesDeGroupes, type ChoixDePaire } from '../src/controles/pairesDeGroupes.js';
import type { CatalogueDeReference, VariableDuCatalogue, ValeurDeMode } from '../src/controles/catalogue.js';

const modes = ['u', 'v', 'w'].map(id => ({ id, nom: id }));
const collection = (cle: string, ids = ['m']) => ({ cle, nom: cle, role: null, etat: 'lue' as const, modes: ids.map(id => ({ id, nom: id })) });
const variable = (cle: string, collection: string, valeurs: Record<string, ValeurDeMode>, nom = cle, type: VariableDuCatalogue['type'] = 'FLOAT'): VariableDuCatalogue =>
  ({ cle, nom, collection, valeurs, type, etat: 'presente' });
const valeur = (n = 8): ValeurDeMode => ({ valeur: n });
const alias = (cle: string): ValeurDeMode => ({ alias: cle });
const regles = [{ source: 'S', cible: 'T', type: null, dossiers: [{ dossier: 'z', choix: 'signaler' as const }] }];
const catalogue = (...variables: VariableDuCatalogue[]): CatalogueDeReference => ({ version: 1, architecture: 'libre', library: null,
  collections: [collection('S', modes.map(m => m.id)), collection('T'), collection('F'), collection('L')], variables });
const constater = (c: CatalogueDeReference, paires: readonly ChoixDePaire[] = []) => controlerLesAliasAttendus(c, regles, paires).find(c => c.faits.cle === 'x')!;
const cible = (c: ReturnType<typeof constater> | undefined, mode = 'u') => c?.corrections?.find(k => k.cible.mode === mode)?.apres.cle;

for (const n of [8, 12]) test(`A reprend la cible des autres modes ou la propose après la valeur exacte, valeur ${n}`, () => {
  const c = constater(catalogue(variable('x', 'S', { u: valeur(), v: alias('a'), w: alias('a') }), variable('a', 'T', { m: valeur(n) }), variable('b', 'T', { m: valeur() })));
  assert.equal(cible(c), n === 8 ? 'a' : undefined);
  assert.equal(c.faits.memeQueLesAutresModes, 'oui');
  assert.equal(c.faits.renduIdentique, 'oui');
  if (n !== 8) assert.deepEqual(c.question?.candidats.map(c => [c.cle, c.raison, c.valeur]), [['b', 'meme-valeur', 8], ['a', 'autres-modes', 12]]);
  if (n !== 8) assert.ok(c.faits.valeurAvant !== undefined && c.faits.valeurApres !== undefined);
});

test('A conserve le rendu quand la cible interne varie dans les modes déjà aliasés', () => {
  const c = catalogue(variable('x', 'S', { u: valeur(), v: alias('a'), w: alias('a') }), variable('a', 'S', { u: valeur(), v: valeur(12), w: valeur(14) }, 'p/a'));
  const constat = controlerLesAliasAttendus(c, [{ source: 'S', cible: 'S', type: null, dossiers: [{ dossier: 'p', choix: 'voulu' }] }]).find(c => c.faits.cle === 'x')!;
  assert.equal(cible(constat), 'a');
  assert.equal(constat.faits.renduIdentique, 'oui');
});

for (const alpha of [1, 0.5]) test(`A donne la valeur résolue de la cible avec opacité, alpha saisi ${alpha}`, () => {
  const bleu = { r: 0.3, g: 0.4, b: 0.5, a: 1 };
  const c = catalogue(variable('x', 'S', { u: { valeur: { ...bleu, a: alpha } }, v: alias('a'), w: alias('a') }, 'x', 'COLOR'),
    variable('a', 'T', { m: { alias: 'f', opacite: { fraction: 0.5 } } }, 'a', 'COLOR'), variable('f', 'F', { m: { valeur: bleu } }, 'f', 'COLOR'));
  const constat = constater(c);
  assert.equal(JSON.parse(String(constat.faits.valeurApres)).a, 0.5);
  assert.equal(constat.faits.renduIdentique, alpha === 0.5 ? 'oui' : 'non');
});

test('A laisse les deux modes et les alias différents à la recherche actuelle', () => {
  const autresModes: Record<string, ValeurDeMode>[] = [{ v: alias('a') }, { v: alias('a'), w: alias('c') }];
  for (const autres of autresModes) {
    const c = catalogue(variable('x', 'S', { u: valeur(), ...autres }), variable('a', 'T', { m: valeur(12) }), variable('b', 'T', { m: valeur() }), variable('c', 'T', { m: valeur(14) }));
    if (!('w' in autres)) c.collections[0].modes = modes.slice(0, 2);
    assert.equal(cible(constater(c)), 'b');
    assert.equal(constater(c).faits.memeQueLesAutresModes, undefined);
  }
});

test('A refuse un type différent et une valeur saisie avec opacité', () => {
  const x = variable('x', 'S', { u: valeur(), v: alias('a'), w: alias('a') });
  const c = catalogue(x, variable('a', 'T', { m: valeur() }, 'a', 'STRING'));
  assert.equal(cible(constater(c)), undefined);
  c.variables[1].type = 'FLOAT';
  x.valeurs!.u = { ...valeur(), opacite: { fraction: 0.5 } };
  assert.equal(constater(c).faits.memeQueLesAutresModes, undefined);
});

test('le choix déclaré du dossier précède A', () => {
  const c = catalogue(variable('x', 'S', { u: valeur(), v: alias('a'), w: alias('a') }), variable('a', 'T', { m: valeur() }, 'p/a'), variable('b', 'T', { m: valeur() }, 'q/b'));
  const [constat] = controlerLesAliasAttendus(c, [{ ...regles[0], modesDesDossiers: [{ dossier: 'q', mode: 'u' }] }]);
  assert.equal(cible(constat), 'b');
});

test('B rétablit un intermédiaire et conserve les corrections des valeurs saisies', () => {
  const c = constater(catalogue(variable('x', 'S', { u: alias('f'), v: valeur() }), variable('f', 'F', { m: valeur() }), variable('a', 'T', { m: alias('f') })));
  assert.deepEqual(c.corrections?.map(k => [k.cible.mode, k.apres.cle]), [['u', 'a'], ['v', 'a']]);
  assert.equal(c.corrections?.[0].aRelire.avant, 'f');
  assert.equal(c.corrections?.[0].aRelire.valeurSaisie, undefined);
  assert.equal(c.faits.renduIdentique, 'oui');
});

test('B pose une question entre deux intermédiaires et la réponse remplace l’alias', () => {
  const c = catalogue(variable('x', 'S', { u: alias('f') }), variable('f', 'F', { m: valeur() }), variable('a', 'T', { m: alias('f') }), variable('b', 'T', { m: alias('f') }));
  const constat = constater(c);
  assert.deepEqual(constat.question?.candidats.map(c => c.cle), ['a', 'b']);
  assert.equal(corrigerLaQuestionDAlias(c, constat, 'b')[0]?.aRelire.avant, 'f');
});

test('la réponse B conserve la correction déjà trouvée dans un autre mode', () => {
  const c = catalogue(variable('x', 'S', { u: alias('f'), v: valeur(9) }), variable('f', 'F', { m: valeur() }), variable('a', 'T', { m: alias('f') }),
    variable('b', 'T', { m: alias('f') }), variable('c', 'T', { m: valeur(9) }));
  const constat = constater(c);
  assert.equal(cible(constat, 'v'), 'c');
  assert.deepEqual(corrigerLaQuestionDAlias(c, constat, 'b').map(k => [k.cible.mode, k.apres.cle]), [['u', 'b'], ['v', 'c']]);
});

test('B refuse un autre type, une chaîne indirecte et une boucle', () => {
  for (const changement of ['type', 'chaine', 'boucle']) {
    const c = catalogue(variable('x', 'S', { u: alias('f') }), variable('f', 'F', { m: valeur() }), variable('a', 'T', { m: alias('f') }), variable('g', 'F', { m: alias('f') }));
    if (changement === 'type') c.variables[2].type = 'STRING';
    if (changement === 'chaine') c.variables[2].valeurs!.m = alias('g');
    if (changement === 'boucle') c.variables[1].valeurs!.m = alias('x');
    assert.equal(cible(constater(c)), undefined);
  }
});

test('B compare tous les modes de la cible', () => {
  const c = catalogue(variable('x', 'S', { u: alias('f') }), variable('f', 'F', { m: valeur() }), variable('a', 'T', { m: alias('f'), n: valeur(12) }));
  c.collections[1].modes.push({ id: 'n', nom: 'n' });
  assert.equal(cible(constater(c)), 'a');
  assert.equal(constater(c).faits.renduIdentique, 'non');
});

test('B garde sa correction quand un autre mode reste sans candidat', () => {
  const c = constater(catalogue(variable('x', 'S', { u: alias('f'), v: valeur(37) }), variable('f', 'F', { m: valeur() }), variable('a', 'T', { m: alias('f') })));
  assert.deepEqual(c.corrections?.map(k => k.cible.mode), ['u']);
});

test('B garde l’opacité portée par l’alias dans la comparaison', () => {
  const bleu = { r: 0.3, g: 0.4, b: 0.5, a: 1 };
  const c = catalogue(variable('x', 'S', { u: { alias: 'f', opacite: { fraction: 0.5 } } }, 'x', 'COLOR'),
    variable('f', 'F', { m: { valeur: bleu } }, 'f', 'COLOR'), variable('a', 'T', { m: alias('f') }, 'a', 'COLOR'));
  assert.equal(constater(c).faits.renduIdentique, 'oui');
  c.variables[2].valeurs!.m = { alias: 'f', opacite: { fraction: 0.5 } };
  assert.equal(constater(c).faits.renduIdentique, 'non');
});

test('D préfère le seul candidat cité par une autre variable de la source', () => {
  const c = catalogue(variable('x', 'S', { u: valeur() }), variable('a', 'T', { m: valeur() }), variable('b', 'T', { m: valeur() }), variable('voisine', 'S', { u: alias('a') }));
  assert.equal(cible(constater(c)), 'a');
  c.variables[3].collection = 'L';
  assert.equal(constater(c).question?.candidats.length, 2);
});

test('D ne compte pas les alias du constat et refuse deux candidats déjà cités', () => {
  const c = catalogue(variable('x', 'S', { u: valeur() }), variable('a', 'T', { m: valeur() }), variable('b', 'T', { m: valeur() }));
  assert.equal(constater(c).question?.candidats.length, 2);
  c.variables.push(variable('j', 'S', { u: alias('a'), v: alias('b') }));
  assert.equal(constater(c).question?.candidats.length, 2);
});

test('la cible qu’un autre mode de la variable cite répond à sa propre question (P58, 9.4)', () => {
  const c = catalogue(variable('x', 'S', { u: valeur(), v: alias('a') }), variable('a', 'T', { m: valeur() }), variable('b', 'T', { m: valeur() }));
  assert.equal(constater(c).question, undefined);
  assert.equal(cible(constater(c)), 'a');
});

test('D demande confirmation pour FLOAT à tous les scopes sans voisine du dossier en règle', () => {
  const c = catalogue(variable('x', 'S', { u: valeur() }, 'z/x'), variable('a', 'T', { m: valeur() }));
  c.variables[1].scopes = ['ALL_SCOPES'];
  assert.equal(constater(c).faits.sansVoisineEnRegle, 'oui');
  c.variables.push(variable('j', 'S', { u: alias('a'), v: alias('a'), w: alias('a') }, 'autre/j'));
  assert.equal(constater(c).faits.sansVoisineEnRegle, 'oui');
  c.variables[2].nom = 'z/j';
  assert.equal(constater(c).faits.sansVoisineEnRegle, undefined);
});

test('la réponse à une question garde la prudence sur les scopes du nombre choisi', () => {
  const c = catalogue(variable('x', 'S', { u: valeur() }), variable('a', 'T', { m: valeur() }), variable('b', 'T', { m: valeur() }));
  c.variables[1].scopes = ['ALL_SCOPES'];
  const constat = constater(c);
  assert.equal(corrigerLaQuestionDAlias(c, constat, 'a').length, 1);
  assert.equal(constat.faits.sansVoisineEnRegle, 'oui');
});

const paire: ChoixDePaire = { collection: 'T', a: 'p', b: 'q', choix: 'comparer', exceptions: [] };
function avecPaire(n = 8) {
  return catalogue(variable('x', 'S', { u: valeur(), v: alias('b') }), variable('a', 'T', { m: valeur(n) }, 'p/feuille'), variable('b', 'T', { m: valeur(12) }, 'q/feuille'),
    ...Array.from({ length: 3 }, (_, i) => variable(`j${i}`, 'S', { u: alias('a'), v: alias('b') })));
}
for (const n of [8, 10]) test(`C suit la paire déclarée, valeur ${n}`, () => {
  const c = constater(avecPaire(n), [paire]);
  assert.equal(cible(c), 'a');
  assert.equal(c.faits.paireDeGroupes, 'oui');
  assert.equal(c.faits.renduIdentique, n === 8 ? 'oui' : 'non');
});
test('C remplace aussi un alias hors de la paire', () => {
  const c = avecPaire(); c.variables[0].valeurs!.u = alias('f'); c.variables.push(variable('f', 'F', { m: valeur() }));
  assert.equal(cible(constater(c, [paire])), 'a');
  assert.equal(constater(c, [paire]).corrections?.[0].aRelire.avant, 'f');
});
test('C ne déduit rien sans déclaration, pour une paire indépendante ou sous trois quarts', () => {
  const c = avecPaire(10);
  for (const paires of [[], [{ ...paire, choix: 'independants' as const }]]) assert.equal(cible(constater(c, paires)), undefined);
  c.variables[3].valeurs!.u = alias('b');
  assert.equal(cible(constater(c, [paire])), undefined);
});

test('C ne prend ni un autre type, ni deux jumeaux, ni les usages d’une autre collection', () => {
  for (const cas of ['type', 'jumeaux', 'autre-source']) {
    const c = avecPaire(10);
    if (cas === 'type') c.variables[1].type = 'STRING';
    if (cas === 'jumeaux') c.variables.push({ ...c.variables[1], cle: 'doublon' });
    if (cas === 'autre-source') for (const v of c.variables.slice(3)) v.collection = 'L';
    assert.equal(cible(constater(c, [paire])), undefined);
  }
});

test('C reste disponible lorsque les autres modes ne désignent pas une cible unique pour A', () => {
  const c = avecPaire(10);
  c.variables[0].valeurs!.w = alias('f');
  c.variables.push(variable('f', 'F', { m: valeur() }));
  assert.equal(cible(constater(c, [paire])), 'a');
});

for (const n of [8, 10]) test(`E mesure le rendu des alias entre groupes, valeur ${n}`, () => {
  const c = catalogue(variable('x', 'T', { m: alias('b') }, 'p/x'), variable('a', 'T', { m: valeur(n) }, 'p/feuille'), variable('b', 'T', { m: valeur() }, 'q/feuille'));
  const constat = controlerLesPairesDeGroupes(c, [paire]).find(c => c.faits.cle === 'x')!;
  assert.equal(constat.corrections?.[0].apres.cle, 'a');
  assert.equal(constat.faits.renduIdentique, n === 8 ? 'oui' : 'non');
});

test('E refuse le cochage si un autre mode de la cible diffère', () => {
  const c = catalogue(variable('x', 'T', { m: alias('b'), n: alias('b') }, 'p/x'), variable('a', 'T', { m: valeur(), n: valeur(10) }, 'p/feuille'), variable('b', 'T', { m: valeur(), n: valeur() }, 'q/feuille'));
  c.collections[1].modes.push({ id: 'n', nom: 'n' });
  assert.equal(controlerLesPairesDeGroupes(c, [paire]).find(c => c.faits.cle === 'x')!.faits.renduIdentique, 'non');
});

test('la réponse garde la question d’un constat dont un autre mode suit la paire déclarée', () => {
  const c = catalogue(variable('x', 'S', { u: valeur(), v: alias('b'), w: valeur(20) }), variable('a', 'T', { m: valeur() }, 'p/feuille'), variable('b', 'T', { m: valeur(12) }, 'q/feuille'),
    variable('c1', 'T', { m: valeur(20) }, 'un'), variable('c2', 'T', { m: valeur(20) }, 'deux'),
    ...Array.from({ length: 3 }, (_, i) => variable(`j${i}`, 'S', { u: alias('a'), v: alias('b') })));
  const constat = constater(c, [paire]);
  assert.equal(constat.faits.paireDeGroupes, 'oui');
  assert.deepEqual(constat.question?.candidats.map(k => k.cle), ['c1', 'c2']);
  assert.deepEqual(corrigerLaQuestionDAlias(c, constat, 'c2', [paire]).map(k => [k.cible.mode, k.apres.cle]), [['u', 'a'], ['w', 'c2']]);
});


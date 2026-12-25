/** P60, lot 3.4 : ce que le tableau montre pour une carte de noms (recherche, section 4). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { nomsChangesALaPublication } from '@ucm-kit/core/nommage';
import type { QuestionVue, TermeVue } from '../src/messages/nomenclature';
import { calculerLeBilanDirect } from '../src/nomenclature/calcul';
import {
  designationDesRenommages, designationDUneCollection, designationDUneQuestion, designationDUnNomPublie, estDansLaCollection,
} from '../src/ui/tokens/designationDesNoms';
import { BLEU, aucune, lire, poser, variables, vue, type Monde } from './aides/designations';
import { constructeur } from './fixtures';
import { FIXTURES, entreeDeFixture, type FixtureDeNomenclature } from './outils/fixturesDeNomenclature';

const variable = (id: string): string => JSON.stringify(['variable', id]);
const collection = (id: string): string => JSON.stringify(['collection', id]);
const lignes = (...identites: string[]) => identites.map((id) => ({ id }));
const dossier = (id: string) => ({ sorte: 'dossier', collection: id, groupe: [], modes: [] });
const INTROUVABLE = aucune('introuvable');
/** Nomenclature analyse toutes les collections du relevé. */
const toutes = (index: ReturnType<typeof lire>['index']) => new Set(index.releve.collections.map(({ id }) => id));

const terme = (mot: string): TermeVue => ({ mot, nombre: 0, ucm: false, exemples: [] });
const ecriture = (mot: TermeVue): QuestionVue => ({ type: 'ecriture-du-terme', cle: '', indice: 'faute', terme: mot, proposition: [], reference: null, effet: null });
const paire = (a: string, b: string): QuestionVue => ({ type: 'paire', cle: '', indice: 'synonymes', termes: [terme(a), terme(b)], propose: 0, cibleCommune: null, effet: null });

function monde(): Monde {
  const c = constructeur();
  c.collection('A', 'components', ['m']);
  c.collection('B', 'Color Brands', ['m']);
  c.collection('L', 'library', ['m'], { distante: true });
  for (const nom of ['card/gap', 'card/space', 'card/fill']) poser(c, 'A', nom, { m: BLEU });
  poser(c, 'B', 'brand/gap', { m: BLEU });
  poser(c, 'L', 'far/gap', { m: BLEU });
  return c;
}

test('un groupe de renommages désigne ses variables, sans doublon, dans l’ordre du relevé', () => {
  const { index } = lire(monde());
  assert.deepEqual(
    designationDesRenommages(lignes(variable('B/brand/gap'), variable('A/card/space'), variable('A/card/gap'), variable('A/card/gap')), index),
    variables(vue('A', 'card/gap'), vue('A', 'card/space'), vue('B', 'brand/gap')),
  );
});

test('un identifiant que le relevé ne connaît plus sort de la désignation, sans repli sur le nom', () => {
  const { index } = lire(monde());
  assert.deepEqual(designationDesRenommages(lignes(variable('supprimee'), variable('A/card/gap')), index), variables(vue('A', 'card/gap')));
  // `card/gap` est le nom d'une variable présente, pas son identifiant.
  assert.deepEqual(designationDesRenommages(lignes(variable('card/gap'), 'A/card/gap', 'pas du JSON'), index), INTROUVABLE);
  assert.deepEqual(designationDesRenommages([], index), INTROUVABLE);
});

test('le renommage d’une collection désigne la collection ; les variables l’emportent sur elle', () => {
  const { index } = lire(monde());
  assert.deepEqual(designationDesRenommages(lignes(collection('B')), index), dossier('B'));
  assert.deepEqual(designationDesRenommages(lignes(collection('B'), variable('A/card/gap')), index), variables(vue('A', 'card/gap')));
  assert.deepEqual(designationDesRenommages(lignes(collection('A'), collection('B')), index), INTROUVABLE);
  assert.deepEqual(designationDesRenommages(lignes(collection('supprimee')), index), INTROUVABLE);
});

test('une collection et la question sur une collection désignent la collection par son identité', () => {
  const { index } = lire(monde());
  const question: QuestionVue = { type: 'collection', cle: `collection:${collection('B')}`, nom: 'Color Brands', nombre: 1, proposee: null };
  assert.deepEqual(designationDUneQuestion(question, index, toutes(index)), dossier('B'));
  assert.deepEqual(designationDUneCollection(collection('B'), index), dossier('B'));
  assert.deepEqual(designationDUneCollection(variable('B'), index), INTROUVABLE);
  assert.deepEqual(designationDUneQuestion({ ...question, cle: `collection:${collection('supprimee')}` }, index, toutes(index)), INTROUVABLE);
});

test('un nom publié désigne sa variable', () => {
  const { index } = lire(monde());
  assert.deepEqual(designationDUnNomPublie({ id: variable('A/card/fill') }, index), variables(vue('A', 'card/fill')));
  assert.deepEqual(designationDUnNomPublie({ id: variable('supprimee') }, index), INTROUVABLE);
});

test('une question désigne les variables locales qui emploient un de ses termes', () => {
  const { index } = lire(monde());
  assert.deepEqual(designationDUneQuestion(paire('gap', 'space'), index, toutes(index)), variables(vue('A', 'card/gap'), vue('A', 'card/space'), vue('B', 'brand/gap')));
  assert.deepEqual(designationDUneQuestion(ecriture(terme('fill')), index, toutes(index)), variables(vue('A', 'card/fill')));
  assert.deepEqual(designationDUneQuestion(ecriture(terme('absent')), index, toutes(index)), INTROUVABLE);
});

test('P60 5.4b : les variables d’une collection que Nomenclature n’analyse pas sortent de la question', () => {
  const { index } = lire(monde());
  assert.deepEqual(designationDUneQuestion(paire('gap', 'space'), index, new Set(['A'])), variables(vue('A', 'card/gap'), vue('A', 'card/space')));
  assert.deepEqual(designationDUneQuestion(paire('gap', 'space'), index, new Set()), INTROUVABLE);
});

test('P60 5.4b : un terme de deux mots retrouve le segment qui les colle ou les sépare, non l’un des deux mots seul', () => {
  const c = constructeur();
  c.collection('A', 'components', ['m']);
  for (const nom of ['StressTest/fill', 'stressTest/line', 'stress_test/gap', 'stress-test/ring', 'stress/fill', 'test/stress', 'MyStressTestCard/fill']) poser(c, 'A', nom, { m: BLEU });
  const { index } = lire(c);
  assert.deepEqual(designationDUneQuestion(ecriture(terme('stress-test')), index, toutes(index)), variables(
    vue('A', 'StressTest/fill'), vue('A', 'stressTest/line'), vue('A', 'stress_test/gap'), vue('A', 'stress-test/ring'), vue('A', 'MyStressTestCard/fill'),
  ));
});

// ---------- Sur les fixtures de Nomenclature ----------

/** Le relevé d'une fixture : mêmes identifiants, mêmes noms. */
function releveDe(fixture: FixtureDeNomenclature) {
  const c = constructeur();
  for (const { id, name } of fixture.collections) c.collection(id, name, ['m']);
  for (const [id, nom, de] of fixture.variables) c.variable(id, de, nom, 'COLOR', { m: BLEU });
  return lire(c).index;
}

const nomsDe = (issue: ReturnType<typeof designationDUneQuestion>): string[] => (issue.sorte === 'variables' ? issue.variables.map(({ nom }) => nom) : []);

test('les identités que Nomenclature écrit se retrouvent dans le relevé : lignes et noms publiés', async () => {
  let lues = 0;
  let publies = 0;
  for (const fixture of FIXTURES) {
    const index = releveDe(fixture);
    const entree = await entreeDeFixture(fixture);
    for (const groupe of calculerLeBilanDirect(entree).groupes.filter(({ variables: nombre }) => nombre > 0)) {
      assert.equal(nomsDe(designationDesRenommages(groupe.apercu, index)).length, groupe.apercu.length, `${fixture.nom} ${groupe.cle}`);
      lues += 1;
    }
    for (const nom of nomsChangesALaPublication(entree.inventaire)) {
      assert.deepEqual(nomsDe(designationDUnNomPublie(nom, index)), [nom.nom], fixture.nom);
      publies += 1;
    }
  }
  assert.ok(lues > 0 && publies > 0, `${lues} groupes, ${publies} noms publiés`);
});

test('sur les fixtures de Nomenclature, le filtre de l’arbre retient chaque renommage dans sa collection et dans aucune autre', async () => {
  let retenus = 0;
  for (const fixture of FIXTURES) {
    const index = releveDe(fixture);
    const { groupes } = calculerLeBilanDirect(await entreeDeFixture(fixture));
    for (const ligne of groupes.flatMap(({ apercu }) => apercu)) {
      const collections = [...index.collections.values()].filter(({ id }) => estDansLaCollection(ligne.id, id, index));
      assert.equal(collections.length, 1, `${fixture.nom} ${ligne.ancien}`);
      const [laSienne] = collections;
      assert.ok(laSienne!.nom === ligne.ancien || index.releve.variables.some(({ nom, collection: id }) => nom === ligne.ancien && id === laSienne!.id), ligne.ancien);
      retenus += 1;
    }
  }
  assert.ok(retenus > 0);
  const { index } = lire(monde());
  assert.equal(estDansLaCollection('A/card/gap', 'A', index), false, 'un identifiant Figma n’est pas une identité');
  assert.equal(estDansLaCollection(variable('A/card/gap'), 'A', null), false);
});

test('sur les fixtures de Nomenclature, le nombre désigné pour un terme est `terme.nombre`, que la carte affiche', async () => {
  let compares = 0;
  for (const fixture of FIXTURES) {
    const index = releveDe(fixture);
    const bilan = calculerLeBilanDirect(await entreeDeFixture(fixture));
    const analysees = new Set(bilan.collections.filter(({ analysee }) => analysee).map(({ id }) => id));
    for (const question of bilan.questions) {
      if (question.type === 'collection') continue;
      for (const lu of question.type === 'paire' ? question.termes : [question.terme]) {
        compares += 1;
        assert.equal(nomsDe(designationDUneQuestion(ecriture(lu), index, analysees)).length, lu.nombre, `${fixture.nom} ${lu.mot}`);
      }
    }
  }
  assert.ok(compares >= 10, `${compares} termes comparés`);
});

test('une forme tolérée du terme ne compte pas : la question porte sur le mot écrit', () => {
  const c = constructeur();
  c.collection('A', 'components', ['m']);
  for (const nom of ['bouton/hover', 'bouton/hovered']) poser(c, 'A', nom, { m: BLEU });
  assert.deepEqual(designationDUneQuestion(ecriture(terme('hover')), lire(c).index, new Set(['A'])), variables(vue('A', 'bouton/hover')));
});

test('les noms d’un relevé se découpent une fois pour toutes les questions', () => {
  const { index } = lire(monde());
  let lectures = 0;
  const variables = index.releve.variables.map((origine) => Object.defineProperty({ ...origine }, 'nom', { get() { lectures += 1; return origine.nom; } }));
  const suivi = { ...index, releve: { ...index.releve, variables } };
  const analysees = toutes(index);
  assert.deepEqual(designationDUneQuestion(ecriture(terme('absent')), suivi, analysees), INTROUVABLE);
  const premiere = lectures;
  assert.ok(premiere > 0);
  designationDUneQuestion(paire('ailleurs', 'inconnu'), suivi, analysees);
  assert.equal(lectures, premiere);
});

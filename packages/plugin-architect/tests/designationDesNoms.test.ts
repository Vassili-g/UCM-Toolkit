/** P60, lot 3.4 : ce que le tableau montre pour une carte de noms (recherche, section 4). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { nomsChangesALaPublication } from '@ucm-kit/core/nommage';
import type { QuestionVue, TermeVue } from '../src/messages/nomenclature';
import { calculerLeBilanDirect } from '../src/nomenclature/calcul';
import {
  designationDesRenommages, designationDUneCollection, designationDUneQuestion, designationDUnNomPublie,
} from '../src/ui/tokens/designationDesNoms';
import { BLEU, aucune, lire, poser, variables, vue, type Monde } from './aides/designations';
import { constructeur } from './fixtures';
import { FIXTURES, entreeDeFixture, type FixtureDeNomenclature } from './outils/fixturesDeNomenclature';

const variable = (id: string): string => JSON.stringify(['variable', id]);
const collection = (id: string): string => JSON.stringify(['collection', id]);
const lignes = (...identites: string[]) => identites.map((id) => ({ id }));
const dossier = (id: string) => ({ sorte: 'dossier', collection: id, groupe: [], modes: [] });
const INTROUVABLE = aucune('introuvable');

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
  assert.deepEqual(designationDUneQuestion(question, index), dossier('B'));
  assert.deepEqual(designationDUneCollection(collection('B'), index), dossier('B'));
  assert.deepEqual(designationDUneCollection(variable('B'), index), INTROUVABLE);
  assert.deepEqual(designationDUneQuestion({ ...question, cle: `collection:${collection('supprimee')}` }, index), INTROUVABLE);
});

test('un nom publié désigne sa variable', () => {
  const { index } = lire(monde());
  assert.deepEqual(designationDUnNomPublie({ id: variable('A/card/fill') }, index), variables(vue('A', 'card/fill')));
  assert.deepEqual(designationDUnNomPublie({ id: variable('supprimee') }, index), INTROUVABLE);
});

test('une question désigne les variables locales qui emploient un de ses termes', () => {
  const { index } = lire(monde());
  assert.deepEqual(designationDUneQuestion(paire('gap', 'space'), index), variables(vue('A', 'card/gap'), vue('A', 'card/space'), vue('B', 'brand/gap')));
  assert.deepEqual(designationDUneQuestion(ecriture(terme('fill')), index), variables(vue('A', 'card/fill')));
  assert.deepEqual(designationDUneQuestion(ecriture(terme('absent')), index), INTROUVABLE);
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

test('sur les fixtures de Nomenclature, le nombre désigné pour un terme est `terme.nombre`, que la carte affiche', async () => {
  let compares = 0;
  for (const fixture of FIXTURES) {
    const index = releveDe(fixture);
    for (const question of calculerLeBilanDirect(await entreeDeFixture(fixture)).questions) {
      if (question.type === 'collection') continue;
      for (const lu of question.type === 'paire' ? question.termes : [question.terme]) {
        compares += 1;
        assert.equal(nomsDe(designationDUneQuestion(ecriture(lu), index)).length, lu.nombre, `${fixture.nom} ${lu.mot}`);
      }
    }
  }
  assert.ok(compares >= 10, `${compares} termes comparés`);
});

test('une forme tolérée du terme ne compte pas : la question porte sur le mot écrit', () => {
  const c = constructeur();
  c.collection('A', 'components', ['m']);
  for (const nom of ['bouton/hover', 'bouton/hovered']) poser(c, 'A', nom, { m: BLEU });
  assert.deepEqual(designationDUneQuestion(ecriture(terme('hover')), lire(c).index), variables(vue('A', 'bouton/hover')));
});

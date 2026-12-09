/**
 * Les mentions distinguent le nom « ou » des mots de la phrase.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '../src/messages/commun';
import { poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

import { carteDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { carteDeQuestion } from '../src/ui/questions/modele';
import { TEXTES } from '../src/ui/textes';
import { texteDeLaMention } from '../src/ui/mentions';

const constat = (code: Constat['code'], faits: Constat['faits'], reste: Partial<Constat> = {}): Constat =>
  ({ id: code, code, type: 'verifier', famille: 'contraste', variants: [], layers: ['L1'], faits, ...reste } as Constat);

const CONTEXTE_DE_QUESTIONS = { composant: 'Boite', layers: new Map([['L1', 'ou']]), variants: [] } as never;
const CONTEXTE_A_FAIRE: ContexteDAFaire = { composant: 'Button', variants: [], layers: new Map([['L1', 'ou']]) };

test('la question C86 pose ou en mention dans son titre et sa ligne grise', () => {
  const carte = carteDeQuestion(
    constat('C86', { calque: 'ou', ancienne: 'Boite/Info/Colors/Text', token: 'Boite/Info/Colors/Text' }, { famille: 'structure', question: { id: 'q', candidats: [{ cle: 'k', nom: 'Boite/Info/Color/text' }] } } as never),
    CONTEXTE_DE_QUESTIONS,
  );
  assert.ok(carte);
  assert.equal(carte.titreEnTexte, 'Lier le layer ou à Info/Color/text ?');
  assert.ok(carte.titre.some((morceau) => typeof morceau === 'object' && 'mention' in morceau && morceau.mention.sorte === 'layer' && texteDeLaMention(morceau.mention) === 'ou'));
  assert.match(carte.meta, /^Le layer ou est lié à /);
  assert.equal(carte.reponseEnTexte({ apres: { nom: 'Boite/Info/Color/text' } } as never), 'ou sera lié à `Info/Color/text`.');
});

test('la question C29 proche sur un layer « ou » met le nom entre guillemets dans le titre', () => {
  const carte = carteDeQuestion(
    constat('C29', { calque: 'ou', champ: 'width', valeur: 10, proche: 1 }, { famille: 'structure', question: { id: 'q', candidats: [{ cle: 'a', nom: 'Boite/Size/w-8', valeur: 8 }] } } as never),
    CONTEXTE_DE_QUESTIONS,
  );
  assert.ok(carte);
  assert.match(carte.titreEnTexte, /^Le width de ou vaut 10 px/);
});

test('la carte du texte trop petit et sa ligne de lieu nomment le layer entre guillemets', () => {
  const carte = carteDAFaire(constat('C49', { calque: 'ou', fontSize: 10, seuil: 12 }), CONTEXTE_A_FAIRE);
  assert.equal(carte.phrase, 'Le layer ou a un font size de 10 px. UCM recommande au moins 12 px.');
  const [composant, ...reste] = carte.lieu;
  assert.equal(typeof composant === 'object' && 'mention' in composant && composant.mention.sorte, 'composant', 'sans variants, le lieu cite le composant');
  assert.equal(reste[0], ', ');
  assert.ok(typeof reste[1] === 'object' && 'mention' in reste[1] && reste[1].mention.sorte === 'layer');
});

test('le layer label conserve son nom dans la mention', () => {
  const carte = carteDAFaire(constat('C49', { calque: 'label', fontSize: 10, seuil: 12 }), CONTEXTE_A_FAIRE);
  assert.match(carte.phrase, /^Le layer label a un font size/);
});

test('les gabarits de layers prennent la citation déjà formée', () => {
  const citation = '\u00010\u0002';
  assert.equal(TEXTES.questionsDuComposant.sansVariable(citation), `Le layer ${citation} n’est lié à aucune variable. `);
  assert.equal(TEXTES.carteDuComposant.masquage(citation, 'layer', null), `Le layer ${citation} est masqué.`);
  assert.equal(TEXTES.aFaireDuComposant.peintureSansToken('fill', citation), `Le fill du layer ${citation} n’est lié à aucun token.`);
});

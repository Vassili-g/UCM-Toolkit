import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLesGenresPhysiques, corrigerLaQuestionDAlias, lireLesCiblesDAlias, type CatalogueDeReference, type RegleDAlias, type VariableDuCatalogue } from '../src/controles/index.js';

const BLEU = { r: 0.2, g: 0.4, b: 0.8, a: 1 };
const GRIS = { r: 0.9, g: 0.9, b: 0.9, a: 1 };
const clair = { id: 'clair', nom: 'clair' };
const sombre = { id: 'sombre', nom: 'sombre' };
const unMode = [{ id: 'm', nom: 'Valeur' }];
const CIBLE = 'Teintes, Marque';
const collection = (cle: string, modes = unMode) => ({ cle, nom: cle, role: null, modes, etat: 'lue' as const });
const variable = (cle: string, nom: string, col: string, valeurs: VariableDuCatalogue['valeurs'], type: VariableDuCatalogue['type'] = 'COLOR'): VariableDuCatalogue =>
  ({ cle, nom, collection: col, type, etat: 'presente', valeurs });
const fichier = (): CatalogueDeReference => ({ version: 1, library: null, architecture: 'libre', collections: [collection(CIBLE), collection('Interface', [clair, sombre])], variables: [
  variable('azur', 'azur/500', CIBLE, { m: { valeur: BLEU } }),
  variable('bleu', 'bleu/500', CIBLE, { m: { valeur: BLEU } }),
  variable('gris', 'gris/100', CIBLE, { m: { valeur: GRIS } }),
  variable('accent', 'fond/accent', 'Interface', { clair: { valeur: BLEU }, sombre: { valeur: BLEU } }),
] });
const regle: RegleDAlias = { source: 'Interface', cible: CIBLE, type: 'COLOR' };

test('une cible dont le nom porte une virgule se relit entière et la réponse à la question corrige', () => {
  const c = fichier();
  const [constat] = controlerLesGenresPhysiques(c, [regle]).filter(({ faits }) => faits.genre === 'alias-attendu');
  assert.ok(constat?.question, 'la question est posée');
  assert.deepEqual(constat.question.candidats.map(({ cle }) => cle), ['azur', 'bleu']);
  const reponse = corrigerLaQuestionDAlias(c, constat, 'azur');
  assert.deepEqual(reponse.map(({ cible, apres }) => [cible.mode, apres?.cle]), [['clair', 'azur'], ['sombre', 'azur']]);
});

test('la lecture des cibles garde le nom entier', () => {
  const [constat] = controlerLesGenresPhysiques(fichier(), [regle]).filter(({ faits }) => faits.genre === 'alias-attendu');
  assert.deepEqual(lireLesCiblesDAlias(constat), [CIBLE]);
});

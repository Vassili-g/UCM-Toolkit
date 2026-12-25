/**
 * Un calque dont la lecture a levé (enfants ou liaisons) se range dans `lecture.erreurs`,
 * mais la vue Composant doit le dire au designer, comme elle compte les calques non lus au-delà de la borne.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { LectureDeComposant } from '../src/composant';
import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';
import { lireLeComposant } from '../src/lectureDuComposant';
import { atelierDeCalques, collectionFigma, portDeTest, variableFigma } from './figmaDeTest';

poserLeDom();
Object.defineProperty(globalThis, 'parent', { configurable: true, value: { postMessage: () => {} } });

import { etatInitial } from '../src/ui/etat';
import { creerVueComposant } from '../src/ui/vues/composant';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
const peinture = (variable: string) => ({ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias(variable) } });

function port() {
  return portDeTest(
    [collectionFigma('c', 'Composants', ['Valeur'], ['fond', 'base'])],
    [variableFigma('fond', 'c', 'carte/fond', 'COLOR', { 'c:Valeur': alias('base') }), variableFigma('base', 'c', 'rouge', 'COLOR', { 'c:Valeur': { r: 1, g: 0, b: 0, a: 1 } })],
  ).port;
}

function texteDeLaVue(lecture: LectureDeComposant): string {
  const etat = etatInitial();
  etat.disposition = 'etroite';
  etat.composant.selection = { id: lecture.sujet.id, portee: lecture.calques[0].id } as never;
  etat.composant.selectionConnue = true;
  let demande = 1;
  const app = { etat, nouvelleDemande: () => (demande += 1), annoncer() {}, servirDeModele() {} };
  const vue = creerVueComposant(app as never);
  vue.activer();
  vue.recevoirLecture(etat.composant.demande, lecture);
  return comme(vue.element).textContent;
}

test('un sous-arbre dont les enfants ne se lisent pas : la vue dit que la lecture est incomplète', async () => {
  const a = atelierDeCalques();
  // `children` lève : le sous-arbre de `cadre` reste hors de la lecture.
  const champs = { fills: [peinture('fond')], get children(): unknown { throw new Error('enfants illisibles'); } };
  const cadre = a.calque('cadre', 'FRAME', Object.defineProperties({}, Object.getOwnPropertyDescriptors(champs)));
  const racine = a.calque('racine', 'COMPONENT', { name: 'Alert', fills: [peinture('fond')] }, [cadre]);

  const issue = await lireLeComposant(a.port(port()), racine, { annulee: () => false });
  assert.equal(issue.statut, 'lu');
  if (issue.statut !== 'lu') return;
  const lecture = issue.lecture;
  assert.deepEqual(lecture.erreurs, [{ calque: 'cadre', message: 'enfants illisibles' }], 'la lecture range bien l’erreur');
  assert.equal(lecture.calquesNonLus, 0);

  const avecErreur = texteDeLaVue(lecture);
  const commeComplete = texteDeLaVue({ ...lecture, erreurs: [] });
  assert.notEqual(avecErreur, commeComplete, 'la vue montre une lecture en erreur exactement comme une lecture complète');
});

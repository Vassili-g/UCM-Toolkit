/**
 * Une feuille publiée dont `$value` vaut null doit donner le point bloquant
 * des valeurs absentes (FORMAT.md, « Une valeur absente »), même quand la table des modes n'a aucun null
 * parce que deux modes se normalisent pareil.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { rapprocherLeChoix } from '../src/tokens/choix';
import { releverLesCollections } from '../src/tokens/collections';
import { construireLesTokens } from '../src/tokens/exportTokens';
import { verifierLExport } from '../src/tokens/contenuConstruit';
import { empreinteDuTexte } from 'ucm-plugin-socle/src/composant/contract/mesure';
import { alias, collection, variable } from './fichierDeVariables';
import { avecDesCles, lectureDuFichier } from './aides/lectureDuFichier';
import { bloquantsDe, estLePointDesValeursAbsentes } from './aides/pointsBloquants';

test('une $value null sous des modes en collision donne le point bloquant des valeurs absentes', () => {
  const mesures = collection('c', 'Mesures', ['Mode A', 'mode-a'], 'mode-a');
  const taille = variable(mesures, 'v', 'taille', 'FLOAT', [12, alias('supprimee')]);
  const lecture = lectureDuFichier(avecDesCles({ collections: [mesures], variables: [taille], textStyles: [] }));
  const choix = rapprocherLeChoix(releverLesCollections(lecture), null);
  const sortie = construireLesTokens(lecture, choix);
  const feuille = JSON.parse(sortie.content).mesures.taille;
  // Préalable du scénario : la feuille publie bien `$value: null`.
  assert.equal(feuille.$value, null);
  const absentes = bloquantsDe(sortie).filter(estLePointDesValeursAbsentes).flatMap((point) => point.elements ?? []);
  assert.ok(absentes.some((element) => element.startsWith('Mesures / taille')), `points bloquants : ${JSON.stringify(bloquantsDe(sortie))}`);
  const verdict = verifierLExport(lecture, choix, empreinteDuTexte(sortie.content));
  assert.equal(verdict.ok, false, 'verifierLExport doit refuser la publication');
});

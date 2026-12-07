/**
 * P34, lot 3.1 : l'analyse d'Architect assemble le contrat 15.0 par `assemblerEn15`, sur le résultat du moteur qu'elle a déjà calculé, et
 * le garde pour la pose du sceau (lot 3.2). Le contrat est celui que l'Exporter publie, hors `meta` ; une pièce interne analysée seule
 * n'en assemble aucun, son hôte la décrit dans `pieces`. Le composant est inventé : `BaliseAction`, deux variantes, la pièce `.anneau`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { empreinteDuContrat } from '@ucm-kit/core/protocoles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import type { Contract } from '@ucm-kit/core/format';

import { calqueDe } from '../../plugin-socle/tests/generateur/capacites';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../plugin-socle/tests/generateur/types';
import { analyseCourante, analyseFinalisee, contratDeLAnalyse, sessionDesAnalyses } from '../src/sandbox/analyse';
import { analyserDocument } from './generateur/analyserDocument';

/** `BaliseAction`, deux variantes, qui pose deux fois la pièce `.anneau` (deux variantes aussi). */
function baliseAction(): DocumentGenere {
  const doc = dessinerLaboratoire('boite');
  calqueDe(doc, 'jeu').name = 'BaliseAction';
  calqueDe(doc, 'cellule').name = '.anneau';
  return doc;
}

/** La déclaration du fichier en full UCM : seule elle fait assembler le contrat. */
const UCM = texteDeLArchitectureDuFichier(true);

const sansMeta = (contrat: Contract): Omit<Contract, 'meta'> => {
  const { meta: _meta, ...reste } = JSON.parse(JSON.stringify(contrat)) as Contract;
  return reste;
};

test('le contrat d’Architect égale celui que l’Exporter publie pour BaliseAction et sa pièce .anneau, hors meta', async () => {
  const publie = (await analyserLeDessin(baliseAction())).contrat as Contract;
  await analyserDocument(baliseAction(), { declaration: UCM });
  const identite = analyseCourante();
  assert.ok(identite, 'une analyse courante');
  const assemble = contratDeLAnalyse(identite);
  assert.ok(assemble, 'Architect assemble le contrat');

  assert.equal(assemble.name, 'BaliseAction');
  assert.deepEqual(assemble.variants.length, 2, 'deux variantes');
  assert.deepEqual(Object.values(assemble.pieces ?? {}).map(({ name }) => name), ['.anneau'], 'la pièce que le contrat décrit');
  assert.deepEqual(sansMeta(assemble), sansMeta(publie));
  assert.equal(empreinteDuContrat(assemble), empreinteDuContrat(publie), 'l’empreinte du contrat brut égale celle du contrat publié');
});

for (const [fichier, declaration] of [['libre', texteDeLArchitectureDuFichier(false)], ['sans déclaration', '']] as const) {
  test(`un fichier ${fichier} n’assemble aucun contrat : le sceau ne sert que le mode full UCM`, async () => {
    await analyserDocument(baliseAction(), { declaration });
    const identite = analyseCourante();
    assert.ok(identite && analyseFinalisee(identite), 'l’analyse est finie');
    assert.equal(contratDeLAnalyse(identite), null);
  });
}

test('une pièce analysée seule n’assemble aucun contrat : celui de son hôte la décrit', async () => {
  const doc = baliseAction();
  doc.selection = ['cellule'];
  const analyse = await analyserDocument(doc, { hotes: true, declaration: UCM });
  assert.notEqual(analyse.statut, 'arretee');
  const identite = analyseCourante();
  assert.ok(identite, 'une analyse courante');
  assert.ok(analyseFinalisee(identite), 'l’analyse de la pièce est finie : l’absence de contrat n’est pas celle d’une analyse inachevée');
  assert.equal(contratDeLAnalyse(identite), null);
});

test('l’entrée de session retient le contrat assemblé', async () => {
  await analyserDocument(baliseAction(), { declaration: UCM });
  const assemble = contratDeLAnalyse(analyseCourante()!);
  assert.ok(assemble);
  const session = sessionDesAnalyses();
  const entree = session.entree(session.sujets()[0] ?? '');
  assert.ok(entree, 'la session promeut l’analyse complète');
  assert.equal(entree.sorties.contrat, assemble);
});

test('la durée de l’analyse avec le contrat assemblé se relève, sans seuil', async (t) => {
  const durees: number[] = [];
  for (let rang = 0; rang < 5; rang += 1) durees.push((await analyserDocument(baliseAction(), { declaration: UCM })).dureeMs);
  const tries = [...durees].sort((a, b) => a - b);
  t.diagnostic(`durée de l'analyse de BaliseAction (5 passes, ms) : ${durees.map((d) => d.toFixed(1)).join(' ; ')} ; médiane ${tries[2].toFixed(1)}`);
});

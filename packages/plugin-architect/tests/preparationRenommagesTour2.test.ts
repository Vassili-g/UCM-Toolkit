/**
 * Tour 2 de P37 (zone Préparation) : N-T2-2, le refus du rangement qui suit des renommages dit ces renommages ; N-T2-3, un relevé borné
 * ne fait renommer aucun calque. Le parcours va de `sandbox/preparation.ts` jusqu'à `ecriture/noms-de-calques.ts`, sur le double d'écriture.
 * Harnais de `preparationDesNoms.test.ts`, composant inventé.
 */
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

import type { CatalogueDeReference, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { ecrireLeLot } from '../src/ecriture/liaisons';
import type { PluginMessage } from '../src/messages';
import { commencerUneAnalyse, reinitialiserLAnalyse, retenirLesCorrections } from '../src/sandbox/analyse';
import type { Contexte } from '../src/sandbox/contexte';
import { traiterAvec, type Acces } from '../src/sandbox/preparation';
import { atelierDEcriture } from './figmaDeTest';

import { PALETTES, rouge, reponses, calque, fichier, layer, releve, catalogue, banc, analyserLeDocument } from './outils/banc-preparation-des-noms';
beforeEach(() => reinitialiserLAnalyse());


import { TEXTES_PREPARATION } from '../src/ui/textes/preparation';

test('témoin : rangement accepté, le message `preparations` porte le bilan des deux renommages', async () => {
  const monde = fichier();
  const b = banc(monde);
  const identite = analyserLeDocument(b, () => 'Frame 12');
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' }, ranger: true }, b.contexte);
  assert.deepEqual(b.dernier('preparations').renommages, { calques: 2, sautes: [] });
});

test('N-T2-2 : un rangement refusé après les renommages rend leur bilan dans le refus', async () => {
  const monde = fichier();
  const b = banc(monde);
  const identite = analyserLeDocument(b, () => 'Frame 12');
  (b.contexte.figma.clientStorage as { setAsync: unknown }).setAsync = async () => { throw new Error('quota du poste atteint'); };
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' }, ranger: true }, b.contexte);
  assert.deepEqual(monde.a.journal, ['nom:danger:f:badge', 'nom:success:f:badge', 'commitUndo']);
  const plan = b.dernier('plan-de-preparation');
  assert.equal(plan.refus, 'rangement-impossible');
  assert.deepEqual(plan.renommages, { calques: 2, sautes: [] });
});

test('N-T2-2 : un refus sans renommage ne porte pas de bilan', async () => {
  const monde = fichier();
  const b = banc(monde);
  const identite = analyserLeDocument(b, () => 'Frame 12');
  (b.contexte.figma.clientStorage as { setAsync: unknown }).setAsync = async () => { throw new Error('quota du poste atteint'); };
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' }, ranger: false }, b.contexte);
  assert.equal(b.dernier('plan-de-preparation').renommages, undefined);
});

test('N-T2-2 : le panneau dit le nombre de layers renommés et le Ctrl+Z', () => {
  const dit = TEXTES_PREPARATION.preparationRenommesSansRangement;
  assert.match(dit(2, false), /^2 layers ont été renommés dans le fichier.*Ctrl\+Z dans Figma pour défaire ces renommages\.$/);
  assert.match(dit(1, false), /^1 layer a été renommé.*défaire ce renommage\.$/);
  assert.match(dit(0, true), /Figma a pu renommer des layers.*Ctrl\+Z/);
});

/** Le relevé a lu `danger` et `success` ; `warning`, troisième variant du fichier, est hors budget. */
function relevePartiel(): ReleveDeComposant {
  const lu = releve(() => 'Frame 12');
  return { ...lu, proprietes: [{ ...lu.proprietes[0], valeurs: [...PALETTES, 'warning'] }, lu.proprietes[1]], lecture: { layersLus: 2, layersNonLus: 1, variantsNonLus: ['warning'], manquees: [] } };
}

test('N-T2-3 : un relevé borné ne fait pas renommer une partie des variants par la Préparation', async () => {
  const monde = fichier();
  const jeu = monde.a.layer('jeu', 'COMPONENT_SET', { name: 'Alert' });
  const troisieme = monde.a.layer('v-warning', 'COMPONENT', { name: 'Palette=warning' }, jeu);
  const frameNonLue = monde.a.layer('warning:f', 'FRAME', { name: 'Frame 12' }, troisieme);
  const b = banc(monde);
  const identite = commencerUneAnalyse('jeu-1', ['jeu'], b.contexte);
  retenirLesCorrections(identite, [], relevePartiel());
  await b.traiter({ type: 'preparer', analyse: identite, reponses: { ...reponses, 'nom:Frame 12': 'badge' }, ranger: true }, b.contexte);
  const noms = [...monde.frames.map((frame) => String(frame.name)), String(frameNonLue.name)];
  assert.deepEqual(noms, ['Frame 12', 'Frame 12', 'Frame 12']);
  assert.deepEqual(monde.a.journal, []);
  assert.deepEqual(b.dernier('plan-de-preparation').plan?.nomsRefuses, [{ question: 'nom:Frame 12', raison: 'lecture-incomplete' }]);
});

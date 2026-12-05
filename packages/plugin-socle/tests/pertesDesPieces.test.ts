/** Une interaction sous une instance garde sa perte au chemin du renvoi imbriqué. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { pertesDuContrat } from '../src/composant/contract/pertesDesPieces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie } from './generateur/capacites';
import type { Contract } from '@ucm-kit/core/format';

for (const cible of ['aucune', 'propre-piece', 'autre-jeu'] as const) {
  test(`CHANGE_TO d’une instance imbriquée, cible ${cible}`, async () => {
    const doc = dessinerLaboratoire('imbrique');
    if (cible !== 'aucune') {
      calqueDe(doc, idDeCopie('pose', 'interieur-0')).props.reactions = [{
        trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', navigation: 'CHANGE_TO', destinationId: cible === 'propre-piece' ? 'perle-1' : 'cellule-1', transition: null }],
      }];
    }
    await analyserLeDessin(doc, async ({ interne, contrat }) => {
      const analyses = [...interne.pourLaPublication.pieces.values()];
      const proprietaires = [{ analyse: interne, conflitsDeRole: [] }, ...analyses.map((analyse) => ({
        cle: Object.entries((contrat as Contract).pieces ?? {}).find(([, entree]) => entree.nodeId === analyse.pourLaPublication.componentSet.id)![0],
        analyse, conflitsDeRole: [],
      }))];
      const resultat = pertesDuContrat({ contrat, proprietaires, tokensDApercu: new Map(), apercusEnDur: new Set() });
      const reactions = resultat.diagnostics.filter((d) => d.figma?.property === 'reactions');
      // Une seule perte, au renvoi imbriqué : le renvoi parent ne relève pas la racine d'une pièce qu'il pose (défaut H1 de 10.4h).
      assert.deepEqual(reactions.map((d) => d.contractPath), cible === 'aucune' ? [] : ['variants[0].pieces[0].pieces[0]']);
      if (cible !== 'aucune') {
        assert.ok(reactions.every((d) => d.code === 'UCM_PORTABLE_PROJECTION_WARNING'));
        assert.equal(resultat.partiel, true);
      }
    });
  });
}

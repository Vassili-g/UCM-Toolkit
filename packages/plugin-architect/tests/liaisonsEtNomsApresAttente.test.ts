/** Les gardes des liaisons et des noms de valeurs après les lectures de Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Correction } from '@ucm-kit/core/controles';
import { texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { ecrireLeLot, ecrireLesLiaisons, ecrireLesLiaisonsSansEffet, type ApiDeLiaisons } from '../src/ecriture/liaisons';
import { ecrireLesNomsDeValeurs, type ApiDeNomsDeValeurs } from '../src/ecriture/noms-de-valeurs';
import { atelierDEcriture } from './figmaDeTest';

const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });

for (const liee of ['VariableID:marine/1:1', 'VariableID:marine/1:2']) {
  test(`une liaison vers une copie conserve son identifiant et relit la copie liée (${liee})`, async () => {
    const premiere = { id: 'VariableID:marine/1:1', key: 'marine', name: 'Marine/500' };
    const seconde = { ...premiere, id: 'VariableID:marine/1:2' };
    const a = atelierDEcriture({ lisibles: [premiere, seconde], importables: [premiere] });
    const layer = a.layer('layer', 'FRAME', { paddingLeft: 8, boundVariables: { paddingLeft: alias(liee) } });
    const correction: Correction = {
      id: 'liaison', sorte: 'liaison', cible: { layer: 'layer', champ: 'paddingLeft', variable: seconde.id },
      avant: seconde.name, apres: { cle: premiere.id, nom: premiere.name }, aRelire: { regle: 'Copie lue.', avant: seconde.name },
    };
    const resultat = await ecrireLesLiaisons([correction], a.api as unknown as ApiDeLiaisons);
    assert.deepEqual(resultat, liee === seconde.id ? { ecrites: ['liaison'], sautees: [] } : { ecrites: [], sautees: [{ id: 'liaison', motif: 'fait-faux' }] });
    assert.deepEqual(layer.boundVariables, { paddingLeft: alias(liee === seconde.id ? premiere.id : liee) });
    assert.equal(a.journal.some(l => l.startsWith('import:')), false);
  });
}

for (const changement of ['aucun', 'nom', 'cle', 'declaration'] as const) {
  test(`la liaison revalide la variable liée après import (${changement})`, async () => {
    const ancienne = { id: 'ancienne', key: 'k-ancienne', name: 'Rosace/Size/sm/padding-x' };
    const cible = { id: 'cible', key: 'k-cible', name: 'Rosace/Size/md/padding-x' };
    const a = atelierDEcriture({ importables: [cible] });
    const layer = a.layer('layer', 'FRAME', { paddingLeft: 8, boundVariables: { paddingLeft: alias(ancienne.id) } });
    let declaration = texteDeLArchitectureDuFichier(true);
    const correction: Correction = {
      id: 'liaison', sorte: 'liaison', cible: { layer: 'layer', champ: 'paddingLeft', variable: ancienne.key },
      avant: ancienne.name, apres: { cle: cible.key, nom: cible.name }, aRelire: { regle: 'liaisons', avant: ancienne.name },
    };
    const api = {
      ...a.api, root: { getSharedPluginData: () => declaration },
      variables: { ...a.api.variables, getVariableByIdAsync: async () => ancienne,
        importVariableByKeyAsync: async (cle: string) => {
          await Promise.resolve();
          if (changement === 'nom') ancienne.name = cible.name;
          if (changement === 'cle') ancienne.key = 'k-autre';
          if (changement === 'declaration') declaration = texteDeLArchitectureDuFichier(false);
          return a.api.variables.importVariableByKeyAsync(cle);
        },
      },
    } as unknown as ApiDeLiaisons;
    const resultat = await ecrireLesLiaisons([correction], api);
    // Une liaison s'écrit aussi hors structure UCM (P46) : une déclaration retirée pendant l'import ne la refuse plus.
    const ecrite = changement === 'aucun' || changement === 'declaration';
    assert.deepEqual(resultat, ecrite
      ? { ecrites: ['liaison'], sautees: [] }
      : { ecrites: [], sautees: [{ id: 'liaison', motif: 'fait-faux' }] });
    assert.deepEqual(layer.boundVariables, { paddingLeft: alias(ecrite ? cible.id : ancienne.id) });
  });
}

for (const route of ['delier', 'nom-de-valeur'] as const) {
  for (const retrait of [false, true]) {
    test(`${route} après lecture et changement de déclaration (retrait ${retrait})`, async () => {
      const rayon = { id: 'rayon', key: 'k-rayon', name: 'Radius/md' };
      const a = atelierDEcriture({ lisibles: [rayon] });
      const layer = a.layer('layer', 'FRAME', { cornerRadius: 6, fills: [], strokes: [], effects: [], clipsContent: false, boundVariables: { cornerRadius: alias(rayon.id) } });
      const jeu = { type: 'COMPONENT_SET', children: [{ name: 'Size=small' }] };
      let declaration = texteDeLArchitectureDuFichier(true);
      const changer = () => { if (retrait) declaration = texteDeLArchitectureDuFichier(false); };
      const api = {
        ...a.api, root: { getSharedPluginData: () => declaration },
        getNodeByIdAsync: async (id: string) => {
          await Promise.resolve();
          if (route === 'nom-de-valeur') { changer(); return jeu; }
          return a.api.getNodeByIdAsync(id);
        },
        variables: { ...a.api.variables, getVariableByIdAsync: async (id: string) => {
          await Promise.resolve(); changer(); return a.api.variables.getVariableByIdAsync(id);
        } },
      };
      const correction: Correction = route === 'delier'
        ? { id: 'correction', sorte: route, cible: { layer: 'layer', champ: 'cornerRadius', variable: rayon.key }, avant: rayon.name, apres: { nom: '', valeur: 0 }, aRelire: { regle: 'sans effet', avant: rayon.name } }
        : { id: 'correction', sorte: route, cible: { layer: 'jeu', champ: 'Size' }, avant: 'small', apres: { nom: 'sm' }, aRelire: { regle: 'nom', avant: 'small' } };
      const resultat = route === 'delier'
        ? await ecrireLesLiaisonsSansEffet([correction], api as unknown as ApiDeLiaisons)
        : await ecrireLesNomsDeValeurs([correction], api as unknown as ApiDeNomsDeValeurs);
      assert.deepEqual(resultat, retrait && route === 'nom-de-valeur'
        ? { ecrites: [], sautees: [{ id: 'correction', motif: 'non-ucm' }] }
        : { ecrites: ['correction'], sautees: [] });
      if (route === 'delier') {
        assert.equal(layer.cornerRadius, 0);
        assert.deepEqual(layer.boundVariables, {});
      } else assert.equal(jeu.children[0].name, retrait ? 'Size=small' : 'Size=sm');
    });
  }
}

for (const retrait of [false, true]) test(`C67 : déclaration ${retrait ? 'retirée' : 'gardée'} pendant la lecture du maître`, async () => {
  const a = atelierDEcriture();
  let declaration = texteDeLArchitectureDuFichier(true);
  const jeu = a.layer('tuile', 'COMPONENT_SET', { name: 'Tuile', remote: false });
  const hote = a.layer('a', 'COMPONENT', { name: 'État=a', remote: false }, jeu);
  const instance = a.layer('icone-a', 'INSTANCE', {
    name: 'icon', componentPropertyReferences: {},
    getMainComponentAsync: async () => {
      await Promise.resolve();
      if (retrait) declaration = texteDeLArchitectureDuFichier(false);
      return { key: 'fleche', parent: null, componentPropertyDefinitions: { 'Choix#1': { type: 'INSTANCE_SWAP' } } };
    },
  }, hote);
  let exposee = false;
  Object.defineProperty(instance, 'isExposedInstance', { get: () => exposee, set: (valeur: boolean) => { exposee = valeur; } });
  const correction = {
    id: 'C67:tuile', sorte: 'exposition-instance', cible: { layer: 'icone-a', layers: ['icone-a'] },
    avant: 'icon', apres: { nom: 'icon' },
    aRelire: { avant: 'icon', regle: '@icons modifiable', expositions: [{ layer: 'icone-a', parent: 'a', variant: 'a', maitre: 'fleche', nom: 'icon' }] },
  } as unknown as Correction;
  const api = { ...a.api, root: { ...a.api.root, getSharedPluginData: () => declaration } } as unknown as ApiDeLiaisons;
  const resultat = await ecrireLeLot([correction], {}, api);
  if (retrait) {
    assert.deepEqual(resultat.ecrites, [], 'la correction est annoncée écrite dans un fichier qui ne déclare plus UCM');
    assert.equal(exposee, false, 'l’instance est exposée dans un fichier qui ne déclare plus UCM');
    assert.deepEqual(resultat.sautees, [{ id: correction.id, motif: 'non-ucm' }]);
  } else {
    assert.deepEqual(resultat.ecrites, [correction.id]);
    assert.equal(exposee, true);
  }
});

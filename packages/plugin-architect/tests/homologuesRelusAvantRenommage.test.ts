import assert from 'node:assert/strict';
import test from 'node:test';
import { controlerLeNommageDesCalques } from '@ucm-kit/core/controles';
import type { ReleveDeComposant } from '@ucm-kit/core/controles';
import { ecrireLesNomsDeCalques } from '../src/ecriture/noms-de-calques';

async function appliquer(nombre: number, change?: number, lieu = false) {
  const layers = ['a', 'b', 'c'].slice(0, nombre).map(id => ({ id, name: 'Envoyer', type: 'TEXT', parent: null, remote: false, autoRename: true, componentPropertyReferences: { characters: 'Libelle#1:0' } }));
  const releve: ReleveDeComposant = { version: 1, jeu: { id: 'jeu', cle: 'jeu', nom: 'Medaille' }, proprietes: [], espaceDeCouleur: 'srgb',
    lecture: { layersLus: nombre, layersNonLus: 0, variantsNonLus: [], manquees: [] },
    variants: layers.map(l => ({ id: `v-${l.id}`, nom: `Size=${l.id}`, valeurs: { Size: l.id }, modesEffectifs: {}, layers: [
      { id: `r-${l.id}`, parent: null, nom: 'Root', type: 'FRAME', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 100, hauteur: 30 }, peintures: [], liaisons: [], valeursEnDur: [] },
      { id: l.id, parent: `r-${l.id}`, nom: l.name, type: 'TEXT', visible: true, opacite: 1, dimensions: { x: 0, y: 0, largeur: 60, hauteur: 20 }, peintures: [], liaisons: [], valeursEnDur: [], references: l.componentPropertyReferences, texte: { autoRename: true, style: null, plages: [] } },
    ] })) };
  const c90 = controlerLeNommageDesCalques(releve).find(c => c.code === 'C90')!;
  assert.equal(c90.corrections?.length, 1);
  const resultat = await ecrireLesNomsDeCalques(c90.corrections!, { getNodeByIdAsync: async id => {
    if (change !== undefined && id === layers[change + 1].id) {
      if (lieu) layers[change].remote = true;
      else layers[change].componentPropertyReferences = { characters: 'SousTitre#2:0' };
    }
    return layers.find(l => l.id === id) ?? null;
  } });
  return { resultat, layers, id: c90.corrections![0].id };
}

test('témoin : les deux homologues pilotés par Libelle sont renommés ensemble', async () => {
  const { resultat, layers, id } = await appliquer(2);
  assert.deepEqual(resultat.ecrites, [id]);
  assert.deepEqual(layers.map(l => [l.name, l.autoRename]), [['Libelle', false], ['Libelle', false]]);
});

for (const [nombre, change, lieu] of [[2, 0, false], [3, 1, false], [2, 0, true]] as const) {
  test(`R3-3 : le calque ${change + 1} change de ${lieu ? 'lieu' : 'référence'} pendant la lecture du suivant sur ${nombre}`, async () => {
    const { resultat, layers, id } = await appliquer(nombre, change, lieu);
    assert.deepEqual(layers.map(l => [l.name, l.autoRename]), layers.map(() => ['Envoyer', true]));
    assert.deepEqual(resultat.ecrites, []);
    assert.deepEqual(resultat.sautees, [{ id, motif: lieu ? 'maitre-distant' : 'objet-change' }]);
    assert.equal(resultat.calques, 0);
  });
}

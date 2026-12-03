/** Les échantillons de pièce ne portent que les écarts de contenu. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { poserLesEchantillonsDesPieces } from '../src/composant/contract/echantillonsDesPieces';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe, idDeCopie, poserUnCalque, poserUnePropriete, surcharger } from './generateur/capacites';

test('deux poses conservent leurs textes différents et le texte vide', async () => {
  const doc = dessinerLaboratoire('textes-meme-valeur');
  surcharger(doc, 'pose', idDeCopie('pose', 'titre'), 'characters', 'Premier');
  surcharger(doc, 'pose-bis', idDeCopie('pose-bis', 'titre'), 'characters', '');
  await analyserLeDessin(doc, async ({ interne }) => {
    const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
    for (const r of renvois) delete r.echantillon;
    await poserLesEchantillonsDesPieces([interne, ...interne.pourLaPublication.pieces.values()]);
    assert.deepEqual(renvois.map((r) => r.echantillon?.text), [
      [{ slotPath: ['label-2'], figmaLayer: 'Titre', value: 'Premier' }],
      [{ slotPath: ['label-2'], figmaLayer: 'Titre', value: '' }],
    ]);
  });
});

test('une variante dont l’analyse manque ne produit aucun échantillon', async () => {
  const doc = dessinerLaboratoire('textes-meme-valeur');
  surcharger(doc, 'pose', idDeCopie('pose', 'titre'), 'characters', 'Autre');
  await analyserLeDessin(doc, async ({ interne }) => {
    const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
    for (const r of renvois) delete r.echantillon;
    await poserLesEchantillonsDesPieces([interne]);
    assert.ok(renvois.every((r) => r.echantillon === undefined));
  });
});

for (const dessin of ['textes-meme-valeur', 'slot-piece'] as const) {
  test(`aucun écart pour ${dessin}`, async () => {
    await analyserLeDessin(dessinerLaboratoire(dessin), async ({ interne }) => {
      const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
      assert.ok(renvois.length > 0);
      for (const r of renvois) delete r.echantillon;
      await poserLesEchantillonsDesPieces([interne, ...interne.pourLaPublication.pieces.values()]);
      assert.ok(renvois.every((r) => r.echantillon === undefined));
    });
  });
}

test('un texte exposé sur trois niveaux se lit sur son instance terminale', async () => {
  const doc = dessinerLaboratoire('trois-niveaux');
  const label = 'Label#900:1';
  const modele = structuredClone(doc.noeuds.find((n) => n.type === 'TEXT')!.props);
  calqueDe(doc, 'perle-0').props.componentPropertyDefinitions[label] = { type: 'TEXT', defaultValue: 'Défaut' };
  const parents = [calqueDe(doc, 'perle-0'), ...doc.noeuds.filter((n) => n.main === 'perle-0')];
  for (const parent of parents) {
    if (parent.type === 'INSTANCE') parent.props.componentProperties[label] = { type: 'TEXT', value: 'Défaut' };
    poserUnCalque(doc, parent.id, { id: parent.type === 'INSTANCE' ? idDeCopie(parent.id, 'texte-perle') : 'texte-perle',
      type: 'TEXT', name: 'Texte', props: { ...structuredClone(modele), characters: 'Défaut', componentPropertyReferences: { characters: label } } });
  }
  for (const id of ['pose', 'pose-bis']) calqueDe(doc, id).props.isExposedInstance = false;
  poserUnePropriete(doc, idDeCopie('pose', idDeCopie('milieu', 'bas')), label, 'Autre');
  await analyserLeDessin(doc, async ({ interne }) => {
    const renvoi = [...interne.pourLaPublication.renvoisDesPieces.values()].flat()[0];
    assert.equal(interne.props.label, undefined);
    const piece = [...interne.pourLaPublication.pieces.values()].find((p) => p.pourLaPublication.componentSet.name === '.Cellule')!;
    assert.ok(piece.pourLaPublication.proprietesExposees.some((p) => p.cle === 'label' && p.instanceDeValeurId));
    delete renvoi.echantillon;
    await poserLesEchantillonsDesPieces([interne, ...interne.pourLaPublication.pieces.values()]);
    const relu = [...interne.pourLaPublication.renvoisDesPieces.values()].flat()[0];
    assert.deepEqual(relu.echantillon?.args, { label: 'Autre' });
  });
});

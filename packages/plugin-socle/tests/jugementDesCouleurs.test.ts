/** Le jugement des couleurs porte toutes les variantes et chaque occurrence affichante. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { jugerLesCouleursDesPieces } from '../src/composant/contract/jugementDesCouleurs';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { calqueDe } from './generateur/capacites';
import { alias } from './generateur/modele';
import { repeindre } from './generateur/enDur';

for (const invisible of ['visible', 'opacity'] as const) {
  test(`une peinture sans rendu (${invisible}) ne reçoit aucun jugement`, async () => {
    const doc = dessinerLaboratoire('apercu-sans-instance');
    for (const id of ['halo-0', 'halo-1']) calqueDe(doc, id).props.fills[0][invisible] = invisible === 'visible' ? false : 0;
    const { interne } = await analyserLeDessin(doc);
    const jugement = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' });
    assert.equal(jugement.couleurs.some((c) => c.token === 'primitives.grey.300'), false);
  });
}

test('une couleur d’une variante jamais posée reste publiée en anomalie', async () => {
  const { interne } = await analyserLeDessin(dessinerLaboratoire('apercu-sans-instance'));
  const jugement = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' });
  const couleur = jugement.couleurs.find((c) => c.variant === 'cellule-1' && c.token === 'primitives.grey.300');
  assert.ok(couleur);
  assert.equal(couleur.verdict, 'anomalie');
  const variante = [...jugement.feuilles.keys()].find((v) => v.id === 'cellule-1')!;
  assert.ok(jugement.feuilles.get(variante)!.paints.some((c) => c.token === couleur.token));
});

test('une occurrence sans repeint empêche le verdict aperçu pour la variante atteinte', async () => {
  const { interne } = await analyserLeDessin(dessinerLaboratoire('apercu-axe-expose'));
  const jugement = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' });
  const couleurs = jugement.couleurs.filter((c) => c.token === 'primitives.grey.300');
  assert.equal(couleurs.length, 2);
  assert.ok(couleurs.every((c) => c.verdict === 'anomalie'));
});

test('un fond générique repeint à chaque occurrence reste dans les renvois', async () => {
  const { interne } = await analyserLeDessin(dessinerLaboratoire('apercus-remplaces'));
  const renvois = [...interne.pourLaPublication.renvoisDesPieces.values()].flat();
  const avant = renvois.map((r) => structuredClone(r.feuille));
  const jugement = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' });
  assert.ok(jugement.couleurs.some((c) => c.verdict === 'apercu'));
  assert.deepEqual(renvois.map((r) => r.feuille), avant);
});

test('P41 3.4 : une occurrence qui ne change que l’opacité d’une peinture liée la repeint', async () => {
  const doc = dessinerLaboratoire('apercu-sans-instance');
  const liee = (opacity: number) => ({ type: 'SOLID', visible: true, opacity, blendMode: 'NORMAL', boundVariables: { color: alias('gris') } });
  repeindre(doc, 'pose', 'fills', [liee(1)], 'halo-0');
  repeindre(doc, 'pose-bis', 'fills', [liee(0.5)], 'halo-0');
  const { interne } = await analyserLeDessin(doc);
  const { occurrences } = jugerLesCouleursDesPieces(interne, { dossierDesComposants: 'components' });
  const signatures = (instance: string) => occurrences.find((occurrence) => occurrence.instance === instance)?.repeints.map(({ signature }) => signature);
  assert.deepEqual(signatures('pose'), [], 'la même variable à la même opacité ne repeint rien');
  assert.deepEqual(signatures('pose-bis'), ['lie:gris@0.5'], 'la même variable à une autre opacité repeint, et la signature porte l’opacité');
});

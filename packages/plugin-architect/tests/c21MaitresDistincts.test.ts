/**
 * Le parcours complet garde C21 sur le tracé homologue d'une autre taille de dépendance, et lit le rang d'un tracé homonyme dans
 * l'instance : un tracé libre dans une taille ne décale pas son frère lié (T5-A-2, T6-4).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ajouterUnJeu, instancier, poserUnCalque, surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import { analyserDocument } from './generateur/analyserDocument';

/**
 * `libre` : l'icône a deux tracés « Trait », et le premier n'est pas lié dans cette taille ; `null` : un seul tracé, d'une autre couleur dans la
 * dernière taille. `masque` : le maître de la dernière taille a un « Trait » masqué de plus en tête (T7-1).
 */
function document(distincts: boolean, libre: number | null = null, masque = false) {
  const doc = dessinerLaboratoire('icones-bouton');
  const tailles = ['Small', 'Medium', 'Large'];
  for (const [id, nom] of [['couleur-principale', 'principal'], ['couleur-secondaire', 'secondaire']]) doc.variables.push({
    id, key: `cle-${id}`, name: `Medaillon/color/${nom}/icon`, variableCollectionId: 'c', resolvedType: 'COLOR', scopes: ['ALL_FILLS'],
    valuesByMode: { 'c:Valeur': { r: 0.1, g: 0.2, b: 0.3, a: 1 } },
  });
  const peinture = (id: string) => ({ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0.1, g: 0.2, b: 0.3 }, boundVariables: { color: alias(id) } });
  ajouterUnJeu(doc, { id: 'medaillon', nom: 'Medaillon', variantes: tailles.map((t, i) => ({ id: `m-${i}`, valeurs: { Size: t } })) });
  ajouterUnJeu(doc, { id: 'chevron', nom: 'ChevronIcon', variantes: tailles.map((t, i) => ({ id: `ch-${i}`, valeurs: { Size: t } })) });
  const traits = libre === null ? ['trait'] : ['trait-1', 'trait-2'];
  if (masque) poserUnCalque(doc, 'ch-2', { id: 'cache-2', type: 'VECTOR', name: 'Trait', props: { visible: false } });
  for (const i of [0, 1, 2]) for (const trait of traits) poserUnCalque(doc, `ch-${i}`, { id: `${trait}-${i}`, type: 'VECTOR', name: 'Trait', props: { fills: [peinture('couleur-principale')] } });
  for (const i of [0, 1, 2]) {
    const maitre = distincts ? i : 0;
    instancier(doc, { id: `icone-m-${i}`, parent: `m-${i}`, maitre: `ch-${maitre}`, name: 'Icon' });
    if (libre === null) surcharger(doc, `icone-m-${i}`, `Iicone-m-${i};trait-${maitre}`, 'fills', [peinture(i === 2 ? 'couleur-secondaire' : 'couleur-principale')]);
    else {
      if (libre !== i) surcharger(doc, `icone-m-${i}`, `Iicone-m-${i};trait-1-${maitre}`, 'fills', [peinture('couleur-principale')]);
      surcharger(doc, `icone-m-${i}`, `Iicone-m-${i};trait-2-${maitre}`, 'fills', [peinture('couleur-secondaire')]);
    }
  }
  doc.selection = ['medaillon'];
  return doc;
}

test('témoin du parcours complet : le même maître laisse C21 sur le troisième variant', async () => {
  const r: any = await analyserDocument(document(false));
  assert.equal(r.statut, 'complete');
  assert.deepEqual(r.constats.filter((c: any) => c.code === 'C21').map((c: any) => c.variants), [['m-2']]);
});

test('le parcours complet garde C21 lorsque chaque taille pose la variante homologue de ChevronIcon', async () => {
  const r: any = await analyserDocument(document(true));
  assert.equal(r.statut, 'complete');
  const apres = r.constats.filter((c: any) => c.code === 'C21').map((c: any) => c.variants);
  assert.deepEqual(apres, [['m-2']]);
});

test('le premier tracé libre dans une taille ne fait pas de C21 sur le second, maîtres distincts ou communs', async () => {
  for (const distincts of [true, false]) {
    const r: any = await analyserDocument(document(distincts, 2));
    assert.equal(r.statut, 'complete');
    assert.deepEqual(r.constats.filter((c: any) => c.code === 'C21').map((c: any) => c.variants), [], `maîtres ${distincts ? 'distincts' : 'communs'}`);
  }
});

test('un « Trait » masqué de plus dans le maître d’une seule taille ne décale pas les rangs : aucun C21 (T7-1)', async () => {
  // libre hors des tailles : les deux tracés sont liés pareil dans les trois tailles.
  const r: any = await analyserDocument(document(true, -1, true));
  assert.equal(r.statut, 'complete');
  assert.deepEqual(r.constats.filter((c: any) => c.code === 'C21').map((c: any) => c.variants), []);
});

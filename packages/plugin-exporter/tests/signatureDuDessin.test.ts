/** La signature en mémoire se compose sans exporter un jeu de variantes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { signatureDuDessin, signatureDUneVariante } from '../src/sceau';

function dessin() {
  let tache = 0;
  const exports: { id: string; tache: number }[] = [];
  const variante = (id: string) => ({ type: 'COMPONENT', id, removed: false,
    exportAsync: async () => { exports.push({ id, tache }); return { id }; },
  });
  const variantes = [variante('une'), variante('deux')];
  const noeud = { type: 'COMPONENT_SET', name: 'Balise', description: '',
    componentPropertyDefinitions: {}, defaultVariant: variantes[0], children: variantes,
    getSharedPluginData: () => '',
    exportAsync: async () => { exports.push({ id: 'jeu', tache }); return {}; },
  };
  return { noeud, variantes, exports, variante, pause: async () => { tache++; } };
}

test('P48 3.1 les champs propres du jeu et sa variante par défaut changent la signature', async () => {
  const b = dessin();
  const lire = () => signatureDuDessin(b.noeud, b.noeud, [], { pause: b.pause });
  const debut = await lire();
  b.noeud.description = 'Choisir une valeur';
  const description = await lire();
  assert.notEqual(description, debut);
  b.noeud.componentPropertyDefinitions = { taille: { type: 'VARIANT', variantOptions: ['Petite'] } };
  const definition = await lire();
  assert.notEqual(definition, description);
  b.noeud.defaultVariant = b.variantes[1];
  assert.notEqual(await lire(), definition);
});

test('P48 3.1 chaque export de variante ou de maître occupe une tâche distincte', async () => {
  const b = dessin();
  const maitre = { ...b.noeud, name: '.Piece', children: [b.variante('maitre')] };
  assert.notEqual(await signatureDuDessin(b.noeud, b.noeud, [maitre], { pause: b.pause }), null);
  assert.deepEqual(b.exports.map(({ id }) => id), ['une', 'deux', 'maitre']);
  assert.equal(new Set(b.exports.map(({ tache }) => tache)).size, b.exports.length);
  assert.ok(b.exports.every(({ tache }) => tache > 0));
});

test('P48 3.1 la signature individuelle voit removed sans exporter le nœud retiré', async () => {
  const b = dessin();
  const avant = await signatureDUneVariante(b.variantes[0], b.pause);
  b.variantes[0].removed = true;
  assert.notEqual(await signatureDUneVariante(b.variantes[0], b.pause), avant);
  assert.equal(b.exports.length, 1);
});

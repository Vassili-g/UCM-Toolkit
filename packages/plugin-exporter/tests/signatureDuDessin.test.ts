/** La signature en mémoire se compose sans exporter un jeu de variantes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { maitresLocauxDe, signatureDuDessin, signatureDUneVariante } from '../src/sceau';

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
  return { noeud, variantes, exports, variante, pause: () => new Promise<void>((rendre) => setTimeout(() => { tache++; rendre(); }, 0)) };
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
  assert.deepEqual(b.exports.map(({ id }) => id).sort(), ['deux', 'maitre', 'une']);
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

test('P62 5.4 plusieurs exports volent ensemble et le texte garde l’ordre du dessin', async () => {
  const b = dessin();
  let enVol = 0;
  let enVolMax = 0;
  const variantes = Array.from({ length: 20 }, (_, rang) => ({ ...b.variante(`v${rang}`), exportAsync: async () => {
    enVol += 1;
    enVolMax = Math.max(enVolMax, enVol);
    await new Promise((rendre) => setTimeout(rendre, rang % 3 === 0 ? 12 : 1));
    enVol -= 1;
    return { id: `v${rang}` };
  } }));
  const comptes: string[] = [];
  const retenues: string[] = [];
  const signature = await signatureDuDessin(b.noeud, { ...b.noeud, children: variantes }, [], {
    pause: b.pause, avancer: (fait, total) => comptes.push(`${fait}/${total}`), retenir: ({ id }) => retenues.push(id!),
  });
  assert.deepEqual(signature!.split('\n').slice(1), variantes.map(({ id }) => JSON.stringify({ id })));
  assert.ok(enVolMax > 1 && enVolMax <= 8, `${enVolMax} exports en vol`);
  assert.deepEqual([comptes[0], comptes.at(-1), comptes.length], ['1/20', '20/20', 20]);
  assert.equal(new Set(retenues).size, 20);
});

test('P62 5.4 une pause qui lève arrête les départs et ne rend aucune signature', async () => {
  const b = dessin();
  const variantes = Array.from({ length: 20 }, (_, rang) => b.variante(`v${rang}`));
  let pauses = 0;
  const signature = await signatureDuDessin(b.noeud, { ...b.noeud, children: variantes }, [], {
    pause: async () => { await b.pause(); if (++pauses > 4) throw new Error('annulée'); },
  });
  assert.equal(signature, null);
  assert.equal(b.exports.length, 4);
});

test('P62 5.4 les maîtres d’une vague se demandent ensemble, et ceux d’une pièce ensuite', async () => {
  let enVol = 0;
  let enVolMax = 0;
  const instance = (maitre: unknown) => ({ type: 'INSTANCE', id: 'i', children: [], getMainComponentAsync: async () => {
    enVol += 1;
    enVolMax = Math.max(enVolMax, enVol);
    await new Promise((rendre) => setTimeout(rendre, 1));
    enVol -= 1;
    return maitre;
  } });
  const glyphe = { type: 'COMPONENT', id: 'glyphe', remote: false, children: [] };
  const distant = { type: 'COMPONENT', id: 'distant', remote: true, children: [] };
  const piece = { type: 'COMPONENT_SET', id: 'piece', remote: false, children: [instance(glyphe)] };
  const varianteDePiece = { type: 'COMPONENT', id: 'piece-1', remote: false, children: [], parent: piece };
  const composant = { type: 'COMPONENT_SET', id: 'jeu', children: [instance(varianteDePiece), instance(varianteDePiece), instance(distant), instance(null)] };
  const maitres = await maitresLocauxDe(composant as never);
  assert.deepEqual(maitres.map(({ id }) => id), ['piece', 'glyphe']);
  assert.equal(enVolMax, 4);
});

test('une instance dont Figma ne rend pas le maître laisse les autres maîtres surveillés', async () => {
  const instance = (lire: () => Promise<unknown>) => ({ type: 'INSTANCE', id: 'i', children: [], getMainComponentAsync: lire });
  const piece = { type: 'COMPONENT', id: 'piece', remote: false, children: [] };
  const composant = { type: 'COMPONENT', id: 'hote', children: [instance(async () => { throw new Error('maître introuvable'); }), instance(async () => piece)] };
  assert.deepEqual((await maitresLocauxDe(composant as never)).map(({ id }) => id), ['piece']);
});

/** Le calque nommé pour un dessin non déclaré contient tout le dessin, tracés frères compris. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { findAllOn, resolverFor } from './aides/nodesLitteraux';
import { extractLayout } from 'ucm-plugin-socle/src/composant/contract/extractLayout';
import { calqueDeDessinANommer, estUnDessinNonDeclare } from 'ucm-plugin-socle/src/composant/contract/structureTree';
import { assignSlots } from 'ucm-plugin-socle/src/composant/contract/slotNames';

function exemple(avecTraceFrere = true) {
  const trace = { type: 'VECTOR', id: 'trace-interne', name: 'Vector', boundVariables: {} };
  const frere = { type: 'VECTOR', id: 'trace-frere', name: 'Vector', boundVariables: {} };
  const skull = {
    type: 'INSTANCE', id: 'skull', name: 'skull', boundVariables: {},
    children: [trace], findAll: findAllOn([trace]),
  };
  const enfants = avecTraceFrere ? [frere, skull] : [skull];
  const badge = {
    type: 'FRAME', id: 'badge', name: 'Badge', boundVariables: {},
    children: enfants, findAll: findAllOn([...enfants, trace]),
  };
  const titre = { type: 'TEXT', id: 'titre', name: 'Titre', boundVariables: {} };
  const racine = {
    type: 'COMPONENT', id: 'card', name: 'Card', layoutMode: 'HORIZONTAL',
    boundVariables: {}, children: [titre, badge],
    findAll: findAllOn([titre, badge, ...enfants, trace]),
  };
  return { badge: badge as unknown as SceneNode, skull, frere, racine: racine as unknown as ComponentNode };
}

test('témoin, une instance seule contient tout le dessin', () => {
  const { badge, skull } = exemple(false);
  assert.equal(calqueDeDessinANommer(badge, new Set(), new Map()).id, skull.id);
});

test('Badge doit rester la cible quand un tracé est frère de skull', () => {
  const { badge, racine } = exemple();
  const regles = new Set<string>();
  const composed = new Map();
  assert.equal(estUnDessinNonDeclare(badge, regles, composed), true);
  assert.equal(estUnDessinNonDeclare(racine, regles, composed), false);
  assert.deepEqual(assignSlots(badge, regles, [], composed).map(({ child }) => child.id), ['trace-frere', 'skull']);
  assert.equal(calqueDeDessinANommer(badge, regles, composed).id, badge.id,
    'Badge contient les deux branches, skull ne contient pas le tracé frère');
});

test('le message doit demander une règle pour Badge qui contient tout le dessin', async () => {
  const { racine } = exemple();
  const warnings: string[] = [];
  await extractLayout(racine, resolverFor({}), warnings, new Map(), new Set());
  const dessins = warnings.filter((message) => message.includes('règle @icons n’indique quelle icône il dessine'));
  assert.equal(dessins.length, 1);
  assert.ok(dessins[0].includes('layer « icon » porte « Badge »'), dessins[0]);
});

test('le tracé frère reste signalé après déclaration de skull', async () => {
  const { badge, racine } = exemple();
  const regles = new Set(['skull']);
  assert.equal(estUnDessinNonDeclare(badge, regles, new Map()), false);
  const warnings: string[] = [];
  await extractLayout(racine, resolverFor({}), warnings, new Map(), regles);
  const dessins = warnings.filter((message) => message.includes('règle @icons n’indique quelle icône il dessine'));
  assert.equal(dessins.length, 1);
  assert.ok(dessins[0].includes('Layer « Vector »'), dessins[0]);
});

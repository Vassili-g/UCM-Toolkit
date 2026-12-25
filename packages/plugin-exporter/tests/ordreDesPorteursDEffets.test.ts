/** L'ordre des porteurs d'effets suit le dessin, jamais la vitesse d'une lecture asynchrone. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { racineAvec, alias, resolverFor, findAllOn } from './aides/nodesLitteraux';
import { extractLayout } from 'ucm-plugin-socle/src/composant/contract/extractLayout';
import { extractEffectStyles } from 'ucm-plugin-socle/src/composant/contract/effectStyles';
import type { EffectCarrier } from 'ucm-plugin-socle/src/composant/contract/effectStyles';

const TOKENS = { encre: 'shadow.color', y: 'shadow.y', flou: 'shadow.blur' };
const ombre = () => ({
  type: 'DROP_SHADOW', visible: true, color: { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: 0, y: 4 }, radius: 8, spread: 0,
  blendMode: 'NORMAL', boundVariables: { color: alias('encre'), offsetY: alias('y'), radius: alias('flou') },
});
const STYLES = [
  { type: 'EFFECT', id: 'S:a', name: 'Ombre/Carte', effects: [ombre()] },
  { type: 'EFFECT', id: 'S:b', name: 'ombre/carte', effects: [ombre()] },
];
const chargeur = async (id: string) => (STYLES.find((s) => s.id === id) ?? null) as unknown as BaseStyle | null;

function cadre(nom: string, styleId: string, extra: Record<string, unknown> = {}) {
  return {
    type: 'FRAME', id: `id-${nom}`, name: nom, effects: [ombre()], effectStyleId: styleId, boundVariables: {},
    layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG', children: [], findAll: findAllOn([]), ...extra,
  };
}

async function extraire(avecInteraction: boolean) {
  (globalThis as { figma?: unknown }).figma = {
    getNodeByIdAsync: (id: string) => new Promise((ok) => setTimeout(() => ok({ id, removed: false, type: 'FRAME', name: 'Écran 2' }), 5)),
  };
  const reactions = avecInteraction
    ? [{ actions: [{ type: 'NODE', destinationId: '9:9', navigation: 'CHANGE_TO', transition: null }], trigger: { type: 'ON_PRESS' } }]
    : [];
  const a = cadre('A', 'S:a', { reactions });
  // Figma rend toujours `reactions` sur un cadre, vide quand il n'a aucune interaction.
  const b = cadre('B', 'S:b', { reactions: [] });
  const racine = racineAvec([a, b]);
  const porteurs: EffectCarrier[] = [];
  const warnings: string[] = [];
  await extractLayout(racine, resolverFor(TOKENS), warnings, new Map(), new Set(), racine, true, new Map(), new Set(), new Map(), porteurs);
  const r = await extractEffectStyles(new Map([[racine, porteurs]]), resolverFor(TOKENS), warnings, chargeur);
  return { porteurs: porteurs.map((p) => p.node.name), effectStyles: r.effectStyles, usages: r.usesByComponent.get(racine) ?? [] };
}

test('témoin sans interaction : A, premier calque, reçoit la clé de base', async () => {
  const { porteurs, effectStyles } = await extraire(false);
  assert.deepEqual(porteurs, ['A', 'B']);
  assert.equal(effectStyles['ombre.carte']?.figmaName, 'Ombre/Carte');
});

test('une interaction CHANGE_TO sur A ne change ni l’ordre des usages ni les clés des styles homonymes', async () => {
  const sans = await extraire(false);
  const avec = await extraire(true);
  const cles = (r: typeof sans) => Object.fromEntries(Object.entries(r.effectStyles).map(([cle, def]) => [cle, def.figmaName]));
  assert.deepEqual(cles(avec), cles(sans), `clés avec interaction : ${JSON.stringify(cles(avec))} ; sans : ${JSON.stringify(cles(sans))}`);
  assert.deepEqual(avec.usages, sans.usages);
  assert.deepEqual(avec.porteurs, ['A', 'B']);
});

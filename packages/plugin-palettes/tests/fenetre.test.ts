/** Les bornes et la clé de la fenêtre d'UCM Palettes ([UI-01]). */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { UiRequest } from '../src/messages';
import { FauxFigma } from './figmaDeTest';
import { CLE_DE_LA_FENETRE, TAILLE_MINIMALE, TAILLE_PAR_DEFAUT, tailleALOuverture, tailleValide } from '../src/fenetre';

test('la fenêtre s’ouvre à 600 × 720 et ne descend pas sous 500 × 520', () => {
  assert.deepEqual(TAILLE_PAR_DEFAUT, { largeur: 600, hauteur: 720 });
  assert.deepEqual(TAILLE_MINIMALE, { largeur: 500, hauteur: 520 });
  assert.deepEqual(tailleValide({ largeur: 100, hauteur: 100 }), TAILLE_MINIMALE);
  assert.deepEqual(tailleValide(undefined), TAILLE_PAR_DEFAUT);
  // Une taille rangée plus étroite, d'avant la borne de 500 px, s'ouvre à 500 px.
  assert.deepEqual(tailleValide({ largeur: 440, hauteur: 600 }), { largeur: 500, hauteur: 600 });
});

test('une taille rangée à un ancien défaut, 650, 750 ou 770 × 720, s’ouvre à 600 × 720 ; toute autre taille rangée se garde', () => {
  for (const largeur of [650, 750, 770]) assert.deepEqual(tailleALOuverture({ largeur, hauteur: 720 }), { largeur: 600, hauteur: 720 });
  assert.deepEqual(tailleALOuverture({ largeur: 750, hauteur: 721 }), { largeur: 750, hauteur: 721 });
  assert.deepEqual(tailleALOuverture({ largeur: 770, hauteur: 721 }), { largeur: 770, hauteur: 721 });
  assert.deepEqual(tailleALOuverture({ largeur: 700, hauteur: 720 }), { largeur: 700, hauteur: 720 });
});

test('la taille se range sous une clé propre au plugin', () => {
  // `tailleFenetre` est la clé d'UCM Exporter.
  assert.notEqual(CLE_DE_LA_FENETRE, 'tailleFenetre');
  assert.match(CLE_DE_LA_FENETRE, /palettes/);
});


test('[UI-01] (palettes-lecture-edition-019) un redimensionnement fini avant la lecture initiale de la taille rangée reste la taille de la fenêtre', async () => {
  const appliquees: Array<[number, number]> = [];
  const stockage = new Map<string, unknown>([['ucm-palettes/tailleFenetre', { largeur: 700, hauteur: 650 }]]);
  let libererLaLecture: () => void = () => {};
  const lectureRetenue = new Promise<void>((resolve) => { libererLaLecture = resolve; });
  let premiere = true;
  const clientStorage = {
    getAsync: async (cle: string) => {
      const valeur = stockage.get(cle);
      if (cle === 'ucm-palettes/tailleFenetre' && premiere) {
        premiere = false;
        await lectureRetenue;
      }
      return valeur;
    },
    setAsync: async (cle: string, valeur: unknown) => { stockage.set(cle, valeur); },
  };
  const ui = {
    postMessage: () => {},
    resize: (largeur: number, hauteur: number) => { appliquees.push([largeur, hauteur]); },
    onmessage: undefined as undefined | ((message: UiRequest) => Promise<void>),
  };
  const figma = Object.assign(new FauxFigma(), { ui, showUI: () => {}, clientStorage });
  Object.assign(globalThis, { figma, __html__: '' });
  await import('../../../packages/plugin-palettes/src/code');
  const recevoir = ui.onmessage!;

  await recevoir({ type: 'resize', largeur: 900, hauteur: 850, fin: true } as UiRequest);
  assert.deepEqual(appliquees.at(-1), [900, 850]);
  assert.deepEqual(stockage.get('ucm-palettes/tailleFenetre'), { largeur: 900, hauteur: 850 });

  libererLaLecture();
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.deepEqual(appliquees.at(-1), [900, 850], `tailles appliquées : ${JSON.stringify(appliquees)}`);
});

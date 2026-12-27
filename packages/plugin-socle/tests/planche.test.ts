/** La galerie du socle : une planche des signaux, en sombre. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { SIGNES, TYPES_D_ALERTE, erreursDeCarte, erreursDeCarteDeComposant, objetsRepetes } from '@ucm-kit/core/referentiel';
// L'import de type met la source de la planche sous le contrôle de `npm run typecheck`.
import type { montrerLaPlanche } from '../galerie/planche/contenu';
import type { montrerLesCartes } from '../galerie/planche/cartes';
import { ARCHETYPES, BASCULES, COMPOSANT, ENRICHIES, EPREUVES, ETATS, TETES } from '../galerie/planche/archetypes';

const { construirePlanche } = require('../galerie/planche.cjs') as { construirePlanche: (racine: string) => void };

const _hote: Parameters<typeof montrerLaPlanche>[0] | null = null;
void _hote;
const _hoteDesCartes: Parameters<typeof montrerLesCartes>[0] | null = null;
void _hoteDesCartes;

test('la planche est construite en sombre, à la taille du cadre s-planche, avec le langage et les mots du kit, puis la planche des signes', () => {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'ucm-planche-'));
  try {
    construirePlanche(racine);
    const sortie = path.join(racine, 'dist', 'galerie');
    for (const mode of ['sombre']) {
      const page = fs.readFileSync(path.join(sortie, mode, 'planche.html'), 'utf8');
      assert.ok(page.includes('.alerte {'), `${mode} : la feuille du langage`);
      assert.ok(page.includes('.planche-rangee'), `${mode} : les coques de la planche`);
      assert.ok(!page.includes('class="figma-dark"'), mode);
      for (const { libelle } of TYPES_D_ALERTE) assert.ok(page.includes(libelle), `${mode} : « ${libelle} » vient du kit`);
      assert.ok(fs.readFileSync(path.join(sortie, mode, 'planche-1.html'), 'utf8').includes('width: 640px; height: 3100px'), mode);
    }
    const signes = path.join(racine, 'dist', 'galerie-signes');
    for (const mode of ['sombre']) {
      const page = fs.readFileSync(path.join(signes, mode, 'signes.html'), 'utf8');
      assert.ok(page.includes('.signe-24 {'), `${mode} : la feuille des signes`);
      assert.ok(page.includes('.planche-signe-id'), `${mode} : les coques de la planche des signes`);
      for (const { id } of SIGNES) assert.ok(page.includes(id), `${mode} : « ${id} » vient du kit`);
    }
    const cartes = path.join(racine, 'dist', 'galerie-cartes');
    for (const mode of ['sombre']) {
      const page = fs.readFileSync(path.join(cartes, mode, 'cartes.html'), 'utf8');
      assert.ok(page.includes('.carte-constat {'), `${mode} : la feuille de la carte de constat`);
      assert.ok(page.includes('.planche-cadre'), `${mode} : les coques de la galerie des cartes`);
      assert.ok(fs.readFileSync(path.join(cartes, mode, 'planche-1.html'), 'utf8').includes('width: 1160px'), mode);
    }
  } finally {
    fs.rmSync(racine, { recursive: true, force: true });
  }
});

test('la galerie des cartes montre A1 à A18, les têtes, les états et les épreuves, toutes valides et sans objet cité deux fois', () => {
  assert.deepEqual(ARCHETYPES.map((a) => a.id), Array.from({ length: 18 }, (_, i) => `A${i + 1}`));
  assert.equal(TETES.length, 8);
  assert.deepEqual(ETATS.map((e) => e.id), ['decochee', 'appliquee', 'annulee', 'plus-tard', 'perimee']);
  assert.equal(EPREUVES.length, 6);
  assert.deepEqual(BASCULES.map((b) => b.carte.actions?.map((a) => a.enfoncee)), [[false], [true]]);
  const toutes = [...ARCHETYPES, ...TETES, ...ETATS, ...BASCULES, ...EPREUVES];
  assert.equal(new Set(toutes.map((c) => c.carte.id)).size, toutes.length, 'un identifiant par carte');
  for (const { id, carte } of toutes) {
    assert.deepEqual(erreursDeCarte(carte), [], id);
    assert.deepEqual(objetsRepetes(carte).map((mention) => mention.segments.map((segment) => segment.texte).join(' ')), [], `${id} : un objet paraît une fois par carte`);
  }
});

test('les cartes enrichies et la carte de composant de la galerie sont valides, sans objet cité deux fois', () => {
  assert.deepEqual(erreursDeCarteDeComposant(COMPOSANT), []);
  for (const carte of [...ENRICHIES.map((c) => c.carte), ...COMPOSANT.points.map((p) => p.carte)]) {
    assert.deepEqual(erreursDeCarte(carte), [], carte.id);
    assert.deepEqual(objetsRepetes(carte).map((mention) => mention.segments.map((segment) => segment.texte).join(' ')), [], carte.id);
  }
});

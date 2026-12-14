/** P47, lot 3.10 : un fichier hors UCM garde les catégories Textes et Ombres des styles, sans le panneau Constats. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { controlerLesStyles, type StyleLocalLu } from '@ucm-kit/core/controles';

import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { poserLeNavigateur } from './outils/navigateurDeTest';

poserLeNavigateur();

import { creerLesStylesHorsUcm } from '../src/ui/vues/stylesHorsUcm';

const texte: StyleLocalLu = { sorte: 'texte', id: 'S:1', nom: 'Bureau/Titre', taille: 27, liees: [] };
const ombre: StyleLocalLu = { sorte: 'ombre', id: 'S:2', nom: 'Ombre', effets: [{ type: 'DROP_SHADOW', couleur: { r: 0, g: 0, b: 0 }, x: 0, y: 4, flou: 8, etalement: 0, liees: [] }] };

test('le panneau hors UCM range une section par catégorie qui a des cartes', () => {
  const vue = creerLesStylesHorsUcm();
  assert.equal(vue.vide(), true);
  vue.poser(controlerLesStyles({ styles: [texte], catalogue: null, architecture: 'libre' }));
  const sections = comme(vue.element).querySelectorAll('.section-element');
  assert.deepEqual(sections.map((section) => section.dataset.element), ['textes']);
  assert.equal(vue.vide(), false);
  vue.poser(controlerLesStyles({ styles: [texte, ombre], catalogue: null, architecture: 'libre' }));
  assert.deepEqual(comme(vue.element).querySelectorAll('.section-element').map((section) => section.dataset.element), ['textes', 'ombres']);
  vue.poser([]);
  assert.equal(vue.vide(), true);
});

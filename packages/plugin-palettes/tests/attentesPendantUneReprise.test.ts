/** un dessin ou une écriture de variables demandé pendant une reprise ou une copie doit partir ou être abandonné. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { recetteParDefaut, type Classement } from 'ucm-couleur';

import { PLANCHE_SANS_CADRE } from '../src/lecture';
import { VARIABLES_SANS_SUIVI } from '../src/lectureDesVariables';
import type { UiRequest } from '../src/messages';
import { createFrontiere } from '../src/ui/frontiere';

const RECETTE = recetteParDefaut();
const AUTRE = { ...RECETTE, seuils: { ...RECETTE.seuils, texte: 7 } };
const ABSENTE: Classement = { etat: 'absente', recette: RECETTE };

function banc() {
  const envoyees: UiRequest[] = [];
  const frontiere = createFrontiere((demande) => envoyees.push(demande));
  const etat = (demande: number, empreinte: string | null = null) =>
    frontiere.accepterEtat({ type: 'etat', demande, classement: ABSENTE, texte: '', empreinte, profil: 'SRGB', planche: PLANCHE_SANS_CADRE, variables: VARIABLES_SANS_SUIVI });
  return { frontiere, envoyees, etat };
}

test('un dessin demandé pendant une reprise part ou est abandonné après la reprise', () => {
  const { frontiere, envoyees, etat } = banc();
  frontiere.lireLEtat();
  etat(1, 'aaaaaaaa');
  assert.equal(frontiere.reprendre(AUTRE, 'p-000000a1', { collection: 'C', chemin: 'slate' }), true);
  let abandonne = false;
  frontiere.dessiner({ palettes: ['p-000000a1'], etrangersConfirmes: [] }, () => {
    abandonne = true;
  });
  frontiere.recevoirReprise({ type: 'reprise', demande: 2, issue: { issue: 'reprise', empreinte: 'bbbbbbbb' } });
  frontiere.lireLEtat();
  etat(envoyees.length, 'bbbbbbbb');
  const parti = envoyees.some((demande) => demande.type === 'dessiner');
  assert.ok(parti || abandonne, 'le dessin reste en attente : ni envoyé, ni abandonné');
});

test('un dessin demandé pendant une copie part ou est abandonné après la copie', () => {
  const { frontiere, envoyees, etat } = banc();
  frontiere.lireLEtat();
  etat(1, 'aaaaaaaa');
  assert.equal(frontiere.copier('p-000000b1', { collection: 'bibliotheque', chemin: 'bleu' }), true);
  let abandonne = false;
  frontiere.dessiner({ palettes: ['p-000000a1'], etrangersConfirmes: [] }, () => {
    abandonne = true;
  });
  frontiere.recevoirCopie({ type: 'copie', demande: 2, issue: { issue: 'copiee', empreinte: 'bbbbbbbb', importees: 11 } });
  frontiere.lireLEtat();
  etat(envoyees.length, 'bbbbbbbb');
  const parti = envoyees.some((demande) => demande.type === 'dessiner');
  assert.ok(parti || abandonne, 'le dessin reste en attente : ni envoyé, ni abandonné');
});

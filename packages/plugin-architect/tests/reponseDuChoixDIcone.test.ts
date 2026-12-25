import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reponseDeLaCorrection, reponseQuiGarde, type CarteDeQuestion } from '../src/ui/questions/modele';
import type { Constat, Correction } from '../src/messages/commun';
import { REPONSE_FIXE, REPONSE_MODIFIABLE } from '../src/textesSansPropriete';

// Un C105 d'icône à édition moderne (regles.ts:165) : candidats [modifiable, fixe] dans l'ordre de regles.ts:170.
const id = 'C105:jeu:Icone';
const constat = {
  id, code: 'C105', type: 'corriger', famille: 'regles', gardable: true, variants: [], layers: [],
  faits: { proprietaireId: 'jeu', composant: 'Bouton', calque: 'icone-gauche', propriete: 'Icone', nature: 'icone', editionIcone: 1, regleIcone: '', avantTaille: '', avantIcone: '' },
  question: { id, candidats: [{ cle: REPONSE_MODIFIABLE, nom: 'Modifiable' }, { cle: REPONSE_FIXE, nom: "L'icône reste toujours la même" }] },
} as unknown as Constat;
const carte = { id, constat } as unknown as CarteDeQuestion;

// La correction que correctionDeProprieteFixe (regles.ts:179-184) tire pour chaque réponse.
const correctionDe = (valeur: 'strict' | 'modifiable'): Correction => ({
  id, sorte: 'regles', cible: { layer: 'jeu', champ: 'icone' }, avant: '',
  apres: { nom: 'choix-icone', cle: 'icone-gauche', valeur }, aRelire: { regle: 'icons', avant: '' },
}) as unknown as Correction;

test('les deux réponses tirent une correction pour editionIcone === 1', () => {
  assert.equal(reponseQuiGarde(constat, REPONSE_FIXE), false);
  assert.equal(reponseQuiGarde(constat, REPONSE_MODIFIABLE), false);
});

test('la correction strict (réponse fixe) coche le radio « fixe »', () => {
  assert.equal(reponseDeLaCorrection(carte, correctionDe('strict')), REPONSE_FIXE);
});

test('la correction modifiable coche le radio « modifiable »', () => {
  assert.equal(reponseDeLaCorrection(carte, correctionDe('modifiable')), REPONSE_MODIFIABLE);
});

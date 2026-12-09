/** Le token inutilisé (C32) d'une library nomme le fichier de sa library ; une mesure bloquée par une opacité illisible dit sa raison. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '@ucm-kit/core/controles';
import { carteDAFaire } from '../src/ui/ignores/modele';
import { statutDe } from './outils/statutDeCarte';

const contexte = { composant: 'Boite', variants: [], layers: new Map<string, string>() };
const c32 = (faits: Constat['faits']): Constat => ({ id: 'C32:tag', code: 'C32', type: 'verifier', famille: 'tokens', variants: [], layers: [], faits: { token: 'Boite/Info/Tag/Color/text', motif: 'inutilise', ...faits } });

test('la carte du token inutilisé nomme le fichier de sa library, ou se tait sur le lieu pour un token local', () => {
  assert.equal(statutDe(carteDAFaire(c32({ distant: 1, library: 'Atlas' }), contexte)), 'Liez-le, ou supprimez-le dans le fichier de la library Atlas');
  assert.equal(statutDe(carteDAFaire(c32({ distant: 1 }), contexte)), 'Liez-le, ou supprimez-le dans le fichier de sa library');
  assert.equal(statutDe(carteDAFaire(c32({}), contexte)), 'Liez-le, ou supprimez-le');
});

test('une mesure bloquée par une opacité illisible le dit, au lieu du repli « n’a pas pu être lue »', async () => {
  const { TEXTES_IGNORES } = await import('../src/ui/textes/ignores');
  assert.equal(
    TEXTES_IGNORES.informationsDuPanneau.contrasteBloqueParVariable('Boite/Voile', 'opacite-illisible', 'Light', 1),
    'Une mesure de contraste est bloquée. La variable `Boite/Voile` (Light) a une opacité liée à une variable que le plugin n’a pas pu lire. Vérifiez sa valeur et son lien dans la fenêtre Variables.',
  );
});

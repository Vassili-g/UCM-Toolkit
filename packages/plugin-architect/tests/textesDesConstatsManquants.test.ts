/** Les deux limites de lecture ont une phrase dans la carte et dans les Informations du panneau. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '../src/messages/commun';
import { carteDAFaire, type ContexteDAFaire } from '../src/ui/ignores/modele';
import { ligneDInformation } from '../src/ui/panneau/informations';
import { statutDe } from './outils/statutDeCarte';

const contexte: ContexteDAFaire = { composant: 'Exemple', variants: [], layers: new Map() };

const casManquants: readonly { code: Constat['code']; famille: Constat['famille']; faits: Constat['faits']; attendus: readonly RegExp[] }[] = [
  { code: 'C63', famille: 'liaisons', faits: { collection: 'remote', cibles: 1, alias: 2, genre: 'cible-inaccessible' }, attendus: [/remote/, /2 liens/, /1 variable/, /ne peut pas lire/] },
  { code: 'C42', famille: 'export', faits: { genre: 'premier-variant-hors-budget', layers: 10001, budget: 2000 }, attendus: [/10001/, /2000/, /première variante/, /lit quand même en entier/] },
];

for (const cas of casManquants) {
  test(`${cas.code} ${cas.faits.genre} a sa phrase dans le panneau`, () => {
    const constat: Constat = { id: `${cas.code}:${cas.faits.genre}`, code: cas.code, type: 'info', famille: cas.famille, variants: [], layers: [], faits: cas.faits };
    const carte = carteDAFaire(constat, contexte);
    assert.doesNotMatch(carte.phrase, /Constat C/);
    for (const attendu of cas.attendus) assert.match(carte.phrase, attendu);
    assert.equal(statutDe(carte), null);
    assert.equal(ligneDInformation(constat, contexte).phrase, carte.phrase);
  });
}

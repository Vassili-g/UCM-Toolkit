/** Une paire avant/après marque le seul niveau en cause, pas un groupe de même texte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Constat } from '../src/controles/index.js';
import { phraseDeConstat, type DetailDePhrase } from '../src/controles/phrasesDesConstats.js';
import type { Mention } from '../src/referentiel/mentions.js';

const CONTEXTE = { composant: 'Pastille', variants: [{ id: 'v1', nom: 'Severity=info, Variant=standard' }], layers: new Map([['l1', 'container']]) };
const constat = (code: Constat['code'], faits: Constat['faits']): Constat =>
  ({ id: `${code}:x`, code, type: 'corriger', famille: 'liaisons', variants: ['v1'], layers: ['l1'], faits });
const paire = (c: Constat): Extract<DetailDePhrase, { sorte: 'paire' }> => {
  const rendu = phraseDeConstat(c, CONTEXTE, [c]);
  assert.ok(rendu);
  const p = rendu.details.find((d): d is Extract<DetailDePhrase, { sorte: 'paire' }> => d.sorte === 'paire');
  assert.ok(p, 'une paire attendue');
  return p;
};
/** Les niveaux marqués, avec leur rang dans le chemin. */
const marques = (mention: Mention): string[] =>
  mention.segments.flatMap((s) => (s.parties ?? []).flatMap((p, rang) => (p.marque === undefined ? [] : [`${rang}:${p.marque}:${p.texte}`])));

test('C17 : seul le dernier niveau (le rôle) porte la marque cause, pas un groupe de même texte', () => {
  const p = paire(constat('C17', { token: 'Pastille/background/info/background', role: 'background', attendu: 'border', champ: 'strokes' }));
  assert.deepEqual(marques(p.avant), ['3:cause:background']);
});

test('C17 : seul le rôle à créer porte la marque retenu, pas un groupe de même texte', () => {
  const p = paire(constat('C17', { token: 'Pastille/border/info/background', role: 'background', attendu: 'border', champ: 'strokes' }));
  assert.deepEqual(marques(p.apres), ['3:retenu:border']);
});

test('C10 : seul le niveau remplacé porte la marque retenu', () => {
  const p = paire(constat('C10', { token: 'Pastille/medium/md/gap', segment: 'md', attendu: 'medium', tokens: 1 }));
  assert.deepEqual(marques(p.apres), ['2:retenu:medium']);
});

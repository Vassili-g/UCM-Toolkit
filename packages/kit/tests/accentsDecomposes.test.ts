/** Un nom aux accents décomposés (NFD) se lit comme le même nom composé (NFC). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { estLAxeDEtats, formeReconnue } from '../src/referentiel/reconnaissance.js';
import { decouperSegment } from '../src/referentiel/ecriture-des-mots.js';

const NFD = 'E\u0301tat';
const NFC = '\u00C9tat';

test('« État » décomposé (NFD) est l’axe d’états comme « État » composé (NFC)', () => {
  assert.equal(estLAxeDEtats(NFC), true);
  assert.equal(estLAxeDEtats(NFD), true);
});

test('NFC et NFD donnent la même forme reconnue et le même découpage', () => {
  assert.equal(formeReconnue(NFD), formeReconnue(NFC));
  assert.equal(decouperSegment('cafe\u0301Bar').length, decouperSegment('caf\u00E9Bar').length);
});

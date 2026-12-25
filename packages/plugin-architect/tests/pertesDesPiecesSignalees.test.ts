/** Les pertes du socle ont une carte avant toute publication du composant. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CODES_DES_PERTES_DES_PIECES } from '../../plugin-socle/src/composant/contract/pertesDesPieces';
import { analyserLeComposant } from '../../plugin-socle/src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from '../../plugin-socle/src/composant/contract/composedComponents';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { constatsDuMoteur } from '../src/constatsDuMoteur';
import { CODES_DES_PERTES_DE_PIECE } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import { phraseDeConstat } from '../../kit/src/controles/phrasesDesConstats';
import { libelleDeGarde } from '../src/ui/ignores/carte';
import { moteurAvec, point } from './outils/moteurDeTest';
import { construireStressTest } from '../../plugin-socle/tests/generateur/casStressTest';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';

test('chaque code de perte du socle a un code dédié dans Architect', () => {
  for (const perte of CODES_DES_PERTES_DES_PIECES) {
    assert.ok(CODES_DES_PERTES_DE_PIECE[perte], perte);
    assert.notEqual(CODES_DES_PERTES_DE_PIECE[perte], 'C42', perte);
  }
});

test('un mode forcé sur un composant sans pièce demande une vérification gardable', () => {
  const moteur = moteurAvec([point('variables', 'Calque « Orme » : il force un mode.', { propriete: 'explicitVariableModes' })], { 0: ['v', 'orme'] });
  const [constat] = constatsDuMoteur(moteur, new Set(['v']));
  assert.equal(constat.code, 'C99');
  assert.equal(constat.type, 'verifier');
  assert.equal(constat.gardable, true);
  assert.deepEqual(constat.layers, ['orme']);
  assert.deepEqual(constat.variants, ['v']);
});

test('une perte de champ conserve le calque de pièce et sa variante', async () => {
  const { document } = construireStressTest(24);
  const { interne } = await analyserLeDessin(document);
  const constat = constatsDuMoteur(interne).find((c) => c.code === 'C103' && c.faits.propriete === 'vectorPaths' && c.layers.includes('texte-chemin'));
  assert.ok(constat);
  assert.deepEqual(constat.variants, ['c-Small-False']);
});

for (const [dessin, code, layer] of [
  ['selection-absente', 'C97', 'pose'],
  ['slot-piece', 'C98', 'Ipose;ajout'],
  ['mode-efficace', 'C99', 'pose-bis'],
  ['echange-expose', 'C100', 'jeu'],
  ['appariement', 'C101', 'pose'],
] as const) {
  test(`${dessin} reçoit ${code} avec son calque sans export`, async () => {
    const avant = (globalThis as any).figma;
    const document = dessinerLaboratoire(dessin);
    (globalThis as any).figma = doubleDuDocument(document).figma;
    oublierLIndexDuDocument();
    try {
      const resultat = await analyserLeComposant(async () => {}, { publier: false });
      assert.equal(resultat.etat, 'calculee');
      const constats = constatsDuMoteur(resultat.interne, new Set(['v', 'v-bis']));
      const attendu = constats.find((c) => c.code === code && c.layers.includes(layer));
      assert.ok(attendu, JSON.stringify(constats.filter((c) => c.code === code)));
      assert.equal(attendu.type, 'verifier');
      assert.equal(attendu.gardable, true);
      assert.equal(libelleDeGarde(attendu), 'Garder tel quel');
      const phrase = phraseDeConstat(attendu, { composant: 'Azalée', variants: [], layers: new Map() });
      assert.ok(phrase?.quoi.length);
      assert.ok(phrase?.geste?.length);
      assert.doesNotMatch(JSON.stringify(phrase), /contrat|\bprop\b|\bslot\b|développeur/i);
      assert.ok(attendu.variants.includes(dessin === 'mode-efficace' ? 'v-bis' : 'v'));
      assert.equal('export' in resultat, false);
    } finally {
      (globalThis as any).figma = avant;
      oublierLIndexDuDocument();
    }
  });
}

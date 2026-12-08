/** Le constat des calques étrangers cite chaque calque par une mention de layer, avec le signe de son type, dans les deux langues. */
import assert from 'node:assert/strict';
import test from 'node:test';

import * as anglais from '../src/i18n/en';
import * as francais from '../src/i18n/fr';
import { mentionDeCalque } from '../src/ui/mentionsDesCalques';

const CALQUES = [{ nom: 'Note', type: 'TEXT' }, { nom: 'Flèche', type: 'VECTOR' }];

for (const [langue, i18n] of [['fr', francais], ['en', anglais]] as const) {
  test(`[${langue}] le constat porte les calques en données, et son texte n’en écrit aucun entre guillemets`, () => {
    const constat = i18n.constatDesCalquesEtrangers('Bleu', CALQUES);
    assert.deepEqual(constat.calques, CALQUES);
    assert.doesNotMatch(`${constat.quoi} ${constat.geste}`, /Note|Flèche/);
  });

  test(`[${langue}] un calque seul garde la phrase du singulier`, () => {
    const seul = i18n.constatDesCalquesEtrangers('Bleu', [CALQUES[0]!]);
    const plusieurs = i18n.constatDesCalquesEtrangers('Bleu', CALQUES);
    assert.notEqual(seul.quoi, plusieurs.quoi);
    assert.notEqual(seul.geste, plusieurs.geste);
  });
}

test('une mention de layer par calque, avec le signe de son type et sans porteur', () => {
  const mentions = CALQUES.map(mentionDeCalque);
  assert.ok(mentions.every((m) => m.sorte === 'layer'));
  assert.deepEqual(mentions.map((m) => m.segments.map((s) => s.texte)), [['Note'], ['Flèche']]);
  assert.notEqual(mentions[0]!.segments[0]!.signe, mentions[1]!.segments[0]!.signe, 'un texte et un vecteur n’ont pas le même signe');
});

test('les deux langues portent les mêmes calques et le même nombre de parties', () => {
  const fr = francais.constatDesCalquesEtrangers('Bleu', CALQUES);
  const en = anglais.constatDesCalquesEtrangers('Bleu', CALQUES);
  assert.deepEqual(fr.calques, en.calques);
  assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort());
});

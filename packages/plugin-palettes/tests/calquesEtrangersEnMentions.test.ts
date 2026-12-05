/** Le constat des calques étrangers cite chaque calque par une mention de layer, avec le signe de son type, dans les deux langues. */
import assert from 'node:assert/strict';
import test from 'node:test';

import * as anglais from '../src/i18n/en';
import * as francais from '../src/i18n/fr';
import { avecClasse, descendants, Noeud } from '../../plugin-socle/tests/aides/noeudsDeMention';
import { mentionsDesCalques } from '../src/ui/mentionsDesCalques';

/** La forme du signe : les attributs de ses tracés, qui diffèrent d'un signe à l'autre. */
const traceDuSigne = (signe: Noeud): string => JSON.stringify(descendants(signe).map((n) => [...n.attributs]));

const CALQUES = [{ nom: 'Note', type: 'TEXT' }, { nom: 'Flèche', type: 'VECTOR' }];

for (const [langue, i18n] of [['fr', francais], ['en', anglais]] as const) {
  test(`[${langue}] le constat porte les calques en données, et son texte n’en écrit aucun entre guillemets`, () => {
    const constat = i18n.constatDesCalquesEtrangers('Bleu', CALQUES);
    assert.deepEqual(constat.calques, CALQUES);
    assert.doesNotMatch(`${constat.quoi} ${constat.geste}`, /Note|Flèche/);
  });

  test(`[${langue}] une mention de layer par calque, avec le signe de son type`, () => {
    const constat = i18n.constatDesCalquesEtrangers('Bleu', CALQUES);
    const liste = mentionsDesCalques(constat.calques ?? []) as unknown as Noeud;
    const mentions = avecClasse(liste, 'mention-layer');
    assert.equal(mentions.length, 2);
    assert.ok(mentions.every((m) => m.classes.has('mention')));
    assert.deepEqual(mentions.map((m) => avecClasse(m, 'mention-nom')[0]!.textContent), ['Note', 'Flèche']);
    const signes = mentions.map((m) => avecClasse(m, 'mention-signe'));
    assert.deepEqual(signes.map((s) => s.length), [1, 1], 'sans porteur : un signe par calque');
    assert.notEqual(traceDuSigne(signes[0]![0]!), traceDuSigne(signes[1]![0]!), 'un texte et un vecteur n’ont pas le même signe');
  });

  test(`[${langue}] un calque seul garde la phrase du singulier`, () => {
    const seul = i18n.constatDesCalquesEtrangers('Bleu', [CALQUES[0]!]);
    const plusieurs = i18n.constatDesCalquesEtrangers('Bleu', CALQUES);
    assert.notEqual(seul.quoi, plusieurs.quoi);
    assert.notEqual(seul.geste, plusieurs.geste);
  });
}

test('les deux langues portent les mêmes calques et le même nombre de parties', () => {
  const fr = francais.constatDesCalquesEtrangers('Bleu', CALQUES);
  const en = anglais.constatDesCalquesEtrangers('Bleu', CALQUES);
  assert.deepEqual(fr.calques, en.calques);
  assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort());
});

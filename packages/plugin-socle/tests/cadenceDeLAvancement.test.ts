import assert from 'node:assert/strict';
import test from 'node:test';

import { cadencerLAvancement, INTERVALLE_D_AVANCEMENT_MS } from '../src/cadenceDeLAvancement';

test('le début et la fin d’une étape partent toujours, un seul avancement par intervalle entre les deux', () => {
  let maintenant = 1000;
  const envoyes: string[] = [];
  const avancer = cadencerLAvancement<'a' | 'b'>(({ phase, fait, total }) => envoyes.push(`${phase} ${fait}/${total}`), () => maintenant);
  avancer({ phase: 'a', fait: 0, total: 4 });
  avancer({ phase: 'a', fait: 1, total: 4 });
  maintenant += INTERVALLE_D_AVANCEMENT_MS;
  avancer({ phase: 'a', fait: 2, total: 4 });
  avancer({ phase: 'a', fait: 3, total: 4 });
  avancer({ phase: 'a', fait: 4, total: 4 });
  avancer({ phase: 'b', fait: 1, total: 4 });
  assert.deepEqual(envoyes, ['a 0/4', 'a 2/4', 'a 4/4', 'b 1/4']);
});

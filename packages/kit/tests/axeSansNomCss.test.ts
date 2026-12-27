/** Une collection dont le nom ne donne aucun nom CSS n'a pas d'axe. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { deciderAxesDesCollections } from '../src/format/axes-de-collections.js';
import { attributDeMode, tokenCssVariable } from '../src/format/names.js';
import { champsInvalidesDeLaConfiguration } from '../src/format/configuration.js';

test('un axe retenu a un attribut de mode que le kit accepte, sinon il est refusé avec un motif', () => {
  const refus: string[] = [];
  const { axes } = deciderAxesDesCollections(
    [{ id: '1', nom: '🌗', nombreDeModes: 2 }],
    { refuser: (motif) => { refus.push(motif); } },
  );
  for (const axe of axes.values()) {
    const attribut = attributDeMode(axe.cle);
    assert.deepEqual(
      champsInvalidesDeLaConfiguration({ modes: { [axe.cle]: attribut } }),
      [],
      `axe « ${axe.cle} » retenu sans refus, attribut dérivé « ${attribut} », propriété « ${tokenCssVariable(axe.cle)} »`,
    );
  }
  if (axes.size === 0) assert.ok(refus.length > 0, 'un axe écarté doit l’être avec un motif');
});

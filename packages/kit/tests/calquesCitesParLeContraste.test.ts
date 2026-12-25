/** C49 et C50 citent chaque calque par son nom entier, même quand ce nom porte « / ». */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '../src/controles/index.js';
import { phraseDInformation } from '../src/controles/phrasesDesConstats.js';
import { aplatirLesMorceaux } from '../src/referentiel/carte.js';

test('deux calques, dont « Icon / Close », sont cités comme deux layers', () => {
  const constat: Constat = {
    id: 'C49:couverture', code: 'C49', type: 'info', famille: 'contraste', variants: ['v1'], layers: ['t1', 't2'],
    faits: { cause: 'degrade', variante: 'Size=Large', cibles: 2, calques: 2, calque1: 'Icon / Close', calque2: 'Label' },
  };
  const layers = new Map([['t1', 'Icon / Close'], ['t2', 'Label']]);
  const { quoi } = phraseDInformation(constat, { composant: 'Button', variants: [{ id: 'v1', nom: 'Size=Large' }], layers });
  const cites = quoi.flatMap((morceau) => ('mention' in morceau && morceau.mention.sorte === 'layer' ? [morceau.mention.segments.at(-1)!.texte] : []));
  assert.deepEqual(cites, ['Icon / Close', 'Label'], aplatirLesMorceaux(quoi));
});

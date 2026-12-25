/** Q-F89-13 : une règle probablement renommée ne fait qu'une carte, le C44 du moteur sur la même règle se tait. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat } from '@ucm-kit/core/controles';
import { mergePropDescriptions } from '../../plugin-socle/src/composant/contract/mergePropDescriptions';
import { sorteDuPointDeRegles } from '../../plugin-socle/src/composant/contract/extractRules';
import { partiesDe } from '../../plugin-socle/src/composant/contract/localisation';

import { avecLesRegles, reglesDe, specR0 } from '../scripts/stress/f8-analyse/operateursRegles';
import { lireLaPage } from '../scripts/stress/f8-analyse/pageDeRegles';
import { sansLesReglesDe } from '../scripts/stress/f8-analyse/profilsRegles';
import { sansLesDoublonsDuMoteur } from '../src/constatsDuMoteur';

const moteur = (titre: string, rang: number): Constat => ({
  id: 'moteur:C44:' + rang, code: 'C44', type: 'corriger', famille: 'regles', variants: [], layers: [], faits: { titre, impact: 'i', action: 'a', geste: 'regles' },
});

test('C45 regle-renommee de palete retire le C44 prop-sans-propriete de palete', async () => {
  const bouton = specR0();
  const sans = sansLesReglesDe(reglesDe(bouton), 'palette');
  const posees = reglesDe(bouton).filter((regle) => regle.cible?.startsWith('palette.')).map((regle) => ({ ...regle, cible: regle.cible!.replace('palette.', 'palete.') }));
  const lecture = await lireLaPage(avecLesRegles(bouton, [...sans, ...posees]));
  const c45 = lecture.constats.filter((c) => c.code === 'C45');
  assert.deepEqual(c45.map((c) => [c.faits.ecart, c.faits.regle]), [['regle-renommee', 'palete']]);
  // Les phrases que le moteur réel écrit pour palete, sans puis avec les cibles rédigées.
  const props = { palette: { type: 'enum', values: ['primary', 'secondary'], default: 'primary' } } as never;
  const phrases: string[] = [];
  mergePropDescriptions(props, null, { palete: { primary: 'Texte.' } }, phrases);
  mergePropDescriptions(props, null, { palete: { primary: 'Texte.' } }, phrases, { composant: 'Button', redigees: ['palete.primary'] });
  assert.equal(phrases.length, 2);
  const parties = partiesDe(phrases);
  const c44 = phrases.map((p, i) => moteur(parties.get(p)?.titre ?? '', i));
  for (const c of c44) assert.equal(sorteDuPointDeRegles(String(c.faits.titre)), 'prop-sans-propriete', String(c.faits.titre));
  const gardes = sansLesDoublonsDuMoteur([...lecture.constats, ...c44]);
  assert.deepEqual(gardes.filter((c) => c.code === 'C44').map((c) => c.faits.titre), [], 'la carte C45 dit déjà la cause');
});

/** Hors UCM, un champ de texte lié à une variable supprimée est de la famille « typographie ». */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { ReleveDeComposant } from '@ucm-kit/core/controles';
import { CHAMPS_DE_TYPOGRAPHIE } from '@ucm-kit/core/referentiel';
import { constatsDuMoteur } from '../src/constatsDuMoteur';

const familleDuC41 = (champ: string): string => {
  const releve = { variants: [{ id: 'v', layers: [{ id: 'titre', nom: 'Titre', liaisons: [{ champ, porteur: 'titre', illisible: true, lecture: 'supprimee', plage: { debut: 0, fin: 4 }, variable: { id: 'retiree' } }] }] }] } as unknown as ReleveDeComposant;
  const constats = constatsDuMoteur({ warnings: [], parties: new Map(), localisations: new Map() }, new Set(['v']), { releve, architectureUcm: false });
  const c41 = constats.find((constat) => constat.code === 'C41');
  assert.ok(c41, `un C41 pour ${champ}`);
  return c41.famille;
};

test('hors UCM, le C41 d’une variable de typographie supprimée est de famille typographie pour chaque champ de texte', () => {
  const familles = Object.fromEntries(CHAMPS_DE_TYPOGRAPHIE.map((champ) => [champ, familleDuC41(champ)]));
  const attendu = Object.fromEntries(CHAMPS_DE_TYPOGRAPHIE.map((champ) => [champ, 'typographie']));
  assert.deepEqual(familles, attendu);
});

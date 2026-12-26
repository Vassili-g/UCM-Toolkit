/** Un mode forcé se juge sur les variables que le calque porte dans sa propre variante. */
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Contract, ContractDiagnostic } from '@ucm-kit/core/format';
import { dessinerLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { calqueDe, forcerUnMode, idDeCopie } from '../../plugin-socle/tests/generateur/capacites';
import { alias } from '../../plugin-socle/tests/generateur/modele';
import { assemblerEnVerifiant } from './aides/documentDuBanc';

const pertesDeMode = (contrat: Contract): ContractDiagnostic[] =>
  (contrat.meta.diagnostics ?? []).filter((diagnostic) => diagnostic.figma?.property === 'explicitVariableModes');

const peintureLiee = (variable: string) => [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', boundVariables: { color: alias(variable) } }];

test('un mode forcé sur un calque de variante sans variable de la collection sous lui ne reçoit aucune perte, même si le calque homonyme d’une autre variante en lie une', async () => {
  const doc = dessinerLaboratoire('deux-tailles');
  // Small : Motif lié à theme-fond (collection t), sans mode forcé ; ses copies posées suivent le maître.
  for (const id of ['motif-0', idDeCopie('pose', 'motif-0'), idDeCopie('pose-bis', 'motif-0')]) calqueDe(doc, id).props.fills = peintureLiee('theme-fond');
  // Large : Motif lié à labo-arrivee (collection c), force t:Dark ; aucune variable de t sous lui.
  forcerUnMode(doc, 'motif-1', 't', 't:Dark');

  const { contrat15 } = await assemblerEnVerifiant(doc, 'mode forcé inerte sur Large');

  assert.deepEqual(pertesDeMode(contrat15), []);
});

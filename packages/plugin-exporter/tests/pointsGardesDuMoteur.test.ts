/** Un point gardé dans Architect se relit gardé dans l'Exporter, mode forcé et pertes de pièces compris. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CLES_D_ARCHITECT, ESPACE_ARCHITECT } from '@ucm-kit/core/referentiel';
import { constatsGardablesDuMoteur } from 'ucm-plugin-socle/src/composant/contract/cleDUnConstatDuMoteur';
import { pointsGardesDuMoteur } from '../src/pointsGardes';

const point = (titre: string, propriete?: string) => ({ famille: 'variables', titre, ...(propriete ? { propriete } : {}), impact: 'Impact.', action: 'Action.' });
const force = 'Layer « Carte » : il force un mode de variables.';
const perdu = 'Layer « Icône » : le contenu de cette pièce manque.';
const moteur = {
  warnings: [force, perdu],
  parties: new Map([[force, point('Carte', 'explicitVariableModes')], [perdu, point('Icône')]]),
  localisations: new Map([[force, ['1:2', '1:5']], [perdu, ['1:2']]]),
  pertesDesPieces: [{ perte: 'contenu-de-piece', phrase: perdu, point: point('Icône'), variants: ['1:2'], layers: ['1:9'] }],
} as never;

const racineAvec = (ids: readonly string[]) => {
  const donnees: Record<string, string> = {
    [CLES_D_ARCHITECT.ignorer]: JSON.stringify(ids),
    [CLES_D_ARCHITECT.justificationsDesIgnores]: JSON.stringify(Object.fromEntries(ids.map((id) => [id, { garde: true, date: '2026-12-24T00:00:00.000Z' }]))),
  };
  return { getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT ? donnees[cle] ?? '' : '') };
};

test('les identifiants qu’Architect range portent C99 pour un mode forcé et C98 pour un contenu de pièce', () => {
  const { points, pertes } = constatsGardablesDuMoteur(moteur);
  assert.deepEqual(points.map(({ phrase }) => phrase), [force], 'une perte de pièce ne se dit qu’une fois');
  assert.match(points[0].id, /^moteur:C99:/);
  assert.match(pertes[0].id, /^moteur:C98:/);
  assert.deepEqual(pointsGardesDuMoteur(moteur, racineAvec([points[0].id, pertes[0].id])).map(({ phrase }) => phrase), [force, perdu]);
  assert.deepEqual(pointsGardesDuMoteur(moteur, racineAvec([])), []);
});

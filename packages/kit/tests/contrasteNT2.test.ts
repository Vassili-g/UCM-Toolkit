/**
 * N-T2-1 : un constat de contraste garde le seuil de chaque mesure, et sa phrase cite « sous X:1 » par mesure quand les contextes jugés ne
 * partagent pas le même seuil (paire garantie dans une marque, hors garantie dans l'autre). Composant et palettes inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { contraste } from '@ucm-kit/core/emplois';
// @ts-expect-error module JS sans types
import { constatsDesContrastes, sectionContrastes } from '../src/lecteurs/diagnostic-contrastes.mjs';

const srgb = (o: number) => ({ colorSpace: 'srgb', components: [o / 255, o / 255, o / 255], alpha: 1 });
const gris = (o: number) => ({ $type: 'color', $value: srgb(o) });
function octetAuRapport(fond: number, cible: number): number {
  for (let o = fond; o >= 0; o--) if (contraste([o, o, o], [fond, fond, fond]) >= cible) return o;
  throw new Error('aucun octet');
}

const contrat = {
  meta: { contractVersion: '14.0' }, rendering: { roles: {}, keyRoles: {} }, stateModel: { axis: 'state', states: {}, precedence: [] },
  variantViews: { vue: { structure: 'arbre', paintPlacements: 'peintures' } }, viewStructures: { arbre: { children: [] } },
  viewPaintPlacements: { peintures: { fills: { background: [[]], foreground: [['label']] }, strokes: {} } },
  variants: [{ values: { state: 'default' }, view: 'vue', tokens: { background: '{composants.jeton.fond}', foreground: '{composants.jeton.texte}' } }],
};

/** `acme` : le texte vise la même palette que le fond (garantie 8, 3:1) ; `zen` : une autre palette (4,5:1). */
function tokens(rapportAcme: number, rapportZen: number) {
  return {
    $extensions: { 'com.ucm.axes': { brand: { modes: ['acme', 'zen'], default: 'acme' } } },
    theme: {
      ambre: { surface: { foreground: gris(octetAuRapport(230, rapportAcme)), pressed: gris(230) } },
      lilas: { surface: { foreground: gris(octetAuRapport(230, rapportZen)), pressed: gris(230) } },
    },
    composants: {
      jeton: {
        fond: { $type: 'color', $value: '{theme.ambre.surface.pressed}' },
        texte: {
          $type: 'color', $value: '{theme.ambre.surface.foreground}',
          $extensions: { 'com.ucm.axis': 'brand', 'com.ucm.modes': { acme: '{theme.ambre.surface.foreground}', zen: '{theme.lilas.surface.foreground}' } },
        },
      },
    },
  };
}

test('N-T2-1 : chaque mesure d\'un constat est sous son propre seuil, et la phrase cite le seuil de chacune', () => {
  const constats = constatsDesContrastes(contrat, tokens(2.5, 4.0)).filter((c: { nature: string }) => c.nature === 'contraste');
  assert.equal(constats.length, 1);
  assert.deepEqual(constats[0].mesures.map((mesure: { seuil: number }) => mesure.seuil), [3, 4.5]);
  for (const mesure of constats[0].mesures) assert.ok(mesure.valeur < mesure.seuil);
  assert.equal(constats[0].seuil, 4.5);
  const phrase = sectionContrastes([{ fichier: 'jeton.contract.json', contrastes: constats }]).join('\n');
  assert.match(phrase, /\(marque acme, sous 3:1\), \d,\d\d:1 \(marque zen, sous 4,5:1\) sur le fond/);
});

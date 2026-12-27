/** Un mode forcé dont le seul contenu lié est statiquement masqué (exclu du contrat) ne devrait pas produire de perte. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from './generateur/analyse';
import { dessinerLaboratoire } from './generateur/dessinsLaboratoires';
import { forcerUnMode, poserUnCalque } from './generateur/capacites';
import { alias } from './generateur/modele';

type Diag = { figma?: { property?: string }; contractPath?: string };

async function pertesDeMode(enfant: 'masque' | 'visible' | 'aucun', cadreFrame: boolean): Promise<string[]> {
  const doc = dessinerLaboratoire('mode-inerte');
  let cadre = 'cadre-0';
  if (cadreFrame) {
    cadre = 'boite-audit';
    poserUnCalque(doc, 'cellule-0', { id: cadre, type: 'FRAME', name: 'Boite' });
  }
  if (enfant !== 'aucun') {
    poserUnCalque(doc, cadre, {
      id: 'enfant-audit', type: 'RECTANGLE', name: 'Fond',
      props: {
        visible: enfant === 'visible',
        fills: [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: alias('theme-fond') } }],
      },
    });
  }
  forcerUnMode(doc, cadre, 't', 't:Dark');
  const { contrat } = await analyserLeDessin(doc) as { contrat: { meta: { diagnostics: Diag[] } } };
  return contrat.meta.diagnostics
    .filter((d) => d.figma?.property === 'explicitVariableModes')
    .map((d) => d.contractPath ?? '');
}

for (const cadreFrame of [false, true]) {
  test(`témoin : un enfant visible lié rend le mode efficace (cadre FRAME ${cadreFrame})`, async () => {
    assert.ok((await pertesDeMode('visible', cadreFrame)).length > 0);
  });

  test(`témoin : sans enfant, aucune perte (cadre FRAME ${cadreFrame})`, async () => {
    assert.deepEqual(await pertesDeMode('aucun', cadreFrame), []);
  });

  test(`un enfant statiquement masqué ne rend pas le mode efficace (cadre FRAME ${cadreFrame})`, async () => {
    assert.deepEqual(await pertesDeMode('masque', cadreFrame), []);
  });
}

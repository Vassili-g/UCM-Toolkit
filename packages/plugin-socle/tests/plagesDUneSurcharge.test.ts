/** Un texte à plusieurs tailles, surchargé dans une instance : une plage retouchée change l'empreinte, donc le sceau de validation tombe. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { empreinteDuComposant } from '@ucm-kit/core/protocoles';
import { projeterLeComposant } from '../src/sceau/projectionDuComposant';

/* eslint-disable @typescript-eslint/no-explicit-any */
const MIXTE = Symbol('figma.mixed');

function empreinte(champ: string, plages: { valeur: unknown; variable?: string }[]): Promise<string> {
  const principal: any = { id: '9:1', type: 'COMPONENT', name: 'LibelléExterne', key: 'K-LIB', parent: null };
  const texte: any = {
    id: 'I3:1;9:2', type: 'TEXT', name: 'Texte', visible: true, characters: 'AB', textAutoResize: 'NONE', width: 40, height: 20, [champ]: MIXTE,
    getStyledTextSegments: (champs: string[]) => plages.map(({ valeur, variable }, rang) => {
      const lus: any = { ...Object.fromEntries(champs.map((nom) => [nom, undefined])), start: rang, end: rang + 1, [champ]: valeur };
      if (variable) lus.boundVariables = { [champ]: { type: 'VARIABLE_ALIAS', id: variable } };
      return lus;
    }),
  };
  const instance: any = {
    id: '3:1', type: 'INSTANCE', name: 'Libellé', visible: true, children: [texte], componentProperties: {},
    overrides: [{ id: texte.id, overriddenFields: [champ] }], getMainComponentAsync: async () => principal,
  };
  texte.parent = instance;
  const racine: any = { id: '1:1', type: 'COMPONENT', name: 'Bouton', key: 'K-BOUTON', componentPropertyDefinitions: {}, layoutMode: 'HORIZONTAL', children: [instance] };
  instance.parent = racine;
  const noeuds = new Map<string, object>([texte, instance, principal].map((noeud) => [noeud.id, noeud]));
  const figma = { skipInvisibleInstanceChildren: false, getNodeByIdAsync: async (id: string) => noeuds.get(id) ?? null };
  return projeterLeComposant(racine, figma as any, { cederSiBesoin: () => undefined } as any).then(empreinteDuComposant);
}

const uni = (r: number) => [{ type: 'SOLID', visible: true, opacity: 1, blendMode: 'NORMAL', color: { r, g: 0, b: 0 } }];

for (const [champ, avant, apres] of [['fontSize', 12, 14], ['fontName', { family: 'Inter', style: 'Regular' }, { family: 'Inter', style: 'Bold' }], ['fills', uni(0), uni(1)]] as const) {
  test(`${champ} : une plage retouchée d'un texte surchargé change l'empreinte`, async () => {
    const reste = champ === 'fontSize' ? 16 : champ === 'fills' ? uni(0.5) : { family: 'Inter', style: 'Medium' };
    assert.notEqual(await empreinte(champ, [{ valeur: avant }, { valeur: reste }]), await empreinte(champ, [{ valeur: apres }, { valeur: reste }]));
    assert.equal(await empreinte(champ, [{ valeur: avant }, { valeur: reste }]), await empreinte(champ, [{ valeur: avant }, { valeur: reste }]));
  });
}

test('une plage liée à une variable se hache par sa variable, jamais par la valeur résolue', async () => {
  assert.equal(await empreinte('fontSize', [{ valeur: 12, variable: 'V:1' }, { valeur: 16 }]), await empreinte('fontSize', [{ valeur: 13, variable: 'V:1' }, { valeur: 16 }]));
  assert.notEqual(await empreinte('fontSize', [{ valeur: 12, variable: 'V:1' }, { valeur: 16 }]), await empreinte('fontSize', [{ valeur: 12, variable: 'V:2' }, { valeur: 16 }]));
});

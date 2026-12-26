/** Un nom de composant écrit en NFD dans le calque « component-name » désigne le composant au nom NFC. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { extractRules } from '../../plugin-socle/src/composant/contract/extractRules';
import { noeud as n0 } from './aides/noeudsDeParcours';

const noeud = (type: string, name: string, enfants: any[] = [], extra: Record<string, unknown> = {}) => n0(type, name, enfants, extra, true);

function conteneur(nomEcrit: string) {
  return noeud('INSTANCE', '.componentRules', [
    noeud('FRAME', 'component-name-wrap', [noeud('TEXT', 'component-name', [], { characters: nomEcrit })]),
    noeud('INSTANCE', 'Règle', [
      noeud('FRAME', 'rule-ids', [noeud('TEXT', '@usage', [], { characters: '@usage' })]),
      noeud('TEXT', 'content', [], { characters: 'Marque un statut.' }),
    ], {
      variantProperties: { Type: '@usage' },
      getMainComponentAsync: async () => ({ name: 'Type=@usage', parent: { type: 'COMPONENT_SET', name: '.ruleItem' } }),
    }),
  ]);
}

const NFC = 'Étiquette'.normalize('NFC');
const NFD = NFC.normalize('NFD');

test('témoin : nom NFC des deux côtés, le conteneur est trouvé', async () => {
  const page = noeud('PAGE', 'P1', [conteneur(NFC)]);
  const r = await extractRules({ name: NFC, type: 'COMPONENT_SET', id: 'c1' } as any, page as any);
  assert.equal(r.sectionFound, true);
  assert.equal((r.intent as any)?.usage, 'Marque un statut.');
});

test('composant NFC, calque component-name NFD : le conteneur est le même', async () => {
  const page = noeud('PAGE', 'P2', [conteneur(NFD)]);
  const r = await extractRules({ name: NFC, type: 'COMPONENT_SET', id: 'c1' } as any, page as any);
  assert.equal(r.sectionFound, true, `warnings: ${r.warnings.join(' | ')}`);
  assert.equal((r.intent as any)?.usage, 'Marque un statut.');
});

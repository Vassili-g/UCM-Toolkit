/** Une règle d'usage rédigée qui ne vient pas de `.ruleItem`, ou dont le maître ne se lit plus, est nommée au designer. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { noeud as noeudDeParcours } from './aides/noeudsDeParcours';
import { extractRules } from 'ucm-plugin-socle/src/composant/contract/extractRules';

function noeud(type: string, name: string, enfants: any[] = [], extra: Record<string, unknown> = {}): any {
  return noeudDeParcours(type, name, enfants, extra, true);
}

function conteneur(nomEcrit: string, regles: any[]) {
  return noeud('INSTANCE', '.componentRules', [
    noeud('FRAME', 'component-name-wrap', [noeud('TEXT', 'component-name', [], { characters: nomEcrit })]),
    ...regles,
  ]);
}

function regle(id: string, tag: string, texte: string, maitre: () => Promise<any>) {
  return noeud('INSTANCE', 'Règle', [
    noeud('FRAME', 'rule-ids', [noeud('TEXT', tag, [], { characters: tag })]),
    noeud('TEXT', 'content', [], { characters: texte }),
  ], { id, variantProperties: { Type: tag }, getMainComponentAsync: maitre });
}

const ruleItem = (variante: string) => async () => ({ name: `Type=${variante}`, parent: { type: 'COMPONENT_SET', name: '.ruleItem' } });

const cas: Array<[string, () => Promise<any>]> = [
  ['maître qui lève', async () => { throw new Error('maître supprimé'); }],
  ['maître null', async () => null],
  ['maître hors .ruleItem', async () => ({ name: 'Type=@usage', parent: { type: 'COMPONENT_SET', name: '.ancienRuleItem' } })],
];

for (const [nom, maitre] of cas) {
  test(`une règle @usage rédigée au ${nom} est signalée au designer`, async (t) => {
    const precedent = (globalThis as any).figma;
    t.after(() => { (globalThis as any).figma = precedent; });
    const page = noeud('PAGE', 'Composants', [conteneur('Button', [
      regle('R:1', '@usage', 'Action principale', maitre),
      regle('R:2', '@do', 'Utiliser un verbe', ruleItem('@do')),
    ])]);
    (globalThis as any).figma = { currentPage: page };

    const rules = await extractRules({ name: 'Button' } as ComponentSetNode);

    assert.equal(rules.sectionFound, true);
    assert.deepEqual(rules.intent?.do, ['Utiliser un verbe']);
    assert.equal(rules.intent?.usage, undefined, 'la règle @usage est bien absente du contrat');
    assert.equal(rules.warnings.length, 1);
    assert.match(rules.warnings[0], /règle d’usage ne vient pas du composant « \.ruleItem »/);
  });
}

test('une section, une instance posée dans une règle lue et une règle non rédigée ne sont pas signalées', async (t) => {
  const precedent = (globalThis as any).figma;
  t.after(() => { (globalThis as any).figma = precedent; });
  const lue = regle('R:2', '@do', 'Utiliser un verbe', ruleItem('@do'));
  const section = noeud('INSTANCE', 'Section', [lue], { id: 'S:1', getMainComponentAsync: async () => ({ name: '.rulesSection' }) });
  const aRediger = regle('R:3', '@usage', '[À compléter] Dites quand employer ce composant.', async () => null);
  const page = noeud('PAGE', 'Composants', [conteneur('Button', [section, aRediger])]);
  (globalThis as any).figma = { currentPage: page };

  const rules = await extractRules({ name: 'Button' } as ComponentSetNode);
  assert.deepEqual(rules.intent?.do, ['Utiliser un verbe']);
  assert.deepEqual(rules.warnings, []);
});

/** Lectures Figma dégradées sur des dessins inventés, sans modifier les doubles communs. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { node } from './aides/figmaFaux';
import { composantDuBanc, exporterLeDocument } from './aides/documentDuBanc';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { handleExportComponent } from '../../plugin-socle/src/composant/contract/exportComponent';
import { oublierLIndexDuDocument } from '../../plugin-socle/src/composant/contract/composedComponents';

async function exporter(preparer: (double: ReturnType<typeof doubleDuDocument>) => void) {
  const double = doubleDuDocument(composantDuBanc(['texte']));
  const variant = node('COMPONENT', 'Version=Un', [], { layoutMode: 'HORIZONTAL', variantProperties: { Version: 'Un' } });
  const hote = node('COMPONENT_SET', 'Lanternon', [variant], { defaultVariant: variant, componentPropertyDefinitions: { Version: { type: 'VARIANT', defaultValue: 'Un', variantOptions: ['Un'] } } });
  const page = node('PAGE', 'Atelier', [hote], { selection: [hote] });
  double.figma.currentPage = page;
  double.figma.root = node('DOCUMENT', 'Document inventé', [page]);
  const avant = (globalThis as any).figma;
  (globalThis as any).figma = double.figma;
  oublierLIndexDuDocument();
  try {
    preparer(double);
    return await handleExportComponent();
  } finally {
    (globalThis as any).figma = avant;
    oublierLIndexDuDocument();
  }
}

for (const champ of ['fontSize', 'cornerRadius', 'strokeWeight', 'fills']) {
  test(`figma.mixed dans ${champ} ne fait pas lever le moteur`, async () => {
    const sortie = await exporter(({ figma }) => {
      const variant = figma.currentPage.selection[0].children[0];
      const texte = node('TEXT', 'Texte mixte', [], {
        [champ]: figma.mixed, characters: 'Deux plages', fontName: { family: 'Inter', style: 'Regular' },
        getStyledTextSegments: () => [],
      });
      variant.children.push(texte); texte.parent = variant;
    });
    assert.ok(JSON.parse(sortie.content).meta.coverage);
    assert.ok(sortie.warnings.length > 0);
  });
}

for (const distant of [false, true]) {
  test(distant ? 'une variable de library non importée reste nommée' : 'une variable supprimée reste nommée', async () => {
    const sortie = await exporter(({ figma }) => {
      const variant = figma.currentPage.selection[0].children[0];
      variant.children.push(node('RECTANGLE', 'Fond perdu', [], {
        fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'variable-perdue' } } }],
      }));
      const lire = figma.variables.getVariableByIdAsync;
      figma.variables.getVariableByIdAsync = async (id: string) => id === 'variable-perdue' ? null : lire(id);
      if (distant) figma.variables.importVariableByKeyAsync = async () => { throw new Error('library non importée'); };
    });
    assert.match(JSON.stringify(sortie.warnings), /Fond perdu|variable/i);
  });
}

for (const leve of [false, true]) {
  test(`un maître qui ${leve ? 'lève' : 'rend null'} produit un constat`, async () => {
    const sortie = await exporter(({ figma }) => {
      figma.currentPage.selection[0].children[0].children.push(node('INSTANCE', 'Instance perdue', [], {
        componentProperties: {}, getMainComponentAsync: async () => { if (leve) throw new Error('maître indisponible'); return null; },
      }));
    });
    assert.match(JSON.stringify(sortie.warnings), /Instance perdue|maître|composant/i);
  });
}

test('des définitions de propriétés illisibles produisent un refus nommé', async () => {
  await assert.rejects(exporter(({ figma }) => {
    Object.defineProperty(figma.currentPage.selection[0], 'componentPropertyDefinitions', { get() { throw new Error('variants en conflit'); } });
  }), (erreur: any) => erreur.name === 'ComponentExportError' && erreur.message === refusDesProprietes('Lanternon'));
});

test('un texte à police manquante sans style produit un constat de typographie', async () => {
  const sortie = await exporter(({ figma }) => {
    figma.currentPage.selection[0].children[0].children.push(node('TEXT', 'Police absente', [], {
      characters: 'Bonjour', hasMissingFont: true, getStyledTextSegments: () => [],
    }));
  });
  assert.match(JSON.stringify(sortie.warnings), /Police absente/);
});

test('hasMissingFont ne produit aucun constat quand le style se lit : rien ne manque au développeur', async () => {
  const doc = composantDuBanc(['texte']);
  const texte = doc.noeuds.find((n) => n.type === 'TEXT' && n.props.textStyleId)!;
  texte.props.hasMissingFont = false;
  const avant = await exporterLeDocument(doc);
  texte.props.hasMissingFont = true;
  const apres = await exporterLeDocument(doc);
  assert.deepEqual(apres.sortie.warnings, avant.sortie.warnings);
});

test('un composant supprimé produit un refus nommé', async () => {
  await assert.rejects(exporter(({ figma }) => {
    Object.defineProperty(figma.currentPage.selection[0], 'removed', { value: true });
  }), (erreur: any) => erreur.name === 'ComponentExportError' && erreur.message === refusSupprime);
});

function refusDesProprietes(nom: string): string {
  return `Figma ne peut pas lire les propriétés de « ${nom} » : des variantes sont en conflit. Corrigez les variantes que Figma signale dans le panneau de droite, puis relancez l'analyse.`;
}

test('les propriétés illisibles d’une pièce refusent l’export avec son nom', async () => {
  const doc = (await import('../../plugin-socle/tests/generateur/dessinsLaboratoires')).dessinerLaboratoire('boite');
  doc.refus = { lectures: [{ noeud: 'cellule', champ: 'componentPropertyDefinitions' }] };
  const double = doubleDuDocument(doc);
  const avant = (globalThis as any).figma;
  (globalThis as any).figma = double.figma;
  oublierLIndexDuDocument();
  try {
    await assert.rejects(handleExportComponent(), (erreur: any) => erreur.name === 'ComponentExportError' && erreur.message === refusDesProprietes('.Cellule'));
  } finally {
    (globalThis as any).figma = avant;
    oublierLIndexDuDocument();
  }
});

const refusSupprime = "Le composant a été supprimé du fichier. Sélectionnez le composant à exporter, puis relancez l'analyse.";

test('une suppression pendant l’analyse remplace l’erreur native par le refus nommé', async () => {
  await assert.rejects(exporter(({ figma }) => {
    const hote = figma.currentPage.selection[0];
    Object.defineProperty(hote, 'componentPropertyDefinitions', { get() {
      Object.defineProperty(hote, 'removed', { value: true });
      throw new Error('node inexistant');
    } });
  }), (erreur: any) => erreur.name === 'ComponentExportError' && erreur.message === refusSupprime);
});

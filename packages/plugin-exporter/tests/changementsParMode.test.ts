/**
 * Ce que la feuille des changements montre quand une collection gagne, perd ou renomme un mode, et quand une variable renommée change aussi de
 * valeur (audit exporter-interface-014 et 015, exporter-tokens-changements-023).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { EXTENSION_AXE_TOKENS, EXTENSION_AXES_TOKENS, EXTENSION_ID_TOKENS, EXTENSION_MODES_TOKENS, type DocumentDeTokens } from '@ucm-kit/core/format';
import { aplatirLesTokens, comparerLesTokens } from '../src/tokens/changements';
import { createBandeDesChangements } from '../src/ui/components/BandeDesChangements';
import { changementsDuContenu } from '../src/tokens/baseDesChangements';
import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { monter } from './aides/interfaceMontee';
import { exporterLeFichier, texteInvente } from './fichierDeVariables';

type Valeur = number | string;
/** Une collection `pieces` d'une variable ; `modes` à un seul élément publie la valeur sans axe, comme l'Exporter. */
function publication(nom: string, modes: Record<string, Valeur>, type = 'number'): DocumentDeTokens {
  const noms = Object.keys(modes);
  const plusieurs = noms.length > 1;
  return {
    $extensions: plusieurs ? { [EXTENSION_AXES_TOKENS]: { pieces: { modes: noms, default: noms[0] } } } : {},
    pieces: { [nom]: { $type: type, $value: modes[noms[0]], $extensions: {
      [EXTENSION_ID_TOKENS]: 'k1', ...(plusieurs ? { [EXTENSION_AXE_TOKENS]: 'pieces', [EXTENSION_MODES_TOKENS]: modes } : {}),
    } } },
  } as unknown as DocumentDeTokens;
}

/** Chaque ligne de la feuille que la bande ouvre, avec son mode et ses deux valeurs. Une valeur absente s'écrit par un tiret long. */
function lignes(avant: DocumentDeTokens, apres: DocumentDeTokens): string[] {
  monter();
  const ui = createBandeDesChangements({ onActualiser() {} });
  document.body.append(ui.element);
  ui.mettre(changementsDuContenu(aplatirLesTokens(apres), { etat: 'non-lu', raison: 'Dépôt non choisi' }, null, { aplati: aplatirLesTokens(avant) } as Parameters<typeof changementsDuContenu>[3]), []);
  comme(ui.element.querySelector('.bande-element')).clic();
  return Array.from(document.body.querySelectorAll('.ligne-changement')).map((element) => {
    const ligne = comme(element);
    const meme = ligne.querySelector('.meme-valeur');
    const lire = (classe: string) => ligne.querySelector(classe)?.textContent;
    const mode = lire('.chg-mode');
    return `${mode ? `${mode} : ` : ''}${meme ? meme.textContent : `${lire('.seg-ancien.valeur-changement') ?? '—'} → ${lire('.valeur-changement.seg-nouveau') ?? '—'}`}`;
  });
}

test('retirer un mode montre la valeur retirée de ce mode, et rien pour le mode qui ne change pas', () => {
  assert.deepEqual(lignes(publication('marge', { Light: 8, Dark: 4 }), publication('marge', { Light: 8 })), ['Dark : 4 → —']);
});

test('ajouter un mode montre sa valeur, et le mode déjà publié seulement s’il change aussi', () => {
  assert.deepEqual(lignes(publication('marge', { Light: 8 }), publication('marge', { Light: 8, Dark: 4 })), ['Dark : — → 4']);
  assert.deepEqual(lignes(publication('marge', { Light: 8 }), publication('marge', { Light: 9, Dark: 4 })), ['Light : 8 → 9', 'Dark : — → 4']);
});

test('renommer un mode montre l’ancien mode retiré et le nouveau ajouté, chacun nommé', () => {
  assert.deepEqual(lignes(publication('marge', { Light: 8, Dark: 4 }), publication('marge', { Light: 8, Night: 4 })), ['Dark : 4 → —', 'Night : — → 4']);
});

test('une variable renommée dont la valeur change montre ses deux valeurs, sinon « Même valeur »', () => {
  assert.deepEqual(lignes(publication('marge', { Light: 8, Dark: 4 }), publication('ecart', { Light: 9, Dark: 4 })), ['Light : 8 → 9']);
  assert.deepEqual(lignes(publication('marge', { Light: 8, Dark: 4 }), publication('ecart', { Light: 8, Dark: 4 })), ['Même valeur']);
});

for (const [avant, apres] of [['jeu-invente:fleche-vers-avant', 'jeu-invente:fleche-vers-arriere'], ['Police, system-ui, sans-serif', 'Police, system-ui, sans-serif, Autre']]) {
  test(`deux textes longs qui commencent pareil restent distincts (« ${apres} »)`, () => {
    assert.deepEqual(lignes(publication('nom', { Light: avant }, 'string'), publication('nom', { Light: apres }, 'string')), [`${avant} → ${apres}`]);
  });
}

test('une variable renommée dont un mode est renommé donne une ligne par mode (audit exporter-tokens-changements-027)', () => {
  const avant = publication('marge', { Light: 8, Dark: 4 });
  const apres = publication('ecart', { Light: 8, Night: 4 });
  assert.deepEqual(comparerLesTokens(aplatirLesTokens(avant), aplatirLesTokens(apres)).map(({ mode }) => mode).sort(), ['Dark', 'Night']);
  assert.deepEqual(lignes(avant, apres), ['Dark : 4 → —', 'Night : — → 4']);
});

test('un interligne en pixels qui change avec un rapport DTCG identique montre les deux réglages (audit exporter-tokens-changements-033)', async () => {
  const exporter = async (fontSize: number, value: number) => JSON.parse((await exporterLeFichier({ fichier: {
    collections: [], variables: [], textStyles: [texteInvente({ fontSize, lineHeight: { unit: 'PIXELS', value } })],
  } })).content) as DocumentDeTokens;
  const affichees = lignes(await exporter(16, 24), await exporter(20, 30));
  assert.ok(affichees.some((ligne) => ligne.includes('24') && ligne.includes('30')), JSON.stringify(affichees));
});

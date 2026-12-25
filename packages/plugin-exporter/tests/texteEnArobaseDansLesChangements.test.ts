/** Une valeur texte qui commence par « @ » se lit telle quelle dans la feuille des changements ; seul un alias devient un chemin. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { completerLeDomDeRevue } from './aides/interfaceMontee';
import { aplatirLesTokens, comparerLesTokens } from '../src/tokens/changements';
import type { ChangementsDuContenu } from '../src/tokens/baseDesChangements';
import { createBandeDesChangements } from '../src/ui/components/BandeDesChangements';

function dom() {
  poserLeDom();
  completerLeDomDeRevue();
  Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: ElementDeTest });
  Object.assign(document, { body: new ElementDeTest('BODY'), addEventListener() {}, removeEventListener() {} });
}

test('la chaîne « @media.print » se lit telle quelle dans la feuille', () => {
  dom();
  const doc = (value: string) => ({ theme: { mention: { $type: 'string' as const, $value: value } } });
  const avant = aplatirLesTokens(doc('ecran') as never);
  const apres = aplatirLesTokens(doc('@media.print') as never);
  const entrees = comparerLesTokens(avant, apres);
  const ui = createBandeDesChangements({ onActualiser() {} });
  document.body.append(ui.element);
  const changements = { source: 'historique', historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees } as ChangementsDuContenu;
  ui.mettre(changements, [{ prefixe: 'theme', nom: 'Thème' }] as never);
  comme(ui.element.querySelector('.bande-element')).clic();
  const ligne = comme(document.body.querySelector('.ligne-changement')).textContent;
  assert.match(ligne, /@media\.print/);
});

test('un alias reste un chemin à segments (témoin)', () => {
  dom();
  const doc = (value: string) => ({ theme: { base: { $type: 'string' as const, $value: 'x' }, autre: { $type: 'string' as const, $value: 'y' }, mention: { $type: 'string' as const, $value: value } } });
  const entrees = comparerLesTokens(aplatirLesTokens(doc('{theme.base}') as never), aplatirLesTokens(doc('{theme.autre}') as never));
  const ui = createBandeDesChangements({ onActualiser() {} });
  document.body.append(ui.element);
  ui.mettre({ source: 'historique', historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees } as ChangementsDuContenu, [{ prefixe: 'theme', nom: 'Thème' }] as never);
  comme(ui.element.querySelector('.bande-element')).clic();
  const ligne = comme(document.body.querySelector('.ligne-changement')).textContent;
  assert.match(ligne, /theme\/autre/);
});

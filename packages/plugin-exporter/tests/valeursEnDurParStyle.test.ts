import assert from 'node:assert/strict';
import test from 'node:test';
import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { createCarteTokens } from '../src/ui/components/CarteTokens';
import { TEXTES } from '../src/ui/textes';
import { rapprocherLeChoix } from '../src/tokens/choix';
import { completerLeDomDeRevue } from './aides/interfaceMontee';

function dom() {
  poserLeDom();
  completerLeDomDeRevue();
  Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: ElementDeTest });
  Object.assign(document, { body: new ElementDeTest('BODY'), addEventListener() {}, removeEventListener() {} });
}

for (const noms of [['Commun', 'Commun » suite'], ['Commun » suite', 'Commun']]) {
  test(`deux styles dont un nom commence par l'autre comptent deux valeurs en dur (ordre ${noms.join(' / ')})`, () => {
    dom();
    const r = {
      collections: [{ id: 'c1', key: 'c1', nom: 'Mesures', prefixe: 'mesures', nombreDeVariables: 2, modes: [{ modeId: 'm', name: 'Base' }], modeParDefaut: 'm', extensions: [], dossiers: [] }],
      libraries: [], constats: [],
      styles: [{ sorte: 'typography' as const, dossiers: [{ segment: '', nom: '', nombreDeStyles: 2, noms }] }],
    };
    const ui = createCarteTokens();
    ui.recevoirCollections(r);
    ui.recevoirChoix({ type: 'choix', etat: rapprocherLeChoix(r, null), nonLu: false, source: 'poste' });
    const enDur = (style: string) => `Style « ${style} », taille : sa valeur est en dur, à vérifier. Le développeur recevra une valeur indépendante des variables. Liez ce champ à une variable dans Figma, puis actualisez dans le plugin.`;
    ui.recevoirAvertissements(noms.map(enDur));
    const cartes = comme(ui.element.querySelector('.tokens-collections')).querySelectorAll('.carte');
    const carte = comme(cartes.find(c => comme(c.querySelector('.nom')).textContent.startsWith('Textes')));
    const mentions = carte.querySelectorAll('.noms-corps .alerte').map(a => a.textContent.trim());
    assert.deepEqual(mentions, [TEXTES.tokens.valeursEnDur(2)]);
  });
}

/** Le pied de la feuille nomme la base réellement comparée, même quand le dépôt est connu (SPEC.md:1295). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { completerLeDomDeRevue } from './aides/interfaceMontee';

function dom() {
  poserLeDom();
  completerLeDomDeRevue();
  Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: ElementDeTest });
  Object.assign(document, { body: new ElementDeTest('BODY'), addEventListener() {}, removeEventListener() {} });
}
import type { ChangementsDuContenu } from '../src/tokens/baseDesChangements';
import type { ChangementDeToken } from '../src/tokens/changements';
import { createBandeDesChangements } from '../src/ui/components/BandeDesChangements';
import { TEXTES } from '../src/ui/textes';

const nouvelle = (p: string): ChangementDeToken => ({ nature: 'nouvelle', apres: { p, t: 'number', v: { '': 'a' }, a: { '': '2' } } });

// Seule la source « poste » est testée : SPEC.md:1270 range « demande » et « base » parmi les formes de la dernière publication.
for (const source of ['poste'] as const) {
  test(`source ${source} avec dépôt connu : le pied ne dit pas « dernière publication » et nomme la source`, () => {
    dom();
    const ui = createBandeDesChangements({ onActualiser() {} });
    document.body.append(ui.element);
    const changements: ChangementsDuContenu = {
      source, historiqueNonLu: false, posteTropGrand: false, identique: false, rienAPublier: false, entrees: [nouvelle('theme.a')],
    } as ChangementsDuContenu;
    ui.mettre(changements, [{ prefixe: 'theme', nom: 'theme' }] as never);
    ui.recevoirBase('projet', 'main');
    comme(ui.element.querySelector('.bande-element')).clic();
    const pied = comme(document.body.querySelector('.feuille-pied')).textContent;
    const bande = comme(ui.element.querySelector('.bande-element')).title;
    assert.doesNotMatch(pied, /dernière publication/, `pied : ${pied}`);
    assert.ok(pied.includes(TEXTES.changements.source[source].replace(/\.$/, '')), `pied : ${pied}`);
    assert.match(pied, /projet/);
    assert.match(pied, /main/);
  });
}

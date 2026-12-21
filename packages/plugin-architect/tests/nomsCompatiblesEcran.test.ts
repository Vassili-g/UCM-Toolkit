/** P58 4.4 : le groupe des noms à rendre compatibles paraît dans Noms avec ses cases décochées, comme tout renommage. */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Bilan } from '../src/messages/nomenclature';

import { comme, poserLeDom, type ElementDeTest } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();

Object.defineProperty(globalThis, 'CSS', { configurable: true, value: { escape: (texte: string) => texte } });
Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 0 });
Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: comme(document.createElement('div')).constructor });
Object.defineProperty(globalThis, 'MutationObserver', { configurable: true, value: class { observe(): void {} } });
Object.assign(document, { body: comme(document.createElement('div')), addEventListener() {}, removeEventListener() {} });

import { monterAAppliquer } from '../src/ui/nomenclature/aAppliquer';
import type { Coquille } from '../src/ui/nomenclature/coquille';
import type { MessageAAfficher } from '../src/ui/nomenclature/frontiere';
import { SANS_RENOMMAGES, type PontDesRenommages } from '../src/ui/tokens/cochage';
import { TEXTES } from '../src/ui/textes/nomenclature';

const { bilans } = require('../galerie/nomenclature/donnees.cjs') as { bilans: { travail: Bilan } };

function monter(groupes: Bilan['groupes']) {
  let ecouteur: (message: MessageAAfficher) => void = () => {};
  let pont: PontDesRenommages = SANS_RENOMMAGES;
  const contenu = document.createElement('div');
  const coquille = {
    frontiere: { generation: () => 1, analyser: () => 1, annulerLeDernier: () => 1, lignes: () => null, selection: () => null, appliquer: () => 2 },
    panneaux: { aAppliquer: { contenu } }, tokens: { poserLesGestes() {} }, filtre: () => null, enleverLeFiltre() {}, poserLeCompteDesCorrections() {},
    abonner: (fonction: (message: MessageAAfficher) => void) => { ecouteur = fonction; return () => {}; },
    surCarteDemandee() {}, surChangement() {}, etat: () => ({ onglet: 'a-appliquer', carteDemandee: null, bilan: null }),
    lierLesRenommages: (lie: PontDesRenommages) => { pont = lie; },
  };
  monterAAppliquer(coquille as unknown as Coquille, { appartient: () => true });
  ecouteur({ type: 'bilan', demande: 1, bilan: { ...bilans.travail, architecture: 'libre', groupes, bloques: [], protections: [], proteges: 0 } });
  return { liste: comme(contenu.querySelector('.liste')), pont: () => pont };
}

test('P58 4.4 : la carte des noms compatibles dit la règle et le nombre, sous son intertitre, avec sa case décochée', () => {
  const groupe: Bilan['groupes'][number] = {
    cle: 'nom-publie', regle: { sorte: 'nom-publie' }, avant: '', apres: '', autres: 0, variables: 2, collections: 0, aussiDEcriture: 0, nouveau: false,
    apercu: [
      { id: 'a', ancien: 'actions-(bouton---puce)/fond', nouveau: 'actions-bouton-puce/fond', marques: [0], aussi: [] },
      { id: 'b', ancien: 'taille+grande', nouveau: 'taille-grande', marques: [0], aussi: [] },
    ],
  };
  const banc = monter([groupe]);
  const texte = banc.liste.textContent;
  assert.ok(texte.includes(TEXTES.intertitreNomsCompatibles));
  assert.ok(texte.includes(TEXTES.remplacerLesSignesParUnTiret));
  assert.ok(texte.includes(TEXTES.detailDeNomsCompatibles(2)));
  const cases = banc.liste.querySelectorAll('.carte .tete input').filter((c: ElementDeTest) => c.type === 'checkbox');
  assert.equal(cases.length, 1);
  assert.equal(cases[0].checked, false);
  assert.deepEqual(banc.pont().compte(), { etat: 'pret', variables: 0, collections: 0, filtre: null });
});

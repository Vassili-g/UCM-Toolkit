/** Un fichier sans variable dit son état, au lieu d'un dossier « (sans nom) » qui n'existe pas. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();
const DU_NAVIGATEUR: Record<string, unknown> = {
  requestAnimationFrame: () => {}, HTMLElement: comme(document.createElement('div')).constructor,
  MutationObserver: class { observe(): void {} }, ResizeObserver: class { observe(): void {} },
};
for (const [nom, valeur] of Object.entries(DU_NAVIGATEUR)) Object.defineProperty(globalThis, nom, { configurable: true, value: valeur });
Object.assign(document, { body: comme(document.createElement('div')), addEventListener() {}, removeEventListener() {} });

import { creerApplication } from '../src/ui/application';
import { etatInitial, poserReleve } from '../src/ui/etat';
import { creerTable } from '../src/ui/table';
import { TEXTES } from '../src/ui/textes';
import { constructeur } from './fixtures';

test('un relevé vide montre le texte du fichier sans variable, sans titre inventé', () => {
  const etat = etatInitial();
  poserReleve(etat, constructeur('Vide').releve());
  const table = creerTable(creerApplication(etat, () => ({ rendre: () => {}, direAuLecteur: () => {} }) as never));
  table.mettreAJour();
  assert.equal(comme(table.element).querySelector('.vide')!.textContent, TEXTES.aucuneVariable);
  assert.equal(comme(table.tete).querySelector('.table-titre')!.textContent, '');
});

/** L'onglet Général dit la version du schéma, la durée de la dernière analyse avec sa trace, et le format de tokens lu. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import { TEXTES } from '../src/ui/textes';

poserLeDom();

/** Le double n'a pas `select`, que la zone de copie appelle avant `execCommand`. */
Object.assign(ElementDeTest.prototype, { select() {} });

const TRACE = {
  totalMs: 4210,
  etapes: [{ nom: 'regles', ms: 912 }, { nom: 'variants', ms: 64 }, { nom: 'inconnue', ms: 3 }],
  compteurs: { pagesChargees: 2 },
  empreinte: '3fa0c1d2',
};

/** Le double n'a ni `body` ni `execCommand` : le test les pose et note ce qui part au presse-papiers. */
function poserLePressePapiers() {
  const copies: string[] = [];
  const documentDeTest = globalThis.document as unknown as Record<string, unknown>;
  documentDeTest.body = comme(document.createElement('body'));
  documentDeTest.execCommand = (commande: string) => {
    assert.equal(commande, 'copy');
    const zone = comme((documentDeTest.body as { children: unknown[] }).children.at(-1)) as unknown as { value: string };
    copies.push(zone.value);
    return true;
  };
  return copies;
}

async function creer() {
  const { createConfigurationPage } = await import('../src/ui/components/ConfigurationPage');
  const page = createConfigurationPage();
  return { page, racine: comme(page.element), general: comme(page.element.querySelector('.infos-plugin')) };
}

test('l’onglet Général montre la version du schéma dès qu’elle arrive', async () => {
  const { page, general } = await creer();
  assert.equal(general.hidden, true, 'rien à dire avant la première information');
  page.afficherVersion('15.0');
  assert.equal(general.hidden, false);
  assert.equal(general.querySelector('.infos-version')?.textContent, TEXTES.informations.version('15.0'));
});

test('l’onglet Général montre la durée de la dernière analyse et ses étapes', async () => {
  const { page, general } = await creer();
  assert.equal(general.querySelector('.infos-mesure')?.hidden, true);
  page.afficherMesure(TRACE);
  const mesure = comme(general.querySelector('.infos-mesure'));
  assert.equal(mesure.hidden, false);
  assert.equal(mesure.querySelector('summary')?.textContent, TEXTES.informations.analyse('4,2 s'));
  assert.deepEqual(mesure.querySelectorAll('dt').map((terme) => terme.textContent), ['Règles d’usage', 'Variants', 'inconnue']);
  assert.deepEqual(mesure.querySelectorAll('dd').map((valeur) => valeur.textContent), ['912 ms', '64 ms', '3 ms']);
});

test('« Copier la trace » copie la trace affichée et le dit un instant', async () => {
  const copies = poserLePressePapiers();
  const { page, general } = await creer();
  page.afficherMesure(TRACE);
  const bouton = comme(general.querySelector('.infos-copie'));
  assert.equal(bouton.textContent, TEXTES.informations.copierTrace);
  bouton.clic();
  assert.deepEqual(copies, [JSON.stringify(TRACE, null, 2)]);
  assert.equal(bouton.textContent, TEXTES.informations.traceCopiee);
});

test('l’onglet Général montre le format de tokens lu, et l’efface quand une analyse recommence', async () => {
  const { page, general } = await creer();
  const format = comme(general.querySelector('.infos-format'));
  assert.equal(format.hidden, true);
  page.annoncerFormat('DTCG 2025.10, version 1 du format de tokens');
  assert.equal(format.hidden, false);
  assert.equal(format.textContent, 'DTCG 2025.10, version 1 du format de tokens');
  page.effacerLeFormat();
  assert.equal(format.hidden, true);
});

test('les informations sont dans le panneau de l’onglet Général, pas dans celui des dépôts', async () => {
  const { racine, general } = await creer();
  const [, , panneauGeneral, panneauDepots] = racine.children;
  assert.ok(panneauGeneral.contains(general));
  assert.equal(panneauDepots.contains(general), false);
});

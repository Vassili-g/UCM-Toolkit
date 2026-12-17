/** Les Réglages disent la version du schéma, la durée de la dernière analyse avec sa trace, et le format de tokens lu. */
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
  const fermetures = { nombre: 0 };
  const page = createConfigurationPage({ onFermer: () => { fermetures.nombre += 1; } });
  return { page, fermetures, racine: comme(page.element), general: comme(page.element.querySelector('.infos-plugin')) };
}

test('les Réglages montrent la version du schéma dès qu’elle arrive', async () => {
  const { page, general } = await creer();
  assert.equal(general.hidden, true, 'rien à dire avant la première information');
  page.afficherVersion('15.0');
  assert.equal(general.hidden, false);
  assert.equal(general.querySelector('.infos-version')?.textContent, TEXTES.informations.version('15.0'));
});

test('les Réglages montrent la durée de la dernière analyse et ses étapes', async () => {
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

test('les Réglages montrent le format de tokens lu, et l’efface quand une analyse recommence', async () => {
  const { page, general } = await creer();
  const format = comme(general.querySelector('.infos-format'));
  assert.equal(format.hidden, true);
  page.annoncerFormat('DTCG 2025.10, version 1 du format de tokens');
  assert.equal(format.hidden, false);
  assert.equal(format.textContent, 'DTCG 2025.10, version 1 du format de tokens');
  page.effacerLeFormat();
  assert.equal(format.hidden, true);
});

test('les Réglages n’ont ni onglets, ni export local, ni gestion des dépôts', async () => {
  const { racine } = await creer();
  assert.equal(racine.querySelectorAll('[role="tab"]').length, 0);
  assert.equal(racine.querySelector('.onglets'), null);
  assert.deepEqual(racine.querySelectorAll('.reglage button').map((bouton) => bouton.id), ['gerer-tokens', 'fichiers-code']);
  assert.equal(racine.querySelector('.carte-depot'), null);
  assert.equal(racine.querySelectorAll('.reglage').length, 2, '« Gérer les tokens » et les fichiers pour le code, masqués sans dépôt');
  assert.equal(racine.querySelectorAll('.reglage')[1].hidden, true);
});

test('les Réglages se ferment par un bouton à icône de leur tête', async () => {
  const { page, racine, fermetures } = await creer();
  const tete = comme(racine.querySelector('.header-topline'));
  assert.equal(tete.querySelector('h2')?.textContent, TEXTES.reglages.titre);
  const fermer = comme(tete.querySelector('.icon-button'));
  assert.equal(fermer, comme(page.fermer));
  assert.equal(fermer.getAttribute('aria-label'), TEXTES.reglages.fermer);
  assert.equal(fermer.textContent, '');
  fermer.clic();
  assert.equal(fermetures.nombre, 1);
});

test('les informations suivent « Gérer les tokens » dans la page', async () => {
  const { racine, general } = await creer();
  assert.ok(racine.contains(general));
  assert.equal(racine.children.at(-1), general);
});

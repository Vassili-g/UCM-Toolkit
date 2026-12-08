/**
 * Les interactions du domaine `ignores` : les constats à faire dans Figma, Ignorer, Ne plus ignorer et Sélectionner. Le panneau
 * n'écrit rien : il envoie `ignorer`, `ne-plus-ignorer` et `selectionner`, et sépare les constats ignorés de ceux de l'analyse
 * selon le message `ignores`. Ces tests jouent des messages et des demandes que `fermer` ne connaît pas : ils vérifient eux-mêmes
 * les erreurs de la page.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { attendreLesDemandes, deplierLesSections, envoyer, exiger, lancerLeNavigateur, ouvrirComposant } from './aide.mjs';

lancerLeNavigateur();
const { alertCorrections } = exiger('../../galerie/etats/corrections.cjs');
const { analyseDeQuestions, constatsDeQuestions, ignore, ignoresDeQuestions } = exiger('../../galerie/etats/questions.cjs');
const { IDENTITE } = exiger('../../galerie/composant/donnees.cjs');

const terminer = async (page) => {
  assert.deepEqual(page.erreurs, []);
  await page.context().close();
};

async function ouvrirAFaire(analyse = analyseDeQuestions) {
  const page = await ouvrirComposant(alertCorrections);
  await page.setViewportSize({ width: 1040, height: 760 });
  await envoyer(page, analyse);
  await envoyer(page, ignoresDeQuestions);
  await page.getByRole('button', { name: 'Constats' }).click();
  await deplierLesSections(page);
  return page;
}

/** Les points du panneau : la puce « Tout » les compte. */
const points = (page) => page.locator('.puce-element[data-element="tout"] .nombre').textContent();
const cartes = (page) => page.locator('.arch-laterale :is(.carte-constat:not(.carte-constat-muette), .bloc-constat:not(.muette))');
const enTete = (page) => page.locator('.en-tete-bloquants .carte-constat');
const rangement = (page) => cartes(page).filter({ hasText: 'rangés sous' });
const ignores = (constats, analyse = IDENTITE) => ({ type: 'ignores', analyse, constats });
const demandes = async (page, type) => {
  await page.waitForTimeout(30);
  return page.evaluate((cherche) => window.demandes.filter((demande) => demande.type === cherche), type);
};

test('onze constats à faire, chacun de son type, le Bloquant en tête hors des sections, et les constats ignorés en bas', async () => {
  const page = await ouvrirAFaire();
  try {
    assert.deepEqual(await page.locator('.arch-laterale .intertitre-structure h2').allTextContents(), ['Ignorés']);
    assert.equal(await cartes(page).count(), 11);
    assert.equal(await points(page), '22');
    const types = await cartes(page).locator('.gravite').allTextContents();
    const nombre = (type) => types.filter((candidat) => candidat === type).length;
    assert.deepEqual(['Bloquant', 'À corriger', 'À vérifier', 'Information'].map(nombre), [1, 4, 6, 0]);
    assert.equal(await page.locator('.arch-laterale .bloc.a-ton.ton-bloquant').count(), 1);
    assert.equal(await enTete(page).count(), 1);
    assert.equal(await page.locator('.section-element .bloc.ton-bloquant').count(), 0);
  } finally { await terminer(page); }
});

test('un chemin cité dans une phrase prend le style des chemins, et les variants se montrent en puces dans la ligne de lieu', async () => {
  const page = await ouvrirAFaire();
  try {
    const stroke = cartes(page).filter({ hasText: 'Le stroke manque de contraste sur la page.' });
    assert.equal((await stroke.locator('.carte-constat-phrase').innerText()), 'Le stroke manque de contraste sur la page.');
    assert.equal(await stroke.locator('.carte-constat-phrase .ch-variant').count(), 0);
    assert.match(await stroke.locator('.carte-constat-ou').textContent(), /4 variants/);
    assert.equal(await stroke.locator('.carte-constat-ou .puce-valeur').getAttribute('title'), 'Variant=outlined');
    assert.equal(await enTete(page).locator('.carte-constat-ou .ch-inline:not(.ch-variant)').innerText(), 'colors/info/filled/border');
    assert.equal(await rangement(page).locator('.carte-constat-phrase code.mot-cite').count(), 2);
  } finally { await terminer(page); }
});

test('les ignorés sont des cartes muettes, avec Ne plus ignorer', async () => {
  const page = await ouvrirAFaire();
  try {
    const muette = page.locator('.arch-laterale .carte-constat-muette');
    assert.equal(await muette.count(), 1);
    assert.match(await muette.locator('.carte-constat-phrase').innerText(), /Le stroke de Severity=error, Variant=outlined est plus fin que les autres\./);
    assert.match(await muette.innerText(), /Ignoré dans ce fichier/);
    assert.equal(await muette.getByRole('button', { name: /^Ne plus ignorer :/ }).count(), 1);
  } finally { await terminer(page); }
});

test('Ignorer envoie ignorer sous l’identité de l’analyse, et le message ignores range le constat avec les ignorés', async () => {
  const page = await ouvrirAFaire();
  try {
    await rangement(page).getByRole('button', { name: /^Ignorer :/ }).click();
    const [envoi] = await attendreLesDemandes(page, 'ignorer');
    assert.deepEqual({ analyse: envoi.analyse, constat: envoi.constat, portee: envoi.portee }, { analyse: IDENTITE, constat: 'C44:rangement', portee: 'constat' });
    assert.equal(await cartes(page).count(), 11);
    await envoyer(page, ignores([ignore.id, 'C44:rangement']));
    assert.equal(await cartes(page).count(), 10);
    assert.equal(await points(page), '21');
    assert.equal(await page.locator('.arch-laterale .carte-constat-muette').count(), 2);
  } finally { await terminer(page); }
});

test('Ne plus ignorer envoie ne-plus-ignorer et le message ignores rend le constat à sa section', async () => {
  const page = await ouvrirAFaire();
  try {
    await page.getByRole('button', { name: /^Ne plus ignorer :/ }).click();
    const [envoi] = await attendreLesDemandes(page, 'ne-plus-ignorer');
    assert.deepEqual({ analyse: envoi.analyse, constat: envoi.constat }, { analyse: IDENTITE, constat: ignore.id });
    await envoyer(page, ignores([]));
    assert.equal(await page.locator('.arch-laterale .carte-constat-muette').count(), 0);
    assert.equal(await cartes(page).count(), 12);
    assert.equal(await points(page), '23');
    assert.equal(await page.locator('.arch-laterale .intertitre-structure h2').count(), 0);
  } finally { await terminer(page); }
});

test('une limite de lecture est une carte de la section Informations, sans bouton Ignorer', async () => {
  const page = await ouvrirAFaire();
  try {
    const section = page.locator('.section-element[data-element="informations"]');
    const ligne = section.locator('.carte-constat');
    assert.equal(await ligne.count(), 1);
    assert.equal(await ligne.locator('.gravite').innerText(), 'Information');
    assert.equal(await ligne.getByRole('button', { name: /^Ignorer/ }).count(), 0);
    assert.equal(await page.getByRole('button', { name: /^Ignorer : Contraste non mesuré/ }).count(), 0);
  } finally { await terminer(page); }
});

const avecLayers = { ...analyseDeQuestions, constats: constatsDeQuestions.map((constat) => (constat.id === 'C41:bordure' ? { ...constat, layers: ['alert:l:container'] } : constat)) };
const selection = (origine) => ({ type: 'selection', sujet: { id: alertCorrections.sujet.id, portee: alertCorrections.sujet.id }, ignores: 0, origine });

test('afficher une carte qui porte des layers ne sélectionne rien', async () => {
  const page = await ouvrirAFaire(avecLayers);
  try {
    assert.equal(await enTete(page).getByRole('button', { name: /^Sélectionner/ }).count(), 1);
    assert.deepEqual(await demandes(page, 'selectionner'), []);
  } finally { await terminer(page); }
});

test('Sélectionner est dans la rangée d’actions, sous le texte ; le clic envoie les layers, puis le bouton dit Sélectionnés jusqu’à la sélection suivante de Figma', async () => {
  const page = await ouvrirAFaire(avecLayers);
  try {
    const carte = enTete(page);
    const bouton = carte.locator('.carte-constat-actions button').first();
    assert.equal(await bouton.innerText(), 'Sélectionner');
    const texte = await carte.locator('.carte-constat-phrase').boundingBox();
    const ligne = await bouton.boundingBox();
    assert.ok(ligne.y > texte.y + texte.height, 'le bouton est sous le texte');
    await bouton.click();
    const [envoi] = await attendreLesDemandes(page, 'selectionner');
    assert.deepEqual({ analyse: envoi.analyse, layers: envoi.layers }, { analyse: IDENTITE, layers: ['alert:l:container'] });
    assert.equal(await bouton.innerText(), 'Sélectionnés');
    assert.equal(await bouton.isDisabled(), true);
    // L'écho du plugin laisse le bouton désactivé ; la sélection du designer dans Figma le réactive.
    await envoyer(page, selection('plugin'));
    assert.equal(await bouton.isDisabled(), true);
    await envoyer(page, selection('figma'));
    assert.equal(await bouton.innerText(), 'Sélectionner');
    assert.equal(await bouton.isDisabled(), false);
  } finally { await terminer(page); }
});

test('une carte qui ne vise aucun layer n’a pas de bouton Sélectionner', async () => {
  const page = await ouvrirAFaire();
  try {
    assert.equal(await page.locator('.arch-laterale .carte-constat').getByRole('button', { name: /^Sélectionner/ }).count(), 0);
  } finally { await terminer(page); }
});

test('un message d’une autre identité d’analyse est ignoré', async () => {
  const page = await ouvrirAFaire();
  try {
    await envoyer(page, ignores([], { sujet: IDENTITE.sujet, generation: IDENTITE.generation + 1 }));
    await envoyer(page, ignores([], { sujet: 'autre', generation: IDENTITE.generation }));
    assert.equal(await page.locator('.arch-laterale .carte-constat-muette').count(), 1);
    assert.equal(await points(page), '22');
  } finally { await terminer(page); }
});

test('une analyse périmée ne laisse ni Ignorer ni Ne plus ignorer', async () => {
  const page = await ouvrirAFaire();
  try {
    await envoyer(page, { type: 'perime', analyse: IDENTITE, cause: 'selection' });
    assert.match(await page.locator('.arch-laterale').innerText(), /Les constats datent d’avant le changement\./);
    assert.equal(await page.locator('.arch-laterale .liste button:enabled:not(.bande-element):not(.puce-element)').count(), 0);
    assert.deepEqual(await demandes(page, 'ignorer'), []);
  } finally { await terminer(page); }
});

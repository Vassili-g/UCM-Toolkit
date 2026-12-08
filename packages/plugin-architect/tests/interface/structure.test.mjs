/**
 * Les interactions du domaine `structure` : les constats à régler dans Figma et les corrections de structure, dans les sections de
 * l'onglet Constats. Le sandbox du domaine
 * n'existe pas encore : le test joue ses réponses, à la forme de `messages/structure.ts`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { avecReleve, envoyer, exiger, lancerLeNavigateur, ouvrir } from './aide.mjs';

const { releveDeStructure, bilanDeStructure, structure } = exiger('../../galerie/structure/donnees.cjs');
const { messages } = exiger('../../galerie/nomenclature/donnees.cjs');

lancerLeNavigateur();

const demandesDe = (page, type) => page.evaluate((cherche) => window.demandes.filter((demande) => demande.type === cherche), type);

/** Le fichier Intencial ouvert, le bilan de Nomenclature lu, puis la réponse du sandbox à `lire-structure`. */
async function ouvrirLaStructure() {
  const page = await ouvrir();
  await avecReleve(page, releveDeStructure());
  await envoyer(page, messages.initial(true));
  await envoyer(page, messages.bilan(1, bilanDeStructure));
  await envoyer(page, structure(1));
  return page;
}

test('la lecture de la structure se demande au relevé, sous son propre numéro', async () => {
  const page = await ouvrir();
  try {
    await avecReleve(page, releveDeStructure());
    await page.waitForFunction(() => window.demandes.some((demande) => demande.type === 'lire-structure'));
    assert.deepEqual(await demandesDe(page, 'lire-structure'), [{ type: 'lire-structure', demande: 1 }]);
    assert.deepEqual(page.erreurs, []);
  } finally { await page.context().close(); }
});

test('Constats range les six constats à régler dans les sections de leur famille, chacun de son type', async () => {
  const page = await ouvrirLaStructure();
  try {
    const panneau = page.locator('#panneau-a-appliquer');
    assert.deepEqual(await panneau.locator('.bande-element:not(.tenue) .titre').allTextContents(), ['Noms', 'Alias', 'Modes', 'Valeurs', 'Couches', 'Scopes']);
    assert.deepEqual(await panneau.locator('.bande-element.tenue .titre').allTextContents(), ['Variables manquantes', 'Crans', 'Types', 'Rangement']);
    assert.deepEqual(await panneau.locator('.structure-liste .carte-constat:not(:has(.carte-constat-valeurs)) .gravite').allTextContents(), ['À corriger', 'À corriger', 'À vérifier', 'À vérifier', 'Information', 'À corriger']);
    assert.equal(await panneau.locator('.structure-liste .carte-constat:not(:has(.carte-constat-valeurs)).a-ton.ton-info').count(), 1);
    assert.equal(await page.locator('#onglet-a-appliquer .compte').textContent(), '15');
    assert.deepEqual(page.erreurs, []);
  } finally { await page.context().close(); }
});

test('un chemin cité dans une phrase prend un fond gris, et le mot « vise » reste du texte', async () => {
  const page = await ouvrirLaStructure();
  try {
    const voisines = page.locator('#panneau-a-appliquer .structure-liste .carte-constat:not(:has(.carte-constat-valeurs)) .carte-constat-liste-ligne', { hasText: ' vise ' }).first();
    assert.equal(await voisines.locator('.mention').count(), 2, 'les deux chemins sont des mentions');
    assert.equal(await voisines.evaluate((element) => element.textContent.includes(' vise ')), true, 'le mot « vise » reste du texte');
    assert.deepEqual(page.erreurs, []);
  } finally { await page.context().close(); }
});

test('Ouvrir la fiche montre la variable en cause dans l’explorateur', async () => {
  const page = await ouvrirLaStructure();
  try {
    await page.locator('#panneau-a-appliquer .structure-liste .carte-constat:not(:has(.carte-constat-valeurs)) .carte-constat-actions button', { hasText: 'Ouvrir la fiche' }).first().click();
    assert.equal(await page.locator('.feuille-voile .feuille-titre').textContent(), 'info/soft/page/border');
    assert.deepEqual(page.erreurs, []);
  } finally { await page.context().close(); }
});

test('une réponse d’une demande remplacée est ignorée', async () => {
  const page = await ouvrir();
  try {
    await avecReleve(page, releveDeStructure());
    await envoyer(page, messages.initial(true));
    await envoyer(page, messages.bilan(1, bilanDeStructure));
    await envoyer(page, structure(7));
    assert.equal(await page.locator('.structure-liste .carte-constat').count(), 0);
    assert.equal(await page.locator('#onglet-a-appliquer .compte').textContent(), '7', 'seules les cartes de Noms se comptent');
    await envoyer(page, structure(1));
    assert.equal(await page.locator('#panneau-a-appliquer .structure-liste .carte-constat:not(:has(.carte-constat-valeurs))').count(), 6);
    assert.deepEqual(page.erreurs, []);
  } finally { await page.context().close(); }
});

test('Constats range les corrections de modes et de scopes dans leur section, avec les mots de la fenêtre Edit variable', async () => {
  const page = await ouvrirLaStructure();
  try {
    assert.equal(await page.locator('.section-element[data-element="modes"] .carte-constat').filter({ has: page.locator('.carte-constat-case input') }).count(), 1);
    const scopes = page.locator('.section-element[data-element="scopes"]');
    assert.match(await scopes.locator('.carte-constat-titres').first().textContent(), /Aujourd’huiAprès l’application$/);
    assert.match(await scopes.locator('.carte-constat-consequence').first().textContent(), /^UCM réserve ces variables aux fonds\./);
    assert.deepEqual(await scopes.locator('.carte-constat-apres .mention-scope').allTextContents(), ['Frame fill', 'Shape fill', 'Frame fill', 'Shape fill', 'Frame fill', 'Shape fill']);
    assert.equal(await page.locator('#onglet-a-appliquer .compte').textContent(), '15');
    assert.equal(await scopes.locator('.carte-constat-case input:checked').count(), 0, 'les corrections arrivent décochées');
    assert.match(await page.locator('#panneau-a-appliquer .corrections-pied').textContent(), /^Aucune correction cochéeTout cocherAppliquer$/);
    assert.deepEqual(await page.locator('.section-element[data-element="scopes"] .section-actions button').allTextContents(), ['Tout cocher', 'Tout décocher']);
    assert.deepEqual(page.erreurs, []);
  } finally { await page.context().close(); }
});

test('Appliquer n’envoie que les lignes cochées, et la réponse dit ce qui s’est écrit', async () => {
  const page = await ouvrirLaStructure();
  try {
    const scopes = page.locator('.section-element[data-element="scopes"]');
    await page.locator('.section-element[data-element="modes"] .section-actions button').first().click();
    await scopes.locator('.section-actions button').first().click();
    await scopes.locator('.carte-constat-ligne:not(.carte-constat-titres) .carte-constat-case input').first().uncheck();
    assert.match(await page.locator('.corrections-pied .corrections-resume').textContent(), /^Appliquer écrit 3 corrections de structure\.$/);
    await page.locator('.corrections-pied .btn-primary').click();
    await page.waitForFunction(() => window.demandes.some((demande) => demande.type === 'appliquer-structure'));
    const [envoi] = await demandesDe(page, 'appliquer-structure');
    assert.deepEqual(envoi.ids, ['mode:success/vivid/ring', 'scope:primary/surface/hover', 'scope:info/soft/surface/default']);
    assert.equal(await page.locator('.corrections-pied .btn-primary').isDisabled(), true);
    await envoyer(page, { type: 'structure-appliquee', demande: envoi.demande, ecrites: 3, sautees: [], sansAnnulation: [] });
    assert.equal(await page.locator('#panneau-a-appliquer .resultat:visible').textContent().then((texte) => texte.includes('3 corrections écrites.')), true);
    assert.equal((await demandesDe(page, 'lire-structure')).length, 2);
    assert.deepEqual(page.erreurs, []);
  } finally { await page.context().close(); }
});

test('une création sans trace au journal dit les noms, sans bouton', async () => {
  const page = await ouvrirLaStructure();
  try {
    await page.locator('.section-element[data-element="modes"] .section-actions button').first().click();
    await page.locator('.corrections-pied .btn-primary').click();
    await page.waitForFunction(() => window.demandes.some((demande) => demande.type === 'appliquer-structure'));
    const [envoi] = await demandesDe(page, 'appliquer-structure');
    await envoyer(page, { type: 'structure-appliquee', demande: envoi.demande, ecrites: 1, sautees: [], sansAnnulation: ['theme/primary/surface/subtle'] });
    const alerte = page.locator('#panneau-a-appliquer .resultat .alerte');
    const texte = await alerte.textContent();
    assert.match(texte, /UCM n’a pas pu garder la trace de ces créations\./);
    assert.match(texte, /theme\/primary\/surface\/subtle/);
    assert.match(texte, /L’Historique ne pourra pas les annuler\./);
    assert.equal(await alerte.locator('button').count(), 0);
    assert.deepEqual(page.erreurs, []);
  } finally { await page.context().close(); }
});

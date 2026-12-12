/** La barre de l'Exporter : bascule de mode, Actualiser et Configuration, sans pastille de connexion. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, poserLeDom, textes } from '../../plugin-socle/tests/aides/domDeTest';
import type { Mode } from '../src/messages';

poserLeDom();

async function creer() {
  const { createBarre } = await import('../src/ui/components/Barre');
  const modes: Mode[] = [];
  let actualisations = 0;
  const barre = createBarre({
    onMode: (mode) => modes.push(mode),
    onActualiser: () => { actualisations += 1; },
    onSettings: () => {},
    onBack: () => {},
  });
  return { barre, modes, actualisations: () => actualisations };
}

const etatDeTravail = (mode: Mode, actualiser = false, bascule = true) => ({ mode, bascule, actualiser, configuration: false });

test('la barre porte la bascule Tokens/Composant, Actualiser et Configuration', async () => {
  const { barre } = await creer();
  const racine = comme(barre.element);
  const groupe = racine.querySelector('.bascule');
  assert.ok(groupe, 'la bascule manque');
  assert.deepEqual(textes(groupe.children), ['Tokens', 'Composant']);
  const actualiser = comme(barre.actualiser);
  assert.ok(actualiser.classList.contains('icon-button'));
  assert.equal(actualiser.textContent, '');
  assert.equal(actualiser.getAttribute('aria-label'), 'Actualiser');
  assert.equal(actualiser.hidden, true);
  assert.equal(actualiser.querySelector('svg')?.getAttribute('width'), '12');
  const configuration = comme(barre.settingsButton);
  assert.equal(configuration.getAttribute('aria-label'), 'Configuration');
  assert.equal(configuration.textContent, '', 'le bouton Configuration ne porte pas de libellé');
  assert.ok(racine.contains(configuration));
});

test('aucune pastille de connexion n’est rendue', async () => {
  const { barre } = await creer();
  assert.equal(comme(barre.element).querySelector('.connection-status'), null);
  assert.equal('connection' in barre, false);
});

test('la bascule montre le mode reçu, sans renvoyer de demande', async () => {
  const { barre, modes } = await creer();
  barre.mettreAJour(etatDeTravail('composant'));
  assert.equal(comme(barre.bascule.boutons.get('composant')).getAttribute('aria-pressed'), 'true');
  assert.equal(comme(barre.bascule.boutons.get('tokens')).getAttribute('aria-pressed'), 'false');
  barre.mettreAJour(etatDeTravail('tokens'));
  assert.equal(comme(barre.bascule.boutons.get('tokens')).getAttribute('aria-pressed'), 'true');
  assert.deepEqual(modes, []);
});

test('un clic sur le mode inactif appelle onMode, un clic sur le mode actif n’appelle rien', async () => {
  const { barre, modes } = await creer();
  barre.mettreAJour(etatDeTravail('tokens'));
  comme(barre.bascule.boutons.get('tokens')).clic();
  assert.deepEqual(modes, []);
  comme(barre.bascule.boutons.get('composant')).clic();
  assert.deepEqual(modes, ['composant']);
});

test('Actualiser suit l’état reçu et appelle onActualiser', async () => {
  const { barre, actualisations } = await creer();
  barre.mettreAJour(etatDeTravail('composant', false));
  assert.equal(comme(barre.actualiser).hidden, true);
  barre.mettreAJour(etatDeTravail('composant', true));
  assert.equal(comme(barre.actualiser).hidden, false);
  comme(barre.actualiser).clic();
  assert.equal(actualisations(), 1);
});

test('sans gestion des tokens, la bascule disparaît', async () => {
  const { barre } = await creer();
  barre.mettreAJour(etatDeTravail('composant', false, false));
  assert.equal(comme(barre.bascule.element).hidden, true);
  barre.mettreAJour(etatDeTravail('composant', false, true));
  assert.equal(comme(barre.bascule.element).hidden, false);
});

test('dans la configuration, la bascule et Actualiser se masquent, le titre et le retour apparaissent', async () => {
  const { barre } = await creer();
  barre.mettreAJour({ mode: 'tokens', bascule: true, actualiser: true, configuration: true });
  assert.equal(comme(barre.bascule.element).hidden, true);
  assert.equal(comme(barre.actualiser).hidden, true);
  assert.equal(comme(barre.element).querySelector('.page-title')?.hidden, false);
  barre.mettreAJour(etatDeTravail('tokens'));
  assert.equal(comme(barre.element).querySelector('.page-title')?.hidden, true);
});

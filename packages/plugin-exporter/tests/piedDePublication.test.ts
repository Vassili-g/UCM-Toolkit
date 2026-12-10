/** Le pied de publication : un bloc fixe, une destination qui ouvre la configuration, un seul bouton principal. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, poserLeDom, textes } from '../../plugin-socle/tests/aides/domDeTest';
import type { DestinationDuPied, EtatDuPied, RaisonDuPied } from '../src/ui/components/PiedDePublication';
import { TEXTES } from '../src/ui/textes';

poserLeDom();

const DEPOT: DestinationDuPied = { libelle: 'design-system-v3 connecté' };
const FICHIER: DestinationDuPied = { libelle: 'tokens.json', fichier: true };
const QUOI = '3 collections, 128 variables';

async function creer() {
  const { createPiedDePublication } = await import('../src/ui/components/PiedDePublication');
  const appels = { publier: 0, telecharger: 0, destination: 0, ouvert: [] as string[] };
  const pied = createPiedDePublication({
    onPublier: () => { appels.publier += 1; },
    onTelecharger: () => { appels.telecharger += 1; },
    onDestination: () => { appels.destination += 1; },
    onOuvrir: (url) => { appels.ouvert.push(url); },
  });
  const racine = comme(pied.element);
  /** Les boutons d'action visibles : le principal, ou le secondaire du résultat. */
  const actions = () => racine.querySelectorAll('.btn').filter((bouton) => !bouton.hidden);
  return { pied, racine, appels, actions };
}

test('prêt : ce qui part, la destination et un seul bouton principal actif', async () => {
  const { pied, racine, appels, actions } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI, destination: DEPOT });
  assert.equal(racine.querySelector('.pub-quoi')?.textContent, QUOI);
  assert.equal(racine.querySelector('.pub-depot')?.textContent, DEPOT.libelle);
  assert.equal(actions().length, 1);
  const [bouton] = actions();
  assert.equal(bouton.textContent, TEXTES.publication.publier);
  assert.ok(bouton.classList.contains('btn-primary'));
  assert.equal(bouton.disabled, false);
  bouton.clic();
  assert.equal(appels.publier, 1);
});

test('prêt : le libellé du verdict remplace « Publier »', async () => {
  const { pied, actions } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI, destination: DEPOT, libelle: 'Réessayer la publication' });
  assert.equal(actions()[0].textContent, 'Réessayer la publication');
});

test('en cours : le bouton est grisé et dit « Publication… »', async () => {
  const { pied, appels, actions } = await creer();
  pied.mettreAJour({ sorte: 'en-cours', quoi: QUOI, destination: DEPOT });
  assert.equal(actions().length, 1);
  assert.equal(actions()[0].disabled, true);
  assert.equal(actions()[0].textContent, TEXTES.publication.enCours);
  actions()[0].clic();
  assert.equal(appels.publier, 0);
});

test('désactivé : chaque raison remplace ce qui part, et le bouton est grisé', async () => {
  const cles = {
    'rien-a-publier': 'rienAPublier', 'aucune-collection': 'aucuneCollection', 'choix-non-lu': 'choixNonLu', 'depot-non-lu': 'depotNonLu',
    'cible-illisible': 'cibleIllisible', 'library-illisible': 'libraryIllisible', 'declaration-illisible': 'declarationIllisible',
  } as const;
  const textes: Record<RaisonDuPied, string> = {
    ...Object.fromEntries(Object.entries(cles).map(([raison, cle]) => [raison, TEXTES.publication.raisons[cle]])),
    ...Object.fromEntries(Object.entries(TEXTES.publication.sceau).map(([cause, texte]) => [cause, texte.court])),
  } as Record<RaisonDuPied, string>;
  for (const [raison, texte] of Object.entries(textes)) {
    const { pied, racine, actions } = await creer();
    pied.mettreAJour({ sorte: 'desactive', quoi: QUOI, destination: DEPOT, raison: raison as RaisonDuPied });
    assert.equal(racine.querySelector('.pub-quoi')?.textContent, texte, raison);
    assert.equal(actions().length, 1, raison);
    assert.equal(actions()[0].disabled, true, raison);
  }
});

test('désactivé avec téléchargement gardé : le bouton principal reste grisé et un bouton secondaire télécharge', async () => {
  const { pied, appels, actions } = await creer();
  pied.mettreAJour({ sorte: 'desactive', quoi: QUOI, destination: DEPOT, raison: 'choix-non-lu', telecharger: true });
  assert.equal(actions().length, 2);
  const [principal, secondaire] = actions();
  assert.equal(principal.disabled, true);
  assert.equal(secondaire.textContent, TEXTES.publication.telecharger);
  assert.ok(secondaire.classList.contains('btn-secondary'));
  assert.equal(secondaire.disabled, false);
  secondaire.clic();
  assert.equal(appels.telecharger, 1);
  assert.equal(appels.publier, 0);
});

test('désactivé sans téléchargement gardé : aucun bouton secondaire', async () => {
  const { pied, actions } = await creer();
  pied.mettreAJour({ sorte: 'desactive', quoi: QUOI, destination: DEPOT, raison: 'library-illisible' });
  assert.equal(actions().length, 1);
});

test('désactivé sans raison : ce qui part reste affiché, le bouton est grisé', async () => {
  const { pied, racine, actions } = await creer();
  pied.mettreAJour({ sorte: 'desactive', quoi: QUOI, destination: DEPOT, raison: null });
  assert.equal(racine.querySelector('.pub-quoi')?.textContent, QUOI);
  assert.equal(actions()[0].disabled, true);
});

test('alerte à vérifier : l’alerte précède le bouton, qui reste actif', async () => {
  const { pied, racine, actions } = await creer();
  pied.mettreAJour({ sorte: 'alerte', quoi: QUOI, destination: DEPOT, alerte: TEXTES.publication.alerteChoix });
  const alerte = racine.querySelector('.alerte');
  assert.ok(alerte, 'l’alerte manque');
  assert.ok(alerte.classList.contains('ton-verifier'));
  assert.ok(alerte.textContent.includes(TEXTES.publication.alerteChoix));
  assert.equal(actions().length, 1);
  assert.equal(actions()[0].disabled, false);
});

test('résultat : la ligne verte et un bouton secondaire « Ouvrir » qui ouvre le lien', async () => {
  const { pied, racine, appels, actions } = await creer();
  pied.mettreAJour({
    sorte: 'resultat',
    texte: 'Pull request ouverte',
    destination: DEPOT,
    ouvrir: { url: 'https://forge.exemple/demande/1' },
  });
  const resultat = racine.querySelector('.resultat');
  assert.ok(resultat, 'la ligne de résultat manque');
  assert.ok(resultat.textContent.includes('Pull request ouverte'));
  assert.equal(racine.querySelector('.pub-quoi'), null);
  assert.equal(actions().length, 1);
  assert.ok(actions()[0].classList.contains('btn-secondary'));
  assert.ok(actions()[0].textContent.startsWith(TEXTES.publication.ouvrir));
  actions()[0].clic();
  assert.deepEqual(appels.ouvert, ['https://forge.exemple/demande/1']);
  assert.equal(appels.publier, 0);
});

test('résultat sans lien : aucun bouton', async () => {
  const { pied, racine, actions } = await creer();
  pied.mettreAJour({ sorte: 'resultat', texte: 'Fichier téléchargé', destination: FICHIER });
  assert.ok(racine.querySelector('.resultat'));
  assert.equal(actions().length, 0);
});

test('export local : la destination est le nom du fichier, et le bouton dit « Télécharger »', async () => {
  const { pied, racine, actions } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI, destination: FICHIER });
  assert.equal(racine.querySelector('.pub-depot')?.textContent, 'tokens.json');
  assert.equal(racine.querySelector('.pub-depot')?.dataset.fichier, 'oui');
  assert.equal(actions().length, 1);
  assert.equal(actions()[0].textContent, TEXTES.publication.telecharger);
  assert.equal(racine.querySelector('.pub-repli'), null, 'un choix du designer n’est pas une panne');
});

test('export local par repli : la raison suit la destination', async () => {
  const { pied, racine } = await creer();
  const repli = 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.';
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI, destination: { ...FICHIER, repli } });
  assert.equal(racine.querySelector('.pub-repli')?.textContent, repli);
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI, destination: DEPOT });
  assert.equal(racine.querySelector('.pub-repli'), null, 'la raison disparaît avec le repli');
});

test('le lien de la destination ouvre la configuration', async () => {
  const { pied, racine, appels } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI, destination: DEPOT });
  const lien = comme(racine.querySelector('.pub-depot'));
  assert.equal(lien.getAttribute('title'), TEXTES.publication.ouvrirConfiguration);
  lien.clic();
  assert.equal(appels.destination, 1);
});

test('chaque état remplace le précédent : jamais deux boutons ni deux alertes', async () => {
  const { pied, racine, actions } = await creer();
  const etats: EtatDuPied[] = [
    { sorte: 'alerte', quoi: QUOI, destination: DEPOT, alerte: 'À vérifier' },
    { sorte: 'pret', quoi: QUOI, destination: DEPOT },
    { sorte: 'resultat', texte: 'Pull request ouverte', destination: DEPOT, ouvrir: { url: 'https://forge.exemple/1' } },
    { sorte: 'en-cours', quoi: QUOI, destination: DEPOT },
  ];
  for (const etat of etats) {
    pied.mettreAJour(etat);
    assert.equal(actions().length, 1, etat.sorte);
    assert.equal(racine.querySelectorAll('.pub-depot').length, 1, etat.sorte);
  }
  assert.equal(racine.querySelector('.alerte'), null);
  assert.equal(racine.querySelector('.resultat'), null);
  assert.deepEqual(textes(actions()), [TEXTES.publication.enCours]);
});

test('le pied est caché tant que rien n’est à publier', async () => {
  const { pied } = await creer();
  pied.mettreAJour(null);
  assert.equal(comme(pied.element).hidden, true);
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI, destination: DEPOT });
  assert.equal(comme(pied.element).hidden, false);
});

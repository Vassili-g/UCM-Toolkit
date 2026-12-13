/**
 * Le pied de publication de l'Exporter : la zone du socle, avec les états de l'Exporter, une destination (un dépôt ou le poste), des
 * notes sous la destination et un tiroir à trois vues. Les dépôts de ces tests portent des noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, ElementDeTest, poserLeDom } from '../../plugin-socle/tests/aides/domDeTest';
import type { DestinationDuPied, EtatDuPied, RaisonDuPied } from '../src/ui/components/PiedDePublication';
import { TEXTES } from '../src/ui/textes';

poserLeDom();

/** Les écouteurs que le tiroir pose sur `document` : le faux DOM n'en a pas, le test les tient. */
const surDocument = new Map<string, Array<(evenement: Event) => void>>();
Object.assign(document, {
  addEventListener: (type: string, ecouteur: (evenement: Event) => void) => surDocument.set(type, [...(surDocument.get(type) ?? []), ecouteur]),
  removeEventListener: (type: string, ecouteur: (evenement: Event) => void) => surDocument.set(type, (surDocument.get(type) ?? []).filter((e) => e !== ecouteur)),
});
const echap = (cible: ElementDeTest): void => {
  cible.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }));
};
const actif = (): unknown => (document as unknown as { activeElement: unknown }).activeElement;

const DEPOT: DestinationDuPied = { signe: 'depot', nom: 'systeme-de-test', branche: 'principale', repli: null, connexion: null };
const POSTE: DestinationDuPied = { signe: 'telecharger', nom: TEXTES.destination.surCePoste, repli: null, connexion: null };
const QUOI = '3 collections, 128 variables';

async function creer(destination: DestinationDuPied = DEPOT) {
  const { createPiedDePublication } = await import('../src/ui/components/PiedDePublication');
  const appels = { publier: 0, telecharger: 0, ouvert: [] as string[], blocage: 0, connexion: 0, ajout: 0, vues: [] as string[] };
  const vues = {
    destination: comme(document.createElement('div')),
    gestion: comme(document.createElement('div')),
    ajout: () => { appels.ajout += 1; return comme(document.createElement('form')); },
    parDefaut: () => 'destination' as const,
  };
  const pied = createPiedDePublication({
    onPublier: () => { appels.publier += 1; },
    onTelecharger: () => { appels.telecharger += 1; },
    onOuvrir: (url) => { appels.ouvert.push(url); },
    onBlocage: () => { appels.blocage += 1; },
    onConnexion: () => { appels.connexion += 1; },
    vues: vues as never,
  });
  pied.poserLaDestination(destination);
  const racine = comme(pied.element);
  /** Les boutons d'action de la rangée de l'état : le primaire, puis le secondaire. */
  const actions = () => racine.querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn');
  const selecteur = () => comme(racine.querySelector('.selecteur-de-destination'));
  const etat = () => comme(racine.querySelector('.etat-de-publication'));
  return { pied, racine, appels, actions, selecteur, etat, vues };
}

test('prêt : la destination, ce qui part et un seul bouton primaire actif', async () => {
  const { pied, racine, appels, actions, selecteur, etat } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  assert.equal(selecteur().querySelector('.nom-de-destination')?.textContent, 'systeme-de-test');
  assert.equal(selecteur().querySelector('.branche-de-destination')?.textContent, 'principale');
  assert.equal(selecteur().querySelector('svg')?.getAttribute('viewBox'), '0 0 16 16');
  assert.equal(etat().textContent, QUOI);
  assert.equal(etat().dataset.ton, 'neutre');
  assert.equal(actions().length, 1);
  assert.equal(actions()[0].textContent, TEXTES.publication.publier);
  assert.ok(actions()[0].classList.contains('btn-primary'));
  assert.equal(actions()[0].disabled, false);
  actions()[0].clic();
  assert.equal(appels.publier, 1);
  assert.equal(racine.hidden, false);
});

test('prêt : le libellé du verdict remplace « Publier »', async () => {
  const { pied, actions } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI, libelle: 'Réessayer la publication' });
  assert.equal(actions()[0].textContent, 'Réessayer la publication');
});

test('le poste : le signe télécharger, « Sur ce poste », pas de branche, et le bouton dit « Télécharger »', async () => {
  const { pied, actions, selecteur } = await creer(POSTE);
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  assert.equal(selecteur().querySelector('.nom-de-destination')?.textContent, TEXTES.destination.surCePoste);
  assert.equal(selecteur().querySelector('.branche-de-destination'), null);
  assert.equal(selecteur().getAttribute('aria-label'), TEXTES.destination.nomAccessible(TEXTES.destination.surCePoste));
  assert.equal(actions()[0].textContent, TEXTES.publication.telecharger);
});

test('changer de destination change le sélecteur et le libellé du bouton, sans toucher à l’état', async () => {
  const { pied, actions, selecteur, etat } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  pied.poserLaDestination(POSTE);
  assert.equal(selecteur().querySelector('.nom-de-destination')?.textContent, TEXTES.destination.surCePoste);
  assert.equal(actions()[0].textContent, TEXTES.publication.telecharger);
  assert.equal(etat().textContent, QUOI);
  pied.poserLaDestination(DEPOT);
  assert.equal(actions()[0].textContent, TEXTES.publication.publier);
});

test('en cours : l’état le dit, la destination est grisée et le tiroir se referme', async () => {
  const { pied, appels, actions, selecteur, etat } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  selecteur().clic();
  assert.equal(pied.tiroirOuvert(), true);
  pied.mettreAJour({ sorte: 'en-cours', quoi: QUOI });
  assert.equal(etat().textContent, TEXTES.composant.publicationEnCours);
  assert.equal(selecteur().disabled, true);
  assert.equal(pied.tiroirOuvert(), false);
  assert.equal(actions()[0].disabled, true);
  actions()[0].clic();
  assert.equal(appels.publier, 0);
});

test('gelé par une page ouverte : la destination et les actions se grisent, le tiroir se referme, et le pied reste visible', async () => {
  const { pied, racine, actions, selecteur } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  selecteur().clic();
  pied.geler(true);
  assert.equal(racine.hidden, false);
  assert.equal(selecteur().disabled, true);
  assert.equal(actions()[0].disabled, true);
  assert.equal(pied.tiroirOuvert(), false);
  pied.geler(false);
  assert.equal(selecteur().disabled, false);
  assert.equal(actions()[0].disabled, false);
});

test('bloqué : l’état est un bouton en ton danger qui appelle son rappel, et Publier est grisé', async () => {
  const { pied, appels, actions, etat } = await creer();
  pied.mettreAJour({ sorte: 'bloque', quoi: TEXTES.publication.pointsACorriger(1), cliquable: true });
  assert.equal(etat().dataset.ton, 'danger');
  const bouton = comme(etat().querySelector('button'));
  assert.equal(bouton.textContent, '1 point à corriger');
  assert.equal(bouton.title, TEXTES.destination.voirLePoint);
  bouton.clic();
  assert.equal(appels.blocage, 1);
  assert.equal(actions()[0].disabled, true);
});

test('bloqué sans constat à montrer : l’état n’est pas un bouton', async () => {
  const { pied, etat } = await creer();
  pied.mettreAJour({ sorte: 'bloque', quoi: TEXTES.publication.controleBloquant });
  assert.equal(etat().dataset.ton, 'danger');
  assert.equal(etat().querySelectorAll('button').length, 0);
});

test('publié : l’état tenu remplace l’action, sans bouton Publier ni bouton gris', async () => {
  const { pied, actions, etat } = await creer();
  pied.mettreAJour({ sorte: 'publie' });
  assert.equal(etat().dataset.ton, 'tenu');
  assert.equal(etat().textContent, TEXTES.publication.publie);
  assert.equal(etat().querySelectorAll('button').length, 0);
  assert.equal(actions().length, 0);
});

test('résultat : publié, et un bouton secondaire « Ouvrir » qui ouvre le lien, à la place de Publier', async () => {
  const { pied, appels, actions, etat } = await creer();
  pied.mettreAJour({ sorte: 'resultat', texte: 'Pull request ouverte', ouvrir: { url: 'https://forge.exemple/demande/1' } });
  assert.equal(etat().dataset.ton, 'tenu');
  assert.equal(etat().querySelector('.ligne-fixe-texte')?.title, 'Pull request ouverte');
  assert.equal(actions().length, 1);
  assert.ok(actions()[0].classList.contains('btn-secondary'));
  assert.equal(actions()[0].textContent, TEXTES.publication.ouvrir);
  actions()[0].clic();
  assert.deepEqual(appels.ouvert, ['https://forge.exemple/demande/1']);
  assert.equal(appels.publier, 0);
});

test('résultat sans lien : aucun bouton', async () => {
  const { pied, actions } = await creer(POSTE);
  pied.mettreAJour({ sorte: 'resultat', texte: 'Fichier téléchargé' });
  assert.equal(actions().length, 0);
});

test('désactivé : chaque raison s’écrit sous la destination, ce qui part reste affiché et le bouton est grisé', async () => {
  const cles = {
    'rien-a-publier': 'rienAPublier', 'aucune-collection': 'aucuneCollection', 'choix-non-lu': 'choixNonLu', 'depot-non-lu': 'depotNonLu',
    'cible-illisible': 'cibleIllisible', 'library-illisible': 'libraryIllisible', 'declaration-illisible': 'declarationIllisible',
  } as const;
  const textes: Record<RaisonDuPied, string> = {
    ...Object.fromEntries(Object.entries(cles).map(([raison, cle]) => [raison, TEXTES.publication.raisons[cle]])),
    ...Object.fromEntries(Object.entries(TEXTES.publication.sceau).map(([cause, texte]) => [cause, texte.court])),
  } as Record<RaisonDuPied, string>;
  for (const [raison, texte] of Object.entries(textes)) {
    const { pied, racine, actions, etat } = await creer();
    pied.mettreAJour({ sorte: 'desactive', quoi: QUOI, raison: raison as RaisonDuPied });
    assert.equal(racine.querySelector('.pub-notes .pub-repli')?.textContent, texte, raison);
    assert.equal(etat().textContent, QUOI, raison);
    assert.equal(etat().dataset.ton, 'neutre', raison);
    assert.equal(actions().length, 1, raison);
    assert.equal(actions()[0].disabled, true, raison);
  }
});

test('désactivé avec téléchargement gardé : le bouton principal reste grisé et un bouton secondaire télécharge', async () => {
  const { pied, appels, actions } = await creer();
  pied.mettreAJour({ sorte: 'desactive', quoi: QUOI, raison: 'choix-non-lu', telecharger: true });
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

test('désactivé sans téléchargement gardé, ou sans raison : un seul bouton, grisé, et aucune note', async () => {
  const { pied, racine, actions } = await creer();
  pied.mettreAJour({ sorte: 'desactive', quoi: QUOI, raison: 'library-illisible' });
  assert.equal(actions().length, 1);
  pied.mettreAJour({ sorte: 'desactive', quoi: QUOI, raison: null });
  assert.equal(actions()[0].disabled, true);
  assert.equal(racine.querySelectorAll('.pub-notes > *').length, 0);
});

test('alerte à vérifier : l’alerte précède l’état, et le bouton reste actif', async () => {
  const { pied, racine, actions } = await creer();
  pied.mettreAJour({ sorte: 'alerte', quoi: QUOI, alerte: TEXTES.publication.alerteChoix });
  const alerte = comme(racine.querySelector('.pub-notes .alerte'));
  assert.ok(alerte.classList.contains('ton-verifier'));
  assert.ok(alerte.textContent.includes(TEXTES.publication.alerteChoix));
  assert.equal(actions()[0].disabled, false);
});

test('les notes se placent sous la destination et avant l’état', async () => {
  const { pied, racine } = await creer();
  pied.mettreAJour({ sorte: 'alerte', quoi: QUOI, alerte: 'À vérifier' });
  const [destination, notes, action] = racine.children;
  assert.ok(destination.querySelector('.selecteur-de-destination'));
  assert.ok(notes.classList.contains('pub-notes'));
  assert.ok(action.querySelector('.etat-de-publication'));
});

test('le repli vers le poste donne sa raison, qui disparaît avec lui', async () => {
  const { pied, racine } = await creer({ ...POSTE, repli: 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.' });
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  assert.equal(racine.querySelector('.pub-repli')?.textContent, 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.');
  pied.poserLaDestination(POSTE);
  assert.equal(racine.querySelector('.pub-repli'), null, 'un choix du designer n’est pas une panne');
});

test('la connexion refusée du dépôt actif se lit sous la destination, et son clic ouvre la gestion', async () => {
  const { pied, racine, appels } = await creer({ ...DEPOT, connexion: 'systeme-de-test Jeton refusé' });
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  const lien = comme(racine.querySelector('.pub-connexion'));
  assert.equal(lien.textContent, 'systeme-de-test Jeton refusé');
  lien.clic();
  assert.equal(appels.connexion, 1);
});

test('chaque état remplace le précédent : jamais deux notes ni deux boutons primaires', async () => {
  const { pied, racine, actions } = await creer();
  const etats: EtatDuPied[] = [
    { sorte: 'alerte', quoi: QUOI, alerte: 'À vérifier' },
    { sorte: 'pret', quoi: QUOI },
    { sorte: 'resultat', texte: 'Pull request ouverte', ouvrir: { url: 'https://forge.exemple/1' } },
    { sorte: 'en-cours', quoi: QUOI },
  ];
  for (const etat of etats) {
    pied.mettreAJour(etat);
    assert.equal(racine.querySelectorAll('.selecteur-de-destination').length, 1, etat.sorte);
    assert.equal(racine.querySelectorAll('.etat-de-publication').length, 1, etat.sorte);
    assert.ok(actions().length <= 1, etat.sorte);
  }
  assert.equal(racine.querySelectorAll('.pub-notes > *').length, 0);
});

test('le pied est caché tant que rien n’est à publier, et son tiroir se referme', async () => {
  const { pied, selecteur } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  selecteur().clic();
  pied.mettreAJour(null);
  assert.equal(comme(pied.element).hidden, true);
  assert.equal(pied.tiroirOuvert(), false);
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  assert.equal(comme(pied.element).hidden, false);
});

test('le tiroir s’ouvre sur la vue par défaut, avec son titre, et Échap le referme en rendant le focus à la destination', async () => {
  const { pied, racine, selecteur, vues } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  selecteur().clic();
  const tiroir = comme(racine.querySelector('.tiroir-de-destination'));
  assert.equal(tiroir.hidden, false);
  assert.equal(tiroir.getAttribute('aria-label'), TEXTES.destination.titre);
  assert.ok(tiroir.querySelector('.corps-du-tiroir')?.children.includes(vues.destination));
  assert.equal(actif(), comme(tiroir.querySelector('.icon-button')));
  echap(tiroir);
  assert.equal(tiroir.hidden, true);
  assert.equal(actif(), selecteur());
});

test('montrerLaVue ouvre le tiroir sur la vue demandée, ou change la vue d’un tiroir ouvert', async () => {
  const { pied, racine, selecteur, vues, appels } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  pied.montrerLaVue('gestion');
  const tiroir = comme(racine.querySelector('.tiroir-de-destination'));
  assert.equal(tiroir.hidden, false);
  assert.equal(tiroir.getAttribute('aria-label'), TEXTES.depots.gererTitre);
  assert.ok(tiroir.querySelector('.corps-du-tiroir')?.children.includes(vues.gestion));
  assert.equal(selecteur().getAttribute('aria-expanded'), 'true');
  pied.montrerLaVue('ajout');
  assert.equal(tiroir.getAttribute('aria-label'), TEXTES.depots.ajouterTitre);
  assert.equal(appels.ajout, 1, 'le formulaire est neuf à chaque ouverture');
  pied.montrerLaVue('destination');
  assert.equal(tiroir.getAttribute('aria-label'), TEXTES.destination.titre);
});

test('fermerLeTiroir rend le focus à la destination', async () => {
  const { pied, selecteur } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  pied.montrerLaVue('destination');
  pied.fermerLeTiroir();
  assert.equal(pied.tiroirOuvert(), false);
  assert.equal(actif(), selecteur());
});

test('le bouton principal est celui de la rangée de l’état, absent une fois publié', async () => {
  const { pied } = await creer();
  pied.mettreAJour({ sorte: 'pret', quoi: QUOI });
  assert.ok(pied.bouton());
  pied.mettreAJour({ sorte: 'publie' });
  assert.equal(pied.bouton(), null);
});

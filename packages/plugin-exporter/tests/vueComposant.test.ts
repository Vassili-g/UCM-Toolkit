/**
 * Les écrans du mode Composant : l'état vide, l'analyse en cours, le composant analysé, les offres de création des règles. Le
 * bundle réel tourne sur le DOM de test du socle ; chaque test joue les messages que le sandbox envoie pour l'écran.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, textes } from '../../plugin-socle/tests/aides/domDeTest';
import type { ControleDuComposant } from '../src/messages';
import { TEXTES } from '../src/ui/textes';
import { cible, cibleComposant, cibleVide, monter, verdict, type InterfaceMontee } from './aides/interfaceMontee';

const cibleJeu = cible([{ type: 'COMPONENT_SET', name: 'Card' }], '2:2');

/** Le mode Composant, les réglages reçus. */
function ouvrir() {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  return t;
}

const vue = (t: InterfaceMontee) => t.vue('composant');
const pied = (t: InterfaceMontee) => comme(t.app.querySelector('.pied-de-publication'));
const boutonsDuPied = (t: InterfaceMontee) => pied(t).querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn').filter((bouton) => !bouton.hidden);
const actualiser = (t: InterfaceMontee) => t.bouton(TEXTES.enTete.actualiser)!;
const visible = (t: InterfaceMontee, selecteur: string) => {
  const element = vue(t).querySelector(selecteur);
  return element !== null && !element.hidden;
};

/** Le début d'une analyse : le sandbox annonce le chargement, puis le sujet. */
function lancer(t: InterfaceMontee, sujet: ReturnType<typeof cible>, operation: number) {
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: sujet.selectionId, operation });
  t.recevoir({ ...sujet });
}

const jeuEnAnalyse = cible([{ type: 'COMPONENT_SET', name: 'Card', jeu: {
  proprietes: [{ nom: 'Size', type: 'VARIANT', valeurs: ['Small', 'Large'], defaut: 'Small' }],
  variants: [{ valeurs: { Size: 'Small' } }, { valeurs: { Size: 'Large' } }],
} }], '2:2');

test('pendant l’analyse du jeu, la carte précède la jauge et garde la place des chiffres inconnus', () => {
  const t = ouvrir();
  lancer(t, jeuEnAnalyse, 1);
  const carte = comme(vue(t).querySelector('.carte-composant'));
  assert.equal(carte.querySelector('h2')?.textContent, 'Card');
  assert.equal(carte.querySelector('.cc-sous')?.textContent, 'Component set');
  assert.deepEqual(carte.querySelectorAll('dt').map((e) => e.textContent), ['Variants', 'Tokens', 'Pièces internes']);
  assert.deepEqual(carte.querySelectorAll('dd').map((e) => e.textContent), ['2', '', '']);
  assert.equal(carte.querySelectorAll('.valeur-attente').length, 2);
  assert.equal(carte.querySelector('.cc-chemin'), null);
  const resultat = comme(vue(t).querySelector('.resultat-composant'));
  assert.equal(resultat.hidden, false);
  assert.equal(resultat.childNodes[0], carte);
  assert.equal(comme(resultat.childNodes[1]).classList.contains('progression'), true);
});

test('pendant l’analyse du composant seul, la carte garde la place des chiffres et omet le fichier', () => {
  const t = ouvrir();
  lancer(t, cible([{ type: 'COMPONENT', name: 'Badge' }], '3:3'), 1);
  const carte = comme(vue(t).querySelector('.carte-composant'));
  assert.equal(carte.querySelector('h2')?.textContent, 'Badge');
  assert.equal(carte.querySelector('.cc-sous')?.textContent, 'Component');
  assert.equal(carte.querySelectorAll('.valeur-attente').length, 3);
  assert.equal(carte.querySelector('.cc-chemin'), null);
});

test('la fin de l’analyse complète la carte au même rang', () => {
  const t = ouvrir();
  lancer(t, jeuEnAnalyse, 1);
  assert.ok(vue(t).querySelector('.carte-composant'));
  t.recevoir({ type: 'resume-composant', filename: 'Panel.contract.json', chemin: 'components/Panel/Panel.contract.json', variants: 2, tokens: 7, pieces: 3, controles: [], operation: 1 });
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt.', action: 'Publier le composant', operation: 1 });
  const resultat = comme(vue(t).querySelector('.resultat-composant'));
  const carte = comme(resultat.querySelector('.carte-composant'));
  assert.equal(resultat.childNodes[0], carte);
  assert.deepEqual(carte.querySelectorAll('dd').map((e) => e.textContent), ['2', '7', '3']);
  assert.equal(carte.querySelector('.cc-chemin')?.textContent, 'components/Panel/Panel.contract.json');
  assert.equal(comme(resultat.childNodes[1]).classList.contains('alerte'), true);
});

test('pendant l’analyse, la carte suit la nouvelle sélection', () => {
  const t = ouvrir();
  lancer(t, jeuEnAnalyse, 1);
  lancer(t, cible([{ type: 'COMPONENT', name: 'Badge' }], '3:3'), 2);
  const carte = comme(vue(t).querySelector('.carte-composant'));
  assert.equal(carte.querySelector('h2')?.textContent, 'Badge');
  assert.equal(carte.querySelector('.cc-sous')?.textContent, 'Component');
  assert.equal(carte.querySelectorAll('.valeur-attente').length, 3);
  assert.equal(carte.querySelector('.cc-chemin'), null);
  assert.equal(vue(t).querySelectorAll('.carte-composant').length, 1);
});

test('sans analyse, l’écran dit quoi sélectionner, sans pied ni Actualiser', () => {
  const t = ouvrir();
  t.recevoir(cibleVide);
  const vide = comme(vue(t).querySelector('.vc-vide'));
  assert.equal(vide.hidden, false);
  assert.equal(vide.textContent, TEXTES.composant.vide);
  assert.equal(TEXTES.composant.vide, 'Sélectionnez un composant ou un component set dans Figma.');
  assert.ok(vide.querySelector('svg'), 'le pictogramme');
  assert.equal(visible(t, '.sujet-composant'), false);
  assert.equal(visible(t, '.progression'), false);
  assert.equal(pied(t).hidden, true);
  assert.equal(actualiser(t).hidden, true);
  assert.equal(vue(t).querySelector('.btn-primary'), null, 'aucun bouton Analyser');
});

test('avant tout message de sélection, l’écran est le même', () => {
  const t = ouvrir();
  assert.equal(comme(vue(t).querySelector('.vc-vide')).hidden, false);
  assert.equal(pied(t).hidden, true);
});

test('en cours, l’écran nomme le composant, avance la jauge et grise le pied', () => {
  const t = ouvrir();
  t.recevoir(cibleVide);
  lancer(t, cibleJeu, 1);
  assert.equal(comme(vue(t).querySelector('.vc-vide')).hidden, true);
  assert.equal(comme(vue(t).querySelector('.carte-composant h2')).textContent.includes('Card'), true);
  assert.equal(comme(vue(t).querySelector('.cc-sous')).textContent, cibleJeu.detail);
  assert.equal(visible(t, '.progression'), true);
  assert.equal(comme(vue(t).querySelector('.progression-ligne')).textContent, 'Analyse du composant…');

  t.recevoir({ type: 'phase', texte: 'Lecture de chaque variant…', operation: 1 });
  t.recevoir({ type: 'avancement', fraction: 0.33, fait: 4, total: 12, operation: 1 });
  const jauge = comme(vue(t).querySelector('.jauge'));
  assert.equal(jauge.getAttribute('role'), 'progressbar');
  assert.equal(jauge.getAttribute('aria-valuenow'), '0.33');
  assert.equal(comme(vue(t).querySelector('.progression-ligne')).textContent, 'Lecture de chaque variant, 4 sur 12');

  t.recevoir({ type: 'avancement', fraction: 0.5, fait: 6, total: 12, operation: 1 });
  assert.equal(comme(vue(t).querySelector('.jauge')).getAttribute('aria-valuenow'), '0.5');
  assert.equal(comme(vue(t).querySelector('.progression-ligne')).textContent, 'Lecture de chaque variant, 6 sur 12');

  assert.equal(pied(t).hidden, false);
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].disabled, true);
  assert.equal(actualiser(t).hidden, true);
});

test('la jauge reste indéterminée tant qu’aucun avancement n’est arrivé', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  const jauge = comme(vue(t).querySelector('.jauge'));
  assert.equal(jauge.classList.contains('indeterminee'), true);
  assert.equal(jauge.getAttribute('aria-valuenow'), null);
});

test('la recherche des règles nourrit la ligne sous la jauge pendant l’analyse', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  t.recevoir({ type: 'recherche-regles', rang: 2, total: 8 });
  assert.equal(
    comme(vue(t).querySelector('.progression-ligne')).textContent,
    'Recherche de vos règles dans les autres pages du document (page 2 sur 8)…',
  );
});

test('analysé sans constat, l’écran montre le nom et le détail, aucune alerte, un seul bouton prêt', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  t.recevoir({ type: 'avancement', fraction: 1, operation: 1 });
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt à publier dans design-system.', action: 'Publier le composant', operation: 1 });
  assert.equal(comme(vue(t).querySelector('.carte-composant h2')).textContent.includes('Card'), true);
  assert.equal(comme(vue(t).querySelector('.cc-sous')).textContent, cibleJeu.detail);
  assert.equal(visible(t, '.progression'), false, 'la jauge disparaît avec l’analyse');
  assert.equal(vue(t).querySelectorAll('.alerte').length, 0);
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].textContent, 'Publier le composant');
  assert.equal(boutonsDuPied(t)[0].disabled, false);
  assert.equal(actualiser(t).hidden, false);
});

test('Actualiser relance l’analyse du composant affiché', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  t.recevoir({ ...verdict, operation: 1 });
  const avant = t.envois.length;
  actualiser(t).clic();
  assert.deepEqual(t.envois.slice(avant), [{ type: 'analyser-composant', composantId: '2:2', operation: 2 }]);
  assert.equal(visible(t, '.progression'), true);
  assert.equal(actualiser(t).hidden, true);
});

test('un refus du dépôt s’affiche par une alerte bloquante, sans jauge', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  const refus = 'Le jeton est refusé par GitHub. Corrigez-le dans la configuration, puis actualisez.';
  t.recevoir({ type: 'status', state: 'error', text: refus, operation: 1 });
  const alertes = vue(t).querySelectorAll('.alerte');
  assert.equal(alertes.length, 1);
  assert.equal(alertes[0].classList.contains('ton-bloquant'), true);
  assert.equal(alertes[0].textContent.includes(refus), true);
  assert.equal(visible(t, '.progression'), false);
  assert.equal(comme(vue(t).querySelector('.carte-composant h2')).textContent.includes('Card'), true);
});

test('un refus sans composant lisible garde l’alerte et retire l’état vide', () => {
  const t = ouvrir();
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: '3:3', operation: 1 });
  t.recevoir({ type: 'status', state: 'error', text: 'Export impossible pour « Stresstest » : aucun variant.', operation: 1 });
  assert.equal(vue(t).querySelectorAll('.alerte').length, 1);
  assert.equal(comme(vue(t).querySelector('.vc-vide')).hidden, true);
});

test('la consigne des tokens à fusionner d’abord s’affiche par une alerte à vérifier', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  const consigne = 'Les tokens sont en attente de fusion. Demandez à un développeur de fusionner leur demande de fusion avant celle du composant.';
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: 'warning', texte: consigne, action: 'Publier le composant', operation: 1 });
  const alertes = vue(t).querySelectorAll('.alerte');
  assert.equal(alertes.length, 1);
  assert.equal(alertes[0].classList.contains('ton-verifier'), true);
  assert.equal(alertes[0].textContent.includes(consigne), true);
  assert.equal(boutonsDuPied(t)[0].disabled, false);
});

test('une nouvelle analyse efface l’alerte de la précédente', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  t.recevoir({ type: 'status', state: 'error', text: 'Export annulé. Rien n’a été écrit.', operation: 1 });
  assert.equal(vue(t).querySelectorAll('.alerte').length, 1);
  lancer(t, cibleJeu, 2);
  assert.equal(vue(t).querySelectorAll('.alerte').length, 0);
});

test('le succès d’une publication s’affiche dans le corps, celui d’une création garde sa note', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  t.recevoir({ type: 'resume-composant', filename: 'Card.contract.json', chemin: 'Card.contract.json', variants: 1, tokens: 0, pieces: 0, controles: [], operation: 1 });
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt.', action: 'Publier le composant', operation: 1 });
  boutonsDuPied(t)[0].clic();
  t.recevoir({ type: 'status', state: 'success', text: 'Demande créée.', operation: 2 });
  assert.equal(vue(t).querySelectorAll('.resultat').length, 0);
  assert.ok(comme(vue(t).querySelector('.ton-tenu')).textContent.includes('Demande créée.'));
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, 'Publié');

  const c = ouvrir();
  c.recevoir({ ...cibleJeu, offre: 'creer' });
  comme(vue(c).querySelector('.btn-secondary')).clic();
  c.recevoir({ type: 'status', state: 'loading', text: 'Création des règles d’usage…', operation: 1 });
  c.recevoir({ type: 'status', state: 'success', text: '22 règles posées. Rédigez-les dans Figma, puis relancez l’analyse.', operation: 1 });
  assert.equal(vue(c).querySelectorAll('.resultat').length, 1);
});

test('des règles déjà posées se terminent par une information, pas par un succès', () => {
  const t = ouvrir();
  t.recevoir({ ...cibleJeu, offre: 'creer' });
  comme(vue(t).querySelector('.btn-secondary')).clic();
  t.recevoir({ type: 'status', state: 'loading', text: 'Création des règles d’usage…', operation: 1 });
  assert.equal(comme(vue(t).querySelector('.btn-secondary')).disabled, true);
  const texte = 'Les règles d’usage de ce composant sont déjà posées. Actualisez dans le plugin pour voir l’état à jour.';
  t.recevoir({ type: 'status', state: 'info', text: texte, operation: 1 });
  assert.equal(comme(vue(t).querySelector('.btn-secondary')).disabled, false, 'l’opération est terminée');
  assert.equal(vue(t).querySelectorAll('.resultat').length, 0, 'ce n’est pas un succès');
  assert.ok(comme(vue(t).querySelector('.ton-info')).textContent.includes(texte));
});

test('les offres de création gardent leur forme : bouton, libellé et note de recherche', () => {
  const t = ouvrir();
  t.recevoir({ ...cibleJeu, offre: 'creer', avertissement: 'Aucune règle d’usage exploitable.' });
  const creer = comme(vue(t).querySelector('.btn-secondary'));
  assert.equal(creer.hidden, false);
  assert.equal(creer.disabled, false);
  assert.equal(creer.textContent, 'Créer les règles d’usage');
  assert.equal(comme(vue(t).querySelector('.cible-avertissement')).textContent, 'Aucune règle d’usage exploitable.');
  const avant = t.envois.length;
  creer.clic();
  assert.equal(t.envois[avant]?.type, 'creer-regles');

  t.recevoir({ ...cibleJeu, offre: 'creer-internes' });
  assert.equal(comme(vue(t).querySelector('.btn-secondary')).textContent, 'Créer les règles des composants internes');

  t.recevoir({ ...cibleJeu, offre: 'sans-source' });
  assert.equal(comme(vue(t).querySelector('.btn-secondary')).disabled, true);
  assert.equal(visible(t, '.creation-sans-source'), true);
  assert.ok(textes(vue(t).querySelectorAll('.creation-sans-source')).some((texte) => texte.includes('Recherche de vos règles')));

  t.recevoir({ ...cibleJeu, offre: null });
  assert.equal(comme(vue(t).querySelector('.btn-secondary')).hidden, true);
});

test('un autre composant remplace le sujet affiché', () => {
  const t = ouvrir();
  lancer(t, cibleComposant, 1);
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 1, tokens: 0, pieces: 0, controles: [], operation: 1 });
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt.', action: 'Publier le composant', operation: 1 });
  t.recevoir({ type: 'status', state: 'error', text: 'Export annulé. Rien n’a été écrit.', operation: 1 });
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, 'Button.contract.json');

  lancer(t, cibleJeu, 2);
  const nom = comme(vue(t).querySelector('.carte-composant h2')).textContent;
  assert.equal(nom.includes('Card'), true);
  assert.equal(nom.includes('Button'), false);
  assert.equal(vue(t).querySelectorAll('.alerte').length, 0, 'l’alerte du composant précédent a disparu');
  assert.equal(comme(vue(t).querySelector('.cc-sous')).textContent, cibleJeu.detail);
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, '', 'aucun fichier deviné avant le résumé de l’analyse');
});

test('la sélection d’un calque hors composant garde le sujet et son analyse', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  t.recevoir({ type: 'resume-composant', filename: 'Card.contract.json', chemin: 'Card.contract.json', variants: 1, tokens: 0, pieces: 0, controles: [], operation: 1 });
  t.recevoir({ ...verdict, operation: 1, action: 'Publier le composant', code: 'a-publier' });
  t.recevoir(cibleVide);
  t.recevoir(cible([{ type: 'FRAME', name: 'Mise en page' }], ''));
  assert.equal(comme(vue(t).querySelector('.vc-vide')).hidden, true);
  assert.equal(comme(vue(t).querySelector('.carte-composant h2')).textContent.includes('Card'), true);
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, 'Card.contract.json');
  assert.equal(actualiser(t).hidden, false);
  const avant = t.envois.length;
  boutonsDuPied(t)[0].clic();
  assert.deepEqual(t.envois.slice(avant), [{ type: 'publier', genre: 'component', composantId: '2:2', operation: 2 }]);
});

// Le sceau dans le pied (P23, case 4.4). Le refus reste celui du sandbox ; le pied informe.

const verdictAPublier = { type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt', action: 'Publier' };
const jugement = (valeur: string, operation = 1) => ({ type: 'sceau', jugement: valeur, destination: 'local', operation });

/** Un composant analysé : le sceau arrive avant le verdict, comme dans le sandbox. */
function analyse(sceau: string | null, controles: { cle: string; etat: string }[] = []) {
  const t = ouvrir();
  t.recevoir(cibleVide);
  lancer(t, cibleComposant, 1);
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 1, tokens: 0, pieces: 0, controles, operation: 1 });
  if (sceau !== null) t.recevoir(jugement(sceau));
  t.recevoir({ ...verdictAPublier, destination: 'local', operation: 1 });
  return t;
}

for (const cause of ['absent', 'illisible', 'futur', 'perime-empreinte', 'perime-ignores', 'perime-version'] as const) {
  test(`7.2 le pied rend la ligne courte de ${cause}`, () => {
    const t = analyse(cause, [{ cle: 'sceau', etat: 'bloquant' }]);
    assert.equal(pied(t).hidden, false);
    assert.deepEqual(textes(pied(t).querySelectorAll('.pub-notes .pub-repli')), [TEXTES.publication.sceau[cause].court]);
    assert.equal(boutonsDuPied(t).length, 1);
    assert.equal(boutonsDuPied(t)[0]!.disabled, true);
  });
}

test('un sceau valide laisse le pied prêt', () => {
  const t = analyse('valide');
  assert.equal(comme(pied(t).querySelector('.etat-de-publication')).textContent, 'Button.contract.json');
  assert.equal(boutonsDuPied(t)[0]!.disabled, false);
  assert.equal(boutonsDuPied(t)[0]!.textContent, 'Publier');
});

test('une déclaration illisible grise le pied et dit que le fichier n’est pas lisible', () => {
  const t = analyse('declaration-illisible');
  assert.deepEqual(textes(pied(t).querySelectorAll('.pub-notes .pub-repli')), [TEXTES.publication.raisons.declarationIllisible]);
  assert.equal(TEXTES.publication.raisons.declarationIllisible, 'Ce fichier n’est pas lisible par cette version d’UCM Exporter. Ouvrez-le dans UCM Architect.');
  assert.equal(boutonsDuPied(t)[0]!.disabled, true);
});

test('dans un fichier libre ou sans déclaration, le pied ne montre ni cet état ni le renvoi', () => {
  const t = analyse(null);
  const texte = pied(t).textContent;
  assert.doesNotMatch(texte, /Architect|validé pour l’export|lisible par cette version/);
  assert.equal(boutonsDuPied(t)[0]!.disabled, false);
});

test('un jugement d’une opération plus ancienne est écarté, et une nouvelle analyse l’oublie', () => {
  const t = ouvrir();
  t.recevoir(cibleVide);
  lancer(t, cibleComposant, 2);
  t.recevoir(jugement('absent', 1));
  t.recevoir({ ...verdictAPublier, destination: 'local', operation: 2 });
  assert.equal(boutonsDuPied(t)[0]!.disabled, false);

  const u = analyse('absent');
  lancer(u, cibleComposant, 3);
  u.recevoir({ ...verdictAPublier, destination: 'local', operation: 3 });
  assert.equal(boutonsDuPied(u)[0]!.disabled, false, 'le jugement de l’analyse précédente ne survit pas');
});

test('un refus qui nomme un fichier s’affiche par une carte bloquante, le fichier en ligne Où', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  const refus = 'Deux composants écriraient le même contrat.';
  t.recevoir({ type: 'status', state: 'error', text: refus, operation: 1, refus: { objets: [{ sorte: 'fichier', chemin: 'components/Card/Card.contract.json' }] } });
  assert.equal(vue(t).querySelectorAll('.alerte').length, 0);
  const cartes = vue(t).querySelectorAll('.carte-constat');
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].classList.contains('ton-bloquant'), true);
  assert.equal(cartes[0].querySelector('.carte-constat-ou')?.textContent.includes('components/Card/Card.contract.json'), true);
  assert.equal(cartes[0].textContent.includes(refus), true);
});

test('la consigne des tokens avec son fichier s’affiche par une carte à vérifier', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  const consigne = 'Les tokens sont en attente de fusion.';
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: 'warning', texte: consigne, action: 'Publier le composant', operation: 1, refus: { objets: [{ sorte: 'fichier', chemin: 'tokens.json' }] } });
  const cartes = vue(t).querySelectorAll('.carte-constat');
  assert.equal(cartes.length, 1);
  assert.equal(cartes[0].classList.contains('ton-verifier'), true);
  assert.equal(cartes[0].querySelector('.carte-constat-ou')?.textContent.includes('tokens.json'), true);
  assert.equal(boutonsDuPied(t)[0].disabled, false);
});

test('un refus sans fichier est une carte sans ligne Où', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  t.recevoir({ type: 'status', state: 'error', text: 'La gestion des tokens est désactivée.', operation: 1, refus: { objets: [] } });
  const carte = comme(vue(t).querySelector('.carte-constat'));
  assert.equal(carte.querySelector('.carte-constat-ou'), null);
});

test('P48 3.1 le survol et le focus partagent une limite de regard par seconde', (contexte) => {
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = ouvrir();
  const regards = () => t.envois.filter(({ type }) => type === 'regard').length;
  t.survoler();
  t.focaliser();
  assert.equal(regards(), 1);
  contexte.mock.timers.tick(999);
  t.survoler();
  assert.equal(regards(), 1);
  contexte.mock.timers.tick(1);
  t.focaliser();
  assert.equal(regards(), 2);
});

test('P48 3.1 le refus provisoire du dessin garde le composant nommé', () => {
  const t = ouvrir();
  lancer(t, cibleJeu, 1);
  t.recevoir({ ...verdict, code: 'a-publier', genre: 'component', action: 'publier' });
  t.recevoir({ type: 'status', state: 'error', text: TEXTES.publication.composantModifie });
  assert.ok(comme(vue(t).querySelector('.alerte')).textContent.includes(TEXTES.publication.composantModifie));
  assert.ok(comme(vue(t).querySelector('.carte-composant h2')).textContent.includes('Card'));
});

test('un sujet annoncé hors de toute analyse s’affiche dans la carte, jamais en pastille', () => {
  const t = ouvrir();
  t.recevoir({ ...jeuEnAnalyse });
  const resultat = comme(vue(t).querySelector('.resultat-composant'));
  assert.equal(resultat.hidden, false);
  assert.equal(comme(resultat.querySelector('.carte-composant h2')).textContent, 'Card');
  assert.equal(vue(t).querySelector('.cible-nom'), null);
  assert.equal(vue(t).querySelector('.cible-detail'), null);
});

/** Ce que le sandbox envoie dès la sélection d'un autre composant, avant le début de son analyse. */
const annoncer = (sujet: ReturnType<typeof cible>) => ({ ...sujet, analyseAVenir: true as const });
const resume = (operation: number, chiffres: { variants: number; tokens: number; pieces: number }, controles: ControleDuComposant[] = []) => (
  { type: 'resume-composant' as const, filename: 'Card.contract.json', chemin: 'Card.contract.json', ...chiffres, controles, operation });
const chiffres = (t: InterfaceMontee) => comme(vue(t).querySelector('.carte-composant')).querySelectorAll('dd').map((e) => e.textContent);
const badge = cible([{ type: 'COMPONENT', name: 'Badge' }], '3:3');

test('P62 5.1 la sélection montre la carte et la jauge avant le début de l’analyse', () => {
  const t = ouvrir();
  t.recevoir(annoncer(jeuEnAnalyse));
  assert.equal(vue(t).querySelector('.carte-composant h2')?.textContent, 'Card');
  assert.ok(vue(t).querySelector('.resultat-composant .progression'));
  assert.ok(vue(t).textContent.includes(TEXTES.composant.analyse));
  assert.equal(boutonsDuPied(t).every((bouton) => bouton.disabled), true);
});

test('P62 5.1 l’analyse dépassée n’écrit ni ses chiffres, ni son verdict, ni son annulation sur la nouvelle carte', () => {
  const t = ouvrir();
  lancer(t, jeuEnAnalyse, 1);
  t.recevoir(annoncer(badge));
  t.recevoir(resume(1, { variants: 2, tokens: 7, pieces: 3 }) as never);
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt.', action: 'Publier le composant', operation: 1 });
  t.recevoir({ type: 'status', state: 'error', text: 'Export annulé. Rien n’a été écrit.', operation: 1 });
  assert.equal(vue(t).querySelector('.carte-composant h2')?.textContent, 'Badge');
  assert.deepEqual(chiffres(t), ['', '', '']);
  assert.ok(vue(t).querySelector('.resultat-composant .progression'));
  assert.equal(vue(t).textContent.includes('Export annulé'), false);
  lancer(t, badge, 2);
  t.recevoir(resume(2, { variants: 1, tokens: 4, pieces: 0 }) as never);
  assert.deepEqual(chiffres(t), ['1', '4', '0']);
});

test('P62 5.2 un composant déjà analysé montre ses derniers chiffres en gris jusqu’aux nouveaux', () => {
  const t = ouvrir();
  lancer(t, jeuEnAnalyse, 1);
  t.recevoir(resume(1, { variants: 2, tokens: 7, pieces: 3 }) as never);
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt.', action: 'Publier le composant', operation: 1 });
  assert.equal(vue(t).querySelectorAll('.provisoire').length, 0);
  t.recevoir(annoncer(badge));
  assert.deepEqual(chiffres(t), ['', '', ''], 'un autre composant ne reprend pas ces chiffres');
  t.recevoir(annoncer(jeuEnAnalyse));
  assert.deepEqual(chiffres(t), ['2', '7', '3']);
  assert.equal(vue(t).querySelectorAll('.provisoire').length, 2, 'les variants se lisent dès la sélection');
  lancer(t, jeuEnAnalyse, 2);
  t.recevoir(resume(2, { variants: 2, tokens: 8, pieces: 3 }) as never);
  assert.deepEqual(chiffres(t), ['2', '8', '3']);
  assert.equal(vue(t).querySelectorAll('.provisoire').length, 0);
});

test('P62 5.3 chaque contrôle garde sa bande pendant l’analyse, puis montre son jugement', () => {
  const t = ouvrir();
  lancer(t, jeuEnAnalyse, 1);
  const lus = { variants: 2, tokens: 7, pieces: 3 };
  t.recevoir(resume(1, lus, [{ cle: 'sceau', etat: 'en-cours' }, { cle: 'variables', etat: 'en-cours' }, { cle: 'tokens', etat: 'en-cours' }]) as never);
  assert.ok(vue(t).querySelector('.resultat-composant .progression'), 'la jauge reste');
  assert.equal(vue(t).querySelectorAll('.controles .chargeur').length, 3);
  t.recevoir(resume(1, lus, [{ cle: 'sceau', etat: 'tenu' }, { cle: 'variables', etat: 'en-cours' }, { cle: 'tokens', etat: 'en-cours' }]) as never);
  assert.equal(vue(t).querySelectorAll('.controles .tenue').length, 1);
  assert.equal(vue(t).querySelectorAll('.controles .chargeur').length, 2);
  t.recevoir({ type: 'status', state: 'error', text: 'Le dépôt ne répond pas.', operation: 1 });
  assert.equal(vue(t).querySelectorAll('.controles .chargeur').length, 0, 'un contrôle jamais jugé ne tourne pas sans fin');
  assert.equal(vue(t).querySelectorAll('.controles .tenue').length, 1);
});

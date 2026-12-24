/** Les écrans retenus de la maquette du composant, joués sur le routeur réel. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { cible, monter } from './aides/interfaceMontee';
import type { ControleDuComposant } from '../src/messages';
import { TEXTES } from '../src/ui/textes';

const sujet = cible([{ type: 'COMPONENT_SET', name: 'Button / Primary' }], '2:2');
const controles: ControleDuComposant[] = [
  { cle: 'sceau', etat: 'tenu' },
  { cle: 'variables', etat: 'tenu' },
  { cle: 'tokens', etat: 'tenu' },
];
function ouvrir(bandes = controles, local = false) {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'connection', state: local ? 'local' : 'connected', pastille: local ? 'Export local' : 'design-system connecté', geste: null });
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse…', composantId: '2:2', operation: 1 });
  t.recevoir(sujet);
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: local ? 'Button.contract.json' : 'src/components/Button/Button.contract.json', variants: 24, tokens: 12, pieces: 1, controles: bandes, operation: 1 });
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt.', action: 'Publier le composant', operation: 1 });
  return t;
}
const vue = (t: ReturnType<typeof ouvrir>) => t.vue('composant');
const publier = (t: ReturnType<typeof ouvrir>) => comme(t.app.querySelector('.pied-de-publication')).querySelectorAll('button').find((b) => b.classList.contains('btn-primary'))!;

test('7.1 le sceau bloquant donne son geste dans l’en-tête', () => {
  const t = ouvrir([{ cle: 'sceau', etat: 'bloquant', cause: 'perime-empreinte' }]);
  const alerte = comme(vue(t).querySelector('.ton-bloquant'));
  assert.ok(alerte.textContent.includes(TEXTES.publication.sceau['perime-empreinte'].complet));
});

test('7.1 un autre contrôle bloquant garde le geste générique', () => {
  const t = ouvrir([{ cle: 'variables', etat: 'bloquant' }]);
  const alerte = comme(vue(t).querySelector('.ton-bloquant'));
  assert.ok(alerte.textContent.includes('Un contrôle a échoué. Corrigez-le dans Figma, puis actualisez.'));
});

test('4.6 dépôt, carte et trois contrôles tenus', () => {
  const t = ouvrir();
  const carte = comme(vue(t).querySelector('.carte-composant'));
  for (const texte of ['Button / Primary', 'Component set', '24', '12', '1', 'src/components/Button/']) assert.ok(carte.textContent.includes(texte), texte);
  assert.equal(vue(t).querySelectorAll('.bande-element.tenue').length, 3);
  assert.ok(vue(t).querySelector('.ton-tenu'));
});
test('4.6 fichier libre local, carte sans contrôle', () => {
  const t = ouvrir([], true);
  assert.ok(vue(t).querySelector('.carte-composant'));
  assert.ok(vue(t).querySelector('.ton-tenu'));
  assert.equal(vue(t).querySelectorAll('.bande-element').length, 0);
});
test('4.6 variables absentes, bande ouverte et pied grisé', () => {
  const t = ouvrir([controles[0], { cle: 'variables', etat: 'bloquant', texte: 'Variables absentes.', chemins: ['color/surface/default', 'spacing/200'] }, controles[2]]);
  assert.ok(vue(t).querySelector('.ton-bloquant'));
  assert.equal(comme(vue(t).querySelector('.bande-element[aria-expanded]')).getAttribute('aria-expanded'), 'true');
  assert.ok(comme(vue(t).querySelector('.ouvert')).textContent.includes('spacing/200'));
  assert.equal(vue(t).querySelectorAll('.ouvert code').length, 2);
  assert.equal(comme(vue(t).querySelector('.nombre')).textContent, '2');
  assert.equal(vue(t).querySelectorAll('.bande-element.tenue').length, 2);
  assert.equal(publier(t).disabled, true);
  assert.ok(comme(t.app.querySelector('.etat-de-publication')).textContent.includes('contrôle'));
  comme(vue(t).querySelector('.bande-element[aria-expanded]')).clic();
  assert.equal(comme(vue(t).querySelector('.bande-element[aria-expanded]')).getAttribute('aria-expanded'), 'false');
  assert.equal(comme(vue(t).querySelector('.ouvert')).hidden, true);
});
test('4.6 tokens non fusionnés, constat tenu et consigne ouverte', () => {
  const t = ouvrir([controles[0], controles[1], { cle: 'tokens', etat: 'verifier', texte: 'Demandez à un développeur de fusionner les tokens.' }]);
  assert.ok(vue(t).querySelector('.ton-tenu'));
  assert.ok(comme(vue(t).querySelector('.ouvert')).textContent.includes('fusionner'));
  assert.equal(publier(t).disabled, false);
});
test('4.6 publication réussie dans le corps', () => {
  const t = ouvrir(); publier(t).clic();
  t.recevoir({ type: 'demande', url: 'https://gitlab.com/o/r/-/merge_requests/1', libelle: 'Ouvrir la merge request', operation: 2 });
  t.recevoir({ type: 'status', state: 'success', text: 'Merge request ouverte.', operation: 2 });
  assert.ok(vue(t).textContent.includes('Ouvrir la merge request'));
  assert.equal(vue(t).querySelectorAll('.bande-element').length, 0);
  assert.equal(comme(t.app.querySelector('.etat-de-publication')).textContent, 'Publié');
  vue(t).querySelectorAll('button').find((b) => b.textContent === 'Ouvrir la merge request')!.clic();
  assert.deepEqual(t.envois.at(-1), { type: 'open-external', url: 'https://gitlab.com/o/r/-/merge_requests/1' });
});
// Régression : le sandbox annonce la publication par un `status loading`, dont la jauge restait après le succès.
test('4.6 la jauge de la publication disparaît au succès et quand le contrat est identique', () => {
  for (const fin of [
    [{ type: 'demande', url: 'https://github.com/o/r/pull/9', libelle: 'Ouvrir la pull request', operation: 2 }, { type: 'status', state: 'success', text: 'Pull request créée.', operation: 2 }],
    [{ type: 'verdict', code: 'identique', etat: '', texte: 'Déjà publié sur main.', action: null, operation: 2 }, { type: 'status', state: 'success', text: 'Aucun changement.', operation: 2 }],
  ]) {
    const t = ouvrir(); publier(t).clic();
    t.recevoir({ type: 'status', state: 'loading', text: 'Publication sur GitHub…', operation: 2 });
    t.recevoir({ type: 'phase', texte: 'Lecture du dépôt', operation: 2 });
    for (const message of fin) t.recevoir(message);
    const carte = comme(vue(t).querySelector('.resultat-composant'));
    assert.equal(carte.querySelector('.jauge'), null);
    assert.ok(!carte.textContent.includes('Publication sur GitHub…'));
  }
});
test('4.6 échec, cause et geste, réponse repliée et secours', () => {
  const t = ouvrir(); publier(t).clic();
  t.recevoir({ type: 'echec-publication', cause: 'Le jeton est refusé.', geste: 'Corrigez ses droits dans GitHub.', reponse: '403 : accès refusé', forge: 'GitHub', operation: 2 });
  t.recevoir({ type: 'download', filename: 'Button.contract.json', content: '{}', operation: 2 });
  t.recevoir({ type: 'status', state: 'error', text: 'Échec.', operation: 2 });
  for (const texte of ['Le jeton est refusé.', 'Corrigez ses droits', 'Ouvrir la configuration', 'Télécharger de nouveau']) assert.ok(vue(t).textContent.includes(texte), texte);
  assert.ok(vue(t).querySelector('.ton-info'));
  assert.equal(comme(vue(t).querySelector('details')).hasAttribute('open'), false);
});
test('4.6 publication en cours, jauge et étapes reçues', () => {
  const t = ouvrir(); publier(t).clic();
  for (const texte of ['Lecture du dépôt', 'Écriture du contrat']) t.recevoir({ type: 'phase', texte, operation: 2 });
  assert.ok(vue(t).querySelector('.jauge'));
  assert.equal(vue(t).querySelectorAll('.etapes li').length, 2);
  assert.ok(comme(vue(t).querySelector('.etapes .faite')).textContent.includes('Lecture'));
});
test('4.6 rien de nouveau dans le corps', () => {
  const t = ouvrir();
  t.recevoir({ type: 'verdict', code: 'identique', etat: '', texte: 'Déjà publié sur main.', action: null, operation: 1 });
  assert.ok(comme(vue(t).querySelector('.ton-info')).textContent.includes('Déjà publié'));
});
test('4.6 nom du fichier rendu par l’analyse dans la carte et le pied', () => {
  const t = ouvrir([], true);
  assert.ok(comme(vue(t).querySelector('.cc-chemin')).textContent.includes('Button.contract.json'));
  assert.equal(comme(t.app.querySelector('.etat-de-publication')).textContent, 'Button.contract.json');
});

test('4.6 un contrat devenu identique pendant la publication garde son information', () => {
  const t = ouvrir(); publier(t).clic();
  t.recevoir({ type: 'verdict', code: 'identique', etat: '', texte: 'Déjà publié sur main.', action: null, operation: 2 });
  t.recevoir({ type: 'status', state: 'success', text: 'Aucun changement.', operation: 2 });
  assert.ok(comme(vue(t).querySelector('.ton-info')).textContent.includes('Déjà publié'));
  assert.notEqual(comme(t.app.querySelector('.etat-de-publication')).textContent, 'Publié');
});

test('4.6 le résumé d’une ancienne opération ne remplace pas le nouveau sujet', () => {
  const t = ouvrir();
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse…', composantId: '3:3', operation: 3 });
  t.recevoir(cible([{ type: 'COMPONENT', name: 'Badge' }], '3:3'));
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 24, tokens: 12, pieces: 1, controles, operation: 1 });
  const carte = comme(vue(t).querySelector('.carte-composant'));
  assert.equal(carte.querySelector('h2')?.textContent, 'Badge');
  assert.deepEqual(carte.querySelectorAll('dd').map((e) => e.textContent), ['', '', '']);
  assert.equal(carte.querySelector('.cc-chemin'), null);
});

test('4.6 relecture, le constat tenu nomme le dépôt configuré sur une seconde ligne', () => {
  const t = ouvrir();
  for (const depot of ['design-system-v3', 'atelier-ui']) {
    t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'src/components/Button/Button.contract.json', depot, variants: 24, tokens: 12, pieces: 1, controles, operation: 1 });
    const alerte = comme(vue(t).querySelector('.ton-tenu'));
    assert.ok(alerte.querySelectorAll('p').some((p) => p.textContent === `Le contrat sera publié dans ${depot} en demande de fusion.`));
  }
});

test('4.6 relecture, la consigne des tokens sépare le titre et le geste', () => {
  const t = ouvrir();
  const titre = 'Les tokens ne sont pas encore fusionnés dans le dépôt.';
  const texte = 'Demandez à un développeur de fusionner leur demande avant celle du composant.';
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'src/components/Button/Button.contract.json', variants: 24, tokens: 12, pieces: 1, controles: [{ cle: 'tokens', etat: 'verifier', titre, texte }], operation: 1 });
  const alerte = comme(vue(t).querySelector('.ouvert .alerte'));
  assert.equal(comme(alerte.querySelector('.alerte-titre')).textContent, titre);
  assert.ok(alerte.querySelectorAll('p').some((p) => p.textContent === texte && !p.classList.contains('alerte-titre') && !p.classList.contains('alerte-meta')));
});

test.todo('4.6 relecture, la publication montre aussi son étape à venir (Q4.6-PHASES, suite non déclarée)', () => {
  const t = ouvrir(); publier(t).clic();
  t.recevoir({ type: 'phase', texte: 'Lecture du dépôt', operation: 2 });
  t.recevoir({ type: 'phase', texte: 'Écriture du contrat', operation: 2 });
  const future = vue(t).querySelectorAll('.etapes li').find((li) => li.textContent === 'Ouverture de la demande de fusion');
  assert.ok(future);
  assert.equal(future.classList.contains('faite'), false);
  assert.equal(future.classList.contains('en-cours'), false);
  assert.ok(future.querySelector('.rond'));
});

test('4.6 relecture, le geste après échec est un paragraphe normal', () => {
  const t = ouvrir(); publier(t).clic();
  const geste = 'Dans GitHub, donnez-lui l’écriture sur Contents et sur Pull requests.';
  t.recevoir({ type: 'echec-publication', cause: 'Le jeton est refusé.', geste, reponse: '403 : accès refusé', forge: 'GitHub', operation: 2 });
  const alerte = comme(vue(t).querySelector('.ton-bloquant'));
  const paragraphe = alerte.querySelectorAll('p').find((p) => p.textContent === geste);
  assert.ok(paragraphe);
  assert.equal(paragraphe.classList.contains('alerte-meta'), false);
  assert.equal(paragraphe.classList.contains('alerte-titre'), false);
});

/**
 * L'interface monte une vue par mode : la barre pilote la vue visible, Actualiser suit l'analyse du mode, la bascule
 * envoie `mode` au sandbox. Le bundle réel (`src/ui/index.ts`) tourne sur le DOM de test du socle, avec ses vraies vues.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, textes } from '../../plugin-socle/tests/aides/domDeTest';
import { TEXTES } from '../src/ui/textes';
import { cibleComposant, cibleVide, monter, verdict } from './aides/interfaceMontee';

test('la barre montre le mode reçu et la vue qui lui correspond', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  assert.equal(t.vue('tokens').hidden, false);
  assert.equal(t.vue('composant').hidden, true);
  assert.equal(t.bouton('Tokens')?.getAttribute('aria-pressed'), 'true');
  t.recevoir({ type: 'mode', mode: 'composant' });
  assert.equal(t.vue('tokens').hidden, true);
  assert.equal(t.vue('composant').hidden, false);
  assert.equal(t.bouton('Composant')?.getAttribute('aria-pressed'), 'true');
});

test('un clic sur la bascule envoie mode au sandbox et montre l’autre vue', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  const avant = t.envois.length;
  t.bouton('Composant')!.clic();
  assert.deepEqual(t.envois.slice(avant), [{ type: 'mode', mode: 'composant' }]);
  assert.equal(t.vue('composant').hidden, false);
  assert.equal(t.vue('tokens').hidden, true);
  t.bouton('Tokens')!.clic();
  assert.deepEqual(t.envois.slice(avant).at(-1), { type: 'mode', mode: 'tokens' });
  assert.equal(t.vue('tokens').hidden, false);
});

test('sans gestion des tokens, la bascule est absente et la vue Tokens reste masquée', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(false));
  assert.equal(comme(t.barre().querySelector('.bascule')).hidden, true);
  assert.equal(t.vue('tokens').hidden, true);
  assert.equal(t.vue('composant').hidden, false);
  // Un `mode` tokens arrivé avant les réglages ne montre pas une vue désactivée.
  t.recevoir({ type: 'mode', mode: 'tokens' });
  assert.equal(t.vue('tokens').hidden, true);
  t.recevoir(t.reglages(true));
  assert.equal(comme(t.barre().querySelector('.bascule')).hidden, false);
});

test('la carte Composant ne rend aucun bouton Analyser le composant', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  assert.equal(t.vue('composant').querySelector('.btn-primary'), null);
  assert.equal(textes(t.vue('composant').querySelectorAll('button')).includes('Analyser le composant'), false);
});

test('Actualiser est absent avant toute analyse et pendant une analyse, présent après', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleVide);
  const actualiser = () => t.bouton(TEXTES.enTete.actualiser)!;
  assert.equal(actualiser().hidden, true, 'avant toute analyse');
  t.recevoir(cibleComposant);
  assert.equal(actualiser().hidden, true, 'composant sélectionné, jamais analysé');
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: '1:1', operation: 1 });
  assert.equal(t.envois.some((message) => message.type === 'analyser-composant'), false);
  assert.equal(actualiser().hidden, true, 'pendant l’analyse');
  t.recevoir({ ...verdict, operation: 1 });
  assert.equal(actualiser().hidden, false, 'après l’analyse');
  const avant = t.envois.length;
  actualiser().clic();
  assert.equal(t.envois[avant]?.type, 'analyser-composant');
  assert.equal(t.envois[avant]?.composantId, '1:1');
  assert.equal(actualiser().hidden, true, 'pendant la nouvelle analyse');
});

test('Actualiser relance l’analyse du mode courant, pas de l’autre', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'tokens', resume: '3 collections', presents: true });
  comme(t.vue('tokens').querySelector('.carte-tokens .btn-secondary')).clic();
  assert.equal(t.envois.at(-1)?.type, 'analyser-tokens');
  t.recevoir({ ...verdict, operation: 1 });
  const actualiser = t.bouton(TEXTES.enTete.actualiser)!;
  assert.equal(actualiser.hidden, false);
  t.bouton('Composant')!.clic();
  assert.equal(actualiser.hidden, true, 'le mode Composant n’a pas d’analyse');
  t.bouton('Tokens')!.clic();
  actualiser.clic();
  assert.equal(t.envois.at(-1)?.type, 'analyser-tokens');
});

test('la vue Tokens rend la carte des tokens actuelle', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'tokens', resume: '3 collections, 128 variables', presents: true });
  const vue = t.vue('tokens');
  assert.ok(vue.querySelector('.carte-tokens'));
  assert.equal(vue.querySelector('.vue-composant'), null);
  assert.ok(textes(vue.querySelectorAll('.tokens-resume')).includes('3 collections, 128 variables'));
  assert.equal(comme(vue.querySelector('.carte-tokens .btn-secondary')).hidden, false);
  assert.ok(t.vue('composant').classList.contains('vue-composant'));
});

test('aucune pastille de connexion n’est rendue, même après un message connection', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'Connecté', geste: null });
  assert.equal(t.app.querySelector('.connection-status'), null);
  assert.ok(!textes(t.app.descendants()).some((texte) => texte === 'Connecté'));
});

const pied = (t: ReturnType<typeof monter>) => comme(t.app.querySelector('.pied-publication'));
const boutonsDuPied = (t: ReturnType<typeof monter>) => pied(t).querySelectorAll('.btn').filter((bouton) => !bouton.hidden);

test('sans dépôt, la vue Tokens ne répète pas sous les cartes la phrase que le pied porte', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'tokens', resume: '3 collections, 128 variables', presents: true });
  comme(t.vue('tokens').querySelector('.carte-tokens .btn-secondary')).clic();
  const phrase = 'Aucun dépôt enregistré. Les tokens seront téléchargés sur votre poste.';
  t.recevoir({ type: 'verdict', code: 'sans-depot', etat: '', texte: phrase, action: 'Télécharger les tokens', operation: 1 });
  assert.ok(!textes(t.vue('tokens').descendants()).some((texte) => texte === phrase));
  assert.equal(boutonsDuPied(t)[0].textContent, 'Télécharger les tokens');
});

test('le pied suit l’analyse et la publication du mode Tokens, avec un seul bouton', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'design-system connecté', geste: null });
  assert.equal(pied(t).hidden, true, 'sans collection, aucun pied');
  t.recevoir({ type: 'tokens', resume: '3 collections, 128 variables', presents: true });
  assert.equal(pied(t).hidden, false);
  assert.equal(comme(pied(t).querySelector('.pub-quoi')).textContent, '3 collections, 128 variables');
  assert.equal(comme(pied(t).querySelector('.pub-depot')).textContent, 'design-system connecté');
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].disabled, true, 'avant toute analyse');

  comme(t.vue('tokens').querySelector('.carte-tokens .btn-secondary')).clic();
  t.recevoir({ type: 'verdict', code: 'a-publier', etat: '', texte: 'Prêt', action: 'Publier les tokens', operation: 1 });
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].textContent, 'Publier les tokens');
  assert.equal(boutonsDuPied(t)[0].disabled, false);
  assert.equal(t.vue('tokens').querySelectorAll('.btn-primary').length, 0, 'la carte ne porte plus de bouton de publication');

  boutonsDuPied(t)[0].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'publier', genre: 'tokens', operation: 2 });
  assert.equal(boutonsDuPied(t)[0].disabled, true);
  assert.equal(boutonsDuPied(t)[0].textContent, TEXTES.publication.enCours);

  t.recevoir({ type: 'demande', url: 'https://forge.exemple/demande/1', libelle: 'Ouvrir la demande', operation: 2 });
  t.recevoir({ type: 'status', state: 'success', text: 'Demande créée', operation: 2 });
  assert.ok(pied(t).querySelector('.resultat'));
  assert.equal(boutonsDuPied(t).length, 1);
  boutonsDuPied(t)[0].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'open-external', url: 'https://forge.exemple/demande/1' });
});

test('un verdict sans rien à publier grise le bouton du pied et le dit', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: '1:1', operation: 1 });
  t.recevoir({ ...verdict, operation: 1 });
  assert.equal(comme(pied(t).querySelector('.pub-quoi')).textContent, TEXTES.publication.raisons.rienAPublier);
  assert.equal(boutonsDuPied(t)[0].disabled, true);
});

test('en export local, la destination est le fichier, la raison du repli suit, et la ligne du haut a disparu', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 1, tokens: 0, pieces: 0, controles: [], operation: 0 });
  t.recevoir({ type: 'depot', resume: null, ligne: 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.', repli: 'aucun-actif' });
  assert.equal(comme(pied(t).querySelector('.pub-depot')).textContent, 'Button.contract.json');
  assert.equal(comme(pied(t).querySelector('.pub-repli')).textContent, 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.');
  assert.equal(t.vue('composant').querySelector('.depot-repli'), null);
  assert.equal(t.vue('tokens').querySelector('.depot-repli'), null);
  t.recevoir({ type: 'depot', resume: null, ligne: null, repli: 'debranche' });
  assert.equal(pied(t).querySelector('.pub-repli'), null);
});

test('le lien de la destination ouvre la configuration', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'design-system connecté', geste: null });
  assert.equal(comme(t.barre().querySelector('.page-title')).hidden, true);
  comme(pied(t).querySelector('.pub-depot')).clic();
  assert.equal(comme(t.barre().querySelector('.page-title')).hidden, false, 'la page de configuration est ouverte');
  assert.equal(pied(t).hidden, true, 'le pied ne suit pas dans la configuration');
});

test('la carte des tokens rend un refus nommant un fichier par la carte commune, sans note de texte', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'tokens', resume: '3 collections', presents: true });
  comme(t.vue('tokens').querySelector('.carte-tokens .btn-secondary')).clic();
  t.recevoir({ type: 'status', state: 'error', text: 'La gestion des tokens est désactivée.', operation: 1, refus: { objets: [{ sorte: 'fichier', chemin: 'ucm.config.json' }] } });
  const carte = comme(t.vue('tokens').querySelector('.carte-constat'));
  assert.equal(carte.classList.contains('ton-bloquant'), true);
  assert.equal(carte.querySelector('.carte-constat-ou')?.textContent.includes('ucm.config.json'), true);
  assert.equal(comme(t.vue('tokens').querySelector('.note-texte') ?? t.vue('tokens').querySelector('.note')).hidden, true);
});

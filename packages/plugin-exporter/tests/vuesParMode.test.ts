/**
 * L'interface monte une vue par mode : la barre pilote la vue visible, Actualiser suit l'analyse du mode, la bascule
 * envoie `mode` au sandbox. Le bundle réel (`src/ui/index.ts`) tourne sur le DOM de test du socle, avec ses vraies vues.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme, textes } from '../../plugin-socle/tests/aides/domDeTest';
import { TEXTES } from '../src/ui/textes';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { cibleComposant, cibleVide, monter, verdict } from './aides/interfaceMontee';
import type { InterfaceMontee } from './aides/interfaceMontee';

/** Trois collections, 128 variables : ce que le fichier inventé de ces tests porte. */
const releve: ReleveDesCollections = {
  collections: [['primitives', 40], ['brands', 48], ['theme', 40]].map(([nom, nombreDeVariables]) => ({
    id: String(nom), key: String(nom), nom: String(nom), prefixe: String(nom), nombreDeVariables: Number(nombreDeVariables),
    modes: [{ modeId: 'base', name: 'Light' }], modeParDefaut: 'base', extensions: [], dossiers: [],
  })), libraries: [], constats: [],
};
/** Ce que le sandbox envoie à l'ouverture du mode Tokens : les collections, le choix, puis le contenu que le choix produit. */
function ouvrirLesTokens(t: InterfaceMontee, contenu: Record<string, unknown> = {}) {
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat: rapprocherLeChoix(releve, null), source: 'defaut', nonLu: false });
  t.recevoir({ type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [], ...contenu });
}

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

test('Actualiser relit le mode Tokens sans l’analyser, et reste absent du mode Composant tant qu’il n’a rien analysé', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  ouvrirLesTokens(t);
  const actualiser = t.bouton(TEXTES.enTete.actualiser)!;
  assert.equal(actualiser.hidden, false);
  actualiser.clic();
  assert.equal(t.envois.at(-1)?.type, 'actualiser');
  assert.equal(t.envois.some((message) => message.type === 'analyser-tokens'), false);
  t.bouton('Composant')!.clic();
  assert.equal(actualiser.hidden, true, 'le mode Composant n’a pas d’analyse');
  t.bouton('Tokens')!.clic();
  assert.equal(actualiser.hidden, false);
});

test('la vue Tokens rend la carte des tokens actuelle, sans bouton d’analyse', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  ouvrirLesTokens(t);
  const vue = t.vue('tokens');
  assert.ok(vue.querySelector('.vue-tokens'));
  assert.equal(vue.querySelector('.vue-composant'), null);
  assert.equal(vue.querySelector('.btn-secondary'), null);
  assert.equal(textes(vue.querySelectorAll('button')).includes('Analyser les tokens du fichier'), false);
  assert.equal(vue.querySelectorAll('.carte').length, 3);
  assert.ok(t.vue('composant').classList.contains('vue-composant'));
});

test('aucune pastille de connexion n’est rendue, même après un message connection', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'Connecté', geste: null });
  assert.equal(t.app.querySelector('.connection-status'), null);
  assert.ok(!textes(t.app.descendants()).some((texte) => texte === 'Connecté'));
});

const pied = (t: ReturnType<typeof monter>) => comme(t.app.querySelector('.pied-de-publication'));
const boutonsDuPied = (t: ReturnType<typeof monter>) => pied(t).querySelectorAll('.pied-de-publication-ligne')[1].querySelectorAll('.btn').filter((bouton) => !bouton.hidden);
const etatDuPied = (t: ReturnType<typeof monter>) => comme(pied(t).querySelector('.etat-de-publication'));
const notesDuPied = (t: ReturnType<typeof monter>) => textes(pied(t).querySelectorAll('.pub-notes .pub-repli'));

/** Les réglages d'un poste qui a un dépôt actif : un nom de projet inventé. */
const reglagesAvecDepot = (tokens = true) => ({
  type: 'settings',
  settings: {
    depots: [{ id: 'github:atelier/systeme-de-test', forge: 'github', projet: 'atelier/systeme-de-test', nom: 'systeme-de-test', repoUrl: 'https://github.com/atelier/systeme-de-test', baseBranch: 'principale', jeton: true }],
    actif: 'github:atelier/systeme-de-test',
    destination: '["github","atelier/systeme-de-test","principale",true]',
    tokens,
    exportLocal: false,
  },
});

test('sans dépôt, la vue Tokens ne répète pas sous les cartes la phrase que le pied porte', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'depot', resume: null, ligne: 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.', repli: 'aucun-actif' });
  ouvrirLesTokens(t, { depot: 'local', verdict: null });
  const phrase = 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.';
  assert.ok(!textes(t.vue('tokens').descendants()).some((texte) => texte === phrase));
  assert.deepEqual(notesDuPied(t), [phrase]);
});

test('le pied suit le contenu construit et la publication du mode Tokens, avec un seul bouton', () => {
  const t = monter('tokens');
  t.recevoir(reglagesAvecDepot());
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'systeme-de-test connecté', geste: null });
  assert.equal(pied(t).hidden, true, 'sans collection, aucun pied');
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat: rapprocherLeChoix(releve, null), source: 'defaut', nonLu: false });
  assert.equal(pied(t).hidden, false);
  assert.equal(etatDuPied(t).textContent, '128 variables · 3 collections');
  assert.equal(comme(pied(t).querySelector('.nom-de-destination')).textContent, 'systeme-de-test');
  assert.equal(comme(pied(t).querySelector('.branche-de-destination')).textContent, 'principale');
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].disabled, true, 'avant le contenu construit');

  t.recevoir({ type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] });
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].textContent, TEXTES.publication.publier);
  assert.equal(boutonsDuPied(t)[0].disabled, false);
  assert.equal(t.vue('tokens').querySelectorAll('.btn-primary').length, 0, 'la carte ne porte plus de bouton de publication');

  boutonsDuPied(t)[0].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'publier', genre: 'tokens', operation: 1, empreinte: 'aaaabbbb' });
  assert.equal(boutonsDuPied(t)[0].disabled, true);
  assert.equal(etatDuPied(t).textContent, TEXTES.composant.publicationEnCours);
  assert.equal(comme(pied(t).querySelector('.selecteur-de-destination')).disabled, true, 'la destination est grisée pendant l’envoi');

  t.recevoir({ type: 'demande', url: 'https://forge.exemple/demande/1', libelle: 'Ouvrir la demande', operation: 1 });
  t.recevoir({ type: 'status', state: 'success', text: 'Demande créée', operation: 1 });
  assert.equal(etatDuPied(t).dataset.ton, 'tenu', 'publié : l’état tenu, sans bouton Publier');
  assert.equal(boutonsDuPied(t).length, 1);
  assert.equal(boutonsDuPied(t)[0].textContent, TEXTES.publication.ouvrir);
  boutonsDuPied(t)[0].clic();
  assert.deepEqual(t.envois.at(-1), { type: 'open-external', url: 'https://forge.exemple/demande/1' });
});

test('un verdict sans rien à publier grise le bouton du pied et le dit sous la destination', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: '1:1', operation: 1 });
  t.recevoir({ ...verdict, operation: 1 });
  assert.deepEqual(notesDuPied(t), [TEXTES.publication.raisons.rienAPublier]);
  assert.equal(boutonsDuPied(t)[0].disabled, true);
});

test('sans dépôt actif, la destination est le poste, la raison du repli suit, et la ligne du haut a disparu', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'resume-composant', filename: 'Button.contract.json', chemin: 'Button.contract.json', variants: 1, tokens: 0, pieces: 0, controles: [], operation: 0 });
  t.recevoir({ type: 'depot', resume: null, ligne: 'Aucun dépôt actif. L’export sera téléchargé sur votre poste.', repli: 'aucun-actif' });
  assert.equal(comme(pied(t).querySelector('.nom-de-destination')).textContent, TEXTES.destination.surCePoste);
  assert.equal(etatDuPied(t).textContent, 'Button.contract.json');
  assert.deepEqual(notesDuPied(t), ['Aucun dépôt actif. L’export sera téléchargé sur votre poste.']);
  assert.equal(t.vue('composant').querySelector('.depot-repli'), null);
  assert.equal(t.vue('tokens').querySelector('.depot-repli'), null);
  t.recevoir({ type: 'depot', resume: null, ligne: null, repli: 'debranche' });
  assert.deepEqual(notesDuPied(t), []);
});

test('la destination ouvre le tiroir, les Réglages remplacent la zone de travail et se ferment par leur bouton à icône', () => {
  const t = monter('composant');
  t.recevoir(reglagesAvecDepot());
  t.recevoir(cibleComposant);
  t.recevoir({ type: 'connection', state: 'connected', pastille: 'systeme-de-test connecté', geste: null });
  const selecteur = comme(pied(t).querySelector('.selecteur-de-destination'));
  selecteur.clic();
  assert.equal(comme(pied(t).querySelector('.tiroir-de-destination')).hidden, false);
  selecteur.clic();
  assert.equal(comme(t.app.querySelector('.reglages')).hidden, true);
  const engrenage = comme(t.barre().querySelector('[aria-label="Réglages"]'));
  engrenage.clic();
  assert.equal(comme(t.app.querySelector('.reglages')).hidden, false, 'la page des Réglages est ouverte');
  assert.equal(comme(t.app.querySelector('.travail')).hidden, true);
  assert.equal(t.barre().querySelector('.page-title'), null, 'la barre n’a plus de titre de page');
  assert.equal(pied(t).hidden, false, 'le pied reste visible derrière les Réglages');
  assert.equal(comme(pied(t).querySelector('.selecteur-de-destination')).disabled, true, 'et se grise');
  assert.equal(boutonsDuPied(t).every((bouton) => bouton.disabled), true);
  comme(t.app.querySelector('.reglages .header-topline .icon-button')).clic();
  assert.equal(comme(t.app.querySelector('.reglages')).hidden, true);
  assert.equal(comme(t.app.querySelector('.travail')).hidden, false);
  assert.equal(comme(pied(t).querySelector('.selecteur-de-destination')).disabled, false);
});

test('la carte des tokens rend un refus nommant un fichier par la carte commune, sans note de texte', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  ouvrirLesTokens(t);
  boutonsDuPied(t)[0].clic();
  t.recevoir({ type: 'status', state: 'error', text: 'La gestion des tokens est désactivée.', operation: 1, refus: { objets: [{ sorte: 'fichier', chemin: 'ucm.config.json' }] } });
  const carte = comme(t.vue('tokens').querySelector('.carte-constat'));
  assert.equal(carte.classList.contains('ton-bloquant'), true);
  assert.equal(carte.querySelector('.carte-constat-ou')?.textContent.includes('ucm.config.json'), true);
  assert.equal(comme(t.vue('tokens').querySelector('.note-texte') ?? t.vue('tokens').querySelector('.note')).hidden, true);
});

const ECHEC_GENERIQUE = 'La demande n’a pas abouti. Réessayez ; si l’erreur persiste, relancez le plugin.';

test('un échec de lecture du mode Tokens s’écrit dans la vue Tokens, qui propose Actualiser', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'mode', mode: 'tokens' });
  const actualiser = () => t.bouton(TEXTES.enTete.actualiser)!;
  assert.equal(actualiser().hidden, true, 'pendant la lecture');
  t.recevoir({ type: 'status', state: 'error', text: ECHEC_GENERIQUE });
  assert.equal(t.vue('tokens').hidden, false);
  assert.ok(t.vue('tokens').textContent.includes(ECHEC_GENERIQUE), 'le message d’échec est dans la vue Tokens');
  const sujet = () => comme(t.vue('tokens').querySelector('.carte-sujet'));
  assert.equal(sujet().hidden, true, 'la lecture ne se dit plus en cours');
  assert.equal(actualiser().hidden, false, 'Actualiser relit');
  actualiser().clic();
  assert.equal(t.envois.at(-1)?.type, 'actualiser');
  assert.equal(t.vue('tokens').textContent.includes(ECHEC_GENERIQUE), false, 'l’échec s’efface à la relecture');
  assert.equal(sujet().hidden, false);
  assert.ok(sujet().textContent.includes(TEXTES.tokens.lectureDuFichier));
});

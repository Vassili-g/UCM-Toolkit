/**
 * L'écran de chargement de l'ouverture (P50) : le logo animé tient la fenêtre jusqu'à la première vue prête, puis cède.
 *
 * Le bundle réel (`src/ui/index.ts`) tourne sur le DOM de test. Chaque chemin qui lève l'écran a son test, et chaque échec de
 * lecture aussi : l'écran ne doit jamais rester sans fin. L'écran lui-même et sa feuille ont leur test dans le socle.
 */
import assert from 'node:assert/strict';
import test, { mock } from 'node:test';

import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { monter, cibleComposant, cibleVide } from './aides/interfaceMontee';
import type { InterfaceMontee, Message } from './aides/interfaceMontee';
import { DELAI_D_APPARITION_MS, DUREE_DU_FONDU_MS } from '../../plugin-socle/src/ui/EcranDeChargement';

const releve: ReleveDesCollections = {
  collections: [{
    id: 'primitives', key: 'primitives', nom: 'primitives', prefixe: 'primitives', nombreDeVariables: 40,
    modes: [{ modeId: 'base', name: 'Light' }], modeParDefaut: 'base', extensions: [], dossiers: [],
  }], libraries: [], constats: [],
};

/** Ce que le circuit rend après `lecture-tokens` : le dernier message, `vue-du-choix`, lève l'écran. */
const AVANT_LA_VUE: Message[] = [
  { type: 'collections', releve },
  { type: 'choix', etat: rapprocherLeChoix(releve, null), source: 'defaut', nonLu: false },
];
const VUE: Message = { type: 'vue-du-choix', vue: { libraries: [], conflits: [], blocages: [] } };
const CONTENU: Message = { type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] };

const ecran = (t: InterfaceMontee) => t.app.querySelector('.ecran-chargement');
/** Vrai tant que la fenêtre garde ses vues cachées derrière l'écran. */
const enChargement = (t: InterfaceMontee) => t.app.hasAttribute('data-chargement');
const vuesVisibles = (t: InterfaceMontee) => enChargement(t) ? [] : ['tokens', 'composant'].filter((mode) => t.app.querySelector(`[data-vue="${mode}"]`) !== null && !t.vue(mode).hidden);
const sujetDesTokens = (t: InterfaceMontee) => comme(t.vue('tokens').querySelector('.carte-sujet'));

function assertLeveeSansTrace(t: InterfaceMontee, contexte: string): void {
  assert.equal(enChargement(t), false, `${contexte} : les vues sont montrées`);
  assert.equal(ecran(t), null, `${contexte} : l'écran est sorti du DOM`);
}

test('l’écran est dans le DOM dès l’ouverture, et aucune vue n’est visible avant mode et settings', () => {
  const t = monter('tokens');
  assert.ok(ecran(t), 'l’écran de chargement est monté avec le logo');
  assert.match(String(comme(ecran(t)!.querySelector('.ecran-chargement-logo')).innerHTML), /<svg[^>]*viewBox="0 0 100 100"/, 'le logo de la marque, tel quel');
  assert.equal(enChargement(t), true);
  assert.deepEqual(vuesVisibles(t), []);
  t.recevoir({ type: 'schema-version', version: '15.0' });
  assert.ok(ecran(t));
  assert.deepEqual(vuesVisibles(t), []);
});

test('mode Tokens : l’écran reste jusqu’à la première vue-du-choix, puis cède à la vue Tokens seule, sans attendre le contenu', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  for (const message of AVANT_LA_VUE) {
    t.recevoir(message);
    assert.ok(ecran(t), `après ${message.type}`);
    assert.deepEqual(vuesVisibles(t), [], `après ${message.type}`);
  }
  t.recevoir(VUE);
  assertLeveeSansTrace(t, 'après vue-du-choix');
  assert.deepEqual(vuesVisibles(t), ['tokens']);
  assert.deepEqual(t.envois.filter(({ type }) => type === 'premiere-vue').length, 1, 'la trace du démarrage reçoit son dernier temps');
  const cases = () => t.vue('tokens').querySelectorAll('.case');
  assert.ok(cases().length > 0);
  assert.ok(cases().every((element) => comme(element).disabled), 'les cases sont grisées tant que le contenu manque');
  assert.ok(t.app.querySelector('.pied-de-publication .etat-de-publication .chargeur'), 'le pied tourne');
  t.recevoir(CONTENU);
  assert.ok(cases().some((element) => !comme(element).disabled), 'le contenu construit rend les cases');
  assert.equal(t.app.hasAttribute('data-apparait'), true, 'barre, vue et pied paraissent par le fondu existant');
});

test('mode Tokens : une vue reçue avant les réglages lève l’écran dès que la fenêtre est montée', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('tokens');
  for (const message of [...AVANT_LA_VUE, VUE]) t.recevoir(message);
  assert.ok(ecran(t), 'sans réglages, la fenêtre n’est pas montée');
  t.recevoir(t.reglages(true));
  assertLeveeSansTrace(t, 'après settings');
  assert.deepEqual(vuesVisibles(t), ['tokens']);
});

test('l’écran montre l’étape de la lecture et son compte, et la jauge avance', () => {
  const t = monter('tokens');
  const texte = () => t.app.querySelector('.ecran-chargement-texte')?.textContent;
  const jauge = () => t.app.querySelector('.ecran-chargement [role="progressbar"]')?.getAttribute('aria-valuenow');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'avancement-de-la-lecture', phase: 'variables', fait: 0, total: 0 });
  assert.equal(texte(), 'Lecture des variables du fichier…');
  assert.equal(jauge(), null, 'sans total, la jauge va et vient');
  t.recevoir({ type: 'avancement-de-la-lecture', phase: 'variables', fait: 1240, total: 3100 });
  assert.equal(texte(), 'Lecture des variables du fichier, 1\u00a0240 sur 3\u00a0100');
  assert.equal(jauge(), '0.4');
  assert.equal(t.vue('tokens').querySelector('.tokens-resume')?.textContent, texte(), 'la carte en attente dit la même étape');
  t.recevoir({ type: 'avancement-de-la-lecture', phase: 'libraries', fait: 12, total: 80 });
  assert.equal(texte(), 'Lecture des variables des libraries, 12 sur 80');
  t.recevoir({ type: 'avancement-de-la-lecture', phase: 'collections', fait: 0, total: 0 });
  assert.equal(texte(), 'Préparation des collections…');
});

test('l’écran déjà apparu cède par un fondu de 150 ms, puis sort du DOM', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  try {
    const t = monter('tokens');
    t.recevoir(t.reglages(true));
    for (const message of AVANT_LA_VUE) t.recevoir(message);
    mock.timers.tick(DELAI_D_APPARITION_MS + DUREE_DU_FONDU_MS);
    t.recevoir(VUE);
    assert.equal(enChargement(t), false, 'les vues sont montrées dès le message');
    assert.equal(comme(ecran(t)).hasAttribute('data-fini'), true, 'l’écran fond, il ne disparaît pas d’un coup');
    mock.timers.tick(DUREE_DU_FONDU_MS);
    assert.equal(ecran(t), null);
  } finally {
    mock.timers.reset();
  }
});

test('une ouverture plus rapide que le délai de 120 ms ne montre pas l’écran : il sort sans fondu', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  try {
    const t = monter('tokens');
    t.recevoir(t.reglages(true));
    for (const message of AVANT_LA_VUE) t.recevoir(message);
    mock.timers.tick(DELAI_D_APPARITION_MS - 1);
    t.recevoir(VUE);
    assert.equal(ecran(t), null, 'retiré tout de suite : un fondu de sortie le ferait paraître');
  } finally {
    mock.timers.reset();
  }
});

test('mode Composant : l’écran reste jusqu’au premier message du sujet, puis cède à la vue Composant', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  assert.ok(ecran(t), 'les réglages seuls laissent la vue Composant à son état vide provisoire');
  assert.deepEqual(vuesVisibles(t), []);
  t.recevoir(cibleComposant);
  assertLeveeSansTrace(t, 'après cible');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('mode Composant : une sélection sans composant (cible vide) lève aussi l’écran', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  assert.ok(ecran(t));
  t.recevoir(cibleVide);
  assertLeveeSansTrace(t, 'après cible vide');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('mode Composant : une cible reçue avant les réglages lève l’écran dès que la fenêtre est montée', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('composant');
  t.recevoir(cibleComposant);
  assert.ok(ecran(t));
  t.recevoir(t.reglages(true));
  assertLeveeSansTrace(t, 'après settings');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('mode Composant : le début d’une analyse (status loading) lève l’écran', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  assert.ok(ecran(t));
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: '1:1', operation: 1 });
  assertLeveeSansTrace(t, 'après status loading');
});

test('sans gestion des tokens, l’ouverture en mode Tokens attend la vue Composant, pas une lecture qui ne viendra pas', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('tokens');
  t.recevoir(t.reglages(false));
  assert.ok(ecran(t));
  t.recevoir(cibleComposant);
  assertLeveeSansTrace(t, 'après cible');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('échec : une lecture des tokens qui échoue après les réglages retire l’écran, et la vue Tokens montre l’échec', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  assert.ok(ecran(t));
  t.recevoir({ type: 'status', state: 'error', text: 'La demande n’a pas abouti.' });
  assertLeveeSansTrace(t, 'après status error');
  assert.deepEqual(vuesVisibles(t), ['tokens']);
  assert.equal(sujetDesTokens(t).hidden, true, 'la carte ne dit plus « Lecture… » : elle porte l’échec');
});

test('échec : une erreur du sandbox avant les réglages monte la fenêtre et retire l’écran', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('tokens');
  t.recevoir({ type: 'status', state: 'error', text: 'La demande n’a pas abouti.' });
  assertLeveeSansTrace(t, 'après status error sans settings');
  assert.deepEqual(vuesVisibles(t), ['composant'], 'sans réglages, la vue Composant porte le message');
});

test('échec : des réglages illisibles retirent l’écran', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('tokens');
  assert.ok(ecran(t));
  t.recevoir({ type: 'depots-illisibles', texte: 'Illisible', geste: 'Réparer' });
  assertLeveeSansTrace(t, 'après depots-illisibles');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('échec : une erreur de l’interface avant les réglages retire l’écran', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('tokens');
  t.signalerUneErreur('boom');
  assertLeveeSansTrace(t, 'après l’erreur de la fenêtre');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('un statut d’erreur lié à une opération ne compte pas comme un échec de lecture', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  t.recevoir({ type: 'status', state: 'error', text: 'Opération refusée', operation: 3 });
  assert.ok(ecran(t), 'une opération n’existe pas encore à l’ouverture : seule la lecture lève l’écran');
});

test('hors ouverture : une relecture, un changement de destination et la réactivation des tokens ne remontrent pas l’écran', (contexte) => {
  // Une machine chargée dépasse le délai d’apparition : l’horloge figée garde la sortie sans fondu.
  contexte.mock.timers.enable({ apis: ['Date'], now: 0 });
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  for (const message of [...AVANT_LA_VUE, VUE, CONTENU]) t.recevoir(message);
  assertLeveeSansTrace(t, 'ouverture finie');
  const verifier = (contexte: string) => {
    assert.equal(ecran(t), null, contexte);
    assert.equal(enChargement(t), false, contexte);
  };
  t.recevoir({ type: 'lecture-tokens', generation: 2 });
  verifier('après lecture-tokens');
  const autreDestination = { ...t.reglages(true), settings: { ...t.reglages(true).settings, destination: 'autre-depot' } };
  t.recevoir(autreDestination);
  verifier('après un changement de destination');
  assert.equal(comme(t.vue('tokens').querySelector('.tokens-collections')).hidden, false, 'la liste reste affichée : rien ne disparaît pendant la lecture');
  assert.ok(t.app.querySelector('.pied-de-publication .etat-de-publication .chargeur'), 'le pied porte l’attente hors ouverture');
  t.recevoir(t.reglages(false));
  t.recevoir(t.reglages(true));
  verifier('après la réactivation de « Gérer les tokens »');
});

/* ---------- La galerie ---------- */

type EtatDeGalerie = { id: string; existe: boolean; atteinte?: Array<{ message?: Message; erreurUi?: string }> };
const { ETATS } = require('../galerie/etats.cjs') as { ETATS: EtatDeGalerie[] };
const ETAT_DU_CHARGEMENT = 'ouverture-chargement';

/** Rejoue les messages d'un état de galerie sur le bundle réel et rend l'interface. */
function rejouerUnEtat(etat: EtatDeGalerie): InterfaceMontee {
  const t = monter('tokens');
  for (const etape of etat.atteinte ?? []) {
    if (etape.message) t.recevoir(etape.message);
    if (etape.erreurUi) t.signalerUneErreur(etape.erreurUi);
  }
  return t;
}

test('la galerie montre l’écran de chargement dans un état à lui, qui reste en chargement', () => {
  const etat = ETATS.find(({ id }) => id === ETAT_DU_CHARGEMENT);
  assert.ok(etat?.existe);
  const t = rejouerUnEtat(etat);
  assert.ok(ecran(t));
  assert.equal(enChargement(t), true);
});

test('tous les autres états de la galerie ont quitté l’écran de chargement : une capture ne montre pas le logo à leur place', () => {
  const restes = ETATS.filter(({ id, existe, atteinte }) => existe && atteinte && id !== ETAT_DU_CHARGEMENT)
    .filter((etat) => enChargement(rejouerUnEtat(etat))).map(({ id }) => id);
  assert.deepEqual(restes, []);
});

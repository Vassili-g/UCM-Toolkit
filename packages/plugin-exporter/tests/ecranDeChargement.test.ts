/**
 * L'écran de chargement de l'ouverture (P50) : le logo animé tient la fenêtre jusqu'à la première vue prête, puis cède.
 *
 * Le bundle réel (`src/ui/index.ts`) tourne sur le DOM de test. Chaque chemin qui lève l'écran a son test, et chaque échec de
 * lecture aussi : l'écran ne doit jamais rester sans fin. La feuille (`styles.css`) porte le délai, les fondus, la boucle et les couleurs.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test, { mock } from 'node:test';

import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { monter, cibleComposant, cibleVide } from './aides/interfaceMontee';
import type { InterfaceMontee, Message } from './aides/interfaceMontee';
// Après l'aide : elle apprend à Node la lecture d'un `.svg` que ce module importe.
import { DELAI_D_APPARITION_MS, DUREE_DU_FONDU_MS } from '../src/ui/components/EcranDeChargement';

const releve: ReleveDesCollections = {
  collections: [{
    id: 'primitives', key: 'primitives', nom: 'primitives', prefixe: 'primitives', nombreDeVariables: 40,
    modes: [{ modeId: 'base', name: 'Light' }], modeParDefaut: 'base', extensions: [], dossiers: [],
  }], libraries: [], constats: [],
};

/** Ce que le circuit rend après `lecture-tokens` : le dernier message, `contenu-construit`, lève l'écran. */
const AVANT_LE_CONTENU: Message[] = [
  { type: 'collections', releve },
  { type: 'choix', etat: rapprocherLeChoix(releve, null), source: 'defaut', nonLu: false },
  { type: 'vue-du-choix', vue: { libraries: [], conflits: [], blocages: [] } },
];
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
  assert.match(String(comme(ecran(t)).innerHTML), /<svg[^>]*viewBox="0 0 100 100"/, 'le logo de la marque, tel quel');
  assert.equal(enChargement(t), true);
  assert.deepEqual(vuesVisibles(t), []);
  t.recevoir({ type: 'schema-version', version: '15.0' });
  assert.ok(ecran(t));
  assert.deepEqual(vuesVisibles(t), []);
});

test('mode Tokens : l’écran reste jusqu’au premier contenu-construit, puis cède à la vue Tokens seule', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  for (const message of AVANT_LE_CONTENU) {
    t.recevoir(message);
    assert.ok(ecran(t), `après ${message.type}`);
    assert.deepEqual(vuesVisibles(t), [], `après ${message.type}`);
  }
  t.recevoir(CONTENU);
  assertLeveeSansTrace(t, 'après contenu-construit');
  assert.deepEqual(vuesVisibles(t), ['tokens']);
  assert.equal(t.app.hasAttribute('data-apparait'), true, 'barre, vue et pied paraissent par le fondu existant');
});

test('mode Tokens : un contenu construit avant les réglages lève l’écran dès que la fenêtre est montée', () => {
  const t = monter('tokens');
  for (const message of [...AVANT_LE_CONTENU, CONTENU]) t.recevoir(message);
  assert.ok(ecran(t), 'sans réglages, la fenêtre n’est pas montée');
  t.recevoir(t.reglages(true));
  assertLeveeSansTrace(t, 'après settings');
  assert.deepEqual(vuesVisibles(t), ['tokens']);
});

test('l’écran déjà apparu cède par un fondu de 150 ms, puis sort du DOM', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  try {
    const t = monter('tokens');
    t.recevoir(t.reglages(true));
    for (const message of AVANT_LE_CONTENU) t.recevoir(message);
    mock.timers.tick(DELAI_D_APPARITION_MS + DUREE_DU_FONDU_MS);
    t.recevoir(CONTENU);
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
    for (const message of AVANT_LE_CONTENU) t.recevoir(message);
    mock.timers.tick(DELAI_D_APPARITION_MS - 1);
    t.recevoir(CONTENU);
    assert.equal(ecran(t), null, 'retiré tout de suite : un fondu de sortie le ferait paraître');
  } finally {
    mock.timers.reset();
  }
});

test('mode Composant : l’écran reste jusqu’au premier message du sujet, puis cède à la vue Composant', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  assert.ok(ecran(t), 'les réglages seuls laissent la vue Composant à son état vide provisoire');
  assert.deepEqual(vuesVisibles(t), []);
  t.recevoir(cibleComposant);
  assertLeveeSansTrace(t, 'après cible');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('mode Composant : une sélection sans composant (cible vide) lève aussi l’écran', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  assert.ok(ecran(t));
  t.recevoir(cibleVide);
  assertLeveeSansTrace(t, 'après cible vide');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('mode Composant : une cible reçue avant les réglages lève l’écran dès que la fenêtre est montée', () => {
  const t = monter('composant');
  t.recevoir(cibleComposant);
  assert.ok(ecran(t));
  t.recevoir(t.reglages(true));
  assertLeveeSansTrace(t, 'après settings');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('mode Composant : le début d’une analyse (status loading) lève l’écran', () => {
  const t = monter('composant');
  t.recevoir(t.reglages(true));
  assert.ok(ecran(t));
  t.recevoir({ type: 'status', state: 'loading', text: 'Analyse du composant…', composantId: '1:1', operation: 1 });
  assertLeveeSansTrace(t, 'après status loading');
});

test('sans gestion des tokens, l’ouverture en mode Tokens attend la vue Composant, pas une lecture qui ne viendra pas', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(false));
  assert.ok(ecran(t));
  t.recevoir(cibleComposant);
  assertLeveeSansTrace(t, 'après cible');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('échec : une lecture des tokens qui échoue après les réglages retire l’écran, et la vue Tokens montre l’échec', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  assert.ok(ecran(t));
  t.recevoir({ type: 'status', state: 'error', text: 'La demande n’a pas abouti.' });
  assertLeveeSansTrace(t, 'après status error');
  assert.deepEqual(vuesVisibles(t), ['tokens']);
  assert.equal(sujetDesTokens(t).hidden, true, 'la carte ne dit plus « Lecture… » : elle porte l’échec');
});

test('échec : une erreur du sandbox avant les réglages monte la fenêtre et retire l’écran', () => {
  const t = monter('tokens');
  t.recevoir({ type: 'status', state: 'error', text: 'La demande n’a pas abouti.' });
  assertLeveeSansTrace(t, 'après status error sans settings');
  assert.deepEqual(vuesVisibles(t), ['composant'], 'sans réglages, la vue Composant porte le message');
});

test('échec : des réglages illisibles retirent l’écran', () => {
  const t = monter('tokens');
  assert.ok(ecran(t));
  t.recevoir({ type: 'depots-illisibles', texte: 'Illisible', geste: 'Réparer' });
  assertLeveeSansTrace(t, 'après depots-illisibles');
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('échec : une erreur de l’interface avant les réglages retire l’écran', () => {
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

test('hors ouverture : une relecture, un changement de destination et la réactivation des tokens ne remontrent pas l’écran', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  for (const message of [...AVANT_LE_CONTENU, CONTENU]) t.recevoir(message);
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

/* ---------- La feuille ---------- */

const feuille = readFileSync(join(__dirname, '../src/ui/styles.css'), 'utf8');
const debut = feuille.indexOf('Écran de chargement : le logo');
const fin = feuille.indexOf('.tokens-alertes:empty');
assert.ok(debut > 0 && fin > debut, 'la section « Écran de chargement » est dans la feuille');
const section = feuille.slice(debut, fin);
const sansCommentaires = section.replace(/\/\*[\s\S]*?\*\//g, '');
/** Les déclarations de toutes les règles de ce sélecteur, la première en tête. */
const regle = (selecteur: string) => {
  const litteral = selecteur.replace(/[.*+?^${}()|[\]\\]/g, (caractere) => `\\${caractere}`);
  const motif = new RegExp(`${litteral}\\s*\\{([^}]*)\\}`, 'g');
  const trouvees = [...sansCommentaires.matchAll(motif)];
  assert.ok(trouvees.length > 0, `la règle ${selecteur} existe`);
  return trouvees.map((m) => m[1]).join('\n');
};

test('la feuille : l’écran apparaît par un fondu de 150 ms après 120 ms, et cède par un fondu de 150 ms', () => {
  assert.match(regle('.container > .ecran-chargement'), /animation:\s*fondu 150ms ease-out 120ms both/);
  assert.match(regle('.container > .ecran-chargement[data-fini]'), /animation:\s*ecran-chargement-sortie 150ms /);
  assert.equal(DELAI_D_APPARITION_MS, 120);
  assert.equal(DUREE_DU_FONDU_MS, 150);
});

test('la feuille : une boucle de 1,6 s, des grands faisceaux décalés de 0,2 s, des faisceaux intérieurs 0,1 s plus tard, un foyer qui pulse', () => {
  assert.match(regle('.ecran-chargement path'), /animation:\s*ecran-faisceau 1\.6s [^;]*infinite/);
  const delais = [1, 2, 3, 4, 5, 6, 7].map((rang) => regle(`.ecran-chargement path:nth-of-type(${rang})`).match(/animation-delay:\s*([\d.]+)s/)?.[1]);
  assert.deepEqual(delais.slice(0, 3), ['0', '0.2', '0.4'], 'les grands faisceaux');
  assert.deepEqual(delais.slice(3, 6).map(Number), [0.1, 0.3, 0.5], 'chaque faisceau intérieur suit son grand faisceau de 0,1 s');
  assert.ok(Number(delais[6]) >= 0.5, 'le foyer pulse après la vague');
  assert.match(regle('.ecran-chargement path:nth-of-type(7)'), /animation-name:\s*ecran-foyer/);
  assert.match(regle('.ecran-chargement path:nth-of-type(7)'), /transform-origin:\s*70px 50px/);
  const faisceau = sansCommentaires.match(/@keyframes ecran-faisceau \{([\s\S]*?)\n\}/)![1];
  assert.match(faisceau, /opacity:\s*0\.35/);
  assert.match(faisceau, /opacity:\s*1;/);
  const foyer = sansCommentaires.match(/@keyframes ecran-foyer \{([\s\S]*?)\n\}/)![1];
  assert.match(foyer, /opacity:\s*0\.6; transform:\s*scale\(0\.9\)/);
  assert.match(foyer, /opacity:\s*1; transform:\s*scale\(1\)/);
  for (const image of [faisceau, foyer]) assert.doesNotMatch(image.replace(/opacity:[^;]*;|transform:[^;]*;/g, ''), /\w+\s*:/, 'seuls l’opacité et transform bougent');
});

test('la feuille : prefers-reduced-motion rend un logo entier, immobile, sans fondu de sortie', () => {
  const reduit = sansCommentaires.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\n\}\s*$/);
  assert.ok(reduit, 'le mouvement réduit a sa règle');
  assert.match(reduit[1], /\.container > \.ecran-chargement \{\s*animation: fondu 1ms linear 120ms both/);
  assert.match(reduit[1], /\.ecran-chargement path:nth-of-type\(n\) \{\s*animation: none;\s*opacity: 1;\s*transform: none;/);
  assert.match(reduit[1], /\[data-fini\] \{\s*display: none/);
});

test('la feuille : aucune couleur en dur, chaque variable existe dans le socle ou le langage', () => {
  assert.doesNotMatch(sansCommentaires, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\bcolor-mix\(/i);
  const couleurs = [...sansCommentaires.matchAll(/(?:fill|background|color):\s*([^;]+);/g)].map((m) => m[1]);
  assert.ok(couleurs.length >= 7);
  for (const valeur of couleurs) assert.match(valeur, /^var\(--[a-z-]+\)$/);
  const sources = ['socle.css', 'langage.css'].map((nom) => readFileSync(join(__dirname, '../../plugin-socle/src/ui', nom), 'utf8')).join('\n');
  for (const [, nom] of sansCommentaires.matchAll(/var\((--[a-z-]+)\)/g)) assert.match(sources, new RegExp(`${nom}:`), nom);
});

test('le logo est celui de la marque, importé tel quel : sept formes dans l’ordre que la feuille recolore par rang', () => {
  const svg = readFileSync(join(__dirname, '../../../docs/marque/logos/ucm-exporter.svg'), 'utf8');
  assert.equal([...svg.matchAll(/<path /g)].length, 7);
  assert.match(svg, /<g mask="url\(#decoupe\)"><rect /);
  const composant = readFileSync(join(__dirname, '../src/ui/components/EcranDeChargement.ts'), 'utf8');
  assert.match(composant, /import logo from '[./]+\/docs\/marque\/logos\/ucm-exporter\.svg';/);
  assert.doesNotMatch(composant, /<path|M\d/, 'aucun tracé recopié dans le code du plugin');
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

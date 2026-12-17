/**
 * L'ouverture de l'Exporter ne montre qu'une vue, la bonne, et la carte Tokens paraît d'un coup (P50 3.5).
 *
 * Le sandbox envoie `mode`, puis `settings`, puis les messages de lecture des tokens. Avant ce correctif, `mode` montait
 * l'interface alors que « Gérer les tokens » était encore inconnu : la vue Composant s'affichait, puis le mode Tokens la
 * remplaçait et sa carte se remplissait message après message.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { cibleVide, monter } from './aides/interfaceMontee';
import type { InterfaceMontee, Message } from './aides/interfaceMontee';

const releve: ReleveDesCollections = {
  collections: [['primitives', 40], ['theme', 40]].map(([nom, nombreDeVariables]) => ({
    id: String(nom), key: String(nom), nom: String(nom), prefixe: String(nom), nombreDeVariables: Number(nombreDeVariables),
    modes: [{ modeId: 'base', name: 'Light' }], modeParDefaut: 'base', extensions: [], dossiers: [],
  })), libraries: [], constats: [],
};

/** Les messages de lecture que le circuit rend après `lecture-tokens` : relevé, choix, vue du choix, contenu, changements. */
const LECTURE: Message[] = [
  { type: 'collections', releve },
  { type: 'choix', etat: rapprocherLeChoix(releve, null), source: 'defaut', nonLu: false },
  { type: 'vue-du-choix', vue: { libraries: [], conflits: [], blocages: [] } },
  { type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] },
  { type: 'changements', changements: null },
];
const CONTENU = 'contenu-construit';

/**
 * Les vues que le designer voit : aucune tant que l'interface n'est pas montée dans la fenêtre, ni tant que l'écran de chargement
 * les cache (`data-chargement`, que la feuille traduit en `visibility: hidden`).
 */
function vuesVisibles(t: InterfaceMontee): string[] {
  if (t.app.hasAttribute('data-chargement') || t.app.querySelector('[data-vue]') === null) return [];
  return ['tokens', 'composant'].filter((mode) => !t.vue(mode).hidden);
}

/** Rejoue les messages un à un et note les vues visibles après chacun. */
function rejouer(t: InterfaceMontee, messages: Message[]): Array<{ apres: string; vues: string[] }> {
  // `monter` répond `mode` à `ui-ready` : l'ouverture commence par ce message.
  return [{ apres: 'mode', vues: vuesVisibles(t) }, ...messages.map((message) => {
    t.recevoir(message);
    return { apres: message.type, vues: vuesVisibles(t) };
  })];
}

const liste = (t: InterfaceMontee) => comme(t.vue('tokens').querySelector('.tokens-collections'));
const sujet = (t: InterfaceMontee) => comme(t.vue('tokens').querySelector('.carte-sujet'));
const apparait = (t: InterfaceMontee) => t.vue('tokens').querySelector('[data-apparait]') !== null || t.vue('tokens').hasAttribute('data-apparait');

test('mode seul ne monte rien : ni la vue Composant ni la vue Tokens ne paraissent avant settings', () => {
  const t = monter('tokens');
  assert.deepEqual(vuesVisibles(t), []);
  t.recevoir({ type: 'schema-version', version: '15.0' });
  assert.deepEqual(vuesVisibles(t), []);
});

test('ouverture en mode Tokens : la première vue visible est Tokens, au premier contenu construit ; Composant n’apparaît à aucun moment', () => {
  const t = monter('tokens');
  const histoire = rejouer(t, [t.reglages(true), ...LECTURE]);
  assert.deepEqual(histoire.slice(0, 2), [{ apres: 'mode', vues: [] }, { apres: 'settings', vues: [] }]);
  let contenuRecu = false;
  for (const { apres, vues } of histoire.slice(1)) {
    contenuRecu ||= apres === CONTENU;
    assert.deepEqual(vues, contenuRecu ? ['tokens'] : [], `après ${apres}`);
  }
  assert.deepEqual(histoire.at(-1)?.vues, ['tokens']);
});

test('ouverture en mode Composant : la première vue visible est Composant', () => {
  const t = monter('composant');
  const histoire = rejouer(t, [t.reglages(true), cibleVide]);
  assert.deepEqual(histoire, [{ apres: 'mode', vues: [] }, { apres: 'settings', vues: [] }, { apres: 'cible', vues: ['composant'] }]);
});

test('sans gestion des tokens, le mode d’ouverture Tokens cède à la vue Composant dès la première vue', () => {
  const t = monter('tokens');
  const histoire = rejouer(t, [t.reglages(false), cibleVide]);
  assert.deepEqual(histoire, [{ apres: 'mode', vues: [] }, { apres: 'settings', vues: [] }, { apres: 'cible', vues: ['composant'] }]);
});

test('des réglages illisibles montent la vue Composant plutôt qu’une fenêtre vide', () => {
  const t = monter('tokens');
  t.recevoir({ type: 'depots-illisibles', texte: 'Illisible', geste: 'Réparer' });
  assert.deepEqual(vuesVisibles(t), ['composant']);
});

test('la carte Tokens garde son attente jusqu’à contenu-construit, puis montre tout d’un coup', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  assert.equal(sujet(t).hidden, false, 'l’attente est la ligne de lecture de la carte');
  for (const message of LECTURE) {
    const dernier = message.type === CONTENU;
    if (dernier) assert.equal(liste(t).hidden, true, 'les cartes restent cachées jusqu’au contenu construit');
    t.recevoir(message);
    if (!dernier && message.type !== 'changements') {
      assert.equal(liste(t).hidden, true, `après ${message.type}`);
      assert.equal(sujet(t).hidden, false, `après ${message.type}`);
      assert.equal(apparait(t), false, `après ${message.type}`);
    }
  }
  assert.equal(liste(t).hidden, false);
  assert.equal(sujet(t).hidden, true);
  assert.equal(apparait(t), true);
  assert.ok(liste(t).querySelectorAll('.carte').length >= 2, 'les deux collections sont rendues');
});

test('une relecture après une lecture réussie ne ramène pas la carte à l’attente', () => {
  const t = monter('tokens');
  t.recevoir(t.reglages(true));
  rejouer(t, LECTURE);
  const releve2 = { ...releve, collections: releve.collections.slice(0, 1) };
  const choix2 = { ...LECTURE[1], etat: rapprocherLeChoix(releve2, null) };
  for (const message of [{ type: 'collections', releve: releve2 }, choix2, LECTURE[2]] as Message[]) {
    t.recevoir(message);
    assert.equal(liste(t).hidden, false, `après ${message.type}`);
    assert.equal(sujet(t).hidden, true, `après ${message.type}`);
    assert.equal(apparait(t), true, `après ${message.type}`);
  }
  t.recevoir(LECTURE[3]);
  assert.equal(liste(t).hidden, false);
});

test('le fondu de la carte dure 150 ms, et prefers-reduced-motion le coupe', () => {
  const feuille = readFileSync(join(__dirname, '../src/ui/styles.css'), 'utf8');
  const regle = feuille.match(/\n\[data-apparait\] > \* \{([^}]*)\}/);
  assert.ok(regle, 'la règle du fondu est dans la feuille');
  assert.match(regle[1], /animation:\s*fondu 150ms /);
  const reduit = feuille.match(/@media \(prefers-reduced-motion: reduce\) \{\s*\[data-apparait\] > \* \{([^}]*)\}/);
  assert.ok(reduit, 'le mouvement réduit a sa règle');
  assert.match(reduit[1], /animation:\s*none/);
  assert.doesNotMatch(regle[1], /transform|translate/, 'le fondu ne déplace rien');
});

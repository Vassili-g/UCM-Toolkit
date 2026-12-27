/** Le pied de la feuille des changements nomme le dépôt actif et sa branche. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { comme } from '../../plugin-socle/tests/aides/domDeTest';
import { rapprocherLeChoix } from '../src/tokens/choix';
import type { ReleveDesCollections } from '../src/tokens/collections';
import { cleDeDestination, identiteDuDepot } from '../src/config';
import { TEXTES } from '../src/ui/textes';
import { monter } from './aides/interfaceMontee';

const releve: ReleveDesCollections = {
  collections: [{ id: 'tailles', key: 'tailles', nom: 'Tailles', prefixe: 'tailles', nombreDeVariables: 1,
    modes: [{ modeId: 'base', name: 'Base' }], modeParDefaut: 'base', extensions: [], dossiers: [] }],
  libraries: [], constats: [],
};

function piedDeLaFeuille(destinationEnvoyee?: string): string {
  const projet = 'mon-org/design-system-v3';
  const id = identiteDuDepot({ forge: 'github', projet });
  const destination = destinationEnvoyee ?? cleDeDestination({ forge: 'github', projet, baseBranch: 'main' }, true, false);
  const t = monter('tokens');
  t.recevoir({ type: 'settings', settings: {
    depots: [{ id, forge: 'github', projet, nom: 'design-system-v3', repoUrl: 'https://github.com/' + projet, baseBranch: 'main', jeton: true }],
    actif: id, destination, tokens: true, exportLocal: false,
  } });
  t.recevoir({ type: 'collections', releve });
  t.recevoir({ type: 'choix', etat: rapprocherLeChoix(releve, null), source: 'defaut', nonLu: false });
  t.recevoir({ type: 'contenu-construit', contenu: '{}', empreinte: 'aaaabbbb', verdict: { jumeau: null, refus: null }, depot: 'lu', erreur: null, warnings: [], bloquants: [], aVerifier: [] });
  t.recevoir({ type: 'changements', changements: { source: 'base', historiqueNonLu: false, posteTropGrand: false,
    identique: false, rienAPublier: false, entrees: [{ nature: 'nouvelle', prefixe: 'tailles', apres: { p: 'tailles.grand', t: 'number', v: { '': 'a' }, a: { '': '8' } } }] } });
  comme(t.vue('tokens').querySelector('.chg-section .bande-element')).clic();
  return comme(document.body.querySelector('.feuille-pied')).textContent;
}

test('témoin : si la destination valait l’id du dépôt, le pied nommerait le dépôt (le câblage existe)', () => {
  assert.equal(piedDeLaFeuille('github:mon-org/design-system-v3'), TEXTES.tokensP49.base('mon-org/design-system-v3', 'main'));
});

test('le pied de la feuille des changements nomme le dépôt actif et sa branche, avec un settings réel', () => {
  const pied = piedDeLaFeuille();
  assert.notEqual(pied, TEXTES.changements.source.base, 'le pied affiche la phrase générique');
  assert.equal(pied, TEXTES.tokensP49.base('mon-org/design-system-v3', 'main'));
});

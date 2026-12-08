/** La lecture du sceau par l'Exporter : la déclaration du fichier, et l'empreinte du contenu sérialisé contre celle du contrat d'Architect. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { empreinteDuContrat } from '@ucm-kit/core/protocoles';
import type { Contract } from '@ucm-kit/core/format';
import { ESPACE_ARCHITECT, CLE_ARCHITECTURE_DU_FICHIER, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { serializeJson } from 'ucm-plugin-socle/src/composant/contract/serializeJson';
import { exigenceDeSceau, texteDuRefus, verdictDuContenu } from '../src/sceau';
import { DECLARATION_NON_LISIBLE, SCEAU_NON_VALIDE } from '../src/connexion';

const racine = (declaration: string) => ({
  getSharedPluginData: (espace: string, cle: string) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? declaration : ''),
});

test('seule la déclaration ucm exige le sceau, et une déclaration illisible ou future refuse', () => {
  assert.equal(exigenceDeSceau(racine(texteDeLArchitectureDuFichier(true))), 'sceau');
  assert.equal(exigenceDeSceau(racine(texteDeLArchitectureDuFichier(false))), 'aucune');
  assert.equal(exigenceDeSceau(racine('')), 'aucune');
  assert.equal(exigenceDeSceau(racine('{"version":2,"ucm":true}')), 'declaration-illisible');
  assert.equal(exigenceDeSceau(racine('pas du json')), 'declaration-illisible');
  assert.equal(exigenceDeSceau({ getSharedPluginData: () => { throw new Error('nœud supprimé'); } }), 'declaration-illisible');
});

test('le refus dit la même chose pour chaque verdict qui n’est pas valide', () => {
  assert.equal(texteDuRefus({ etat: 'exempte' }), null);
  assert.equal(texteDuRefus({ etat: 'verdict', verdict: 'valide' }), null);
  for (const verdict of ['absent', 'illisible', 'futur', 'perime-empreinte', 'perime-ignores', 'perime-version'] as const) {
    assert.equal(texteDuRefus({ etat: 'verdict', verdict }), SCEAU_NON_VALIDE);
  }
  assert.equal(texteDuRefus({ etat: 'declaration-illisible' }), DECLARATION_NON_LISIBLE);
});

test('un nœud supprimé ou des ignorés illisibles ne se lisent pas comme un sceau valide', () => {
  const noeud = { getSharedPluginData: () => { throw new Error('nœud supprimé'); } };
  assert.equal(verdictDuContenu(racine(''), noeud, '{}'), 'illisible');
});

test('l’empreinte du contenu sérialisé est celle du contrat que le sceau a couvert', () => {
  const contrat = {
    name: 'BaliseAction', tailles: [1, 2.5, { b: null, a: -0 }], profond: { a: { b: { vide: undefined, c: 1 } } },
    meta: { exportedAt: '2026-12-08T10:00:00.000Z', diagnostics: [{ message: 'à ignorer' }] },
    texte: 'é\u{1F600}"\\',
  } as unknown as Contract;
  const contenu = serializeJson(contrat);
  assert.equal(empreinteDuContrat(JSON.parse(contenu)), empreinteDuContrat(contrat));
});

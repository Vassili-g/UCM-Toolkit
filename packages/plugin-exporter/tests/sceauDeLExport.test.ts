/** La lecture du sceau par l'Exporter sur la projection du composant Figma. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { empreinteDuComposant, ecrireLeSceau, VERSION_DU_SCEAU, VERSION_DE_L_EMPREINTE, VERSION_DU_MOTEUR_DE_VALIDATION } from '@ucm-kit/core/protocoles';
import { ESPACE_ARCHITECT, CLE_ARCHITECTURE_DU_FICHIER, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';
import { projeterLeComposant } from 'ucm-plugin-socle/src/sceau/projectionDuComposant';
import { baliseAction } from '../../plugin-socle/tests/generateur/baliseAction';
import { doubleDuDocument } from '../../plugin-socle/tests/generateur/double';
import { exigenceDeSceau, texteDuRefus, verdictDuComposant } from '../src/sceau';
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

test('un nœud supprimé ou des ignorés illisibles ne se lisent pas comme un sceau valide', async () => {
  const noeud = { getSharedPluginData: () => { throw new Error('nœud supprimé'); } };
  assert.equal(await verdictDuComposant(racine(''), noeud, { skipInvisibleInstanceChildren: false }), 'illisible');
});

test('le verdict compare la projection au sceau et refuse une projection qui lève', async () => {
  const monde = doubleDuDocument(baliseAction());
  const jeu = monde.calque('jeu');
  const empreinte = empreinteDuComposant(await projeterLeComposant(jeu, monde.figma, { cederSiBesoin() {} }));
  const texte = ecrireLeSceau({ version: VERSION_DU_SCEAU, empreinteVersion: VERSION_DE_L_EMPREINTE, moteurVersion: VERSION_DU_MOTEUR_DE_VALIDATION, date: '2026-12-08T10:00:00.000Z', empreinte, ignores: [] });
  const noeud = new Proxy(jeu, { get: (cible, cle) => cle === 'getSharedPluginData' ? () => texte : Reflect.get(cible, cle) });
  assert.equal(await verdictDuComposant(racine(''), noeud, monde.figma), 'valide');
  const portQuiLeve = { get skipInvisibleInstanceChildren(): boolean { throw new Error('lecture refusée'); }, set skipInvisibleInstanceChildren(_valeur: boolean) {} };
  assert.equal(await verdictDuComposant(racine(''), noeud, portQuiLeve), 'illisible');
});

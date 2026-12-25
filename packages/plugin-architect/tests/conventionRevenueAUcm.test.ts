/**
 * Après un bilan hors UCM (collections en convention libre), un bilan UCM
 * (sans `ecriture.collections.convention`) doit remettre le spécimen « PascalCase » sur la ligne Collections de l'onglet Règles.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { poserLeDom, comme } from '../../plugin-socle/tests/aides/domDeTest';

poserLeDom();
Object.defineProperty(globalThis, 'MutationObserver', { configurable: true, value: class { observe(): void {} } });
Object.defineProperty(globalThis, 'HTMLElement', { configurable: true, value: comme(document.createElement('div')).constructor });

import type { PluginMessage } from '../src/messages';
import type { Bilan } from '../src/messages/nomenclature';
import { creerCoquille } from '../src/ui/nomenclature/coquille';
import { monterRegles } from '../src/ui/nomenclature/regles';
import { TEXTES } from '../src/ui/textes/nomenclature';

const { ETATS } = require('../galerie/etats/nomenclature.cjs') as { ETATS: { id: string; atteinte: { message?: PluginMessage }[] }[] };

test('revenu à l\'architecture UCM, la ligne Collections reprend PascalCase', () => {
  const hote = document.createElement('div');
  const coquille = creerCoquille(hote, () => {}, { poignee: false });
  monterRegles(coquille);
  const message = ETATS.find((e) => e.id === 'regles-noms-libres')?.atteinte.map((e) => e.message).find((m) => m?.type === 'bilan');
  assert.ok(message?.type === 'bilan');
  const libre: Bilan = message.bilan;
  assert.ok(libre.ecriture.collections.convention, 'le bilan libre porte une convention de collections');

  const contenu = comme(coquille.panneaux.regles.contenu);
  const specimenDesCollections = (): string => {
    const lignes = contenu.querySelectorAll('.ecriture-regle');
    assert.equal(lignes.length, 3);
    return comme(lignes[2].querySelector('.jeton')).textContent;
  };
  assert.equal(specimenDesCollections(), TEXTES.nomsUcm, 'au montage, PascalCase');

  coquille.frontiere.recevoir({ ...message, demande: coquille.frontiere.analyser(), bilan: libre });
  const libreAffiche = specimenDesCollections();
  assert.notEqual(libreAffiche, TEXTES.nomsUcm, 'en structure libre, la convention libre s\'affiche');

  // Le designer active « Ce fichier suit l'architecture UCM » : nouvelle analyse, bilan UCM sans convention de collections.
  const { convention: _ignoree, ...sansConvention } = libre.ecriture.collections;
  const ucm: Bilan = { ...libre, ecriture: { ...libre.ecriture, collections: sansConvention } };
  delete (ucm as { nomsPublies?: unknown }).nomsPublies;
  coquille.frontiere.recevoir({ ...message, demande: coquille.frontiere.analyser(), bilan: ucm });
  assert.equal(specimenDesCollections(), TEXTES.nomsUcm, 'en structure UCM, les collections restent en PascalCase');
});

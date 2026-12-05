/**
 * « Ne plus proposer » sur une carte de renommage (C90, C89) ne retire pas la proposition. Le constat porte ses corrections dans
 * `corrections`, que `ignorerUnConstat`, `separerLesIgnores` et `visibles` ne lisent pas. Noms inventés.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Constat, Correction } from '@ucm-kit/core/controles';
import { CLE_ARCHITECTURE_DU_FICHIER, ESPACE_ARCHITECT, texteDeLArchitectureDuFichier } from '@ucm-kit/core/referentiel';

import { cleDeLaProposition, ignorerUnConstat, separerLesIgnores, type PortDIgnores } from '../src/ecriture/ignores';
import { recevoirUneAnalyse } from '../src/ui/composant/analyse';
import { etatInitial } from '../src/ui/etat';
import { cartesDeCorrections, type ContexteDeCartes } from '../src/ui/corrections/modele';

const renommer: Correction = {
  id: 'C90:Pastille:l1', sorte: 'nom-de-calque', cible: { layer: 'l1', layers: ['l1'] }, avant: 'Click me', apres: { nom: 'Label' },
  aRelire: { regle: 'Un texte piloté par une propriété prend le nom de la propriété.', avant: 'Click me', reference: 'Label#1:0' },
};
const c90: Constat = {
  id: 'C90:Pastille', code: 'C90', type: 'verifier', famille: 'export', variants: ['v1'], layers: ['l1'],
  faits: { proprietaire: 'Pastille', textes: 1, texte1: 'Click me (Label#1:0)', variants1: 'State=Default' }, corrections: [renommer],
};

function fichierUcm(): PortDIgnores & { donnees: Map<string, string> } {
  const donnees = new Map<string, string>();
  return {
    donnees,
    root: {
      getSharedPluginData: (espace, cle) => (espace === ESPACE_ARCHITECT && cle === CLE_ARCHITECTURE_DU_FICHIER ? texteDeLArchitectureDuFichier(true) : donnees.get(`${espace}:${cle}`) ?? ''),
      setSharedPluginData: (espace, cle, valeur) => { donnees.set(`${espace}:${cle}`, valeur); },
    },
  };
}

test('Ne plus proposer range la proposition d’un C90 qui ne porte que des corrections nom-de-calque', () => {
  const resultat = ignorerUnConstat(fichierUcm(), c90, 'proposition');
  assert.equal(resultat.ecrit, true, `refus : ${'motif' in resultat ? resultat.motif : ''}`);
});

test('une proposition retirée ne laisse plus de carte de renommage dans Corrections', () => {
  const { visibles } = separerLesIgnores([c90], [cleDeLaProposition(c90.id)]);
  const contexte: ContexteDeCartes = { composant: 'Pastille', variants: [{ id: 'v1', nom: 'State=Default' }], layers: new Map(), library: null, constats: visibles };
  assert.equal(cartesDeCorrections(visibles, contexte).length, 0, 'la carte de renommage reste après Ne plus proposer');
});

test('le panneau retire aussi les corrections de renommage d’une proposition que le message ignores range', () => {
  const identite = { sujet: 'Pastille', generation: 1 };
  const etat = etatInitial();
  recevoirUneAnalyse(etat, { type: 'analyse-commencee', analyse: identite });
  recevoirUneAnalyse(etat, { type: 'analyse', analyse: identite, statut: 'complete', constats: [c90], lecture: null, variants: [], sansTokens: false });
  assert.equal(etat.analyse?.constats[0].corrections?.length, 1);
  recevoirUneAnalyse(etat, { type: 'ignores', analyse: identite, constats: [], propositions: [c90.id] });
  assert.equal(etat.analyse?.constats[0].corrections, undefined);
});

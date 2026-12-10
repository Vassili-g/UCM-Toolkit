/** La loi couvre les modules qui portent les textes du designer. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fautes, type Exception } from '../../plugin-socle/tests/aides/loiDuVocabulaire';

const FICHIERS = [
  'src/base64.ts', // Messages des commandes et de la publication.
  'src/cible.ts', // Messages des commandes et de la publication.
  'src/code.ts', // Messages des commandes et de la publication.
  'src/config.ts', // Messages des commandes et de la publication.
  'src/connexion.ts', // Messages des commandes et de la publication.
  'src/depot.ts', // Messages des commandes et de la publication.
  'src/fenetre.ts', // Messages des commandes et de la publication.
  'src/forges/forge.ts', // Messages des commandes et de la publication.
  'src/forges/github.ts', // Messages des commandes et de la publication.
  'src/forges/gitlab.ts', // Messages des commandes et de la publication.
  'src/forges/index.ts', // Messages des commandes et de la publication.
  'src/forges/termes.ts', // Messages des commandes et de la publication.
  'src/messages.ts', // Messages des commandes et de la publication.
  'src/prevol.ts', // Messages des commandes et de la publication.
  'src/tokens/exportTokens.ts', // Messages des commandes et de la publication.
  'src/tokens/familles.ts', // Messages des commandes et de la publication.
  'src/tokens/graisses.ts', // Messages des commandes et de la publication.
  'src/tokens/mouvement.ts', // Messages des commandes et de la publication.
  'src/ui/components/CarteCommande.ts', // Libellés et messages de l’interface.
  'src/ui/components/VueComposant.ts', // Libellés et messages de l’interface.
  'src/ui/components/CarteDepot.ts', // Libellés et messages de l’interface.
  'src/ui/components/CarteTokens.ts', // Libellés et messages de l’interface.
  'src/ui/components/CompteRendu.ts', // Libellés et messages de l’interface.
  'src/ui/components/ConfigurationPage.ts', // Libellés et messages de l’interface.
  'src/ui/components/Barre.ts', // Libellés et messages de l’interface.
  'src/ui/components/ListeDesDepots.ts', // Libellés et messages de l’interface.
  'src/ui/index.ts', // Libellés et messages de l’interface.
  'src/ui/pont.ts', // Libellés et messages de l’interface.
  'src/ui/textes.ts', // Catalogue des textes de l’interface.
];

const EXCEPTIONS: readonly Exception[] = [
  // La maquette du lot 5.5 impose le point médian entre les comptes de la carte et du pied.
  { fichier: 'src/ui/components/CarteTokens.ts', entree: '?', mot: '·' },
  { fichier: 'src/ui/textes.ts', entree: 'resumeDuChoix', mot: '·' },
  // La case 4.6 et sa maquette imposent le libellé « Pièces internes » au compteur de la carte.
  { fichier: 'src/ui/textes.ts', entree: 'pieces', mot: 'pièces' },
  // Nom interne du message de sélection, transmis entre le sandbox et l’interface.
  {"fichier":"src/code.ts","entree":"?","mot":"calques"},
  // Nom interne du message de sélection, transmis entre le sandbox et l’interface.
  {"fichier":"src/messages.ts","entree":"?","mot":"calques"},
  // Nom interne du message de sélection, transmis entre le sandbox et l’interface.
  {"fichier":"src/ui/components/CompteRendu.ts","entree":"action","mot":"calques"},
];

test('les textes du designer respectent le vocabulaire de Figma et des composants internes', () => {
  const reperees = FICHIERS.flatMap(fichier => fautes(fichier, fs.readFileSync(path.resolve(__dirname, '..', fichier), 'utf8'), EXCEPTIONS));
  assert.deepEqual(reperees, []);
});

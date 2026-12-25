/** Les textes montrés au designer : un compte de 1 accorde son nom, un mode garde le nom que Figma lui donne, un type incompatible dit le bon sens. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { constatDeResultat } from '../src/ui/chaine';
import { mentionDuModeNomme, texteDeLaMention } from '../src/ui/mentions';
import { TEXTES as NOMENCLATURE } from '../src/ui/textes/nomenclature';
import { TEXTES as TOUS } from '../src/ui/textes';
import { indexer } from '../src/indexation';
import { resoudre } from '../src/resolution';
import { alias, constructeur, texte } from './fixtures';

test('un compte de 1 s’écrit au singulier', () => {
  const phrases: readonly [(nombre: number) => string, string, string][] = [
    [TOUS.preparationQuestionsRestantes, '1 question reste', '2 questions restent'],
    [TOUS.preparationTableTitre, '1 variable', '2 variables'],
    [TOUS.preparationCreationCompte, '1 variable à créer.', '2 variables à créer.'],
    [TOUS.preparationCreer, 'Créer 1 variable', 'Créer 2 variables'],
    [TOUS.preparationCreationAfficherAutres, 'Afficher l’autre', 'Afficher les 2 autres'],
    [(nombre) => TOUS.preparationVariablesACreer(nombre, 'Carte'), '1 variable à créer pour Carte.', '2 variables à créer pour Carte.'],
    [(nombre) => TOUS.preparationVariablesCreees(nombre, 'Carte'), '1 variable créée pour Carte', '2 variables créées pour Carte'],
    [(nombre) => TOUS.preparationPreparees(nombre, 'Carte'), '1 variable préparée pour Carte.', '2 variables préparées pour Carte.'],
    [(nombre) => NOMENCLATURE.creationDeVariablesHistorique(nombre, 'Carte', 'hier'), '1 variable de Carte, hier', '2 variables de Carte, hier'],
    [NOMENCLATURE.annulationStructureFaite, '1 variable supprimée.', '2 variables supprimées.'],
    [NOMENCLATURE.libraryChoisieParceQue, 'Choisie parce que ses variables sont liées à 1 layer de ce fichier.', 'Choisie parce que ses variables sont liées à 2 layers de ce fichier.'],
    [(nombre) => TOUS.correctionsDuComposant.liaisonsEtQuestions(nombre, 0), ', 1 liaison exacte, 0 cas dans Questions', ', 2 liaisons exactes, 0 cas dans Questions'],
  ];
  for (const [phrase, un, deux] of phrases) assert.deepEqual([phrase(1), phrase(2)], [un, deux]);
  assert.match(NOMENCLATURE.annulationDuRenommagePartielle(1, 1), /^1 nom rétabli, 1 n’a pas pu l’être : un autre nom occupe sa place ou il a changé depuis\. Le plugin le garde ;/);
  assert.match(NOMENCLATURE.annulationDuRenommagePartielle(2, 3), /^2 noms rétablis, 3 n’ont pas pu l’être : .* Le plugin les garde ;/);
});

test('l’en-tête d’un mode porte le nom que Figma lui donne', () => {
  for (const nom of ['Mobile en portrait', 'Clair, contrasté', 'Dark']) assert.equal(texteDeLaMention(mentionDuModeNomme(nom)!), nom);
});

test('un type incompatible dit le type rendu, puis le type attendu', () => {
  const c = constructeur();
  c.collection('x', 'X', ['M']);
  c.variable('nombre', 'x', 'nombre', 'FLOAT', { M: alias('texte') });
  c.variable('texte', 'x', 'texte', 'STRING', { M: texte('12') });
  const index = indexer(c.releve());
  assert.equal(constatDeResultat(index, resoudre(index, 'nombre', {}))?.detail, 'X / texte rend Texte là où Nombre est attendu.');
});

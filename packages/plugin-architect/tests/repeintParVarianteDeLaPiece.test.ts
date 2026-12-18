/**
 * Le contraste d'une pièce lit le repeint d'une occurrence sur le calque qu'elle a repeint, dans la variante qu'elle cite comme dans celles
 * qu'elle atteint. Le chemin publié suit l'ordre des calques visibles : une variante qui ajoute un texte décale ceux qui suivent, et
 * `label` y désigne un autre calque. Hôte `Lanternon`, pièce `.Cellule` : `Texte` est le premier texte de `cellule-0`, `Titre` celui de `cellule-1`.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { analyserLeDessin } from '../../plugin-socle/tests/generateur/analyse';
import { calqueDe, idDeCopie, poserUnCalque, surcharger } from '../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from '../../plugin-socle/tests/generateur/dessinsLaboratoires';
import { actualiserInventaires, actualiserLesCouleurs, copie, resoudreLesModes } from '../../plugin-socle/tests/generateur/modele';
import { occurrencesDeContraste } from '../src/contrasteDeLaPiece';

/* eslint-disable @typescript-eslint/no-explicit-any */
test("le repeint d'un texte ne passe pas au texte de même chemin d'une autre variante", async () => {
  const doc: any = dessinerLaboratoire('apercu');
  const titre = (parent: string, id: string) => poserUnCalque(doc, parent, { id, type: 'TEXT', name: 'Titre', props: { ...copie(calqueDe(doc, 'texte-1').props), characters: 'Titre' } }, 1);
  titre('cellule-1', 'titre-1');
  titre('pose', idDeCopie('pose', 'titre-1'));
  surcharger(doc, 'pose-bis', idDeCopie('pose-bis', 'texte-0'), 'fills', [peintureLaboratoire('troisieme')]);
  resoudreLesModes(doc); actualiserLesCouleurs(doc); actualiserInventaires(doc);
  const { interne } = await analyserLeDessin(doc);
  const occurrences = await occurrencesDeContraste(interne, new Set(['cellule-0', 'cellule-1']), async (id) => `cle-${id}`);
  const occurrence = occurrences.find(({ instance }) => instance === 'pose-bis')!;
  assert.deepEqual([...occurrence.atteintes].sort(), ['cellule-0', 'cellule-1']);
  assert.deepEqual(
    occurrence.repeints.map(({ variante, calque }) => [variante, calque]),
    [['cellule-0', 'texte-0']],
    'Titre, premier texte de cellule-1, garde ses couleurs : label n\'y désigne pas le texte repeint',
  );
});

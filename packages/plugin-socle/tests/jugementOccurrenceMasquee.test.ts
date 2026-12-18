/**
 * Le jugement des couleurs lit une occurrence aux chemins de son maître. Le chemin publié suit l'ordre des calques visibles : quand
 * l'occurrence masque un calque, ses frères changent de chemin dans sa vue, et le repeint d'un frère se rangeait au calque masqué du maître.
 * Hôte `Lanternon`, pièce `.Cellule` à deux calques `Motif` de même nom, dont l'occurrence masque le premier et repeint le second.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { jugerLesCouleursDesPieces } from '../src/composant/contract/jugementDesCouleurs';
import { analyserLeDessin } from './generateur/analyse';
import { idDeCopie, poserUnCalque, surcharger } from './generateur/capacites';
import { dessinerLaboratoire, peintureLaboratoire } from './generateur/dessinsLaboratoires';
import { actualiserInventaires, actualiserLesCouleurs, resoudreLesModes } from './generateur/modele';

/* eslint-disable @typescript-eslint/no-explicit-any */
test("un calque masqué par l'occurrence ne décale pas le repeint de son frère", async () => {
  const doc: any = dessinerLaboratoire('apercu-sans-instance');
  const motif = (parent: string, id: string) => poserUnCalque(doc, parent, { id, type: 'RECTANGLE', name: 'Motif', props: { fills: [peintureLaboratoire('contour')] } }, 0);
  for (const maitre of ['cellule-0', 'cellule-1']) { motif(maitre, `second-${maitre}`); motif(maitre, `premier-${maitre}`); }
  for (const instance of ['pose', 'pose-bis']) { motif(instance, idDeCopie(instance, 'second-cellule-0')); motif(instance, idDeCopie(instance, 'premier-cellule-0')); }
  surcharger(doc, 'pose', idDeCopie('pose', 'premier-cellule-0'), 'visible', false);
  surcharger(doc, 'pose', idDeCopie('pose', 'second-cellule-0'), 'fills', [peintureLaboratoire('troisieme')]);
  resoudreLesModes(doc); actualiserLesCouleurs(doc); actualiserInventaires(doc);
  const jugement = jugerLesCouleursDesPieces((await analyserLeDessin(doc)).interne, { dossierDesComposants: 'components' });
  const occurrence = jugement.occurrences.find(({ instance }) => instance === 'pose')!;
  const calques = jugement.calquesParAdresse.get('cellule-0')!;
  const cible = (repeint: { chemin: string[]; suffixe: string }) => calques.get(JSON.stringify([repeint.chemin, repeint.suffixe]));
  const repeintsDeMotif = occurrence.repeints.filter(({ signature }) => signature === 'lie:labo-troisieme@1');
  assert.deepEqual(repeintsDeMotif.map(cible), [['second-cellule-0']], JSON.stringify(occurrence.repeints));
});

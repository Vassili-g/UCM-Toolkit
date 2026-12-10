/** `BaliseAction`, composant inventé à deux variantes, qui pose deux fois la pièce `.anneau` (deux variantes aussi). */
import { calqueDe } from './capacites';
import { dessinerLaboratoire } from './dessinsLaboratoires';
import type { DocumentGenere } from './types';

export function baliseAction(): DocumentGenere {
  const doc = dessinerLaboratoire('boite');
  calqueDe(doc, 'jeu').name = 'BaliseAction';
  calqueDe(doc, 'cellule').name = '.anneau';
  return doc;
}

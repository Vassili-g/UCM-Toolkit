/** `BaliseAction`, composant inventé à deux variantes, qui pose deux fois la pièce `.anneau` (deux variantes aussi). */
import { calqueDe } from '../../../plugin-socle/tests/generateur/capacites';
import { dessinerLaboratoire } from '../../../plugin-socle/tests/generateur/dessinsLaboratoires';
import type { DocumentGenere } from '../../../plugin-socle/tests/generateur/types';

export function baliseAction(): DocumentGenere {
  const doc = dessinerLaboratoire('boite');
  calqueDe(doc, 'jeu').name = 'BaliseAction';
  calqueDe(doc, 'cellule').name = '.anneau';
  return doc;
}

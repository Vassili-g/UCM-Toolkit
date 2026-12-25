/** Les deux écritures communes aux listes et aux feuilles de Nomenclature : « avant → après » et l'origine d'un terme. */
import { glypheDe } from 'ucm-plugin-socle/src/ui/Signe';
import { el } from '../dom';

/** « avant → après », ou le seul terme quand `apres` vaut `null`. `autres` compte les autres noms que la même règle change. */
export function creerChange(avant: string, apres: string | null, { separateur = 'avant-apres', autres = 0 }: { readonly separateur?: 'avant-apres' | 'ecart'; readonly autres?: number } = {}): HTMLElement {
  const change = el('span', 'change');
  if (apres === null) {
    change.append(el('code', '', avant));
    return change;
  }
  change.append(el('code', 'avant', avant), el('span', 'fleche', glypheDe(separateur)), el('code', 'apres', apres));
  if (autres > 0) change.append(el('span', 'plus', `${glypheDe('ajouter')}${autres}`));
  return change;
}

/** L'origine d'un terme ou d'une règle : du texte gris, sans fond. */
export const creerOrigine = (texte: string): HTMLElement => el('span', 'origine', texte);

/**
 * L'état vide d'une vue : un texte centré, avec le pictogramme `vide` du kit quand `avecPictogramme` est vrai. Les classes viennent de
 * `langage.css`. Le texte vient de l'appelant : le socle ne dit rien au designer.
 */
import { creerSvgDuSigne } from './Signe';

export function creerEtatVide(texte: string, avecPictogramme: boolean): HTMLElement {
  const bloc = document.createElement('div');
  bloc.className = 'vc-vide';
  const centre = document.createElement('div');
  if (avecPictogramme) centre.append(creerSvgDuSigne('vide', 44, { epaisseur: 0.5 }));
  const phrase = document.createElement('p');
  phrase.textContent = texte;
  centre.append(phrase);
  bloc.append(centre);
  return bloc;
}

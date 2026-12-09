/** Le détail réservé à la lecture volontaire, replié à l'ouverture. */
import { creerChevron } from './Chevron';

export function creerDetailReplie(titre: string, texte: string): HTMLDetailsElement {
  const detail = document.createElement('details');
  detail.className = 'brut';
  const resume = document.createElement('summary');
  resume.append(creerChevron('replie'), titre);
  const contenu = document.createElement('p');
  contenu.textContent = texte;
  detail.append(resume, contenu);
  return detail;
}

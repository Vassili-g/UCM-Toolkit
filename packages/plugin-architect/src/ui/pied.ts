/**
 * Le pied de la fenêtre du mode Tokens : le nombre de variables et de collections, puis l'heure de leur lecture. Pendant une lecture,
 * l'étape, son compte et sa jauge remplacent l'heure : les variables déjà affichées restent là, et le designer voit que la suite se lit.
 */
import { creerJauge } from 'ucm-plugin-socle/src/ui/Jauge';

import type { Application, Composant } from './application';
import { TEXTES } from './textes';
import { heureLisible } from './textes/composant';
import { etapeDeLaLecture } from './tokens/actualisation';

export function creerPied(app: Pick<Application, 'etat'>): Composant {
  const element = document.createElement('footer');
  element.className = 'pied';
  const perimetre = document.createElement('span');
  perimetre.className = 'pied-perimetre';
  const fraicheur = document.createElement('span');
  fraicheur.className = 'pied-fraicheur';
  const lecture = document.createElement('div');
  lecture.className = 'pied-lecture';
  const texte = document.createElement('span');
  const jauge = document.createElement('div');
  lecture.append(texte, jauge);
  element.append(perimetre, fraicheur, lecture);
  /** La valeur dessinée ; une jauge qui va et vient ne se redessine pas, son mouvement repartirait. */
  let valeurDessinee: number | null | undefined;
  return {
    element,
    mettreAJour() {
      const { releve, index } = app.etat;
      perimetre.textContent = releve ? `${TEXTES.perimetre(releve.variables.length, releve.collections.length)}${releve.manquees.length ? ` · ${TEXTES.manquees(releve.manquees.length)}` : ''}` : '';
      const enCours = app.etat.lecture.statut === 'en-cours' && releve !== null;
      fraicheur.hidden = enCours;
      fraicheur.textContent = releve && index ? TEXTES.fraicheur(heureLisible(releve.luA)) : '';
      lecture.hidden = !enCours;
      if (!enCours) return;
      const etape = etapeDeLaLecture(app.etat.lecture);
      texte.textContent = etape.texte;
      const valeur = etape.total > 0 ? etape.fait / etape.total : null;
      if (valeur === valeurDessinee) return;
      valeurDessinee = valeur;
      jauge.replaceChildren(creerJauge({ valeur, nomAccessible: TEXTES.avancementDeLaLecture }));
    },
  };
}

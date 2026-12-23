/**
 * Le bouton qui relie une carte de l'onglet Constats au tableau des variables (P60). Son libellé et son nom accessible suivent ce que la
 * carte désigne (`nommerLaVue`, comme la puce), et son appui ouvre ou ferme la vue (`Application.voir`, qui l'annonce). La carte montrée se
 * lit sur `Etat.vue`, sa seule source. Aucune carte ne se redessine au changement de vue : son hôte s'abonne et la marque.
 */
import type { ActionDeCarte } from '@ucm-kit/core/referentiel';

import type { Application } from '../application';
import { nommerLaVue } from '../lignesDuTableau';
import { TEXTES } from '../textes';
import type { Designation, Issue } from './designation';

/** L'identifiant de l'action que `GestesDeCarte.action` reçoit au clic, et le nom du signe du bouton. */
export const ACTION_VOIR = 'voir-dans-le-tableau';

export interface LienVersLeTableau {
  /** Le bouton de la carte `carte`, enfoncé si sa vue est ouverte ; `null` : pas de bouton. */
  action(carte: string, issue: Issue): ActionDeCarte | null;
  /** Ouvre la vue de la carte, ou la ferme quand elle est déjà ouverte. */
  basculer(carte: string, designation: Designation): void;
  /** La clé de la carte montrée. */
  ouverte(): string | null;
  /** `rappel` est appelé quand la carte montrée change ; la fonction rendue désabonne. */
  surChangement(rappel: () => void): () => void;
}

/** `apresRendu` suit chaque rendu de l'application : c'est le seul point qui prévient les abonnés, quel que soit le geste qui change la vue. */
export function creerLienVersLeTableau(app: Pick<Application, 'etat' | 'voir'>): LienVersLeTableau & { apresRendu(): void } {
  const abonnes = new Set<() => void>();
  let annoncee: string | null = null;
  const ouverte = (): string | null => app.etat.vue?.carte ?? null;
  return {
    action(carte, issue) {
      const { index } = app.etat;
      if (issue.sorte === 'aucune' || !index) return null;
      const { libelle, nomAccessible } = TEXTES.voirDansLeTableau(nommerLaVue(issue, index, TEXTES.segmentVide).objet);
      return { id: ACTION_VOIR, libelle, nomAccessible, signe: ACTION_VOIR, enfoncee: carte === ouverte() };
    },
    basculer: (carte, designation) => app.voir(carte, designation),
    ouverte,
    surChangement(rappel) {
      abonnes.add(rappel);
      return () => { abonnes.delete(rappel); };
    },
    apresRendu() {
      const carte = ouverte();
      if (carte === annoncee) return;
      annoncee = carte;
      for (const rappel of [...abonnes]) rappel();
    },
  };
}

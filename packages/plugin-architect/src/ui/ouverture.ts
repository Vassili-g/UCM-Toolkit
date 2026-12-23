/**
 * L'ouverture de la fenêtre : l'écran de chargement la couvre jusqu'à la première donnée du mode affiché, puis ne revient pas.
 *
 * Le mode Tokens (`large`) attend les variables, le mode Composant (`etroite`) la sélection. Les deux lectures courent en même temps :
 * celle du mode qui n'est pas affiché ne change ni l'étape montrée ni la fin du chargement. Une lecture échouée ou annulée finit
 * aussi le chargement : la fenêtre dit alors ce qui s'est passé.
 */
import { createEcranDeChargement, type EtapeDuChargement } from 'ucm-plugin-socle/src/ui/EcranDeChargement';

import type { Disposition } from '../fenetre';
import type { UiRequest } from '../messages';
import { TEXTES } from './textes';

export interface OptionsDOuverture {
  readonly racine: HTMLElement;
  /** Le source du logo d'Architect, en SVG. */
  readonly logo: string;
  readonly disposition: () => Disposition;
  readonly envoyer: (message: UiRequest) => void;
}

export interface Ouverture {
  /** Remplace le contenu de la fenêtre, sous l'écran de chargement tant qu'il est là. */
  monter(...elements: HTMLElement[]): void;
  enCours(): boolean;
  /** Montre l'étape d'une lecture du mode `disposition`. */
  suivre(disposition: Disposition, etape: EtapeDuChargement): void;
  /** La première vue du mode `disposition` est rendue : l'écran de chargement se retire et le sandbox l'apprend. */
  montrer(disposition: Disposition): void;
}

export function creerOuverture({ racine, logo, disposition, envoyer }: OptionsDOuverture): Ouverture {
  const ecran = createEcranDeChargement({ logo, marque: 'architect', nomDeLaJauge: TEXTES.avancementDeLaLecture });
  let enCours = true;
  racine.setAttribute('data-chargement', '');
  return {
    monter: (...elements) => racine.replaceChildren(...elements, ...(enCours ? [ecran.element] : [])),
    enCours: () => enCours,
    suivre(mode, etape) {
      if (enCours && mode === disposition()) ecran.suivre(etape);
    },
    montrer(mode) {
      if (!enCours || mode !== disposition()) return;
      enCours = false;
      racine.removeAttribute('data-chargement');
      ecran.terminer();
      envoyer({ type: 'premiere-vue' });
    },
  };
}

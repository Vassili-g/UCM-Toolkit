/**
 * L'écran de chargement de l'ouverture d'un plugin : son logo en gris, animé, puis l'étape en cours, son compte et sa jauge, tant que
 * la première donnée n'est pas prête.
 *
 * Le plugin passe le fichier de sa marque tel quel. La feuille (`langage.css`, « Écran de chargement ») recolore ses formes par leur rang
 * selon `data-logo` et les anime : un logo de plus y ajoute ses règles. Les textes viennent de l'appelant, le socle ne dit rien au designer.
 */
/// <reference path="./svg.d.ts" />
import { creerJauge } from './Jauge';

/** Le délai avant que l'écran apparaisse, et la durée de son fondu : `langage.css` écrit les mêmes valeurs, et un test les compare. */
export const DELAI_D_APPARITION_MS = 120;
export const DUREE_DU_FONDU_MS = 150;

/** L'étape en cours d'une lecture ; `total` à 0 quand le nombre d'éléments n'est pas encore connu. */
export interface EtapeDuChargement {
  readonly texte: string;
  readonly fait: number;
  readonly total: number;
}

export interface OptionsDeLEcranDeChargement {
  /** Le source du logo de la marque, en SVG. */
  readonly logo: string;
  /** Le nom sous lequel la feuille recolore et anime les formes de ce logo. */
  readonly marque: 'exporter' | 'architect';
  readonly nomDeLaJauge: string;
}

export interface EcranDeChargement {
  element: HTMLElement;
  /** Montre l'étape sous le logo. La jauge va et vient tant que `total` vaut 0. */
  suivre(etape: EtapeDuChargement): void;
  /** Retire l'écran : par un fondu s'il est déjà apparu, sans rien montrer sinon. Sans effet au second appel. */
  terminer(): void;
}

export function createEcranDeChargement({ logo, marque, nomDeLaJauge }: OptionsDeLEcranDeChargement): EcranDeChargement {
  const element = document.createElement('div');
  element.className = 'ecran-chargement';
  element.setAttribute('data-logo', marque);
  const dessin = document.createElement('div');
  dessin.className = 'ecran-chargement-logo';
  dessin.setAttribute('aria-hidden', 'true');
  dessin.innerHTML = logo;
  const suivi = document.createElement('div');
  suivi.className = 'ecran-chargement-suivi';
  suivi.hidden = true;
  const texte = document.createElement('p');
  texte.className = 'ecran-chargement-texte';
  const hoteDeLaJauge = document.createElement('div');
  suivi.append(texte, hoteDeLaJauge);
  element.append(dessin, suivi);
  const debut = Date.now();
  /** La valeur dessinée ; `undefined` avant la première étape. Une jauge qui va et vient ne se redessine pas : son mouvement repartirait. */
  let valeurDessinee: number | null | undefined;
  return {
    element,
    suivre(etape) {
      suivi.hidden = false;
      texte.textContent = etape.texte;
      const valeur = etape.total > 0 ? etape.fait / etape.total : null;
      if (valeur === valeurDessinee) return;
      valeurDessinee = valeur;
      hoteDeLaJauge.replaceChildren(creerJauge({ valeur, nomAccessible: nomDeLaJauge }));
    },
    terminer() {
      if (element.hasAttribute('data-fini')) return;
      element.setAttribute('data-fini', '');
      // Avant son délai, l'écran n'a rien montré : un fondu de sortie le ferait paraître un instant.
      if (Date.now() - debut < DELAI_D_APPARITION_MS) element.remove();
      else setTimeout(() => element.remove(), DUREE_DU_FONDU_MS);
    },
  };
}

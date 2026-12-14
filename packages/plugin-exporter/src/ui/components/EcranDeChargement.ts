/**
 * L'écran de chargement de l'ouverture : le logo de l'Exporter, en gris, animé, tant que la première vue n'est pas prête.
 * Le logo est le fichier de la marque, importé tel quel ; la feuille (`styles.css`, « Écran de chargement ») recolore ses
 * formes par leur rang et les anime. L'écran n'a ni texte ni bouton : il ne sert qu'à l'ouverture.
 */
import logo from '../../../../../docs/marque/logos/ucm-exporter.svg';

/** Le délai avant que l'écran apparaisse, et la durée de son fondu : `styles.css` écrit les mêmes valeurs, et un test les compare. */
export const DELAI_D_APPARITION_MS = 120;
export const DUREE_DU_FONDU_MS = 150;

export interface EcranDeChargement {
  element: HTMLElement;
  /** Retire l'écran : par un fondu s'il est déjà apparu, sans rien montrer sinon. Sans effet au second appel. */
  terminer(): void;
}

export function createEcranDeChargement(): EcranDeChargement {
  const element = document.createElement('div');
  element.className = 'ecran-chargement';
  element.setAttribute('aria-hidden', 'true');
  element.innerHTML = logo;
  const debut = Date.now();
  return {
    element,
    terminer() {
      if (element.hasAttribute('data-fini')) return;
      element.setAttribute('data-fini', '');
      // Avant son délai, l'écran n'a rien montré : un fondu de sortie le ferait paraître un instant.
      if (Date.now() - debut < DELAI_D_APPARITION_MS) element.remove();
      else setTimeout(() => element.remove(), DUREE_DU_FONDU_MS);
    },
  };
}

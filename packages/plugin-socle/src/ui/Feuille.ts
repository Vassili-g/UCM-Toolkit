/** La feuille modale commune : étapes, focus clavier, entrée et sortie animées. */

import { creerChevron } from './Chevron';
import { glypheDe } from './Signe';

export interface LibellesDeFeuille {
  retour: string;
  fermer: string;
}

export interface OptionsFeuille {
  titre: string;
  retour?: () => void;
  corps: HTMLElement;
  pied: HTMLElement;
  onFermer: () => void;
  libelles?: Partial<LibellesDeFeuille>;
  /**
   * `'haut'` colle la feuille en haut, avec la marge de page tout autour et une hauteur fixe :
   * seul un élément `liste-changements` du corps défile. Sans l'option, la feuille monte du bas.
   */
  ancrage?: 'haut';
}

export interface ContenuFeuille {
  titre: string;
  retour?: () => void;
  corps: HTMLElement;
  pied: HTMLElement;
  libelles?: Partial<LibellesDeFeuille>;
}

/**
 * Le minuteur de repli du retrait : un peu plus que les 200 ms de la sortie.
 * Sans animation jouée, `animationend` n'arrive pas et la feuille resterait dans le DOM.
 */
const REPLI_DE_SORTIE_MS = 220;

export interface FeuilleUi {
  element: HTMLDivElement;
  remplacer(contenu: ContenuFeuille): void;
  fermer(): void;
}

/**
 * Crée une feuille modale qui garde le focus et le rend à son ouvreur.
 * `fermer()` appelle `onFermer` et rend le focus tout de suite ; le voile ne
 * quitte le DOM qu'après la sortie animée. Pendant ce délai il est inerte : une
 * feuille ouverte entre-temps reste seule à garder le focus.
 */
export function createFeuille(options: OptionsFeuille): FeuilleUi {
  const element = document.createElement('div');
  element.className = 'feuille-voile';
  if (options.ancrage === 'haut') element.classList.add('feuille-voile-haut');

  const dialogue = document.createElement('section');
  dialogue.className = 'feuille';
  dialogue.setAttribute('role', 'dialog');
  dialogue.setAttribute('aria-modal', 'true');

  const entete = document.createElement('header');
  entete.className = 'feuille-entete';
  const titre = document.createElement('h2');
  titre.className = 'feuille-titre';
  titre.id = `feuille-titre-${Math.random().toString(36).slice(2)}`;
  dialogue.setAttribute('aria-labelledby', titre.id);

  const boutonRetour = document.createElement('button');
  boutonRetour.type = 'button';
  boutonRetour.className = 'feuille-retour';
  boutonRetour.setAttribute('aria-label', options.libelles?.retour ?? 'Retour');
  boutonRetour.append(creerChevron('retour'));

  const boutonFermer = document.createElement('button');
  boutonFermer.type = 'button';
  boutonFermer.className = 'feuille-fermer';
  boutonFermer.setAttribute('aria-label', options.libelles?.fermer ?? 'Fermer');
  boutonFermer.textContent = glypheDe('fermer');

  const corps = document.createElement('div');
  corps.className = 'feuille-corps';
  const pied = document.createElement('footer');
  pied.className = 'feuille-pied';

  let fermee = false;
  let retour: (() => void) | undefined;
  let libelleRetour = options.libelles?.retour ?? 'Retour';
  let libelleFermer = options.libelles?.fermer ?? 'Fermer';
  const declencheur = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let dernierFocus: HTMLElement = boutonFermer;

  function fermer() {
    if (fermee) return;
    fermee = true;
    document.removeEventListener('focusin', garderFocusDansLaFeuille, true);
    element.classList.add('sortante');
    element.inert = true;
    if (declencheur?.isConnected) declencheur.focus();
    options.onFermer();
    const minuteur = setTimeout(retirer, REPLI_DE_SORTIE_MS);
    function retirer() {
      clearTimeout(minuteur);
      element.remove();
    }
    dialogue.addEventListener('animationend', (evenement) => {
      if (evenement.target === dialogue) retirer();
    });
  }

  function garderFocusDansLaFeuille(evenement: FocusEvent) {
    if (!(evenement.target instanceof HTMLElement)) return;
    if (dialogue.contains(evenement.target)) {
      dernierFocus = evenement.target;
      return;
    }
    const focusDeRetour = dernierFocus.isConnected ? dernierFocus : boutonFermer;
    focusDeRetour.focus();
  }

  function estVisible(cible: HTMLElement): boolean {
    for (let ancetre: HTMLElement | null = cible; ancetre && ancetre !== dialogue; ancetre = ancetre.parentElement) {
      if (ancetre.hidden || ancetre.inert || ancetre.getAttribute('aria-hidden') === 'true') return false;
    }
    return true;
  }

  function afficher(contenu: ContenuFeuille) {
    titre.textContent = contenu.titre;
    retour = contenu.retour;
    libelleRetour = contenu.libelles?.retour ?? libelleRetour;
    libelleFermer = contenu.libelles?.fermer ?? libelleFermer;
    boutonRetour.setAttribute('aria-label', libelleRetour);
    boutonFermer.setAttribute('aria-label', libelleFermer);
    boutonRetour.hidden = contenu.retour === undefined;
    corps.replaceChildren(contenu.corps);
    pied.replaceChildren(contenu.pied);
  }

  boutonFermer.addEventListener('click', fermer);
  boutonRetour.addEventListener('click', () => retour?.());
  element.addEventListener('click', (evenement) => {
    if (evenement.target === element) fermer();
  });
  element.addEventListener('keydown', (evenement) => {
    if (evenement.key === 'Escape') {
      evenement.preventDefault();
      fermer();
      return;
    }
    if (evenement.key !== 'Tab') return;

    const elements = Array.from(dialogue.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
    )).filter((cible) => cible.tabIndex >= 0 && estVisible(cible));
    if (elements.length === 0) {
      evenement.preventDefault();
      dialogue.focus();
      return;
    }

    const premier = elements[0];
    const dernier = elements[elements.length - 1];
    if (evenement.shiftKey && (document.activeElement === premier || !dialogue.contains(document.activeElement))) {
      evenement.preventDefault();
      dernier.focus();
    } else if (!evenement.shiftKey && (document.activeElement === dernier || !dialogue.contains(document.activeElement))) {
      evenement.preventDefault();
      premier.focus();
    }
  });

  dialogue.tabIndex = -1;
  entete.append(boutonRetour, titre, boutonFermer);
  dialogue.append(entete, corps, pied);
  element.append(dialogue);
  afficher(options);
  document.body.append(element);
  document.addEventListener('focusin', garderFocusDansLaFeuille, true);
  boutonFermer.focus();

  return {
    element,
    remplacer(contenu) {
      if (fermee) return;
      afficher(contenu);
      (contenu.retour ? boutonRetour : boutonFermer).focus();
    },
    fermer,
  };
}

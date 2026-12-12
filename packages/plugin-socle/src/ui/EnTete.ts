/**
 * Ce que l'en-tête d'un plugin partage : le bouton à icône, l'engrenage qui
 * ouvre la configuration, le bouton de retour, et la bascule entre la vue de
 * travail et la configuration. Chaque plugin compose le reste de son en-tête.
 */
import { creerSvgDuSigne } from './Signe';

/**
 * Avec `texte`, le bouton le montre à droite du signe et ce texte est son
 * nom accessible : `etiquette` n'est alors pas posée.
 */
export interface LibellesDuBoutonIcone {
  readonly etiquette: string;
  readonly infobulle: string;
  readonly texte?: string;
}

export type LibellesDeLEngrenage = LibellesDuBoutonIcone;

/**
 * Un bouton fait d'un signe du kit, embarqué en SVG de 12 px : dans le sandbox Figma, le kit distant ne remplace pas
 * toujours les éléments `<i>`. Le texte visible porte le nom accessible ; sans texte, `etiquette` le porte.
 */
export function creerBoutonIcone(
  signe: string,
  libelles: LibellesDuBoutonIcone,
  auClic: () => void,
): HTMLButtonElement {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'icon-button';
  bouton.title = libelles.infobulle;
  const icone = creerSvgDuSigne(signe, 12);
  icone.setAttribute('focusable', 'false');
  bouton.appendChild(icone);
  if (libelles.texte === undefined) {
    bouton.setAttribute('aria-label', libelles.etiquette);
  } else {
    bouton.classList.add('avec-libelle');
    const texte = document.createElement('span');
    texte.textContent = libelles.texte;
    bouton.appendChild(texte);
  }
  bouton.addEventListener('click', () => auClic());
  return bouton;
}

/** Le bouton en forme d'engrenage qui ouvre la configuration ([ENT-21]). */
export function createSettingsButton(
  onSettings: () => void,
  libelles: LibellesDeLEngrenage = { etiquette: 'Ouvrir la configuration', infobulle: 'Configuration' },
): HTMLButtonElement {
  return creerBoutonIcone('reglages', libelles, onSettings);
}

/** Le bouton qui ramène de la configuration à la vue de travail, masqué au départ. */
export function createBackButton(onBack: () => void, libelle = 'Retour'): HTMLButtonElement {
  const backButton = document.createElement('button');
  backButton.type = 'button';
  backButton.className = 'header-back-button';
  backButton.textContent = libelle;
  backButton.hidden = true;
  backButton.addEventListener('click', () => onBack());
  return backButton;
}

/** Les quatre éléments que la bascule montre ou masque. */
export interface ElementsDeBascule {
  travail: HTMLElement;
  configuration: HTMLElement;
  settingsButton: HTMLButtonElement;
  backButton: HTMLButtonElement;
}

/**
 * Montre la configuration : la vue de travail et l'engrenage se masquent, le
 * retour apparaît.
 */
export function montrerConfiguration({ travail, configuration, settingsButton, backButton }: ElementsDeBascule): void {
  travail.hidden = true;
  configuration.hidden = false;
  settingsButton.hidden = true;
  backButton.hidden = false;
}

/** Montre la vue de travail, l'inverse de `montrerConfiguration`. */
export function montrerTravail({ travail, configuration, settingsButton, backButton }: ElementsDeBascule): void {
  configuration.hidden = true;
  travail.hidden = false;
  settingsButton.hidden = false;
  backButton.hidden = true;
}

/** La mention de structure du mode Tokens ouvre la Configuration sans écrire dans Figma. */
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import type { Application } from '../application';
import { TEXTES } from '../textes';

export function creerMentionDeStructure(app: Application): { element: HTMLElement; poser(architecture: string | null, enConfiguration: boolean): void } {
  const T = TEXTES.structureDuFichier;
  const element = document.createElement('p');
  element.className = 'subtitle structure-du-fichier';
  element.hidden = true;
  const libelle = document.createElement('span');
  const changer = createButton({ label: T.changer, onClick: () => app.ouvrirLaConfiguration() });
  changer.className = 'btn-texte';
  changer.setAttribute('aria-label', T.changerAide);
  element.append(libelle, ' ', changer);
  return {
    element,
    poser(architecture, enConfiguration) {
      element.hidden = enConfiguration || (!estHorsUcm(architecture) && architecture !== 'ucm');
      libelle.textContent = estHorsUcm(architecture) ? T.libre : T.ucm;
    },
  };
}

/** Vrai quand le sandbox a annoncé un fichier sans déclaration UCM ; tant qu'il n'a rien annoncé, le fichier compte comme UCM. */
export const estHorsUcm = (architecture: string | null): boolean => architecture === 'absente' || architecture === 'libre';

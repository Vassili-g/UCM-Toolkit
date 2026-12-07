/**
 * La barre du haut de l'Exporter : la bascule entre les modes Tokens et Composant, Actualiser, puis Configuration sans
 * libellé. Dans la configuration, la bascule et Actualiser se masquent, le titre et le retour apparaissent. L'état de la
 * connexion n'a plus de pastille ici : le pied de publication le portera.
 */
import { creerBascule, type BasculeUi } from 'ucm-plugin-socle/src/ui/Bascule';
import { createBackButton, createSettingsButton } from 'ucm-plugin-socle/src/ui/EnTete';
import type { Mode } from '../../messages';
import { TEXTES } from '../textes';

/** Ce que la barre montre ; l'interface le recalcule à chaque message et à chaque geste. */
export interface EtatDeLaBarre {
  /** Le mode pressé dans la bascule. */
  mode: Mode;
  /** Faux sans gestion des tokens : le mode Tokens n'existe pas. */
  bascule: boolean;
  /** Vrai quand le mode courant a une analyse terminée à relancer. */
  actualiser: boolean;
  /** Vrai sur la page de configuration. */
  configuration: boolean;
}

export interface BarreUi {
  element: HTMLDivElement;
  bascule: BasculeUi<Mode>;
  actualiser: HTMLButtonElement;
  settingsButton: HTMLButtonElement;
  backButton: HTMLButtonElement;
  mettreAJour(etat: EtatDeLaBarre): void;
}

export function createBarre(
  { onMode, onActualiser, onSettings, onBack }:
  { onMode: (mode: Mode) => void; onActualiser: () => void; onSettings: () => void; onBack: () => void },
): BarreUi {
  const element = document.createElement('div');
  element.className = 'header';

  const ligne = document.createElement('div');
  ligne.className = 'header-topline';

  const titre = document.createElement('h1');
  titre.className = 'page-title';
  titre.textContent = TEXTES.enTete.configuration;
  titre.hidden = true;

  const bascule = creerBascule<Mode>({
    etiquette: TEXTES.enTete.mode,
    choix: [
      { valeur: 'tokens', libelle: TEXTES.enTete.modeTokens },
      { valeur: 'composant', libelle: TEXTES.enTete.modeComposant },
    ],
    auClic: onMode,
  });

  const actualiser = document.createElement('button');
  actualiser.type = 'button';
  actualiser.className = 'bouton-discret';
  actualiser.textContent = TEXTES.enTete.actualiser;
  actualiser.hidden = true;
  actualiser.addEventListener('click', () => onActualiser());

  const settingsButton = createSettingsButton(onSettings, {
    etiquette: TEXTES.enTete.configuration,
    infobulle: TEXTES.enTete.ouvrirConfiguration,
  });
  const backButton = createBackButton(onBack);

  const lecture = document.createElement('div');
  lecture.className = 'barre-lecture';
  lecture.append(actualiser, settingsButton, backButton);

  ligne.append(titre, bascule.element, lecture);
  element.append(ligne);

  return {
    element,
    bascule,
    actualiser,
    settingsButton,
    backButton,
    mettreAJour({ mode, bascule: avecBascule, actualiser: avecActualiser, configuration }) {
      bascule.poser(mode);
      titre.hidden = !configuration;
      bascule.element.hidden = configuration || !avecBascule;
      actualiser.hidden = configuration || !avecActualiser;
    },
  };
}

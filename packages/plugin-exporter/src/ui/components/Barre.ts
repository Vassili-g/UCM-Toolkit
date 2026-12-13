/**
 * La barre du haut de l'Exporter : la bascule entre les modes Tokens et Composant, Actualiser, puis les Réglages, tous deux en
 * boutons à icône sans libellé. Les Réglages ne la remplacent pas : ils ouvrent une page sous la barre, que son bouton à icône
 * referme. L'état de la connexion n'a pas de pastille ici : le pied de publication le porte.
 */
import { creerBascule, type BasculeUi } from 'ucm-plugin-socle/src/ui/Bascule';
import { createSettingsButton, creerBoutonIcone } from 'ucm-plugin-socle/src/ui/EnTete';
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
}

export interface BarreUi {
  element: HTMLDivElement;
  bascule: BasculeUi<Mode>;
  actualiser: HTMLButtonElement;
  settingsButton: HTMLButtonElement;
  mettreAJour(etat: EtatDeLaBarre): void;
}

export function createBarre(
  { onMode, onActualiser, onSettings }:
  { onMode: (mode: Mode) => void; onActualiser: () => void; onSettings: () => void },
): BarreUi {
  const element = document.createElement('div');
  element.className = 'header';

  const ligne = document.createElement('div');
  ligne.className = 'header-topline';

  const bascule = creerBascule<Mode>({
    etiquette: TEXTES.enTete.mode,
    choix: [
      { valeur: 'tokens', libelle: TEXTES.enTete.modeTokens },
      { valeur: 'composant', libelle: TEXTES.enTete.modeComposant },
    ],
    auClic: onMode,
  });

  const actualiser = creerBoutonIcone('synchroniser', {
    etiquette: TEXTES.enTete.actualiser,
    infobulle: TEXTES.enTete.actualiser,
  }, onActualiser);
  actualiser.hidden = true;

  const settingsButton = createSettingsButton(onSettings, {
    etiquette: TEXTES.enTete.configuration,
    infobulle: TEXTES.enTete.ouvrirConfiguration,
  });

  const lecture = document.createElement('div');
  lecture.className = 'barre-lecture';
  lecture.append(actualiser, settingsButton);

  ligne.append(bascule.element, lecture);
  element.append(ligne);

  return {
    element,
    bascule,
    actualiser,
    settingsButton,
    mettreAJour({ mode, bascule: avecBascule, actualiser: avecActualiser }) {
      bascule.poser(mode);
      bascule.element.hidden = !avecBascule;
      actualiser.hidden = !avecActualiser;
    },
  };
}

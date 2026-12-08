
/** Coquille commune d'une commande : sujet, actions, note et compte rendu. */
import type { ConstatDeRefus } from '../../messages';
import type { BoutonUi, VarianteBouton } from 'ucm-plugin-socle/src/ui/Button';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import type { CompteRenduUi } from './CompteRendu';
import { createCompteRendu, creerCarteDeRefus } from './CompteRendu';

/** État visuel d'une note. La chaîne vide efface la note et la masque. */
export type EtatNote = '' | 'loading' | 'warning' | 'error' | 'success';

export interface OptionsCarteCommande {
  surtitre: string;
  libelleAnalyse: string;
  varianteAnalyse?: VarianteBouton;
  onAnalyser: () => void;
  /** Le fichier du dépôt que les points de cette commande concernent. */
  fichier?: string;
}

/**
 * Ce que l'interface pilote sur la vue d'un mode : la carte des tokens et la vue du composant en donnent chacune une.
 */
export interface VueDeCommande {
  element: HTMLElement;
  compteRendu: CompteRenduUi;
  /** `refus` : la note est un refus ou une consigne du dépôt, rendue par la carte commune. */
  ecrireNote(etat: EtatNote, texte: string | null, refus?: ConstatDeRefus): void;
  /** Avance la jauge d'une note en chargement ; sans effet dans un autre état. */
  ecrireAvancement(fraction: number, fait?: number, total?: number, resteMs?: number): void;
  marquerOccupee(occupee: boolean): void;
  /** Le verdict d'une analyse est arrivé ; `reinitialiser()` et `changerDeSujet()` l'effacent. */
  marquerAnalysee(): void;
  /** Vrai entre le verdict d'une analyse et la réinitialisation de la vue : la barre propose alors Actualiser. */
  estAnalysee(): boolean;
  reinitialiser(): void;
  /** Comme `reinitialiser()`, et oublie les sections que le designer avait ouvertes ou repliées. */
  changerDeSujet(): void;
}

/** La coquille commune de la carte des tokens : un sujet, un bouton d'analyse et une note. */
export interface CarteCommandeUi extends VueDeCommande {
  sujet: HTMLDivElement;
  analyser: BoutonUi;
}

/**
 * Le geste qu'une carte concrète reçoit ; la publication est celle du pied. Son surtitre et son libellé
 * d'analyse sont déclarés par la carte elle-même.
 */
export interface OptionsCarteConcrete {
  onAnalyser: () => void;
}

/**
 * « Environ 8 s restantes », « Environ 1 min restante ». Au-delà de 20 s,
 * l'estimation s'arrondit à 5 s : elle bouge à chaque respiration, et un
 * chiffre qui saute d'une seconde à l'autre se lit comme une erreur.
 */
export function tempsRestant(ms: number): string {
  const secondes = Math.max(1, Math.ceil(ms / 1000));
  const arrondies = secondes > 20 ? Math.round(secondes / 5) * 5 : secondes;
  const [valeur, unite] = arrondies >= 60
    ? [Math.round(secondes / 60), 'min']
    : [arrondies, 's'];
  return `Environ ${valeur} ${unite} ${valeur > 1 ? 'restantes' : 'restante'}`;
}

/** Construit une carte dont l'appelant fournit le sujet et les opérations. */
export function createCarteCommande({
  surtitre,
  libelleAnalyse,
  varianteAnalyse = 'primary',
  onAnalyser,
  fichier,
}: OptionsCarteCommande): CarteCommandeUi {

  const section = document.createElement('section');
  section.className = 'carte-commande';

  const titre = document.createElement('p');
  titre.className = 'carte-surtitre';
  titre.textContent = surtitre;

  const sujet = document.createElement('div');
  sujet.className = 'carte-sujet';

  const analyser = createButton({
    label: libelleAnalyse,
    variant: varianteAnalyse,
    onClick: () => onAnalyser(),
  });
  analyser.hidden = true;

  const note = document.createElement('div');
  note.className = 'note';
  note.setAttribute('role', 'status');
  note.setAttribute('aria-live', 'polite');
  note.hidden = true;

  const noteTexte = document.createElement('span');

  // Le compte et la barre changent à chaque respiration du moteur : hors de la
  // région annoncée, un lecteur d'écran ne lit que le texte de l'étape.
  const noteCompte = document.createElement('span');
  noteCompte.className = 'note-compte';
  noteCompte.setAttribute('aria-hidden', 'true');
  noteCompte.hidden = true;

  const barre = document.createElement('div');
  barre.className = 'note-barre';
  barre.setAttribute('aria-hidden', 'true');
  barre.hidden = true;
  const barreRemplie = document.createElement('div');
  barreRemplie.className = 'note-barre-remplie';
  barre.append(barreRemplie);

  const noteReste = document.createElement('div');
  noteReste.className = 'note-reste';
  noteReste.setAttribute('aria-hidden', 'true');
  noteReste.hidden = true;

  note.append(noteCompte, noteTexte, barre, noteReste);

  const carteDeNote = document.createElement('div');
  carteDeNote.hidden = true;

  const compteRendu = createCompteRendu(fichier === undefined ? {} : { fichier });

  section.append(titre, sujet, analyser, note, carteDeNote, compteRendu.element);

  function ecrireNote(etat: EtatNote, texte: string | null, refus?: ConstatDeRefus) {
    note.dataset.state = etat;
    noteTexte.textContent = texte ?? '';
    const enCarte = refus !== undefined && texte !== null && texte !== '' && (etat === 'error' || etat === 'warning');
    carteDeNote.hidden = !enCarte;
    carteDeNote.replaceChildren(...(enCarte ? [creerCarteDeRefus(etat, texte, refus)] : []));
    note.hidden = !noteTexte.textContent || enCarte;
    if (etat !== 'loading') {
      barre.hidden = true;
      noteCompte.hidden = true;
      noteReste.hidden = true;
      barreRemplie.style.width = '0%';
    }
  }

  function ecrireAvancement(fraction: number, fait?: number, total?: number, resteMs?: number) {
    if (note.dataset.state !== 'loading') return;
    barre.hidden = false;
    barreRemplie.style.width = `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`;
    const compte = fait !== undefined && total !== undefined ? `${fait} / ${total}` : '';
    noteCompte.textContent = compte;
    noteCompte.hidden = !compte;
    noteReste.textContent = resteMs !== undefined ? tempsRestant(resteMs) : '';
    noteReste.hidden = !noteReste.textContent;
  }

  let analysee = false;

  function reinitialiser() {
    analysee = false;
    compteRendu.reinitialiser();
    ecrireNote('', '');
  }

  return {
    element: section,
    sujet,
    analyser,
    compteRendu,
    ecrireNote,
    ecrireAvancement,

    marquerOccupee(occupee: boolean) {
      analyser.disabled = occupee;
    },

    marquerAnalysee() {
      analysee = true;
    },

    estAnalysee: () => analysee,

    reinitialiser,

    changerDeSujet() {
      compteRendu.oublierLesChoix();
      reinitialiser();
    },
  };
}

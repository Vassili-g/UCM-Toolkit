/**
 * La vue du mode Composant, sous la barre et au-dessus du pied. Elle a trois écrans, que ses messages choisissent :
 *
 * - avant toute analyse, l'état vide du socle dit quoi sélectionner ;
 * - pendant l'analyse, le composant est nommé, une jauge avance et une ligne dit l'étape ;
 * - après l'analyse, le composant reste nommé et le compte rendu montre ce que le mode garde (refus du dépôt, consigne des
 *   tokens), chacun par une alerte du socle.
 *
 * Les offres de création des règles d'usage restent sous le nom. Le sujet affiché est le dernier composant analysé : une
 * sélection hors composant ne l'efface pas.
 */
import type { Cible } from '../../cible';
import type { ConstatDeRefus, PluginMessage } from '../../messages';
import type { Offre } from 'ucm-plugin-socle/src/composant/template/sources';
import { MAITRES_DU_KIT_DE_REGLES } from '@ucm-kit/core/referentiel';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerResultat } from 'ucm-plugin-socle/src/ui/Changement';
import { creerEtatVide } from 'ucm-plugin-socle/src/ui/EtatVide';
import { creerJauge } from 'ucm-plugin-socle/src/ui/Jauge';
import { TEXTES } from '../textes';
import type { EtatNote, VueDeCommande } from './CarteCommande';
import { createCompteRendu, creerAlerteDeNote, creerCarteDeRefus } from './CompteRendu';
import { ecrireLaCible } from './citations';

/** Le message de cible, dépouillé de son enveloppe. */
type MessageCible = Extract<PluginMessage, { type: 'cible' }>;

/** Ce que le routeur UI pilote sur la vue du composant. */
export interface VueComposantUi extends VueDeCommande {
  /** Pose le sujet reçu. Faux quand le message est écarté : une sélection sans sujet ne remplace pas le sujet affiché. */
  afficher(message: MessageCible): boolean;
  /** La page que le parcours des règles charge, sur le nombre à charger. */
  suivreLaRecherche(rang: number, total: number): void;
}

/** La vue du composant porte un geste, la création des règles. */
export interface OptionsVueComposant {
  onCreer: () => void;
}

/**
 * Où mène la note d'une page sans source.
 *
 * Une équipe qui vient d'installer le plugin n'a aucune instance de
 * « .componentRules » à copier : le kit de règles publié sur la Community lui
 * donne les trois maîtres (`docs/guides/KIT-DE-REGLES.md`).
 */
const LIEN_DU_KIT = 'https://www.figma.com/community/file/1684536749543631522';

function memeCible(avant: Cible | null, apres: Cible | null): boolean {
  if (!avant || !apres) return avant === apres;
  return avant.nom === apres.nom && avant.genre === apres.genre && JSON.stringify(avant.mention) === JSON.stringify(apres.mention);
}

/** L'étape en cours : son texte, la part faite de 0 à 1 (`null` tant que le moteur n'en a rien dit) et le compte de la boucle. */
interface Progression {
  texte: string;
  fraction: number | null;
  compte: { fait: number; total: number } | null;
}

/** Ce que le sandbox a écrit à la fin d'une opération : un refus, la consigne d'un verdict, le succès d'une création. */
interface Note {
  etat: Exclude<EtatNote, '' | 'loading'>;
  texte: string;
  refus?: ConstatDeRefus;
}

export function createVueComposant({ onCreer }: OptionsVueComposant): VueComposantUi {
  const element = document.createElement('div');
  element.className = 'vue-composant';

  const vide = creerEtatVide(TEXTES.composant.vide, true);

  const nom = document.createElement('div');
  nom.className = 'cible-nom';

  const detail = document.createElement('div');
  detail.className = 'cible-detail';

  /** La liste des variantes que la mention du nom déplie : un frère du nom, posé seulement quand la mention en a une. */
  let listeDesVariantes: HTMLElement | null = null;

  const avertissement = document.createElement('p');
  avertissement.className = 'cible-avertissement';
  avertissement.hidden = true;

  const sujet = document.createElement('div');
  sujet.className = 'sujet-composant';
  sujet.append(nom, detail, avertissement);

  const creer = createButton({
    label: 'Créer les règles d’usage',
    variant: 'secondary',
    onClick: () => onCreer(),
  });
  creer.hidden = true;

  // Le parcours des autres pages court encore : le bouton ne peut rien promettre,
  // et cette note dit pourquoi il est inactif.
  const recherche = document.createElement('p');
  recherche.className = 'creation-sans-source';
  recherche.hidden = true;
  const texteDeRecherche = document.createElement('span');
  const phraseDeRecherche = (rang?: number, total?: number): string => 'Recherche de vos règles dans les autres pages du document'
    + `${rang !== undefined ? ` (page ${rang} sur ${total})` : ''}…`;
  texteDeRecherche.textContent = phraseDeRecherche();
  recherche.append(texteDeRecherche);

  const sansSource = document.createElement('p');
  sansSource.className = 'creation-sans-source';
  sansSource.hidden = true;
  // Le geste vise cette page, et pas une autre : le parcours ne repart pas de
  // lui-même, alors que le relevé de la page active voit une instance collée
  // dès le changement de sélection.
  sansSource.textContent = `Le modèle de règles « ${MAITRES_DU_KIT_DE_REGLES.conteneur} » est absent du document. `
    + 'Copiez une instance depuis le kit de règles et collez-la sur cette page. ';

  /** Le lien vers le kit, que les deux notes portent. */
  function lienDuKit(): HTMLAnchorElement {
    const lien = document.createElement('a');
    lien.className = 'creation-lien';
    lien.href = LIEN_DU_KIT;
    lien.textContent = 'Ouvrir le kit de règles';
    // Une iframe de plugin n'a pas de navigateur : seul le sandbox ouvre un lien.
    lien.addEventListener('click', (evenement) => {
      evenement.preventDefault();
      parent.postMessage({ pluginMessage: { type: 'open-external', url: LIEN_DU_KIT } }, '*');
    });
    return lien;
  }

  // La recherche porte le même lien : une équipe qui n'a aucune source attend
  // sinon la fin du parcours avant de savoir quoi faire.
  recherche.append(' ', lienDuKit());
  sansSource.append(lienDuKit());

  const progressionBloc = document.createElement('div');
  progressionBloc.className = 'progression';
  progressionBloc.hidden = true;
  const ligne = document.createElement('p');
  ligne.className = 'progression-ligne';
  ligne.setAttribute('role', 'status');
  ligne.setAttribute('aria-live', 'polite');

  const notes = document.createElement('div');
  notes.className = 'groupe-liste';
  notes.hidden = true;

  const compteRendu = createCompteRendu();

  element.append(vide, sujet, creer, recherche, sansSource, progressionBloc, notes, compteRendu.element);

  let cibleAffichee: Cible | null = null;
  let selectionAffichee: string | undefined;

  let analysee = false;
  let occupee = false;
  /** Ce que le document laisse créer, `null` quand rien n'est à proposer. */
  let offre: Offre | 'creer-internes' | null = null;
  let progression: Progression | null = null;
  let note: Note | null = null;

  function rafraichir() {
    creer.setLabel(offre === 'creer-internes' ? 'Créer les règles des composants internes' : 'Créer les règles d’usage');
    creer.hidden = offre === null;
    // Un document sans source ne porte rien à copier, et un parcours inachevé ne
    // sait pas encore s'il en porte : le geste reste montré pour que la note en
    // dise la cause, et inactif pour qu'il ne mente pas.
    creer.disabled = occupee || offre === 'sans-source' || offre === 'document-sans-source';
    recherche.hidden = offre !== 'sans-source';
    sansSource.hidden = offre !== 'document-sans-source';

    sujet.hidden = cibleAffichee === null;
    // Une alerte sans sujet (un refus avant tout composant lisible) remplace l'invite : elle dit déjà pourquoi rien ne s'affiche.
    vide.hidden = cibleAffichee !== null || progression !== null || note !== null;

    progressionBloc.hidden = progression === null;
    if (progression) {
      ligne.textContent = progression.compte
        ? TEXTES.composant.lecture(progression.texte, progression.compte.fait, progression.compte.total)
        : progression.texte;
      progressionBloc.replaceChildren(creerJauge({ valeur: progression.fraction, nomAccessible: ligne.textContent }), ligne);
    }
    notes.hidden = note === null;
    if (note === null) {
      notes.replaceChildren();
    } else if (note.etat === 'success') {
      notes.replaceChildren(creerResultat(note.texte));
    } else if (note.refus) {
      notes.replaceChildren(creerCarteDeRefus(note.etat, note.texte, note.refus));
    } else {
      notes.replaceChildren(creerAlerteDeNote(note.etat === 'error' ? 'bloquant' : 'verifier', note.texte));
    }
  }

  return {
    element,
    compteRendu,

    marquerOccupee(valeur: boolean) {
      occupee = valeur;
      rafraichir();
    },

    afficher(message: MessageCible) {
      const { cible, avertissement: texte } = message;
      // Un calque, une page ou le vide : le sandbox n'a pas de sujet à annoncer, et celui qui est affiché reste.
      if (cible === null && !message.selectionId && cibleAffichee !== null) return false;
      const change = message.selectionId !== selectionAffichee || !memeCible(cibleAffichee, cible);
      selectionAffichee = message.selectionId;
      cibleAffichee = cible;

      if (cible) {
        // Le second message d'un même sujet ne redessine pas la mention : une liste dépliée reste dépliée.
        if (change || !nom.firstChild) {
          listeDesVariantes?.remove();
          listeDesVariantes = ecrireLaCible(nom, cible.mention);
          if (listeDesVariantes) nom.after(listeDesVariantes);
        }
        detail.textContent = message.detail ?? '';
      } else {
        listeDesVariantes?.remove();
        listeDesVariantes = null;
        nom.replaceChildren();
        detail.textContent = '';
      }
      avertissement.textContent = texte ?? '';
      avertissement.hidden = !texte;
      offre = cible ? message.offre ?? null : null;

      // Un autre sujet : le résultat de l'analyse précédente et les choix d'ouverture du compte rendu ne valent plus pour lui. La
      // jauge d'une analyse en cours reste, car le sandbox annonce le sujet après le début de l'analyse.
      if (change) {
        analysee = false;
        note = null;
        compteRendu.oublierLesChoix();
        compteRendu.reinitialiser();
      }
      rafraichir();
      return true;
    },

    marquerAnalysee() {
      analysee = true;
      rafraichir();
    },

    estAnalysee: () => analysee,

    ecrireNote(etat: EtatNote, texte: string | null, refus?: ConstatDeRefus) {
      if (etat === 'loading') {
        const memeEtape = progression?.texte === texte;
        progression = { texte: texte ?? '', fraction: progression?.fraction ?? null, compte: memeEtape ? progression!.compte : null };
        note = null;
      } else {
        progression = null;
        note = etat === '' || !texte ? null : { etat, texte, ...(refus ? { refus } : {}) };
      }
      rafraichir();
    },

    ecrireAvancement(fraction: number, fait?: number, total?: number) {
      if (!progression) return;
      progression.fraction = fraction;
      progression.compte = fait !== undefined && total !== undefined ? { fait, total } : null;
      rafraichir();
    },

    suivreLaRecherche(rang: number, total: number) {
      texteDeRecherche.textContent = phraseDeRecherche(rang, total);
      if (progression) {
        progression = { texte: texteDeRecherche.textContent, fraction: progression.fraction, compte: null };
        rafraichir();
      }
    },

    /** Sans résultat, le même sujet s'analyse de nouveau. */
    reinitialiser() {
      analysee = false;
      progression = null;
      note = null;
      compteRendu.reinitialiser();
      rafraichir();
    },

    /** Un autre dépôt : le résultat s'efface, et les choix d'ouverture avec lui. */
    changerDeSujet() {
      compteRendu.oublierLesChoix();
      this.reinitialiser();
    },
  };
}

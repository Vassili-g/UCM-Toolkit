/**
 * Le pied de publication de l'Exporter : la zone de publication du socle (`creerPiedDePublication`), à laquelle l'Exporter donne
 * ses états, sa destination et le contenu de son tiroir. Une rangée dit la destination (un dépôt et sa branche, ou le poste) et
 * ouvre le tiroir ; la suivante dit l'état et porte l'unique bouton primaire, Publier vers un dépôt, Télécharger sur ce poste.
 * Sous la destination, des notes en clair : une alerte du choix, la raison d'un bouton grisé, le repli vers le poste, la
 * connexion refusée du dépôt actif. L'interface lui donne l'état à montrer ; il ne décide de rien.
 */
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerAlerte } from 'ucm-plugin-socle/src/ui/Alerte';
import {
  creerPiedDePublication,
  creerSelecteurDeDestination,
  creerTiroirDeDestination,
  poserLaDestination,
  type OptionsDeLEtatDuPied,
  type SigneDeDestination,
} from 'ucm-plugin-socle/src/ui/Publication';
import { TEXTES } from '../textes';
import type { JugementTransmis } from '../../messages';
import type { VueDuTiroir } from './ListeDesDepots';

/** Pourquoi le bouton est grisé, quand l'interface le sait. */
export type RaisonDuPied =
  | 'rien-a-publier'
  | 'aucune-collection'
  | 'choix-non-lu'
  | 'depot-non-lu'
  | 'cible-illisible'
  | 'library-illisible'
  | Exclude<JugementTransmis, 'valide'>;

const TEXTE_DE_RAISON: Record<RaisonDuPied, string> = {
  'rien-a-publier': TEXTES.publication.raisons.rienAPublier,
  'aucune-collection': TEXTES.publication.raisons.aucuneCollection,
  'choix-non-lu': TEXTES.publication.raisons.choixNonLu,
  'depot-non-lu': TEXTES.publication.raisons.depotNonLu,
  'cible-illisible': TEXTES.publication.raisons.cibleIllisible,
  'library-illisible': TEXTES.publication.raisons.libraryIllisible,
  absent: TEXTES.publication.sceau.absent.court,
  'perime-empreinte': TEXTES.publication.sceau['perime-empreinte'].court,
  'perime-ignores': TEXTES.publication.sceau['perime-ignores'].court,
  'perime-version': TEXTES.publication.sceau['perime-version'].court,
  'illisible': TEXTES.publication.sceau.illisible.court,
  futur: TEXTES.publication.sceau.futur.court,
  'declaration-illisible': TEXTES.publication.raisons.declarationIllisible,
};

/** Où l'export ira : un dépôt et sa branche, ou le poste. */
export interface DestinationDuPied {
  signe: SigneDeDestination;
  nom: string;
  /** La branche du dépôt ; absente sur le poste. */
  branche?: string;
  /** Pourquoi l'export est téléchargé alors qu'aucun dépôt n'est visé ; absent quand le designer a choisi le poste. */
  repli: string | null;
  /** Le texte de la connexion refusée du dépôt actif, `null` quand elle va bien ou n'est pas lue. */
  connexion: string | null;
  /** L'état de la connexion du dépôt actif, que le point du sélecteur dit ; absent sur le poste. */
  point?: 'connected' | 'checking' | 'disconnected' | null;
}

/** Le poste, tant que le sandbox n'a pas dit autre chose. */
export const DESTINATION_PAR_DEFAUT: DestinationDuPied = { signe: 'telecharger', nom: TEXTES.destination.surCePoste, repli: null, connexion: null };

export type EtatDuPied =
  | { sorte: 'publie' }
  | { sorte: 'pret'; quoi: string; libelle?: string }
  | { sorte: 'en-cours'; quoi: string }
  /** Un point à corriger : l'état est un bouton quand l'interface sait montrer le constat. */
  | { sorte: 'bloque'; quoi: string; cliquable?: true }
  /**
   * `telecharger` : le pied garde un téléchargement du contenu affiché, car le choix ou le dépôt n'est pas lu. `chargement` : une
   * lecture ou une vérification tourne, l'état porte l'anneau.
   */
  | { sorte: 'desactive'; quoi: string; raison: RaisonDuPied | null; alerte?: string; telecharger?: true; chargement?: true }
  | { sorte: 'alerte'; quoi: string; alerte: string; libelle?: string }
  | { sorte: 'resultat'; texte: string; ouvrir?: { url: string } };

/** Ce que le tiroir contient : les trois vues, et la vue qu'un clic sur la destination ouvre. */
export interface VuesDuTiroir {
  destination: HTMLElement;
  gestion: HTMLElement;
  ajout: () => HTMLElement;
  parDefaut: () => VueDuTiroir;
}

export interface PiedDePublicationUi {
  element: HTMLElement;
  /** `null` cache le pied. */
  mettreAJour(etat: EtatDuPied | null): void;
  poserLaDestination(destination: DestinationDuPied): void;
  /** Vrai quand rien ne doit partir : la destination et les actions se grisent, le tiroir se referme. */
  geler(gele: boolean): void;
  /** Ouvre le tiroir sur cette vue, ou change la vue d'un tiroir ouvert. */
  montrerLaVue(vue: VueDuTiroir): void;
  tiroirOuvert(): boolean;
  /** Referme le tiroir et rend le focus à la destination. */
  fermerLeTiroir(): void;
  /** Le bouton principal, pour lui rendre le focus. */
  bouton(): HTMLButtonElement | null;
}

export interface OptionsDuPied {
  onPublier: () => void;
  onTelecharger: () => void;
  onOuvrir: (url: string) => void;
  /** Le clic sur l'état bloqué : montrer le constat. */
  onBlocage: () => void;
  /** Le clic sur la connexion refusée : ouvrir la gestion des dépôts sur le dépôt en échec. */
  onConnexion: () => void;
  vues: VuesDuTiroir;
}

const TITRE_DE_LA_VUE: Record<VueDuTiroir, string> = {
  destination: TEXTES.destination.titre,
  ajout: TEXTES.depots.ajouterTitre,
  gestion: TEXTES.depots.gererTitre,
};

function note(texte: string): HTMLParagraphElement {
  const ligne = document.createElement('p');
  ligne.className = 'pub-repli';
  ligne.textContent = texte;
  return ligne;
}

export function createPiedDePublication({ onPublier, onTelecharger, onOuvrir, onBlocage, onConnexion, vues }: OptionsDuPied): PiedDePublicationUi {
  let destination = DESTINATION_PAR_DEFAUT;
  let dernier: EtatDuPied | null = null;
  let gele = false;
  /** La vue qu'un appel de l'interface impose à la prochaine ouverture. */
  let imposee: VueDuTiroir | null = null;

  const selecteur = creerSelecteurDeDestination(options(destination));
  const tiroir = creerTiroirDeDestination({
    id: 'tiroir-de-destination',
    titre: TEXTES.destination.titre,
    libelleFermer: TEXTES.destination.fermer,
    contenu: [],
  });

  function options({ signe, nom, branche }: DestinationDuPied) {
    return {
      signe,
      nom,
      ...(branche !== undefined ? { detail: branche } : {}),
      nomAccessible: TEXTES.destination.nomAccessible(nom, branche),
      infobulle: TEXTES.destination.infobulle(nom, branche),
    };
  }

  /** Le sélecteur du socle, puis le point de connexion juste après le nom : sa couleur dit l'état, son infobulle le libellé de l'état. */
  function poserLeSelecteur(nouvelle: DestinationDuPied): void {
    poserLaDestination(selecteur, options(nouvelle));
    const etat = nouvelle.point;
    if (!etat) return;
    const libelle = TEXTES.destination.connexion[etat];
    const point = document.createElement('span');
    point.className = 'point-de-connexion';
    point.setAttribute('data-state', etat);
    point.title = libelle;
    selecteur.querySelector('.nom-de-destination')!.after(point);
    selecteur.title += `, ${libelle.toLowerCase()}`;
  }

  function contenuDeLaVue(vue: VueDuTiroir): HTMLElement {
    return vue === 'ajout' ? vues.ajout() : vues[vue];
  }
  function poserLaVue(vue: VueDuTiroir): void {
    tiroir.poser(TITRE_DE_LA_VUE[vue], [contenuDeLaVue(vue)]);
  }

  const zone = creerPiedDePublication({
    etat: 'attente',
    texteEtat: '',
    libellePublier: TEXTES.destination.surCePoste,
    auPublier: onPublier,
    selecteur,
    tiroir,
    nomAccessible: TEXTES.destination.titre,
    auOuvrirLeTiroir: () => {
      poserLaVue(imposee ?? vues.parDefaut());
      imposee = null;
    },
  });
  const element = zone.element;
  element.hidden = true;
  const notes = document.createElement('div');
  notes.className = 'pub-notes';
  element.insertBefore(notes, element.children[1]);

  const libelleParDefaut = () => (destination.signe === 'telecharger' ? TEXTES.publication.telecharger : TEXTES.publication.publier);

  function afficher(): void {
    const etat = dernier;
    element.hidden = etat === null;
    const nouvellesNotes: Node[] = [];
    const parDefaut = libelleParDefaut();
    let socle: Partial<OptionsDeLEtatDuPied> = { gele, chargement: false, actionSecondaire: null, infobulleDeLEtat: undefined, auClicSurLeBlocage: undefined, libellePublier: parDefaut };
    if (etat === null) {
      zone.poser({ ...socle, etat: 'attente', texteEtat: '' });
      notes.replaceChildren();
      return;
    }
    if (etat.sorte === 'publie') socle = { ...socle, etat: 'publie', texteEtat: TEXTES.publication.publie };
    else if (etat.sorte === 'resultat') {
      const { ouvrir } = etat;
      socle = {
        ...socle,
        etat: 'publie',
        texteEtat: TEXTES.publication.publie,
        infobulleDeLEtat: etat.texte,
        actionSecondaire: ouvrir ? { libelle: TEXTES.publication.ouvrir, auClic: () => onOuvrir(ouvrir.url) } : null,
      };
    } else if (etat.sorte === 'en-cours') socle = { ...socle, etat: 'envoi', texteEtat: TEXTES.composant.publicationEnCours };
    else if (etat.sorte === 'bloque') {
      socle = {
        ...socle,
        etat: 'bloque',
        texteEtat: etat.quoi,
        infobulleDuBlocage: TEXTES.destination.voirLePoint,
        auClicSurLeBlocage: etat.cliquable ? onBlocage : undefined,
      };
    } else if (etat.sorte === 'pret') socle = { ...socle, etat: 'pret', texteEtat: etat.quoi, libellePublier: etat.libelle ?? parDefaut };
    else if (etat.sorte === 'alerte') {
      nouvellesNotes.push(creerAlerte('verifier', { titre: etat.alerte }));
      socle = { ...socle, etat: 'pret', texteEtat: etat.quoi, libellePublier: etat.libelle ?? parDefaut };
    } else {
      if (etat.alerte) nouvellesNotes.push(creerAlerte('verifier', { titre: etat.alerte }));
      if (etat.raison) nouvellesNotes.push(note(TEXTE_DE_RAISON[etat.raison]));
      socle = {
        ...socle,
        etat: 'attente',
        texteEtat: etat.quoi,
        infobulleDeLEtat: etat.quoi,
        chargement: etat.chargement === true,
        actionSecondaire: etat.telecharger ? { libelle: TEXTES.publication.telecharger, auClic: onTelecharger } : null,
      };
    }
    if (destination.repli) nouvellesNotes.push(note(destination.repli));
    if (destination.connexion) {
      const lien = createButton({ label: destination.connexion, variant: 'texte', onClick: onConnexion });
      lien.classList.add('pub-connexion');
      nouvellesNotes.push(lien);
    }
    notes.replaceChildren(...nouvellesNotes);
    zone.poser(socle);
  }

  function montrerLaVue(vue: VueDuTiroir): void {
    if (selecteur.getAttribute('aria-expanded') === 'true') {
      poserLaVue(vue);
      const premier = tiroir.corps.querySelector('input');
      (premier ?? tiroir.fermer).focus();
      return;
    }
    imposee = vue;
    zone.ouvrirLeTiroir();
    imposee = null;
  }

  return {
    element,
    mettreAJour(etat) {
      dernier = etat;
      if (etat === null) zone.fermerLeTiroir();
      afficher();
    },
    poserLaDestination(nouvelle) {
      if (JSON.stringify(nouvelle) === JSON.stringify(destination)) return;
      destination = nouvelle;
      poserLeSelecteur(nouvelle);
      afficher();
    },
    geler(valeur) {
      if (valeur === gele) return;
      gele = valeur;
      afficher();
    },
    montrerLaVue,
    tiroirOuvert: () => selecteur.getAttribute('aria-expanded') === 'true',
    fermerLeTiroir() {
      zone.fermerLeTiroir();
      selecteur.focus();
    },
    bouton: () => element.querySelector('.pied-de-publication-ligne .btn-primary') as HTMLButtonElement | null,
  };
}

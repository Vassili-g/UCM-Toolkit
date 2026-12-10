/**
 * Le pied de publication : un bloc fixe, hors de la zone qui défile. Il dit ce qui part, la destination (un lien vers la
 * configuration) et porte l'unique bouton d'action. L'interface lui donne l'état à montrer ; il ne décide de rien.
 */
import { createButton, type BoutonUi } from 'ucm-plugin-socle/src/ui/Button';
import { creerAlerte, creerLienExterne, creerIcone } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerResultat } from 'ucm-plugin-socle/src/ui/Changement';
import { TEXTES } from '../textes';
import type { JugementTransmis } from '../../messages';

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
  illisible: TEXTES.publication.sceau.illisible.court,
  futur: TEXTES.publication.sceau.futur.court,
  'declaration-illisible': TEXTES.publication.raisons.declarationIllisible,
};

/** Où l'export ira : l'état de la connexion, ou le nom du fichier téléchargé. */
export interface DestinationDuPied {
  libelle: string;
  /** Vrai en export local : le libellé est le nom du fichier et le bouton télécharge. */
  fichier?: boolean;
  /** Pourquoi l'export est téléchargé alors qu'un dépôt était visé ; absent quand le designer a choisi l'export local. */
  repli?: string | null;
}

export type EtatDuPied =
  | { sorte: 'publie'; destination: DestinationDuPied }
  | { sorte: 'pret'; quoi: string; destination: DestinationDuPied; libelle?: string }
  | { sorte: 'en-cours'; quoi: string; destination: DestinationDuPied }
  /** `telecharger` : le pied garde un téléchargement du contenu affiché, car le choix ou le dépôt n'est pas lu. */
  | { sorte: 'desactive'; quoi: string; destination: DestinationDuPied; raison: RaisonDuPied | null; alerte?: string; telecharger?: true }
  | { sorte: 'alerte'; quoi: string; destination: DestinationDuPied; alerte: string; libelle?: string }
  | { sorte: 'resultat'; texte: string; destination: DestinationDuPied; ouvrir?: { url: string } };

export interface PiedDePublicationUi {
  element: HTMLElement;
  /** `null` cache le pied. */
  mettreAJour(etat: EtatDuPied | null): void;
  /** Le bouton principal, pour lui rendre le focus. */
  bouton(): BoutonUi | null;
}

export interface OptionsDuPied {
  onPublier: () => void;
  onTelecharger: () => void;
  onDestination: () => void;
  onOuvrir: (url: string) => void;
}

export function createPiedDePublication({ onPublier, onTelecharger, onDestination, onOuvrir }: OptionsDuPied): PiedDePublicationUi {
  const element = document.createElement('div');
  element.className = 'pied-publication';
  element.hidden = true;
  let principal: BoutonUi | null = null;

  function destination({ libelle, fichier, repli }: DestinationDuPied): Node[] {
    const lien = document.createElement('button');
    lien.type = 'button';
    lien.className = 'pub-depot';
    lien.setAttribute('title', TEXTES.publication.ouvrirConfiguration);
    if (fichier) lien.dataset.fichier = 'oui';
    lien.textContent = libelle;
    lien.addEventListener('click', () => onDestination());
    const noeuds: Node[] = [lien];
    if (repli) {
      const raison = document.createElement('p');
      raison.className = 'pub-repli';
      raison.textContent = repli;
      noeuds.push(raison);
    }
    return noeuds;
  }

  function quoi(texte: string): HTMLSpanElement {
    const ligne = document.createElement('span');
    ligne.className = 'pub-quoi';
    ligne.textContent = texte;
    return ligne;
  }

  function action(libelle: string, actif: boolean): BoutonUi {
    principal = createButton({ label: libelle, variant: 'primary', disabled: !actif, onClick: () => onPublier() });
    return principal;
  }

  /** Le bouton du résultat : secondaire, avec le signe des liens qui sortent du plugin. */
  function ouvrir(url: string): BoutonUi {
    const bouton = createButton({ label: TEXTES.publication.ouvrir, variant: 'secondary', onClick: () => onOuvrir(url) });
    const signe = creerLienExterne('').querySelector('svg');
    if (signe) bouton.append(signe);
    principal = null;
    return bouton;
  }

  return {
    element,
    bouton: () => principal,

    mettreAJour(etat: EtatDuPied | null) {
      principal = null;
      element.hidden = etat === null;
      if (etat === null) {
        element.replaceChildren();
        return;
      }
      element.dataset.etat = etat.sorte;
      const libelleParDefaut = etat.destination.fichier ? TEXTES.publication.telecharger : TEXTES.publication.publier;
      const enfants: Node[] = [];

      if (etat.sorte === 'publie') {
        const ligne = quoi(TEXTES.publication.publie);
        ligne.classList.add('tenu');
        ligne.replaceChildren(creerIcone('tenu'), TEXTES.publication.publie);
        enfants.push(ligne, ...destination(etat.destination), action(libelleParDefaut, false));
      } else if (etat.sorte === 'resultat') {
        enfants.push(creerResultat(etat.texte), ...destination(etat.destination));
        if (etat.ouvrir) enfants.push(ouvrir(etat.ouvrir.url));
      } else {
        if (etat.sorte === 'alerte' || (etat.sorte === 'desactive' && etat.alerte)) enfants.push(creerAlerte('verifier', { titre: etat.alerte }));
        const raison = etat.sorte === 'desactive' && etat.raison ? TEXTE_DE_RAISON[etat.raison] : null;
        enfants.push(quoi(raison ?? etat.quoi), ...destination(etat.destination));
        if (etat.sorte === 'en-cours') enfants.push(action(TEXTES.publication.enCours, false));
        else if (etat.sorte === 'desactive') {
          enfants.push(action(libelleParDefaut, false));
          if (etat.telecharger) enfants.push(createButton({ label: TEXTES.publication.telecharger, variant: 'secondary', onClick: () => onTelecharger() }));
        }
        else enfants.push(action(etat.libelle ?? libelleParDefaut, true));
      }
      element.replaceChildren(...enfants);
    },
  };
}

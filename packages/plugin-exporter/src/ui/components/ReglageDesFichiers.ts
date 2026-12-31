/**
 * Le réglage « Fichiers pour le code » des Réglages (P52, 4.3), sous « Gérer les tokens » : un interrupteur, puis, allumé, le format et
 * le découpage en choix segmentés et le dossier. Le réglage est celui que le plugin range pour le dépôt actif, sauf quand
 * `ucm.config.json` du dépôt déclare ses propres fichiers : l'écran le montre alors, grisé, sans rien envoyer. Chaque geste envoie le
 * réglage entier ; le sandbox le range, ou le refuse en nommant ses champs.
 */
import { creerBascule, type BasculeUi } from 'ucm-plugin-socle/src/ui/Bascule';
import { creerChamp } from 'ucm-plugin-socle/src/ui/Champ';
import { createInterrupteur } from 'ucm-plugin-socle/src/ui/Interrupteur';
import type { ReglageDuPlugin, SortiesDuContenu } from '../../tokens/sorties';
import { TEXTES } from '../textes';

const T = TEXTES.sorties.reglage;

export interface ReglageDesFichiersUi {
  element: HTMLDivElement;
  /**
   * Le dépôt actif, ou `null` sans dépôt actif, en export local ou sans gestion des tokens : le réglage se masque. Un autre dépôt
   * efface ce que le réglage savait du précédent.
   */
  poserLeDepot(depot: { id: string; nom: string } | null): void;
  /** Le réglage rangé pour le dépôt, et les champs que le dernier envoi a fait refuser. Un message d'un autre dépôt est ignoré. */
  recevoirLeReglage(message: { depot: string; reglage: ReglageDuPlugin; champsInvalides: string[] }): void;
  /** La provenance du réglage effectif : celui du dépôt l'emporte et se montre grisé. */
  recevoirLesSorties(sorties: SortiesDuContenu | undefined): void;
}

function choixSegmente<Valeur extends string>(
  libelle: string, choix: readonly [{ valeur: Valeur; libelle: string }, { valeur: Valeur; libelle: string }], auClic: (valeur: Valeur) => void,
): { element: HTMLDivElement; bascule: BasculeUi<Valeur> } {
  const element = document.createElement('div');
  element.className = 'reglage-choix';
  const titre = document.createElement('span');
  titre.className = 'field-label';
  titre.textContent = libelle;
  const bascule = creerBascule<Valeur>({ etiquette: libelle, choix, auClic });
  element.append(titre, bascule.element);
  return { element, bascule };
}

export function creerReglageDesFichiers({ auRegler }: { auRegler: (reglage: ReglageDuPlugin) => void }): ReglageDesFichiersUi {
  let depot: { id: string; nom: string } | null = null;
  let reglage: ReglageDuPlugin | null = null;
  /** Le premier réglage que le dépôt déclare, quand `ucm.config.json` règle ses fichiers. */
  let impose: ReglageDuPlugin | null = null;
  let invalides: string[] = [];

  /** Le premier réglage connu : le champ le montre, que des champs refusés l'accompagnent ou non. */
  function adopter(recu: ReglageDuPlugin): void {
    reglage = recu;
    dossier.saisie.value = recu.dossier;
  }

  function emettre(suite: Partial<ReglageDuPlugin>): void {
    if (reglage === null || impose !== null) return;
    reglage = { ...reglage, ...suite };
    invalides = [];
    rendre();
    auRegler(reglage);
  }

  const interrupteur = createInterrupteur('fichiers-code', T.libelle, '', (actif) => emettre({ actif }));
  const element = interrupteur.element;
  element.hidden = true;
  const aide = element.querySelector('.field-help') as HTMLElement;

  const format = choixSegmente(T.format, [
    { valeur: 'typescript', libelle: TEXTES.sorties.formats.typescript },
    { valeur: 'json', libelle: TEXTES.sorties.formats.json },
  ], (valeur) => emettre({ format: valeur }));
  const decoupage = choixSegmente(T.decoupage, [
    { valeur: 'type', libelle: T.decoupages.type },
    { valeur: 'fichier-unique', libelle: T.decoupages['fichier-unique'] },
  ], (valeur) => emettre({ decoupage: valeur }));
  const dossier = creerChamp({ nom: 'dossier', etiquette: T.dossier });
  // Un dossier se range quand le designer a fini de le saisir, pas à chaque lettre : chaque envoi relit le dépôt.
  // Le dernier dossier écrit par `rendre` : une saisie qui en diffère et que `change` n'a pas encore envoyée survit à la réponse d'un autre geste.
  let dossierPose = '';
  let dossierEnvoye = true;
  dossier.saisie.addEventListener('input', () => { dossierEnvoye = false; });
  dossier.saisie.addEventListener('change', () => {
    dossierEnvoye = true;
    emettre({ dossier: dossier.saisie.value });
  });
  const note = document.createElement('p');
  note.className = 'field-help';
  const sous = document.createElement('div');
  sous.className = 'reglage-sous';
  sous.append(format.element, decoupage.element, dossier.element, note);

  function rendre(): void {
    const effectif = impose ?? reglage;
    element.hidden = depot === null || effectif === null;
    if (depot === null || effectif === null) return;
    interrupteur.poser(effectif.actif);
    interrupteur.bouton.disabled = impose !== null;
    aide.textContent = effectif.actif ? T.aideAllume(depot.nom) : T.aideEteint(depot.nom);
    if (!effectif.actif) {
      sous.remove();
      return;
    }
    element.append(sous);
    format.bascule.poser(effectif.format);
    decoupage.bascule.poser(effectif.decoupage);
    for (const bascule of [format.bascule, decoupage.bascule]) for (const bouton of bascule.boutons.values()) bouton.disabled = impose !== null;
    // Un dossier refusé reste tel que le designer l'a écrit, sous son message : le remplacer par le dossier rangé cacherait la faute.
    const saisieEnCours = dossier.saisie.value !== dossierPose && !dossierEnvoye;
    if (impose !== null || invalides.length === 0 && !saisieEnCours) {
      dossier.saisie.value = effectif.dossier;
      dossierPose = effectif.dossier;
      dossierEnvoye = false;
    }
    if (impose !== null) dossier.saisie.setAttribute('readonly', '');
    else dossier.saisie.removeAttribute('readonly');
    dossier.poserErreur(impose === null && invalides.includes('dossier') ? T.dossierRefuse : undefined);
    sous.classList.toggle('reglage-impose', impose !== null);
    note.textContent = impose !== null ? T.noteDuDepot(depot.nom) : T.noteDuPlugin(depot.nom);
  }

  return {
    element,
    poserLeDepot(nouveau) {
      if (nouveau?.id !== depot?.id) {
        reglage = null;
        impose = null;
        invalides = [];
      }
      depot = nouveau;
      rendre();
    },
    recevoirLeReglage(message) {
      if (depot === null || message.depot !== depot.id) return;
      invalides = message.champsInvalides;
      // Un réglage refusé ne remplace pas ce que le designer a saisi ; seul un réglage rangé le fait.
      if (reglage === null) adopter(message.reglage);
      else if (invalides.length === 0) reglage = message.reglage;
      rendre();
    },
    recevoirLesSorties(sorties) {
      if (sorties === undefined) {
        impose = null;
      } else if (sorties.provenance === 'depot' && sorties.reglages.length > 0) {
        const [premier] = sorties.reglages;
        impose = { actif: true, format: premier.format, decoupage: premier.decoupage, dossier: premier.dossier };
      } else {
        impose = null;
        if (reglage === null) adopter(sorties.reglagePlugin);
      }
      rendre();
    },
  };
}

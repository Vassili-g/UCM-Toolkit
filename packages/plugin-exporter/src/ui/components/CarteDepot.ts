/**
 * Une carte de dépôt : repliée, le nom, la branche, la forge et l'état ou « Se connecter » ; dépliée, les champs du dépôt, le geste de son test et
 * l'endroit où ses exports vont. Les champs sont ceux du socle (`creerChamp`).
 *
 * La carte repliée porte deux commandes voisines, le bouton de dépli et « Se connecter » : un bouton ne se place pas dans un
 * autre, et un clic sur « Se connecter » ne déplie pas la carte.
 *
 * En mode formulaire, la carte est le formulaire d'ajout du tiroir : ni en-tête, ni cadre, ni suppression. « Annuler » revient
 * aux destinations, ou referme le tiroir sans dépôt enregistré.
 */
import { NOM_CONFIGURATION } from '@ucm-kit/core/format';

import { lireAdresseDuDepot, validateSettings } from '../../config';
import type { SettingsInput, SettingsValidation } from '../../config';
import type { EtatDeCarte, ResumeDepot } from '../../connexion';
import { AIDE_SANS_FORGE, TERMES, avecMajuscule } from '../../forges/termes';
import type { DepotPublic } from '../../messages';
import { createButton } from 'ucm-plugin-socle/src/ui/Button';
import { creerChamp, type ChampUi } from 'ucm-plugin-socle/src/ui/Champ';
import { TEXTES } from '../textes';

type NomDeChamp = keyof SettingsInput;

/** Les erreurs de saisie, par champ, et l'erreur générale. */
export type ErreursDeChamp = SettingsValidation['errors'];

/**
 * Découpe un texte autour d'un terme, rendu en gras.
 *
 * `textContent` ne sait pas mettre un mot en valeur, et une chaîne HTML
 * injectée ferait passer un texte par un chemin qui accepterait du balisage.
 */
function enGras(texte: string, terme: string): Node[] {
  return texte.split(terme).flatMap((part, index) => {
    if (index === 0) return [document.createTextNode(part)];
    const fort = document.createElement('strong');
    fort.textContent = terme;
    return [fort, document.createTextNode(part)];
  });
}

/** Ce que la liste pilote sur une carte. */
export interface CarteDepotUi {
  element: HTMLElement;
  /** L'identité enregistrée, `null` tant que la carte n'a jamais été enregistrée. */
  id(): string | null;
  /** La saisie en cours depuis la dernière réception des réglages. */
  modifiee(): boolean;
  /** Pose le dépôt reçu dans `settings`, sans remplacer une saisie en cours. */
  poser(depot: DepotPublic, actif: boolean): void;
  /** Le test de ce dépôt : statut, geste et destination. */
  afficherTest(etat: EtatDeCarte, destination: ResumeDepot | null): void;
  /**
   * La réponse à l'enregistrement que cette carte a envoyé. Rend `true` quand il
   * est accepté.
   */
  recevoirEnregistrement(requete: number, id: string | null, erreurs: ErreursDeChamp): boolean;
  deplier(deplie: boolean): void;
  estDepliee(): boolean;
  enEchec(): boolean;
  liberer(): void;
}

export interface OptionsCarteDepot {
  cle: string;
  /** Présent, la carte est le formulaire d'ajout du tiroir : `auAnnuler` revient à la liste ou ferme le tiroir. */
  formulaire?: { auAnnuler: () => void };
  onEnregistrer: (carte: CarteDepotUi, settings: SettingsInput) => number;
  onSupprimer: (carte: CarteDepotUi) => void;
  onSeConnecter: (id: string) => void;
}

export function createCarteDepot({ cle, formulaire, onEnregistrer, onSupprimer, onSeConnecter }: OptionsCarteDepot): CarteDepotUi {
  const T = TEXTES.depots.carte;
  let depot: DepotPublic | null = null;
  let actif = false;
  let modifiee = false;
  let requeteEnVol: number | null = null;
  let jetonEnvoye: string | null = null;
  let echec = false;

  const element = document.createElement('section');
  element.className = 'carte-depot';
  if (formulaire) element.classList.add('carte-depot-formulaire');

  const entete = document.createElement('div');
  entete.className = 'carte-depot-entete';
  entete.setAttribute('tabindex', '0');
  entete.setAttribute('aria-controls', `corps-${cle}`);

  const deplier = document.createElement('button');
  deplier.type = 'button';
  deplier.className = 'carte-depot-nom';
  deplier.textContent = T.nouveau;
  deplier.addEventListener('click', (e) => {
    e.stopPropagation();
    api.deplier(corps.hidden);
  });

  const statut = document.createElement('span');
  statut.className = 'carte-depot-statut';
  statut.hidden = true;

  const seConnecter = createButton({
    label: T.seConnecter,
    variant: 'secondary',
    onClick: (e) => { e.stopPropagation(); if (depot) onSeConnecter(depot.id); },
  });
  seConnecter.hidden = true;
  entete.append(deplier, statut, seConnecter);

  const identification = document.createElement('p');
  identification.className = 'field-help';

  // Rendre toute l'entete cliquable pour deplier/replier
  entete.addEventListener('click', (e) => {
    // Ne pas deplier si on a clique sur un bouton enfant
    if (e.target === deplier || e.target === seConnecter || seConnecter.contains(e.target as Node)) {
      return;
    }
    api.deplier(corps.hidden);
  });

  // Gestion du clavier pour l'accessibilite
  entete.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      api.deplier(corps.hidden);
    }
  });

  const corps = document.createElement('div');
  corps.className = 'carte-depot-corps';
  corps.id = `corps-${cle}`;

  const geste = document.createElement('p');
  geste.className = 'carte-depot-geste';
  geste.hidden = true;

  const marquerModifiee = () => { modifiee = true; };
  /** Une saisie efface l'erreur de son champ, puis prévient la carte. */
  const surSaisie = (champ: ChampUi, suite: () => void) => champ.saisie.addEventListener('input', () => {
    champ.poserErreur();
    suite();
  });

  const repoUrl = creerChamp({ nom: 'repoUrl', etiquette: T.adresse });
  repoUrl.saisie.autocomplete = 'off';
  repoUrl.saisie.placeholder = T.adressePlaceholder;
  surSaisie(repoUrl, () => {
    marquerModifiee();
    suivreLaForge();
  });

  /*
   * Ce que l'adresse désigne, lu par la fonction du sandbox. Une adresse de
   * page est acceptée ; la seconde ligne dit que son dossier ne décide de rien.
   */
  const projetRetenu = document.createElement('span');
  projetRetenu.className = 'field-help';
  const dossierRetire = document.createElement('span');
  dossierRetire.className = 'field-help';
  dossierRetire.textContent = T.dossierRetire;
  repoUrl.element.append(projetRetenu, dossierRetire);

  const baseBranch = creerChamp({ nom: 'baseBranch', etiquette: T.branche, valeur: 'main' });
  baseBranch.saisie.autocomplete = 'off';
  baseBranch.saisie.placeholder = 'main';
  surSaisie(baseBranch, marquerModifiee);

  /* Où les exports de ce dépôt vont, et qui l'a décidé : il se lit, il ne se saisit pas. */
  const destination = document.createElement('div');
  const destinationTitre = document.createElement('p');
  const destinationDetail = document.createElement('p');
  destination.append(destinationTitre, destinationDetail);
  destination.hidden = true;

  /*
   * L'introduction est l'aide du champ ; les droits à cocher et ce qui convient aussi la suivent en deux éléments : chaque
   * droit tient sa ligne, que le designer recopie dans l'écran de la forge.
   */
  const jeton = creerChamp({ nom: 'jeton', etiquette: T.jeton, type: 'password', aide: AIDE_SANS_FORGE.intro });
  jeton.saisie.autocomplete = 'off';
  surSaisie(jeton, marquerModifiee);
  const libelleDuJeton = jeton.element.querySelector('.field-label') as HTMLElement;
  const aideDesDroits = document.createElement('ul');
  aideDesDroits.className = 'field-help field-help-droits';
  const aideAussi = document.createElement('p');
  aideAussi.className = 'field-help';
  jeton.element.append(aideDesDroits, aideAussi);

  const erreurGenerale = document.createElement('p');
  erreurGenerale.className = 'field-error';
  erreurGenerale.setAttribute('aria-live', 'polite');

  const fields: Record<NomDeChamp, ChampUi> = { repoUrl, baseBranch, jeton };

  /**
   * Le libellé, l'aide et le texte du jeton enregistré suivent la forge de
   * l'URL saisie. Sans URL lisible, l'aide nomme les deux forges.
   */
  function suivreLaForge() {
    const adresse = lireAdresseDuDepot(repoUrl.saisie.value);
    const termes = adresse ? TERMES[adresse.forge] : null;
    projetRetenu.hidden = !adresse;
    dossierRetire.hidden = !adresse?.cheminRetire;
    if (adresse && termes) projetRetenu.textContent = T.projetRetenu(avecMajuscule(termes.depot), termes.forge, adresse.projet);
    libelleDuJeton.textContent = termes ? avecMajuscule(termes.nomDuJeton) : T.jeton;
    const aide = termes?.aideDuJeton ?? AIDE_SANS_FORGE;
    jeton.poserAide(aide.intro);
    aideDesDroits.replaceChildren(...aide.droits.map((droit) => {
      const ligne = document.createElement('li');
      ligne.textContent = droit;
      return ligne;
    }));
    aideDesDroits.hidden = aide.droits.length === 0;
    aideAussi.textContent = aide.aussi ?? '';
    aideAussi.hidden = aide.aussi === null;
    jeton.saisie.placeholder = depot?.jeton && depot.forge === adresse?.forge ? T.jetonEnregistre : '';
  }

  function afficherErreurs(erreurs: ErreursDeChamp) {
    for (const [nom, champ] of Object.entries(fields) as [NomDeChamp, ChampUi][]) champ.poserErreur(erreurs[nom]);
    erreurGenerale.textContent = erreurs.general ?? '';
    erreurGenerale.hidden = !erreurs.general;
  }

  const enregistrer = createButton({
    label: T.enregistrer,
    variant: 'primary',
    onClick: () => {
      const settings = { repoUrl: repoUrl.saisie.value, baseBranch: baseBranch.saisie.value, jeton: jeton.saisie.value };
      // La même validation que le sandbox. Le jeton enregistré n'est connu que
      // par sa présence : un jeton factice le représente.
      const erreurs = validateSettings(
        settings,
        { jeton: depot?.jeton ? 'enregistré' : '', forge: depot?.forge ?? null },
      ).errors;
      afficherErreurs(erreurs);
      if (Object.keys(erreurs).length > 0) return;
      enregistrer.disabled = true;
      jetonEnvoye = settings.jeton;
      requeteEnVol = onEnregistrer(api, settings);
    },
  });

  /*
   * Retirer le dépôt, jeton compris. La confirmation est un second clic sur le
   * même bouton, et non une boîte de dialogue : la sandbox n'en offre pas, et
   * un `confirm()` bloquerait l'iframe.
   */
  const supprimer = createButton({
    label: formulaire ? TEXTES.depots.annuler : T.supprimer,
    variant: 'secondary',
    onClick: () => {
      if (formulaire) {
        formulaire.auAnnuler();
        return;
      }
      if (depot && supprimer.dataset.confirme !== 'oui') {
        supprimer.dataset.confirme = 'oui';
        supprimer.setLabel(T.confirmerSuppression);
        return;
      }
      onSupprimer(api);
    },
  });

  /**
   * Rend au bouton son libellé d'origine.
   *
   * Le second clic confirme le premier, il ne lui survit pas : sans ce
   * désarmement, un clic isolé armait la suppression pour toute la session, et
   * un clic ultérieur sur la même carte retirait le dépôt et son jeton sans
   * rien demander.
   */
  function desarmerLaSuppression() {
    if (supprimer.dataset.confirme !== 'oui') return;
    delete supprimer.dataset.confirme;
    supprimer.setLabel(T.supprimer);
  }

  // Le second clic suit le premier sans quitter le bouton. Partir ailleurs
  // désarme : le designer a fait autre chose de ce clic.
  supprimer.addEventListener('blur', desarmerLaSuppression);

  const actions = document.createElement('div');
  actions.className = 'carte-depot-actions';
  // L'abandon précède l'action principale dans le formulaire d'ajout validé par la maquette.
  if (formulaire) actions.append(supprimer, enregistrer);
  else actions.append(enregistrer, supprimer);

  corps.append(geste, repoUrl.element, baseBranch.element, destination, jeton.element, erreurGenerale, actions);
  if (formulaire) element.append(corps);
  else element.append(entete, identification, corps);

  /** Le statut à droite du nom : celui du dépôt actif, ou « Se connecter ». */
  function rafraichirEntete() {
    seConnecter.hidden = !depot || actif;
    statut.hidden = !depot || !actif || !statut.textContent;
  }

  const api: CarteDepotUi = {
    element,
    id: () => depot?.id ?? null,
    modifiee: () => modifiee,
    poser(recu: DepotPublic, estActif: boolean) {
      const changeDActif = estActif !== actif;
      depot = recu;
      actif = estActif;
      deplier.textContent = recu.nom;
      identification.textContent = TEXTES.destination.ligneDuDepot(recu.baseBranch, TERMES[recu.forge].forge);
      if (changeDActif) {
        statut.textContent = estActif ? T.connexion : '';
        statut.dataset.state = 'checking';
      }
      rafraichirEntete();
      // Un jeton reste attaché au projet pour lequel il a été collé : l'adresse
      // d'un dépôt enregistré se lit, elle ne se modifie plus.
      repoUrl.saisie.readOnly = true;
      if (!modifiee) {
        repoUrl.saisie.value = recu.repoUrl;
        baseBranch.saisie.value = recu.baseBranch;
      }
      suivreLaForge();
    },
    afficherTest(etat: EtatDeCarte, resume: ResumeDepot | null) {
      echec = etat.etat === 'disconnected';
      if (actif) {
        statut.textContent = etat.statut;
        statut.dataset.state = etat.etat;
      }
      geste.textContent = etat.geste ?? '';
      geste.hidden = !etat.geste;
      rafraichirEntete();
      destination.hidden = !resume;
      if (!resume) return;
      const { ton, titre, detail } = resume;
      destination.className = `destination-${ton}`;
      destinationTitre.textContent = titre;
      // Le nom du fichier est le sujet de la phrase, et c'est lui qu'un
      // développeur devra chercher dans le dépôt.
      destinationDetail.replaceChildren(...enGras(detail, NOM_CONFIGURATION));
    },
    recevoirEnregistrement(requete: number, _id: string | null, erreurs: ErreursDeChamp) {
      // Une réponse à une ancienne demande ne remplace pas une saisie plus récente.
      if (requete !== requeteEnVol) return false;
      requeteEnVol = null;
      enregistrer.disabled = false;
      afficherErreurs(erreurs);
      if (Object.keys(erreurs).length > 0) return false;
      // Le jeton envoyé est rangé : le champ se vide, sauf s'il a été retapé depuis.
      if (jeton.saisie.value === jetonEnvoye) jeton.saisie.value = '';
      jetonEnvoye = null;
      modifiee = false;
      return true;
    },
    deplier(deplie: boolean) {
      if (formulaire) return;
      corps.hidden = !deplie;
      deplier.setAttribute('aria-expanded', String(deplie));
      // Replier la carte emporte le bouton hors de la vue : le second clic ne
      // suivrait plus le premier.
      if (!deplie) desarmerLaSuppression();
    },
    estDepliee: () => !corps.hidden,
    enEchec: () => echec,
    liberer() {
      enregistrer.disabled = false;
      requeteEnVol = null;
      desarmerLaSuppression();
    },
  };

  suivreLaForge();
  api.deplier(true);
  erreurGenerale.hidden = true;
  return api;
}

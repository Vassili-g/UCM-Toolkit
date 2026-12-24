/**
 * La zone de publication du kit d'interface : le pied d'un plugin qui publie vers un dépôt ou sur le poste. Le pied réunit la
 * destination, l'état de la publication et l'action Publier ; un clic sur la destination ouvre un tiroir qui monte au-dessus du
 * pied sans déplacer l'écran. Les textes viennent de l'appelant. L'état prend la forme de la ligne fixe (`LigneFixe.ts`) :
 * bloqué, il est un bouton en ton danger ; publié, il est une ligne en ton tenu qui remplace l'action, sans bouton gris.
 * Le tiroir n'est pas un dialogue modal : le reste de l'écran reste lisible, Échap et un clic dehors le ferment.
 */
import { createButton } from './Button';
import { creerChevron } from './Chevron';
import { creerBoutonIcone } from './EnTete';
import { creerSqueletteDeLigne, iconeDeLigne, type TonDeLigne } from './LigneFixe';
import { creerSvgDuSigne } from './Signe';

/**
 * Ce que dit le pied : `pret` publie, `attente` n'a rien à publier pour le moment (ton neutre, Publier grisé), `bloque` attend une
 * correction, `envoi` travaille, `publie` a fini.
 */
export type EtatDePublication = 'pret' | 'attente' | 'bloque' | 'envoi' | 'publie';

/** Le signe d'une destination : un dépôt distant, ou le poste. */
export type SigneDeDestination = 'depot' | 'telecharger';

const TON_DE_L_ETAT: Readonly<Record<EtatDePublication, TonDeLigne>> = { pret: 'neutre', attente: 'neutre', bloque: 'danger', envoi: 'neutre', publie: 'tenu' };

export interface OptionsDeLEtat {
  readonly ton: Extract<TonDeLigne, 'neutre' | 'danger' | 'tenu'>;
  readonly texte: string;
  /** Un état qui a un rappel est un bouton ; sans rappel, un simple texte. */
  readonly auClic?: () => void;
  readonly infobulle?: string;
  /** Vrai pendant une lecture ou une vérification : l'icône est un anneau qui tourne. */
  readonly chargement?: boolean;
}

/** L'état d'une publication : la ligne fixe du socle, 24 px, au ton demandé. */
export function creerEtatDePublication({ ton, texte, auClic, infobulle, chargement = false }: OptionsDeLEtat): HTMLDivElement {
  const { element, icone, texte: noeudDuTexte } = creerSqueletteDeLigne({ cliquable: auClic !== undefined });
  element.classList.add('etat-de-publication');
  element.setAttribute('role', 'status');
  element.dataset.ton = ton;
  icone.replaceChildren(...(chargement ? [creerChargeur()] : iconeDeLigne(ton)));
  noeudDuTexte.textContent = texte;
  if (infobulle !== undefined) noeudDuTexte.title = infobulle;
  if (auClic) noeudDuTexte.addEventListener('click', () => auClic());
  // Le bouton se montre sans ses gestes : la place des gestes reste vide.
  return element;
}

/** L'anneau de 12 px d'un chargement, décoratif : le texte de l'état dit ce qui se charge. */
export function creerChargeur(): HTMLSpanElement {
  const chargeur = document.createElement('span');
  chargeur.className = 'chargeur';
  chargeur.setAttribute('aria-hidden', 'true');
  return chargeur;
}

export interface OptionsDuSelecteur {
  readonly signe: SigneDeDestination;
  readonly nom: string;
  /** La branche, quand la destination est un dépôt. */
  readonly detail?: string;
  /** Le nom accessible entier, que le nom coupé par l'ellipse ne dit plus. */
  readonly nomAccessible: string;
  readonly infobulle: string;
}

/** Le contenu du sélecteur : signe, nom coupé, branche, chevron. Il se repose quand la destination change, sans toucher à `aria-expanded`. */
export function poserLaDestination(bouton: HTMLButtonElement, { signe, nom, detail, nomAccessible, infobulle }: OptionsDuSelecteur): void {
  const icone = creerSvgDuSigne(signe, 16);
  icone.setAttribute('class', 'signe-de-destination');
  const nomCoupe = document.createElement('span');
  nomCoupe.className = 'nom-de-destination';
  nomCoupe.textContent = nom;
  bouton.replaceChildren(icone, nomCoupe);
  if (detail !== undefined) {
    const branche = document.createElement('span');
    branche.className = 'branche-de-destination';
    branche.textContent = detail;
    bouton.append(branche);
  }
  bouton.append(creerChevron());
  bouton.title = infobulle;
  bouton.setAttribute('aria-label', nomAccessible);
}

/** Le bouton de la destination. Il ouvre le tiroir que le pied lui lie. */
export function creerSelecteurDeDestination(options: OptionsDuSelecteur): HTMLButtonElement {
  const bouton = createButton({ label: options.nom, variant: 'secondary' });
  bouton.classList.add('selecteur-de-destination');
  poserLaDestination(bouton, options);
  bouton.setAttribute('aria-haspopup', 'dialog');
  bouton.setAttribute('aria-expanded', 'false');
  return bouton;
}

export interface OptionsDeLOption {
  readonly signe: SigneDeDestination;
  readonly nom: string;
  /** La ligne grise : branche et forge, ou « Sur ce poste ». */
  readonly detail: string;
  readonly active: boolean;
  readonly auClic: () => void;
}

/** Une destination du tiroir : un bouton à contour fin, `aria-pressed` quand c'est la destination active. */
export function creerOptionDeDestination({ signe, nom, detail, active, auClic }: OptionsDeLOption): HTMLButtonElement {
  const option = document.createElement('button');
  option.type = 'button';
  option.className = 'option-de-destination';
  option.setAttribute('aria-pressed', String(active));
  option.title = nom;
  const icone = creerSvgDuSigne(signe, 16);
  icone.setAttribute('class', 'signe-de-destination');
  const texte = document.createElement('span');
  texte.className = 'option-de-destination-texte';
  const nomCoupe = document.createElement('span');
  nomCoupe.textContent = nom;
  const ligneGrise = document.createElement('span');
  ligneGrise.className = 'option-de-destination-detail';
  ligneGrise.textContent = detail;
  texte.append(nomCoupe, ligneGrise);
  option.append(icone, texte);
  option.addEventListener('click', () => auClic());
  return option;
}

export interface OptionsDuTiroir {
  /** L'identifiant que `aria-controls` du sélecteur reprend. */
  readonly id: string;
  readonly titre: string;
  readonly libelleFermer: string;
  readonly contenu: readonly Node[];
}

export interface TiroirDeDestination {
  readonly element: HTMLElement;
  readonly fermer: HTMLButtonElement;
  readonly corps: HTMLElement;
  /** Remplace le titre et le contenu : le tiroir passe de la liste des destinations à un formulaire sans se refermer. */
  poser(titre: string, contenu: readonly Node[]): void;
}

/**
 * Le tiroir : une tête en intertitre (le titre, puis le bouton fermer) et un corps qui défile seul. Le pied le pose en absolu
 * au-dessus de lui et lui donne son ouverture, sa fermeture et le focus.
 */
export function creerTiroirDeDestination({ id, titre, libelleFermer, contenu }: OptionsDuTiroir): TiroirDeDestination {
  const element = document.createElement('section');
  element.className = 'tiroir-de-destination';
  element.id = id;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', titre);
  element.hidden = true;
  const tete = document.createElement('div');
  tete.className = 'intertitre';
  const intitule = document.createElement('h2');
  intitule.textContent = titre;
  const fermer = creerBoutonIcone('fermer', { etiquette: libelleFermer, infobulle: libelleFermer }, () => {});
  tete.append(intitule, fermer);
  const corps = document.createElement('div');
  corps.className = 'corps-du-tiroir';
  corps.append(...contenu);
  element.append(tete, corps);
  return {
    element,
    fermer,
    corps,
    poser(nouveauTitre, nouveauContenu) {
      intitule.textContent = nouveauTitre;
      element.setAttribute('aria-label', nouveauTitre);
      corps.replaceChildren(...nouveauContenu);
    },
  };
}

export interface OptionsDeLEtatDuPied {
  readonly etat: EtatDePublication;
  readonly texteEtat: string;
  /** L'infobulle de l'état bloqué, qui est un bouton. */
  readonly infobulleDuBlocage?: string;
  /** Ce que fait l'état bloqué : ouvrir le constat. Sans rappel, il n'est pas un bouton. */
  readonly auClicSurLeBlocage?: () => void;
  /** Le texte entier d'un état que l'ellipse coupe, pour les états sans bouton. */
  readonly infobulleDeLEtat?: string;
  readonly libellePublier: string;
  readonly auPublier: () => void;
  /** Une action à côté de Publier, ou seule une fois publié : le lien de la demande ouverte, un téléchargement gardé. */
  readonly actionSecondaire?: { readonly libelle: string; readonly auClic: () => void } | null;
  /** Vrai quand une page s'ouvre devant le pied : la destination et les actions se grisent, le tiroir se referme. */
  readonly gele?: boolean;
  /** Vrai pendant une lecture ou une vérification : l'état porte l'anneau de chargement. */
  readonly chargement?: boolean;
}

export interface OptionsDuPied extends OptionsDeLEtatDuPied {
  readonly selecteur: HTMLButtonElement;
  readonly tiroir?: TiroirDeDestination;
  /** Appelé juste avant l'ouverture du tiroir, pour qu'il montre le bon contenu dès qu'il apparaît. */
  readonly auOuvrirLeTiroir?: () => void;
  /** Le nom accessible du pied, s'il en faut un. */
  readonly nomAccessible?: string;
}

export interface PiedDePublication {
  readonly element: HTMLElement;
  /** Remplace l'état et l'action ; la destination et le tiroir ne sont pas recréés. */
  poser(etat: Partial<OptionsDeLEtatDuPied>): void;
  ouvrirLeTiroir(): void;
  fermerLeTiroir(): void;
}

function rangee(...enfants: Node[]): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'pied-de-publication-ligne';
  element.append(...enfants);
  return element;
}

/**
 * Le pied de publication. Deux rangées : la destination, puis l'état à gauche et le bouton primaire Publier à droite. La
 * destination est grisée pendant un envoi ou quand le pied est gelé, ce qui referme le tiroir. Publié, l'état tenu remplace le bouton.
 */
export function creerPiedDePublication(options: OptionsDuPied): PiedDePublication {
  const { selecteur, tiroir } = options;
  let courant: OptionsDeLEtatDuPied = options;
  const element = document.createElement('section');
  element.className = 'pied-de-publication';
  if (options.nomAccessible !== undefined) element.setAttribute('aria-label', options.nomAccessible);
  const rangeeDeLAction = rangee();
  element.append(rangee(selecteur), rangeeDeLAction);

  const publier = createButton({ label: options.libellePublier, variant: 'primary', onClick: () => courant.auPublier() });
  let ouvert = false;
  const ecouteDuDocument = (evenement: Event): void => {
    const cible = evenement.target as Node | null;
    if (cible && tiroir && (tiroir.element.contains(cible) || selecteur.contains(cible))) return;
    fermer(false);
  };
  function fermer(rendreLeFocus: boolean): void {
    if (!tiroir || !ouvert) return;
    ouvert = false;
    tiroir.element.hidden = true;
    selecteur.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', ecouteDuDocument, true);
    if (rendreLeFocus) selecteur.focus();
  }
  function ouvrir(): void {
    if (!tiroir || ouvert || selecteur.disabled) return;
    options.auOuvrirLeTiroir?.();
    ouvert = true;
    tiroir.element.hidden = false;
    selecteur.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', ecouteDuDocument, true);
    tiroir.fermer.focus();
  }
  if (tiroir) {
    selecteur.setAttribute('aria-controls', tiroir.element.id);
    element.append(tiroir.element);
    selecteur.addEventListener('click', () => (ouvert ? fermer(true) : ouvrir()));
    tiroir.fermer.addEventListener('click', () => fermer(true));
    const surEchap = (evenement: KeyboardEvent): void => {
      if (evenement.key !== 'Escape' || !ouvert) return;
      evenement.preventDefault();
      fermer(true);
    };
    selecteur.addEventListener('keydown', surEchap);
    tiroir.element.addEventListener('keydown', surEchap);
  }

  function rendre(): void {
    const { etat, texteEtat, infobulleDuBlocage, infobulleDeLEtat, auClicSurLeBlocage, libellePublier, actionSecondaire, gele = false, chargement = false } = courant;
    const bloque = etat === 'bloque';
    const etatDeLaLigne = creerEtatDePublication({
      ton: TON_DE_L_ETAT[etat] as OptionsDeLEtat['ton'],
      texte: texteEtat,
      auClic: bloque ? auClicSurLeBlocage : undefined,
      infobulle: bloque ? infobulleDuBlocage : infobulleDeLEtat,
      chargement,
    });
    publier.setLabel(libellePublier);
    publier.disabled = etat !== 'pret' || gele;
    selecteur.disabled = etat === 'envoi' || gele;
    if (selecteur.disabled) fermer(false);
    const secondaire = actionSecondaire ? createButton({ label: actionSecondaire.libelle, variant: 'secondary', onClick: () => actionSecondaire.auClic() }) : null;
    if (secondaire) secondaire.disabled = gele;
    rangeeDeLAction.replaceChildren(etatDeLaLigne, ...(etat === 'publie' ? [] : [publier]), ...(secondaire ? [secondaire] : []));
  }
  rendre();

  return {
    element,
    poser(etat) {
      courant = { ...courant, ...etat };
      rendre();
    },
    ouvrirLeTiroir: ouvrir,
    fermerLeTiroir: () => fermer(false),
  };
}

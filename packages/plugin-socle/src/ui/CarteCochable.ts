/**
 * La carte cochable : une case, une tête qui déplie un corps, et l'état écarté d'une carte que le designer a mise de côté.
 * Les classes viennent de `langage.css` : `.carte > .tete > .case + .tete-bouton(.pile, .droite)`, puis `.noms-corps`. La case est
 * sœur de la tête, jamais son enfant : un clic sur la case ne déplie pas la carte. Le chevron du socle ferme la droite de la tête
 * et suit `aria-expanded` (à droite replié, en bas déplié). Une carte qui ne se déplie pas a une tête sans bouton ni chevron.
 * Le signe et la dépendance sont facultatifs ; les comptes se remplacent sans refaire la carte. Un retrait porte le compte rouge. Un constat ouvre le corps,
 * sauf quand le designer a replié la carte (`replie`) : la pastille rouge des bloquants et l'orange des constats à vérifier disent alors qu'ils existent.
 *
 * `creerRangee` pose une rangée du corps : une case et son libellé, un nombre en gris, ou une case grisée dont la raison
 * s'affiche au survol. L'espace coche la case qui a le focus par le comportement natif de la case : aucun écouteur ne le retient.
 */
import { creerChevron } from './Chevron';
import { creerSigne } from './Signe';
import { creerPastilleDeCompte, poserTon } from './Alerte';

export type EtatDeCase = 'coche' | 'vide' | 'partiel';

/** Le titre discret d'un groupe de rangées, dans le corps d'une carte. */
export function creerTitreDeRangees(texte: string): HTMLParagraphElement {
  const titre = document.createElement('p');
  titre.className = 'sous';
  titre.textContent = texte;
  return titre;
}

/** Le nom et les lignes grises de la tête, dans les classes du langage visuel. */
export function creerPileDeCarte(nom: string, lignes: readonly string[]): HTMLSpanElement[] {
  const titre = document.createElement('span');
  titre.className = 'nom';
  titre.textContent = nom;
  return [titre, ...lignes.map((texte) => {
    const ligne = document.createElement('span');
    ligne.className = 'meta';
    ligne.textContent = texte;
    return ligne;
  })];
}

/** La pile de la tête d'une carte, ou d'une rangée de la même forme : le nom et les lignes grises que `creerPileDeCarte` fabrique. */
export function creerPile(noeuds: readonly Node[]): HTMLDivElement {
  const pile = document.createElement('div');
  pile.className = 'pile';
  pile.append(...noeuds);
  return pile;
}

/**
 * Le compte d'une carte ou d'une rangée : le nombre en gras puis son libellé, ou le libellé seul sans nombre. Un retrait le colore
 * en rouge. `poserLesComptes` le pose à droite de la tête d'une carte.
 */
export function creerCompteDeChangements({ nombre, libelle, retraits }: { readonly nombre?: number; readonly libelle?: string; readonly retraits?: boolean }): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'compte-changements';
  if (nombre !== undefined) {
    const chiffre = document.createElement('span');
    chiffre.className = 'nombre';
    chiffre.textContent = String(nombre);
    element.append(chiffre);
  }
  if (libelle) element.append(nombre === undefined ? libelle : ` ${libelle}`);
  element.classList.toggle('compte-retraits', retraits === true);
  return element;
}

/** L'intertitre d'une liste de cartes : un `h2` dans la classe `intertitre` du langage visuel. */
export function creerIntertitre(texte: string): HTMLDivElement {
  const intertitre = document.createElement('div');
  intertitre.className = 'intertitre';
  const titre = document.createElement('h2');
  titre.textContent = texte;
  intertitre.append(titre);
  return intertitre;
}

/** Une case à cocher nommée par `libelle` ; `auChangement` reçoit l'état que le clic ou l'espace vient de poser. */
export function creerCaseACocher(libelle: string, auChangement: (coche: boolean) => void): HTMLInputElement {
  const caseACocher = document.createElement('input');
  caseACocher.type = 'checkbox';
  caseACocher.className = 'case';
  caseACocher.setAttribute('aria-label', libelle);
  caseACocher.addEventListener('change', () => auChangement(caseACocher.checked));
  return caseACocher;
}

export interface CompteDeCarte {
  readonly nombre: number;
  /** Le compte porte sur les retraits ; l'appelant fournit le libellé et son accord. */
  readonly retraits?: boolean;
  readonly libelle?: string;
}

export interface ComptesDeCarte {
  readonly compte?: CompteDeCarte;
  readonly bloquants?: number;
  readonly titreDesBloquants?: string;
  /** Les constats à vérifier : une puce orange de 8 px à côté des bloquants, que la carte repliée garde. */
  readonly aVerifier?: number;
  /** Le nom accessible et l'infobulle de la puce, qui ne montre pas le nombre. */
  readonly titreDesAVerifier?: string;
}

export interface OptionsDeCarteCochable extends ComptesDeCarte {
  /** Le nom accessible de la case. */
  readonly libelleDeLaCase: string;
  /** Reçoit l'état que le designer vient de poser sur la case. */
  readonly auChangement: (coche: boolean) => void;
  /** Vrai : la tête est un bouton avec un chevron qui déplie le corps. Faux : une tête sans bouton, un corps qui reste replié. */
  readonly depliable: boolean;
  /** Le corps montré à la création, sans appeler `auDepliage`. */
  readonly deplie?: boolean;
  /** Le designer a replié la carte : un constat ne rouvre plus le corps. */
  readonly replie?: boolean;
  /** Reçoit le nouvel état à chaque dépliage ou repliage, par le clic sur la tête comme par `deplier`. */
  readonly auDepliage?: (deplie: boolean) => void;
  /** Ce que la pile de la tête montre : le nom, puis les lignes grises. */
  readonly pile: readonly Node[];
  /** Ce que la droite de la tête montre avant le chevron. */
  readonly droite?: readonly Node[];
  readonly signe?: string;
  readonly constat?: Node;
  readonly dependance?: string;
}

export interface CarteCochableUi {
  readonly element: HTMLDivElement;
  readonly tete: HTMLDivElement;
  readonly caseACocher: HTMLInputElement;
  /** Un `button` quand la carte se déplie, sinon un `div`. */
  readonly bouton: HTMLElement;
  readonly pile: HTMLElement;
  readonly droite: HTMLElement;
  /** Le corps dépliable, que l'appelant remplit. */
  readonly corps: HTMLDivElement;
  /** Pose la case sans appeler `auChangement`. */
  poserLEtat(etat: EtatDeCase): void;
  /** Pose ou retire `.ecartee`, la carte d'une collection que le designer a mise de côté. */
  poserEcartee(ecartee: boolean): void;
  /** Déplie ou replie le corps et appelle `auDepliage` ; sans effet sur une carte qui ne se déplie pas. */
  deplier(deplie: boolean): void;
  /** Remplace les deux comptes ; une valeur nulle ou absente retire le compte concerné. */
  poserLesComptes(comptes: ComptesDeCarte): void;
}

export function creerCarteCochable({ libelleDeLaCase, auChangement, depliable, deplie = false, replie = false, auDepliage, pile: noeudsDeLaPile, droite: noeudsDeLaDroite = [], signe, compte, bloquants, titreDesBloquants, aVerifier, titreDesAVerifier, constat, dependance }: OptionsDeCarteCochable): CarteCochableUi {
  const element = document.createElement('div');
  element.className = 'carte';
  const tete = document.createElement('div');
  tete.className = 'tete';
  const caseACocher = creerCaseACocher(libelleDeLaCase, auChangement);

  const bouton = document.createElement(depliable ? 'button' : 'div');
  bouton.className = 'tete-bouton';
  if (bouton instanceof HTMLButtonElement) bouton.type = 'button';
  const pile = creerPile(noeudsDeLaPile);
  if (dependance) pile.append(...creerPileDeCarte('', [dependance]).slice(1));
  const droite = document.createElement('span');
  droite.className = 'droite';
  droite.append(...noeudsDeLaDroite);
  if (depliable) droite.append(creerChevron());
  if (signe) bouton.append(creerSigne(signe));
  bouton.append(pile, droite);
  tete.append(caseACocher, bouton);

  const corps = document.createElement('div');
  corps.className = 'noms-corps';
  if (constat) corps.append(constat);
  element.append(tete, corps);

  let compteDeChangements: HTMLSpanElement | undefined;
  let pastille: HTMLSpanElement | undefined;
  let pastilleAVerifier: HTMLSpanElement | undefined;
  function poserLesComptes({ compte, bloquants = 0, titreDesBloquants, aVerifier = 0, titreDesAVerifier }: ComptesDeCarte): void {
    const chevron = depliable ? droite.lastChild ?? null : null;
    if (compte && compte.nombre !== 0) {
      if (!compteDeChangements) {
        compteDeChangements = creerCompteDeChangements(compte);
        droite.insertBefore(compteDeChangements, chevron);
      } else {
        // Le compte de la carte garde son nœud : l'appelant peut le tenir.
        compteDeChangements.firstChild!.textContent = String(compte.nombre);
        compteDeChangements.replaceChildren(compteDeChangements.firstChild!, compte.libelle ? ` ${compte.libelle}` : '');
        compteDeChangements.classList.toggle('compte-retraits', compte.retraits === true);
      }
    } else {
      compteDeChangements?.remove();
      compteDeChangements = undefined;
    }
    if (bloquants !== 0) {
      if (!pastille) {
        pastille = creerPastilleDeCompte(bloquants, 'bloquant');
        droite.insertBefore(pastille, compteDeChangements ?? chevron);
      }
      pastille.textContent = String(bloquants);
      if (titreDesBloquants !== undefined) pastille.title = titreDesBloquants;
      else pastille.removeAttribute('title');
    } else {
      pastille?.remove();
      pastille = undefined;
    }
    if (aVerifier !== 0) {
      if (!pastilleAVerifier) {
        pastilleAVerifier = document.createElement('span');
        pastilleAVerifier.className = 'puce-constat';
        poserTon(pastilleAVerifier, 'verifier');
        pastilleAVerifier.setAttribute('role', 'img');
        droite.insertBefore(pastilleAVerifier, compteDeChangements ?? chevron);
      }
      const titre = titreDesAVerifier ?? String(aVerifier);
      pastilleAVerifier.title = titre;
      pastilleAVerifier.setAttribute('aria-label', titre);
    } else {
      pastilleAVerifier?.remove();
      pastilleAVerifier = undefined;
    }
  }
  poserLesComptes({ compte, bloquants, titreDesBloquants, aVerifier, titreDesAVerifier });

  function poserLeDepliage(ouvert: boolean): void {
    corps.hidden = !ouvert;
    if (depliable) bouton.setAttribute('aria-expanded', String(ouvert));
  }
  function deplier(ouvert: boolean): void {
    if (!depliable) return;
    auDepliage?.(ouvert);
    poserLeDepliage(ouvert);
  }
  poserLeDepliage(depliable && !replie && (deplie || constat !== undefined));
  if (depliable) bouton.addEventListener('click', () => deplier(corps.hidden));

  return {
    element,
    tete,
    caseACocher,
    bouton,
    pile,
    droite,
    corps,
    poserLEtat(etat) {
      caseACocher.checked = etat === 'coche';
      caseACocher.indeterminate = etat === 'partiel';
    },
    poserEcartee(ecartee) {
      element.classList.toggle('ecartee', ecartee);
    },
    deplier,
    poserLesComptes,
  };
}

export interface OptionsDeRangee {
  readonly libelle: string;
  /** Le nombre en gris, à droite du libellé : « 32 », « par défaut ». */
  readonly nombre?: string;
  readonly coche: boolean;
  /** La raison qui verrouille la rangée : la case est grisée, ignore le clic et dit cette raison au survol. */
  readonly verrouillee?: string;
  /** Reçoit l'état que le designer vient de poser ; jamais appelé par une rangée verrouillée. */
  readonly auChangement: (coche: boolean) => void;
}

export interface RangeeUi {
  readonly element: HTMLLabelElement;
  readonly caseACocher: HTMLInputElement;
  /** Pose la case sans appeler `auChangement`. */
  poser(coche: boolean): void;
}

export function creerRangee({ libelle, nombre, coche, verrouillee, auChangement }: OptionsDeRangee): RangeeUi {
  const element = document.createElement('label');
  element.className = 'rang';
  const caseACocher = creerCaseACocher(libelle, (etat) => {
    if (verrouillee === undefined) auChangement(etat);
  });
  caseACocher.checked = coche;
  const texte = document.createElement('span');
  texte.append(libelle);
  if (nombre !== undefined) {
    const compte = document.createElement('span');
    compte.className = 'compte';
    compte.textContent = nombre;
    texte.append(compte);
  }
  if (verrouillee !== undefined) {
    caseACocher.disabled = true;
    // Une case désactivée ne reçoit pas le survol dans tous les moteurs : la raison se pose sur la rangée et sur la case.
    element.title = verrouillee;
    caseACocher.title = verrouillee;
  }
  element.append(caseACocher, texte);
  return {
    element,
    caseACocher,
    poser(etat) {
      caseACocher.checked = etat;
    },
  };
}

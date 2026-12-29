/**
 * Ce qui change et ce qui vient de changer : les deux colonnes Aujourd'hui et
 * Après l'application, une ligne de diff, la ligne verte d'une écriture réussie
 * et la carte qu'un clic ailleurs vient d'ouvrir. Le tableau des changements
 * (tête de colonnes, ligne, groupe, liste) range des variables et des styles
 * sous trois colonnes, Nom, Publié et Après la publication, sur le diff et les
 * colonnes du diff. Les classes viennent de `langage.css`.
 */
import { texteDuType, type Contenu } from './Alerte';
import { creerPastilleDeCouleur, creerSegmentAncien, creerSegmentNouveau } from './Chemin';
import { creerSigne, glypheDe } from './Signe';

/** La légende des deux colonnes d'un diff. */
export function creerColonnes(avant: string, apres: string, { avecCase = true }: { avecCase?: boolean } = {}): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'colonnes-tete';
  if (!avecCase) element.classList.add('sans-case');
  if (avecCase) element.append(document.createElement('span'));
  const colonneAvant = document.createElement('span');
  colonneAvant.textContent = avant;
  const colonneApres = document.createElement('span');
  colonneApres.textContent = apres;
  element.append(colonneAvant, colonneApres);
  return element;
}

export interface OptionsDeLigneDeDiff {
  /** Cochée ou non ; `null` pour une ligne sans case. */
  readonly coche?: boolean | null;
  /** Un nom que l'annulation ne touchera pas : gris. */
  readonly reste?: boolean;
  /** Une ligne de règle, sur deux colonnes de jetons. */
  readonly regle?: boolean;
}

/** Une ligne de diff : le nom actuel, le nom après l'application. */
export function creerLigneDeDiff(avant: Contenu, apres: Contenu, { coche = true, reste = false, regle = false }: OptionsDeLigneDeDiff = {}): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'diff';
  if (coche === null) element.classList.add('sans-case');
  if (reste) element.classList.add('reste');
  if (regle) element.classList.add('regle');
  if (coche !== null) {
    const caseACocher = document.createElement('input');
    caseACocher.type = 'checkbox';
    caseACocher.className = 'case';
    caseACocher.checked = coche;
    element.append(caseACocher);
  }
  const colonneAvant = document.createElement('span');
  colonneAvant.className = 'chemin';
  colonneAvant.append(avant);
  const colonneApres = document.createElement('span');
  colonneApres.className = 'chemin-apres';
  const fleche = document.createElement('span');
  fleche.className = 'fleche-ligne';
  fleche.textContent = `${glypheDe('avant-apres')} `;
  colonneApres.append(fleche, apres);
  element.append(colonneAvant, colonneApres);
  return element;
}

/** Les mots du tableau des changements ; l'appelant écrit les textes définitifs. */
export interface LibellesDeTableau {
  readonly nom: string;
  readonly avant: string;
  readonly apres: string;
  /** La cellule d'un renommage, qui garde sa valeur. */
  readonly memeValeur: string;
  /** La cellule d'une valeur qui n'existe pas encore ou plus. */
  readonly absent: string;
}

const LIBELLES_DU_TABLEAU: LibellesDeTableau = {
  nom: 'Nom',
  avant: 'Publié',
  apres: 'Après la publication',
  memeValeur: 'Même valeur',
  absent: '—',
};

/** La tête du tableau : la colonne Nom, puis les deux colonnes du diff sans case. */
export function creerTeteDeChangements(libelles: Partial<LibellesDeTableau> = {}): HTMLDivElement {
  const { nom, avant, apres } = { ...LIBELLES_DU_TABLEAU, ...libelles };
  const element = document.createElement('div');
  element.className = 'tete-changements';
  const colonneNom = document.createElement('span');
  colonneNom.className = 'colonne-nom';
  colonneNom.textContent = nom;
  element.append(colonneNom, creerColonnes(avant, apres, { avecCase: false }));
  return element;
}

export type NatureDeChangement = 'modifiee' | 'nouvelle' | 'retiree' | 'renommee';

/** Une valeur du tableau ; `couleur`, une valeur CSS, ajoute la pastille avant le texte. */
export interface ValeurDeChangement {
  readonly texte: string;
  readonly couleur?: string;
}

export interface LigneDeChangement {
  readonly nature: NatureDeChangement;
  /** L'identifiant du signe du kit : le type de la variable (`type-color`…) ou la sorte du style. */
  readonly signe: string;
  /** Le nom d'aujourd'hui ; pour un renommage, le nouveau. */
  readonly nom: string;
  /** Le nom publié d'un renommage. */
  readonly ancienNom?: string;
  /** La valeur publiée. Absente pour une variable nouvelle, et pour un renommage qui garde sa valeur. */
  readonly avant?: ValeurDeChangement;
  /** La valeur après la publication. Absente pour une variable retirée, et pour un renommage qui garde sa valeur. */
  readonly apres?: ValeurDeChangement;
  /** Le mode d'une valeur propre à un mode. */
  readonly mode?: string;
  /** Le champ d'un style que la valeur décrit. */
  readonly champ?: string;
}

/** Un renommage : le segment qui reste en texte, le segment qui part en rouge barré, le segment qui arrive en vert. */
function cheminRenomme(ancien: string, nouveau: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'ch';
  const anciens = ancien.split('/');
  const nouveaux = nouveau.split('/');
  // Les segments communs en tête et en queue restent en texte ; seul le milieu est aligné par rang.
  let debut = 0;
  while (debut < anciens.length && debut < nouveaux.length && anciens[debut] === nouveaux[debut]) debut += 1;
  let fin = 0;
  while (fin < anciens.length - debut && fin < nouveaux.length - debut && anciens[anciens.length - 1 - fin] === nouveaux[nouveaux.length - 1 - fin]) fin += 1;
  const milieuAncien = anciens.slice(debut, anciens.length - fin);
  const milieuNouveau = nouveaux.slice(debut, nouveaux.length - fin);
  const morceaux: (string | Node)[][] = anciens.slice(0, debut).map((segment) => [segment]);
  for (let rang = 0; rang < Math.max(milieuAncien.length, milieuNouveau.length); rang += 1) {
    const a = milieuAncien[rang];
    const n = milieuNouveau[rang];
    if (a === n) morceaux.push([n]);
    else if (a === undefined) morceaux.push([creerSegmentNouveau(n)]);
    else if (n === undefined) morceaux.push([creerSegmentAncien(a)]);
    else morceaux.push([creerSegmentAncien(a), ' ', creerSegmentNouveau(n)]);
  }
  for (const segment of anciens.slice(anciens.length - fin)) morceaux.push([segment]);
  morceaux.forEach((morceau, rang) => { if (rang > 0) element.append('/'); element.append(...morceau); });
  return element;
}

function cheminDeLigne({ nature, nom, ancienNom }: LigneDeChangement): HTMLSpanElement {
  if (nature === 'renommee') return cheminRenomme(ancienNom ?? nom, nom);
  const element = document.createElement('span');
  element.className = 'ch';
  if (nature === 'nouvelle') element.append(creerSegmentNouveau(nom));
  else if (nature === 'retiree') element.append(creerSegmentAncien(nom));
  else element.append(nom);
  return element;
}

function valeurDe({ texte, couleur }: ValeurDeChangement, marque: 'ancienne' | 'nouvelle'): HTMLSpanElement {
  const element = document.createElement('span');
  // Un littéral par classe : la loi des styles ne lit que les classes écrites en toutes lettres.
  if (marque === 'ancienne') element.className = 'valeur-changement seg-ancien';
  else element.className = 'valeur-changement seg-nouveau';
  if (couleur !== undefined) element.append(creerPastilleDeCouleur(couleur));
  element.append(texte);
  return element;
}

function valeurAbsente(texte: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'valeur-absente';
  element.textContent = texte;
  return element;
}

/** Une ligne du tableau : le signe, le nom, le mode et le champ, puis le diff Publié / Après la publication. */
export function creerLigneDeChangement(ligne: LigneDeChangement, libelles: Partial<LibellesDeTableau> = {}): HTMLDivElement {
  const { memeValeur, absent } = { ...LIBELLES_DU_TABLEAU, ...libelles };
  const element = document.createElement('div');
  element.className = 'ligne-changement';
  element.setAttribute('data-nature', ligne.nature);
  const tete = document.createElement('div');
  tete.className = 'ligne-changement-tete';
  tete.append(creerSigne(ligne.signe), cheminDeLigne(ligne));
  if (ligne.mode) {
    const mode = document.createElement('span');
    mode.className = 'chg-mode';
    mode.textContent = ligne.mode;
    tete.append(mode);
  }
  if (ligne.champ) {
    const champ = document.createElement('span');
    champ.className = 'champ-changement';
    champ.textContent = ligne.champ;
    tete.append(champ);
  }
  let diff: HTMLDivElement;
  if (ligne.nature === 'renommee' && !ligne.avant && !ligne.apres) {
    diff = creerLigneDeDiff('', '', { coche: null });
    const meme = document.createElement('span');
    meme.className = 'meme-valeur';
    meme.textContent = memeValeur;
    diff.replaceChildren(meme);
  } else {
    diff = creerLigneDeDiff(
      ligne.nature === 'nouvelle' || !ligne.avant ? valeurAbsente(absent) : valeurDe(ligne.avant, 'ancienne'),
      ligne.nature === 'retiree' || !ligne.apres ? valeurAbsente(absent) : valeurDe(ligne.apres, 'nouvelle'),
      { coche: null },
    );
  }
  element.append(tete, diff);
  return element;
}

export interface OptionsDeGroupeDeChangements {
  readonly nom: string;
  /** Le signe de la sorte du groupe : collection, library, styles. */
  readonly signe: string;
  /** Le compte à droite ; le nombre de lignes par défaut. */
  readonly compte?: number;
  readonly lignes: readonly HTMLElement[];
}

/** Un groupe de lignes sous un intertitre : le signe de la sorte, le nom, le compte. */
export function creerGroupeDeChangements({ nom, signe, compte, lignes }: OptionsDeGroupeDeChangements): HTMLElement {
  const element = document.createElement('section');
  element.className = 'groupe-changements';
  const intertitre = document.createElement('div');
  intertitre.className = 'intertitre';
  const titre = document.createElement('h2');
  titre.textContent = nom;
  const nombre = document.createElement('span');
  nombre.className = 'nombre';
  nombre.textContent = String(compte ?? lignes.length);
  intertitre.append(creerSigne(signe), titre, nombre);
  element.append(intertitre, ...lignes);
  return element;
}

/** La liste des groupes : l'élément du corps de feuille qui défile. */
export function creerListeDeChangements(...groupes: readonly HTMLElement[]): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'liste-changements';
  element.append(...groupes);
  return element;
}

/** Une écriture réussie : une ligne verte, puis comment la défaire. */
export function creerResultat(texte: Contenu, meta?: Contenu): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'resultat';
  element.setAttribute('role', 'status');
  const corps = document.createElement('div');
  corps.className = 'resultat-corps';
  const ligne = document.createElement('span');
  const coche = document.createElement('span');
  coche.setAttribute('aria-hidden', 'true');
  coche.textContent = `${texteDuType('tenu')} `;
  ligne.append(coche, texte);
  corps.append(ligne);
  if (meta !== undefined) {
    const suite = document.createElement('span');
    suite.className = 'meta';
    suite.append(meta);
    corps.append(suite);
  }
  element.append(corps);
  return element;
}

/** La carte qu'un clic ailleurs vient d'ouvrir. */
export function marquerCarteCiblee(carte: Element): void {
  carte.classList.add('carte-ciblee');
}

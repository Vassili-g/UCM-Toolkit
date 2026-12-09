/**
 * Les cinq types d'alerte du langage visuel : une couleur, une icône et un mot
 * par type, un liseré à gauche, un fond neutre. Le kit nomme les types et leurs
 * mots (`TYPES_D_ALERTE`) ; ce fichier n'écrit aucun libellé. Les classes
 * viennent de `langage.css`.
 */
import { TYPES_D_ALERTE, type TypeDAlerte } from '@ucm-kit/core/referentiel';
import { creerSvgDuSigne } from './Signe';

export type { TypeDAlerte };

/** Un texte, ou un nœud quand le texte porte un chemin ou un lien. */
export type Contenu = string | Node;

/** Le mot du type, tel que le kit le donne. */
export function libelleDuType(type: TypeDAlerte): string {
  const trouve = TYPES_D_ALERTE.find((entree) => entree.id === type);
  if (!trouve) throw new Error(`type d'alerte inconnu : ${type}`);
  return trouve.libelle;
}

/** Le repli texte du type : `brut` pour une sortie texte, `forge` pour un commentaire de forge, tels que le kit les donne. */
export function texteDuType(type: TypeDAlerte, sortie: 'brut' | 'forge' = 'brut'): string {
  const trouve = TYPES_D_ALERTE.find((entree) => entree.id === type);
  if (!trouve) throw new Error(`type d'alerte inconnu : ${type}`);
  return trouve.texte[sortie];
}

/** Donne à un élément la couleur de son type : la classe lui pose `--ton`. */
export function poserTon(element: Element, type: TypeDAlerte): void {
  // Un littéral par classe : la loi des styles ne lit que les classes écrites en toutes lettres.
  if (type === 'bloquant') element.classList.add('ton-bloquant');
  if (type === 'corriger') element.classList.add('ton-corriger');
  if (type === 'verifier') element.classList.add('ton-verifier');
  if (type === 'info') element.classList.add('ton-info');
  if (type === 'tenu') element.classList.add('ton-tenu');
}

/** Le liseré d'un type sur une carte de constat. */
export function marquerDuTon(element: Element, type: TypeDAlerte): void {
  element.classList.add('a-ton');
  poserTon(element, type);
}

interface Forme {
  readonly balise: 'path' | 'circle';
  readonly attributs: Readonly<Record<string, string>>;
  /** Une forme à l'encre : le trait ou le plein prend `--texte-sur-ton`. Sans encre, elle prend la couleur du type. */
  readonly encre?: 'trait' | 'plein';
}

/** Octogone, triangle, rond à « ? », rond à « i », rond coché : la forme dit le type sans la couleur. */
const FORMES: Readonly<Record<TypeDAlerte, readonly Forme[]>> = {
  bloquant: [
    { balise: 'path', attributs: { d: 'M4 .5h4L11.5 4v4L8 11.5H4L.5 8V4z', fill: 'currentColor' } },
    { balise: 'path', attributs: { d: 'M3.3 6h5.4', 'stroke-width': '1.6' }, encre: 'trait' },
  ],
  corriger: [
    { balise: 'path', attributs: { d: 'M6 .6l5.6 10.4H.4z', fill: 'currentColor' } },
    { balise: 'path', attributs: { d: 'M6 4.2v3.3', 'stroke-width': '1.4' }, encre: 'trait' },
    { balise: 'circle', attributs: { cx: '6', cy: '9.1', r: '.8' }, encre: 'plein' },
  ],
  verifier: [
    { balise: 'circle', attributs: { cx: '6', cy: '6', r: '5.1', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5' } },
    { balise: 'path', attributs: { d: 'M4.5 4.7a1.6 1.6 0 1 1 2.3 1.4c-.5.3-.8.6-.8 1.1', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.3', 'stroke-linecap': 'round' } },
    { balise: 'circle', attributs: { cx: '6', cy: '8.9', r: '.75', fill: 'currentColor' } },
  ],
  info: [
    { balise: 'circle', attributs: { cx: '6', cy: '6', r: '5.6', fill: 'currentColor' } },
    { balise: 'path', attributs: { d: 'M6 5.2v3.6', 'stroke-width': '1.5' }, encre: 'trait' },
    { balise: 'circle', attributs: { cx: '6', cy: '3.4', r: '.85' }, encre: 'plein' },
  ],
  tenu: [
    { balise: 'circle', attributs: { cx: '6', cy: '6', r: '5.6', fill: 'currentColor' } },
    { balise: 'path', attributs: { d: 'M3.4 6.1l1.8 1.8 3.5-3.7', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, encre: 'trait' },
  ],
};

const ESPACE_SVG = 'http://www.w3.org/2000/svg';

/** Les attributs d'une forme tels que le SVG les porte : l'encre d'une forme se pose en `style`. */
function attributsDeLaForme(forme: Forme): [string, string][] {
  const attributs = Object.entries(forme.attributs);
  if (forme.encre === 'trait') attributs.push(['style', 'stroke:var(--texte-sur-ton);fill:none']);
  if (forme.encre === 'plein') attributs.push(['style', 'fill:var(--texte-sur-ton)']);
  return attributs;
}

/** L'icône d'un type, décorative : le mot qui l'accompagne porte le sens. */
export function creerIcone(type: TypeDAlerte): HTMLSpanElement {
  const enveloppe = document.createElement('span');
  enveloppe.className = 'ico';
  enveloppe.setAttribute('aria-hidden', 'true');
  poserTon(enveloppe, type);
  const svg = document.createElementNS(ESPACE_SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  for (const forme of FORMES[type]) {
    const noeud = document.createElementNS(ESPACE_SVG, forme.balise);
    for (const [nom, valeur] of attributsDeLaForme(forme)) noeud.setAttribute(nom, valeur);
    svg.append(noeud);
  }
  enveloppe.append(svg);
  return enveloppe;
}

const echapper = (valeur: string): string => valeur.replace(/&/gu, '&amp;').replace(/"/gu, '&quot;').replace(/</gu, '&lt;');

/**
 * Le SVG d'un type d'alerte en texte, sans DOM : pour un rendu qui n'a pas de document, comme le hub. Il est construit depuis
 * `FORMES`, comme `creerIcone`. La couleur du type vient de `color` autour du SVG (`currentColor`) et l'encre du trait et
 * du point de `--texte-sur-ton` : la page qui le pose définit ces deux rôles.
 */
export function svgDeLAlerte(type: TypeDAlerte, taille = 12): string {
  const formes = FORMES[type].map((forme) => {
    const attributs = attributsDeLaForme(forme).map(([nom, valeur]) => ` ${nom}="${echapper(valeur)}"`).join('');
    return `<${forme.balise}${attributs}/>`;
  });
  return `<svg xmlns="${ESPACE_SVG}" viewBox="0 0 12 12" width="${taille}" height="${taille}" aria-hidden="true">${formes.join('')}</svg>`;
}

/** L'icône et le mot d'un type, de sa couleur. `mot` remplace le mot français du kit, pour un plugin bilingue. */
export function creerGravite(type: TypeDAlerte, mot?: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'gravite';
  poserTon(element, type);
  element.append(creerIcone(type), mot ?? libelleDuType(type));
  return element;
}

export interface OptionsDAlerte {
  /** Le mot du type sur sa propre ligne ; absent quand l'appelant n'en porte pas. */
  readonly mot?: boolean;
  readonly titre?: Contenu;
  readonly texte?: Contenu;
  readonly meta?: Contenu;
  /** Les boutons ou liens qui suivent le texte. */
  readonly actions?: readonly Node[];
}

/** Les chemins nommés par une alerte, sans interpréter le texte de son diagnostic. */
export function creerCheminsDeLAlerte(chemins: readonly string[]): HTMLElement {
  const liste = document.createElement('span');
  liste.className = 'chemins';
  for (const chemin of chemins) {
    const code = document.createElement('code');
    code.textContent = chemin;
    liste.append(code);
  }
  return liste;
}

function paragraphe(classe: 'alerte-titre' | 'alerte-meta' | null, contenu: Contenu): HTMLParagraphElement {
  const element = document.createElement('p');
  if (classe === 'alerte-titre') element.className = 'alerte-titre';
  if (classe === 'alerte-meta') element.className = 'alerte-meta';
  element.append(contenu);
  return element;
}

/** Une alerte : l'icône du type, un titre, un texte, ce qui reste à savoir, des actions. */
export function creerAlerte(type: TypeDAlerte, { titre, texte, meta, actions = [], mot = false }: OptionsDAlerte = {}): HTMLDivElement {
  const element = document.createElement('div');
  element.className = 'alerte';
  element.setAttribute('role', 'status');
  poserTon(element, type);
  const corps = document.createElement('div');
  corps.className = 'alerte-corps';
  if (mot) {
    const etiquette = document.createElement('span');
    etiquette.className = 'type';
    etiquette.textContent = libelleDuType(type);
    corps.append(etiquette);
  }
  if (titre !== undefined) corps.append(paragraphe('alerte-titre', titre));
  if (texte !== undefined) corps.append(paragraphe(null, texte));
  if (meta !== undefined) corps.append(paragraphe('alerte-meta', meta));
  if (actions.length > 0) {
    const rangee = document.createElement('div');
    rangee.className = 'alerte-actions';
    rangee.append(...actions);
    corps.append(rangee);
  }
  element.append(creerIcone(type), corps);
  return element;
}

/** La pastille qui compte les constats d'un type, de la couleur du type. */
export function creerPastilleDeCompte(compte: number, type: TypeDAlerte): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'pastille-compte';
  poserTon(element, type);
  element.textContent = String(compte);
  return element;
}

/** L'ancien tracé portait 1,3 sur une grille de 12 : à 11 px, c'est 1,73 sur la grille de 16 du kit. */
const EPAISSEUR_DU_LIEN = 1.73;

/** Un lien qui ouvre une page hors du plugin : le libellé, puis le signe `lien-externe` du kit. */
export function creerLienExterne(libelle: string, onClick?: (event: MouseEvent) => void): HTMLButtonElement {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'lien-externe';
  bouton.append(libelle);
  bouton.append(creerSvgDuSigne('lien-externe', 11, { epaisseur: EPAISSEUR_DU_LIEN }));
  if (onClick) bouton.addEventListener('click', onClick);
  return bouton;
}

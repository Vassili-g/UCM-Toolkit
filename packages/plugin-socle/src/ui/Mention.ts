/**
 * La mention : la façon unique de citer un composant, une variante, une pièce interne, une dépendance, un layer ou un mode
 * dans un texte destiné au designer. Le kit calcule la mention (`mentionDeVariantes`, `mentionDeLayer`, `mentionDeMode`,
 * `mentionDeComposantImbrique`, dans `@ucm-kit/core/referentiel`) ; ce fichier la dessine et ne recalcule rien : il lit
 * `role`, `segments`, `survol` et `liste`, et pose les signes du kit par leur identifiant. Les classes viennent de `langage.css`.
 *
 * Le séparateur « › » entre deux porteurs d'un layer, et la coupure de ligne entre deux segments (`<wbr>`), sont posés ici : le
 * modèle ne les porte pas. Un segment ne se coupe jamais, sauf un chemin de token ou de variable, qui se coupe après chaque « / » ;
 * une phrase étroite passe à la ligne entre deux segments.
 *
 * Une mention à plusieurs variantes est un bouton, et sa liste un élément frère de la phrase que l'appelant place : `creerMention`
 * rend le bouton, `creerListeDeMention` rend la liste et la branche sur lui (`aria-controls`, clic). Sans la liste, le bouton ne
 * fait rien : l'appelant appelle les deux. Une variante seule, un layer, une pièce, une dépendance et un mode sont des `<span>`
 * qui ne réagissent pas au clic ; la paire Figma d'une variante passe au survol.
 */
import type { Mention, RoleDeMention, SegmentDeMention } from '@ucm-kit/core/referentiel';
import { creerChevron } from './Chevron';
import { creerSvgDuSigne, glypheDe } from './Signe';

/** Le côté du signe dans une mention : celui du texte de la carte. */
const COTE_DU_SIGNE = 11;

const libelleDesAutres = (nombre: number): string => (nombre === 1 ? 'Voir l’autre' : `Voir les ${nombre} autres`);

let rangDeListe = 0;

/** Le signe du kit à la taille du texte de la carte, dans son enveloppe `.mention-signe` : la carte de constat s'en sert aussi pour sa tête. */
export function creerSigneDeMention(id: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'mention-signe';
  element.append(creerSvgDuSigne(id, COTE_DU_SIGNE));
  return element;
}

/** Le point d'une palette : la couleur de `--point-de-mention` quand la mention en pose une, l'encre du texte sinon. */
function point(): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'mention-point';
  return element;
}

function coupure(): HTMLElement {
  return document.createElement('wbr');
}

function separateur(): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'mention-sep';
  element.textContent = glypheDe('separateur');
  return element;
}

/** Le rôle de la mention donne l'encre de la pastille ; un littéral par classe, que la loi des styles lit. */
function poserLeRole(element: HTMLElement, role: RoleDeMention): void {
  if (role === 'sujet') element.classList.add('mention-sujet');
  if (role === 'piece') element.classList.add('mention-piece');
  if (role === 'dependance') element.classList.add('mention-dependance');
  if (role === 'layer') element.classList.add('mention-layer');
  if (role === 'mode') element.classList.add('mention-mode');
  if (role === 'champ') element.classList.add('mention-champ');
  if (role === 'role') element.classList.add('mention-role');
  if (role === 'token') element.classList.add('mention-token');
  if (role === 'variable') element.classList.add('mention-variable');
  if (role === 'collection') element.classList.add('mention-collection');
  if (role === 'scope') element.classList.add('mention-scope');
  if (role === 'en-dur') element.classList.add('mention-en-dur');
  if (role === 'palette') element.classList.add('mention-palette');
  if (role === 'fichier') element.classList.add('mention-fichier');
}

/** Un porteur de layer garde l'encre de son rôle, quelle que soit celle du layer. */
function poserLEncreDuPorteur(element: HTMLElement, role: RoleDeMention): void {
  if (role === 'sujet') element.classList.add('mention-porteur-sujet');
  if (role === 'piece') element.classList.add('mention-porteur-piece');
  if (role === 'dependance') element.classList.add('mention-porteur-dependance');
}

/** Une valeur qui porte le nom de sa propriété (`Type=Default`) l'écrit plus discret que la valeur. */
function ecrireLaValeur(element: HTMLElement, texte: string): void {
  const egal = texte.indexOf('=');
  if (egal > 0) {
    const propriete = document.createElement('span');
    propriete.className = 'mention-propriete';
    propriete.textContent = texte.slice(0, egal + 1);
    element.append(propriete, document.createTextNode(texte.slice(egal + 1)));
    return;
  }
  element.append(document.createTextNode(texte));
}

/** Les niveaux d'un chemin, séparés par « / » avec une coupure possible après chacun ; la dernière partie garde l'encre pleine. */
function partiesDeChemin(segment: SegmentDeMention): Node[] {
  const parties = segment.parties ?? [{ texte: segment.texte }];
  return parties.flatMap((partie, rang) => {
    const element = document.createElement('span');
    element.className = 'mention-partie';
    if (rang === parties.length - 1) element.classList.add('mention-partie-fin');
    if (partie.marque === 'retire') element.classList.add('mention-partie-retire');
    if (partie.marque === 'retenu') element.classList.add('mention-partie-retenu');
    if (partie.marque === 'cause') element.classList.add('mention-partie-cause');
    element.textContent = partie.texte;
    return rang === 0 ? [element] : [document.createTextNode('/'), coupure(), element];
  });
}

/** Un segment d'une mention hors layer : une pastille insécable. */
function segmentDeMention(segment: SegmentDeMention): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'mention-seg';
  if (segment.genre === 'compte') element.classList.add('mention-compte');
  if (segment.signe !== undefined) element.append(creerSigneDeMention(segment.signe));
  if (segment.genre === 'nom') {
    if (segment.role === 'palette') element.append(point());
    const nom = document.createElement('span');
    nom.className = 'mention-nom';
    nom.textContent = segment.texte;
    element.append(nom);
  } else if (segment.genre === 'chemin') {
    element.append(...partiesDeChemin(segment));
  } else if (segment.genre === 'collection') {
    element.classList.add('mention-collection-seg');
    element.append(document.createTextNode(segment.texte));
  } else if (segment.genre === 'compte') {
    element.append(document.createTextNode(segment.texte));
    const deplier = document.createElement('span');
    deplier.className = 'mention-deplier';
    deplier.append(creerChevron());
    element.append(deplier);
  } else {
    ecrireLaValeur(element, segment.texte);
  }
  return element;
}

/**
 * Un layer tient dans une seule pastille : ses porteurs, séparés par « › », puis son nom. La ligne peut se couper après un
 * séparateur, jamais dans un porteur ni dans le nom.
 */
function pastilleDeLayer(segments: readonly SegmentDeMention[]): HTMLSpanElement {
  const pastille = document.createElement('span');
  pastille.className = 'mention-seg';
  segments.forEach((segment, rang) => {
    const element = document.createElement('span');
    if (segment.genre === 'ellipse') {
      element.className = 'mention-ellipse';
      element.textContent = segment.texte;
    } else if (segment.genre === 'porteur') {
      poserLEncreDuPorteur(element, segment.role);
      if (segment.signe !== undefined) element.append(creerSigneDeMention(segment.signe));
      element.append(document.createTextNode(segment.texte));
    } else {
      element.className = 'mention-fin';
      if (segment.signe !== undefined) element.append(creerSigneDeMention(segment.signe));
      const nom = document.createElement('span');
      nom.className = 'mention-nom';
      nom.textContent = segment.texte;
      element.append(nom);
    }
    pastille.append(element);
    if (rang < segments.length - 1) pastille.append(separateur(), coupure());
  });
  return pastille;
}

/**
 * Dessine une mention : un `<span>`, ou un `<button aria-expanded="false">` quand elle a une liste à déplier. Le `title` est le
 * survol du modèle quand il existe.
 */
export function creerMention(mention: Mention): HTMLElement {
  const racine = document.createElement(mention.liste ? 'button' : 'span');
  racine.className = 'mention';
  poserLeRole(racine, mention.role);
  if (mention.liste) {
    (racine as HTMLButtonElement).type = 'button';
    racine.setAttribute('aria-expanded', 'false');
  }
  if (mention.survol !== undefined) racine.setAttribute('title', mention.survol);
  if (mention.attendu) racine.classList.add('mention-role-attendu');
  if (mention.sorte === 'palette') {
    // Sans couleurs, `.mention-palette` garde son fond et son encre neutres ; le point prend l'encre du texte.
    if (mention.couleurs !== undefined) {
      racine.style.setProperty('--fond-de-mention', mention.couleurs.fond);
      racine.style.setProperty('--encre-de-mention', mention.couleurs.encre);
      racine.style.setProperty('--point-de-mention', mention.couleurs.point);
    }
  }

  if (mention.sorte === 'layer') {
    racine.append(pastilleDeLayer(mention.segments));
    return racine;
  }
  mention.segments.forEach((segment, rang) => {
    if (rang > 0) racine.append(coupure());
    racine.append(segmentDeMention(segment));
  });
  return racine;
}

/**
 * La liste que le bouton d'une mention à plusieurs variantes déplie, ou `null` quand la mention n'a pas de liste. Elle montre les
 * premières variantes, puis « Voir les N autres » qui découvre le reste et disparaît. Elle naît repliée (`hidden`) : un clic sur
 * `declencheur`, le bouton que `creerMention` a rendu, la montre ou la cache et fait suivre `aria-expanded`. L'appelant la place
 * après la phrase qui porte le bouton.
 */
export function creerListeDeMention(mention: Mention, declencheur: HTMLElement): HTMLElement | null {
  const contenu = mention.liste;
  if (!contenu) return null;
  rangDeListe += 1;
  const liste = document.createElement('div');
  liste.className = 'mention-liste';
  liste.id = `mention-liste-${rangDeListe}`;
  liste.hidden = true;
  declencheur.setAttribute('aria-controls', liste.id);
  declencheur.addEventListener('click', () => {
    const ouvrir = declencheur.getAttribute('aria-expanded') !== 'true';
    declencheur.setAttribute('aria-expanded', ouvrir ? 'true' : 'false');
    liste.hidden = !ouvrir;
  });

  for (const entree of contenu.visibles) liste.append(creerMention(entree));
  if (contenu.autres.length > 0) {
    const autres = document.createElement('button');
    autres.type = 'button';
    // `btn-texte` est le bouton discret des plugins ; `mention-autres` le dessine aussi là où le plugin n'a pas cette classe.
    autres.className = 'btn-texte mention-autres';
    autres.textContent = libelleDesAutres(contenu.autres.length);
    autres.addEventListener('click', () => {
      autres.remove();
      for (const entree of contenu.autres) liste.append(creerMention(entree));
    });
    liste.append(autres);
  }
  return liste;
}

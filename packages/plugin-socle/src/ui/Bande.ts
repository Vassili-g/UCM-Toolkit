/**
 * La bande de section et le sommaire de puces d'une vue qui range ses constats par élément. Les classes viennent de `langage.css`.
 *
 * `.bande-element` est un bouton : signe, titre, nombre, puis le chevron du socle sous `aria-expanded` ; un clic demande l'état inverse.
 * La bande tenue (`.tenue`) et la bande en cours (`.en-cours`) sont des groupes sans bouton ni chevron. `compacte` réduit la bande à 22 px.
 *
 * `.sommaire-elements` groupe des `.puce-element`, des boutons à `aria-pressed` ; la puce choisie porte aussi `.actif`. `compact` ramène
 * la puce à 22 px. Le texte et le nom accessible viennent de l'appelant : le socle ne dit rien au designer.
 */
import { creerIcone } from './Alerte';
import { creerChevron } from './Chevron';

/** Ce qu'une puce du sommaire dit : son nom, son nombre, son signe, et si elle est choisie. */
export interface DescriptionDePuce {
  readonly id: string;
  readonly libelle: string;
  readonly nombre: number;
  readonly nomAccessible: string;
  /** Le signe devant le nom ; `null` pour « Tout ». */
  readonly signe: HTMLElement | null;
  /** L'icône après le nom (Bloquant) ; `null` sinon. */
  readonly icone?: HTMLElement | null;
  readonly actif: boolean;
}

/** Une puce du sommaire : un bouton à `aria-pressed`, qui rend son `id` au clic. */
export function creerPuce({ id, libelle, nombre, nomAccessible, signe, icone = null, actif }: DescriptionDePuce, choisir: (id: string) => void): HTMLElement {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = 'puce-element';
  if (actif) bouton.classList.add('actif');
  bouton.dataset.element = id;
  bouton.setAttribute('aria-pressed', String(actif));
  bouton.setAttribute('aria-label', nomAccessible);
  if (signe) bouton.append(signe);
  const nom = document.createElement('span');
  nom.textContent = libelle;
  bouton.append(nom);
  if (icone) bouton.append(icone);
  const compte = document.createElement('span');
  compte.className = 'nombre';
  compte.textContent = String(nombre);
  bouton.append(compte);
  bouton.addEventListener('click', () => choisir(id));
  return bouton;
}

/** Le groupe de puces d'un sommaire, sous le nom que la technologie d'assistance lit. */
export function creerGroupeDePuces(etiquette: string, puces: readonly HTMLElement[], compact = false): HTMLElement {
  const sommaire = document.createElement('div');
  sommaire.className = 'sommaire-elements';
  if (compact) sommaire.classList.add('compact');
  sommaire.setAttribute('role', 'group');
  sommaire.setAttribute('aria-label', etiquette);
  sommaire.append(...puces);
  return sommaire;
}

/** Ce qu'une bande de section dit : son signe, son titre, son nombre et son état. */
export interface DescriptionDeBande {
  readonly signe: HTMLElement;
  readonly libelle: string;
  readonly nombre: number;
  /** Le nom que la technologie d'assistance lit ; sans lui, le bouton garde son texte. */
  readonly nomAccessible?: string;
  readonly ouverte: boolean;
  /** La variante de 22 px. */
  readonly compacte?: boolean;
}

function creerTitre(libelle: string): HTMLSpanElement {
  const titre = document.createElement('span');
  titre.className = 'titre';
  titre.textContent = libelle;
  return titre;
}

/** La bande d'une section : signe, titre, nombre, chevron. Un clic demande l'état inverse. */
export function creerBande({ signe, libelle, nombre, nomAccessible, ouverte, compacte = false }: DescriptionDeBande, basculer: (ouverte: boolean) => void): HTMLElement {
  const bande = document.createElement('button');
  bande.type = 'button';
  bande.className = 'bande-element';
  if (compacte) bande.classList.add('compacte');
  bande.setAttribute('aria-expanded', String(ouverte));
  if (nomAccessible !== undefined) bande.setAttribute('aria-label', nomAccessible);
  const compte = document.createElement('span');
  compte.className = 'nombre';
  compte.textContent = String(nombre);
  bande.append(signe, creerTitre(libelle), compte, creerChevron());
  bande.addEventListener('click', () => basculer(!ouverte));
  return bande;
}

/** La bande d'une catégorie sans point : signe gris, titre en couleur secondaire, la coche Tenu seule, sans bouton. */
export function creerBandeTenue(signe: HTMLElement, libelle: string, nomAccessible: string): HTMLElement {
  const bande = document.createElement('div');
  bande.className = 'bande-element tenue';
  bande.setAttribute('role', 'group');
  bande.setAttribute('aria-label', nomAccessible);
  bande.append(signe, creerTitre(libelle), creerIcone('tenu'));
  return bande;
}

/** La bande d'une catégorie dont les contrôles ne sont pas finis : signe et titre, sans nombre, chevron, coche ni clic. */
export function creerBandeEnCours(signe: HTMLElement, libelle: string): HTMLElement {
  const bande = document.createElement('div');
  bande.className = 'bande-element en-cours';
  bande.setAttribute('role', 'group');
  bande.setAttribute('aria-label', libelle);
  bande.setAttribute('aria-busy', 'true');
  bande.append(signe, creerTitre(libelle));
  return bande;
}

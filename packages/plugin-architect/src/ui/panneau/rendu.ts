/**
 * Les pièces du panneau des constats du mode Composant : le sommaire, la section, la section tenue, l'en-tête des Bloquants et la
 * section Informations. Les cartes elles-mêmes viennent du socle (`creerCarteDeConstat`), par `../ignores/carte.ts`. La puce, le groupe de puces et la bande viennent du socle (`Bande.ts`).
 * Le modèle (`elements.ts`) dit quoi montrer ; ce module en pose le DOM, et ne garde aucun état.
 *
 * Le chevron d'une bande suit la règle du socle : à droite replié, vers le bas ouvert, sous `aria-expanded`.
 */
import { creerIcone, libelleDuType, poserTon } from 'ucm-plugin-socle/src/ui/Alerte';
import { creerBande, creerBandeTenue, creerGroupeDePuces, creerPuce } from 'ucm-plugin-socle/src/ui/Bande';
import { creerSigne, type TailleDeSigne } from 'ucm-plugin-socle/src/ui/Signe';

import type { ElementChoisi } from '../etat';
import { TEXTES } from '../textes';
import { SIGNE_DE_L_ELEMENT, nombreDePoints, type ElementDuPanneau, type IdDElement } from './elements';

const T = TEXTES.elementsDuPanneau;

/** Le signe d'un élément, 14 px dans une puce et 24 px dans une bande. `informe` le teinte ; les couleurs prennent l'arc-en-ciel des couleurs. */
export function signeDeLElement(id: IdDElement, taille: TailleDeSigne, informe = true): HTMLElement {
  // `type-color` appartient aux types de Figma, sans teinte : l'usage d'une couleur le reprend pour porter l'arc-en-ciel.
  return creerSigne(SIGNE_DE_L_ELEMENT[id], { taille, informe, ...(id === 'couleurs' ? { famille: 'usage-couleur' } : {}) });
}

function puce(id: ElementChoisi, libelle: string, points: number, bloquant: boolean, actif: boolean, choisir: (id: ElementChoisi) => void): HTMLElement {
  return creerPuce({
    id,
    libelle,
    nombre: points,
    nomAccessible: T.nomDeLaPuce(libelle, points, bloquant ? libelleDuType('bloquant') : null),
    signe: id === 'tout' ? null : signeDeLElement(id, 14),
    icone: bloquant ? creerIcone('bloquant') : null,
    actif,
  }, (choix) => choisir(choix as ElementChoisi));
}

/** « Tout », puis une puce par élément qui a des points ; les éléments tenus n'ont pas de puce. */
export function creerSommaire(elements: readonly ElementDuPanneau[], choisi: ElementChoisi, choisir: (id: ElementChoisi) => void): HTMLElement {
  const total = nombreDePoints({ elements });
  return creerGroupeDePuces(T.etiquetteDuSommaire, [
    puce('tout', T.tout, total, false, choisi === 'tout', choisir),
    // Un élément dont les seules cartes sont écrites garde sa section, sans puce tant qu'il n'est pas choisi.
    ...elements.filter((element) => element.points > 0 || element.id === choisi).map((element) => puce(element.id, T.libelles[element.id], element.points, element.bloquant, choisi === element.id, choisir)),
  ]);
}

export interface OptionsDeSection {
  readonly ouverte: boolean;
  readonly basculer: (ouverte: boolean) => void;
  /** Ce que la section montre ouverte : ses cartes. */
  readonly corps: () => readonly HTMLElement[];
  /** « Tout cocher » et « Tout décocher », sous la bande ; `null` quand la section n'a aucune case. */
  readonly actions?: () => HTMLElement | null;
}

/** Une section : sa bande (signe, titre, nombre de points, chevron) et, ouverte, ses cartes. */
export function creerSection(element: ElementDuPanneau, { ouverte, basculer, corps, actions }: OptionsDeSection): HTMLElement {
  const section = document.createElement('div');
  section.className = 'section-element';
  section.dataset.element = element.id;
  section.append(creerBande({
    signe: signeDeLElement(element.id, 24),
    libelle: T.libelles[element.id],
    nombre: element.points,
    nomAccessible: T.nomDeLaBande(T.libelles[element.id], element.points),
    ouverte,
  }, basculer));
  if (ouverte) {
    const gestes = actions?.();
    if (gestes) section.append(gestes);
    section.append(...corps());
  }
  return section;
}

/** Un élément sans point : signe gris, titre en couleur secondaire, la coche Tenu seule. */
export function creerSectionTenue(id: IdDElement): HTMLElement {
  const section = document.createElement('div');
  section.className = 'section-element';
  section.dataset.element = id;
  section.append(creerBandeTenue(signeDeLElement(id, 24, false), T.libelles[id], T.nomDeLaBandeTenue(T.libelles[id], libelleDuType('tenu'))));
  return section;
}

/** Les cartes Bloquant, en tête de « Tout », hors de toute section. */
export function creerEnTeteDesBloquants(cartes: readonly HTMLElement[]): HTMLElement {
  const enTete = document.createElement('div');
  enTete.className = 'en-tete-bloquants';
  enTete.setAttribute('role', 'group');
  enTete.setAttribute('aria-label', T.enTeteDesBloquants);
  enTete.append(...cartes);
  return enTete;
}

export interface OptionsDeLaSectionInformations {
  readonly ouverte: boolean;
  readonly basculer: (ouverte: boolean) => void;
  readonly lignes: () => readonly HTMLElement[];
  /** Le nombre de lignes, que la bande dit. */
  readonly nombre: number;
}

/**
 * La section Informations : une bande au signe gris de la note, avec le nombre de lignes, puis les lignes quand elle est ouverte. Elle
 * n'est pas un élément du composant : ni puce, ni point. Même chevron que les autres bandes.
 */
export function creerSectionInformations({ ouverte, basculer, lignes, nombre }: OptionsDeLaSectionInformations): HTMLElement {
  const section = document.createElement('div');
  section.className = 'section-element';
  section.dataset.element = 'informations';
  const bande = creerBande({ signe: creerSigne('information', { taille: 24 }), libelle: TEXTES.informationsDuPanneau.titre, nombre, ouverte }, basculer);
  section.append(bande);
  if (ouverte) section.append(...lignes());
  return section;
}

/** Les constats gardés, repliables comme les informations, avec le signe de leur carte. */
export function creerSectionGardes({ ouverte, basculer, lignes, nombre }: OptionsDeLaSectionInformations): HTMLElement {
  const section = document.createElement('div');
  section.className = 'section-element';
  section.dataset.element = 'gardes';
  const signe = creerSigne('applique', { taille: 24 });
  poserTon(signe, 'tenu');
  section.append(creerBande({ signe, libelle: TEXTES.aFaireDuComposant.gardes, nombre, ouverte }, basculer));
  if (ouverte) section.append(...lignes());
  return section;
}

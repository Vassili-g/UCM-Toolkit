/**
 * Les constats des styles (C95) d'un fichier hors UCM. L'alerte hors UCM tient la place des onglets du mode Tokens : ce panneau garde
 * seulement les catégories Textes et Ombres, avec les mêmes bandes et les mêmes cartes que l'onglet Constats d'un fichier UCM
 * (`monterLesStylesEnDur`). Rien ne s'écrit d'ici et aucun geste ne part des cartes.
 */
import { creerBande } from 'ucm-plugin-socle/src/ui/Bande';
import { creerSigne } from 'ucm-plugin-socle/src/ui/Signe';

import type { Constat } from '../../messages/commun';
import { TEXTES_TOKENS } from '../textes/tokens';
import { categorieDuStyle, estUnConstatDeStyle, monterLesStylesEnDur } from '../structure/stylesEnDur';
import { CATEGORIES_DE_STYLES } from '../tokens/categories';

export interface StylesHorsUcm {
  readonly element: HTMLElement;
  /** Range les constats reçus ; les catégories sans carte disparaissent. */
  poser(constats: readonly Constat[]): void;
  /** Vrai quand aucune catégorie n'a de carte : le panneau n'a rien à montrer. */
  vide(): boolean;
}

export function creerLesStylesHorsUcm(): StylesHorsUcm {
  const element = document.createElement('div');
  element.className = 'container';
  element.hidden = true;
  const pile = document.createElement('div');
  pile.className = 'page-stack';
  element.append(pile);
  const ouvertes = new Map<string, boolean>();
  const sections = CATEGORIES_DE_STYLES.map((categorie) => {
    const section = document.createElement('div');
    section.className = 'section-element';
    section.dataset.element = categorie.id;
    const hote = document.createElement('div');
    hote.className = 'structure-liste';
    return { categorie, section, hote };
  });
  const lignes = monterLesStylesEnDur({ textes: sections[0]!.hote, ombres: sections[1]!.hote });
  let derniers: readonly Constat[] = [];

  function dessiner(): void {
    const styles = derniers.filter(estUnConstatDeStyle);
    lignes.poser(styles);
    pile.replaceChildren(...sections.flatMap(({ categorie, section, hote }) => {
      const nombre = styles.filter((constat) => categorieDuStyle(constat) === categorie.id).length;
      if (nombre === 0) return [];
      const ouverte = ouvertes.get(categorie.id) ?? true;
      const bande = creerBande({
        signe: creerSigne(categorie.signe, { taille: 24, informe: true, famille: categorie.famille }),
        libelle: categorie.libelle,
        nombre,
        nomAccessible: TEXTES_TOKENS.nomDeLaBande(categorie.libelle, nombre),
        ouverte,
      }, (suite) => { ouvertes.set(categorie.id, suite); dessiner(); });
      section.replaceChildren(bande, ...(ouverte ? [hote] : []));
      return [section];
    }));
  }

  return { element, poser: (constats) => { derniers = constats; dessiner(); }, vide: () => pile.childElementCount === 0 };
}

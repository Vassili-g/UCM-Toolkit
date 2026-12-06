/** Un texte de l'onglet À faire ou Questions posé dans un élément : les mots cités en code, les variants et les chemins de token en phrase, les mentions du kit. */
import { creerCheminEnPhrase } from 'ucm-plugin-socle/src/ui/Chemin';

import { type MorceauDeLieu, type VariantDuJeu } from '../composant/variants';
import { mentionDUneVariante, poserUneMention } from '../mentions';
import { morceauxDuTexte, type MorceauDeTexte } from './modele';

/** Ce que le texte sait du composant : avec lui, une paire écrite comme Figma (`Teinte=Primaire, Forme=Ronde`) se pose en mention de variante. */
export interface OptionsDeTexte {
  readonly composant?: string;
  readonly variants?: readonly VariantDuJeu[];
  /** Reçoit les listes dépliables des mentions à plusieurs variantes, que l'appelant place en frère de la phrase. */
  readonly listes?: HTMLElement[];
}

export function poserLeTexteEnrichi(parent: Element | DocumentFragment, texte: string | readonly MorceauDeTexte[], options: OptionsDeTexte = {}): void {
  const listes = options.listes ?? [];
  for (const morceau of typeof texte === 'string' ? morceauxDuTexte(texte) : texte) {
    if (typeof morceau === 'string') parent.append(morceau);
    else if ('code' in morceau) {
      const code = document.createElement('code');
      code.className = 'mot-cite';
      code.textContent = morceau.code;
      parent.append(code);
    } else if ('mention' in morceau) poserUneMention(parent, morceau.mention, listes);
    else if ('variant' in morceau) {
      const mention = mentionDUneVariante(options.composant ?? '', options.variants ?? [], morceau.variant);
      if (mention === null) parent.append(morceau.variant);
      else poserUneMention(parent, mention, listes);
    } else parent.append(creerCheminEnPhrase(morceau.chemin));
  }
}

/** Une ligne de lieu : le texte enrichi, les puces là où le modèle en met, et les mentions. */
export function poserLeLieuEnrichi(parent: Element | DocumentFragment, morceaux: readonly MorceauDeLieu[], jeu: readonly VariantDuJeu[], listes: HTMLElement[] = []): void {
  for (const morceau of morceaux) {
    if (typeof morceau === 'string') poserLeTexteEnrichi(parent, morceau);
    else if ('mention' in morceau) poserUneMention(parent, morceau.mention, listes);
    else {
      const nom = morceau.puces.map(([propriete, valeur]) => `${propriete}=${valeur}`).join(', ');
      const mention = mentionDUneVariante('', jeu, nom);
      if (mention !== null) poserUneMention(parent, mention, listes);
    }
  }
}

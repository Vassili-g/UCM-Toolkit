/**
 * Les morceaux d'une phrase de la carte de constat (`Morceau` du kit) : du texte, un objet cité par `creerMention`, un mot en gras.
 * Les mots viennent des données de la carte ; ce fichier n'écrit aucun libellé.
 */
import type { Mention, Morceau } from '@ucm-kit/core/referentiel';
import { creerMention } from './Mention';

/**
 * La mention sans sa liste de variantes. Seule la ligne Où déplie une liste : ailleurs, le bouton n'aurait aucun panneau à ouvrir.
 */
export function sansListe(mention: Mention): Mention {
  const { liste: _liste, ...reste } = mention;
  return reste;
}

/** Les nœuds d'une suite de morceaux, dans l'ordre. */
export function rendreLesMorceaux(morceaux: readonly Morceau[]): Node[] {
  return morceaux.map((morceau): Node => {
    if ('mention' in morceau) return creerMention(sansListe(morceau.mention));
    if ('emphase' in morceau) {
      const gras = document.createElement('b');
      gras.textContent = morceau.emphase;
      return gras;
    }
    return document.createTextNode(morceau.texte);
  });
}

/** Le texte brut d'une suite de morceaux : le nom accessible d'une case ou d'une réponse. */
export function texteDesMorceaux(morceaux: readonly Morceau[]): string {
  return morceaux
    .map((morceau) => {
      if ('mention' in morceau) return morceau.mention.segments.map((segment) => segment.texte).join(' ');
      return 'emphase' in morceau ? morceau.emphase : morceau.texte;
    })
    .join('');
}

/**
 * Décrit la cible séparément du texte d'état pour qu'elle survive aux phases de
 * traitement. Elle est nulle sans sélection, avec plusieurs layers et sur un layer qui n'est pas un composant : la vue vide dit
 * alors quoi sélectionner.
 *
 * Une variante ou un layer se cite par une mention (`mentions.ts` du kit, rendue
 * par `creerMention` du socle) : ce fichier n'écrit ni « Prop=Valeur » ni
 * « N variants », il adapte la sélection aux entrées des fonctions du kit.
 */
import {
  mentionDeComposantImbrique,
  mentionDeVariantes,
  sorteDeLImbrique,
  type JeuDeMention,
  type Mention,
} from '@ucm-kit/core/referentiel';

/** Les propriétés de variant d'un jeu et ses variants, tels que le sandbox les lit sur le component set. */
export type JeuDeCible = Pick<JeuDeMention, 'proprietes' | 'variants'>;

/** Un layer de la sélection, réduit à ce qui décide. */
export type LayerSelectionne = {
  type: string;
  name: string;
  /** Le jeu du component set sélectionné, ou celui qui contient le variant sélectionné. */
  jeu?: JeuDeCible;
  /** Les valeurs du variant sélectionné, par propriété. */
  variante?: Record<string, string>;
};

/** La cible, telle que l'interface l'affiche. */
export type Cible = {
  nom: string;
  /** Le mot que Figma emploie dans son panneau : « Component », « Component set ». */
  genre: string;
  /** Nombre déjà lu sur le jeu sélectionné, absent quand sa lecture a échoué. */
  variants?: number;
  /** Ce que la carte cite à la place du nom : le composant, ses variantes ou une variante. */
  mention: Mention;
};

export type EtatDeCible = {
  cible: Cible | null;
};

/** Ce que la carte cite d'un composant : ses variantes, une variante, la pièce interne ou le composant seul. */
function mentionDeCible(layer: LayerSelectionne): Mention {
  const jeu: JeuDeMention = { jeu: { nom: layer.name }, proprietes: layer.jeu?.proprietes ?? [], variants: layer.jeu?.variants ?? [] };
  if (layer.variante) return mentionDeVariantes(jeu, [{ valeurs: layer.variante }]);
  if (layer.type === 'COMPONENT_SET') return mentionDeVariantes(jeu, jeu.variants);
  const sorte = sorteDeLImbrique({ nom: layer.name, reglesTrouvees: false });
  if (sorte === 'piece-interne') return mentionDeComposantImbrique(layer.name, sorte);
  return mentionDeVariantes(jeu, []);
}

/** Lit la sélection et rend la cible, ou `null` quand elle n'en désigne pas une seule : aucune, plusieurs, ou un layer qui n'est pas un composant. */
export function etatDeCible(selection: LayerSelectionne[]): EtatDeCible {
  if (selection.length !== 1) return { cible: null };

  const [layer] = selection;
  if (layer.type === 'COMPONENT_SET') {
    return { cible: { nom: layer.name, genre: 'Component set', mention: mentionDeCible(layer), ...(layer.jeu ? { variants: layer.jeu.variants.length } : {}) } };
  }
  if (layer.type === 'COMPONENT') {
    return { cible: { nom: layer.name, genre: 'Component', mention: mentionDeCible(layer) } };
  }

  return { cible: null };
}

/** Ce que la cible affiche sous son nom : son genre. Les variantes se disent par la mention. */
export function detailDeCible(cible: Cible | null): string | null {
  return cible ? cible.genre : null;
}

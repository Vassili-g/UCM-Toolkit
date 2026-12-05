/**
 * Décrit la cible séparément du texte d'état pour qu'elle survive aux phases de
 * traitement. Distingue absence de sélection, sélection multiple et mauvais
 * type de calque, car chacun demande un geste différent.
 *
 * Une variante ou un layer se cite par une mention (`mentions.ts` du kit, rendue
 * par `creerMention` du socle) : ce fichier n'écrit ni « Prop=Valeur » ni
 * « N variants », il adapte la sélection aux entrées des fonctions du kit.
 */
import {
  mentionDeComposantImbrique,
  mentionDeLayer,
  mentionDeVariantes,
  sorteDeLImbrique,
  type JeuDeMention,
  type Mention,
} from '@ucm-kit/core/referentiel';
import type { LayerLu } from '@ucm-kit/core/controles';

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
  /** Les composants dont des instances portent le layer, du plus extérieur au plus proche. */
  porteurs?: string[];
};

/** La cible, telle que l'interface l'affiche. */
export type Cible = {
  nom: string;
  /** Le mot que Figma emploie dans son panneau : « Component », « Component set ». */
  genre: string;
  /** Ce que la carte cite à la place du nom : le composant, ses variantes ou une variante. */
  mention: Mention;
};

/** Un texte destiné au designer : du texte, et des mentions que le socle dessine. */
export type MorceauDeTexte = { texte: string } | { mention: Mention };

export type EtatDeCible = {
  cible: Cible | null;
  /** Ce qui manque pour exporter, quand rien n'est exportable. */
  raison: MorceauDeTexte[] | null;
};

const texte = (valeur: string): MorceauDeTexte => ({ texte: valeur });

/** Le layer le plus petit que `mentionDeLayer` accepte : un chemin d'instances menant au layer cité. */
function mentionDUnLayerSelectionne(layer: LayerSelectionne): Mention {
  const porteurs = layer.porteurs ?? [];
  const chaine: LayerLu[] = [
    ...porteurs.map((nom, rang): LayerLu => ({
      ...calqueMinimal(`porteur-${rang}`, nom, 'INSTANCE', rang === 0 ? null : `porteur-${rang - 1}`),
      sorte: sorteDeLImbrique({ nom, reglesTrouvees: false }),
      instanceDe: { cle: nom, nom, distante: false, pilotee: null },
    })),
    calqueMinimal('cite', layer.name, layer.type, porteurs.length === 0 ? null : `porteur-${porteurs.length - 1}`),
  ];
  const cite = chaine[chaine.length - 1]!;
  return mentionDeLayer({ variants: [{ id: 'selection', nom: 'selection', valeurs: {}, layers: chaine, modesEffectifs: {} }] }, cite);
}

function calqueMinimal(id: string, nom: string, type: string, parent: string | null): LayerLu {
  return {
    id, nom, type, parent, visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 0, hauteur: 0 }, peintures: [], liaisons: [], valeursEnDur: [],
  };
}

/** Ce que la carte cite d'un composant : ses variantes, une variante, la pièce interne ou le composant seul. */
function mentionDeCible(layer: LayerSelectionne): Mention {
  const jeu: JeuDeMention = { jeu: { nom: layer.name }, proprietes: layer.jeu?.proprietes ?? [], variants: layer.jeu?.variants ?? [] };
  if (layer.variante) return mentionDeVariantes(jeu, [{ valeurs: layer.variante }]);
  if (layer.type === 'COMPONENT_SET') return mentionDeVariantes(jeu, jeu.variants);
  const sorte = sorteDeLImbrique({ nom: layer.name, reglesTrouvees: false });
  if (sorte === 'piece-interne') return mentionDeComposantImbrique(layer.name, sorte);
  return mentionDeVariantes(jeu, []);
}

/**
 * Lit la sélection et rend la cible, ou la raison qui l'empêche.
 *
 * Les raisons nomment un geste et se distinguent l'une de l'autre : « aucune
 * sélection » et « ce layer n'est pas un composant » ne se corrigent pas de la
 * même façon, et les confondre laissait le designer chercher lequel des deux
 * cas était le sien.
 */
export function etatDeCible(selection: LayerSelectionne[]): EtatDeCible {
  if (selection.length === 0) {
    return { cible: null, raison: [texte('Sélectionnez un composant principal ou un ensemble de variantes dans Figma.')] };
  }

  if (selection.length > 1) {
    return {
      cible: null,
      raison: [texte(`${selection.length} layers sont sélectionnés. Sélectionnez un seul composant principal ou ensemble de variantes.`)],
    };
  }

  const [layer] = selection;
  if (layer.type === 'COMPONENT_SET') {
    return { cible: { nom: layer.name, genre: 'Component set', mention: mentionDeCible(layer) }, raison: null };
  }
  if (layer.type === 'COMPONENT') {
    return { cible: { nom: layer.name, genre: 'Component', mention: mentionDeCible(layer) }, raison: null };
  }

  return {
    cible: null,
    raison: [
      { mention: mentionDUnLayerSelectionne(layer) },
      texte(' n’est pas un composant principal ni un ensemble de variantes. Sélectionnez le composant principal à exporter.'),
    ],
  };
}

/** Ce que la cible affiche sous son nom : son genre. Les variantes se disent par la mention. */
export function detailDeCible(cible: Cible | null): string | null {
  return cible ? cible.genre : null;
}

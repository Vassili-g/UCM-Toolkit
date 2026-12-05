/**
 * Les calques qu'un constat cite, dessinés par la mention de layer du socle. La règle de la mention (signe du type, nom) vit dans
 * `mentions.ts` du kit ; ce fichier adapte un calque du cadre (nom, type) à l'entrée de `mentionDeLayer`, sans porteur : un calque
 * ajouté dans un cadre généré n'est dans aucune instance que le plugin connaisse.
 */
import { mentionDeLayer } from '@ucm-kit/core/referentiel';
import { creerMention } from 'ucm-plugin-socle/src/ui/Mention';

/** Le layer que `mentionDeLayer` lit, typé par sa signature : le plugin n'importe pas le chemin des contrôles du kit. */
type LayerLu = Parameters<typeof mentionDeLayer>[1];

export interface CalqueCite {
  readonly nom: string;
  readonly type: string;
}

function calque(cite: CalqueCite, rang: number): LayerLu {
  return {
    id: `calque-${rang}`, nom: cite.nom, type: cite.type, parent: null, visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 0, hauteur: 0 }, peintures: [], liaisons: [], valeursEnDur: [],
  };
}

/** Une ligne de mentions de layer, une par calque cité. */
export function mentionsDesCalques(calques: readonly CalqueCite[]): HTMLDivElement {
  const ligne = document.createElement('div');
  ligne.className = 'constat-calques';
  calques.forEach((cite, rang) => {
    const layer = calque(cite, rang);
    ligne.append(creerMention(mentionDeLayer({ variants: [{ id: 'cadre', nom: 'cadre', valeurs: {}, layers: [layer], modesEffectifs: {} }] }, layer)));
  });
  return ligne;
}

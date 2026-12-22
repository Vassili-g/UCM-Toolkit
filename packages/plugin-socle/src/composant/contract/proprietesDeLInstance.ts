/**
 * Les propriétés posées sur une instance : nom, type et valeur de chacune, dans l'ordre de `componentProperties`.
 *
 * Figma joint à chaque échange la liste de ses valeurs préférées. Un composant `Icon` qui en déclare 3 144 rend 220 Ko par lecture, et un
 * Button de 90 variantes en demandait 371 par analyse. Quand le composant posé ne déclare que des axes de variante et exactement un
 * échange, sa définition et son maître portent déjà les noms, l'ordre, les types et les valeurs d'axe :
 * l'instance n'est pas lue. L'égalité des deux lectures est vérifiée sur 13 186 instances relevées dans Figma (P61).
 *
 * L'instance se lit dans les autres cas : un booléen ou un texte ne se connaît que par elle, Figma range alors les propriétés dans un autre
 * ordre, et l'ordre de deux échanges n'a pas été observé. Elle se lit aussi quand le maître, sa définition ou ses axes sont illisibles.
 */
import { componentOwner } from './composedComponents';
import { champDuNoeud } from './porteeDAnalyse';

export interface ProprietePosee {
  readonly type: ComponentPropertyType;
  /** Absente d'un échange déduit : ses lecteurs nomment le composant placé par le calque lié, jamais par cet identifiant. */
  readonly value?: string | boolean;
}

export type ProprietesPosees = { readonly [nom: string]: ProprietePosee };

/** Les propriétés déduites du maître, ou `undefined` quand seule l'instance les connaît. */
function proprietesDeduites(maitre: ComponentNode): ProprietesPosees | undefined {
  const proprietaire = componentOwner(maitre);
  if (!proprietaire) return undefined;
  try {
    const definitions = champDuNoeud<ComponentPropertyDefinitions | null | undefined>(proprietaire, 'componentPropertyDefinitions');
    if (!definitions) return undefined;
    const declarees = Object.entries(definitions);
    if (declarees.some(([, { type }]) => type !== 'VARIANT' && type !== 'INSTANCE_SWAP')) return undefined;
    if (declarees.filter(([, { type }]) => type === 'INSTANCE_SWAP').length !== 1) return undefined;
    const axes = declarees.length > 1 ? champDuNoeud<ComponentNode['variantProperties'] | undefined>(maitre, 'variantProperties') : null;
    const posees: Record<string, ProprietePosee> = {};
    for (const [nom, { type }] of declarees) {
      const value = type === 'VARIANT' ? axes?.[nom] : undefined;
      if (type === 'VARIANT' && typeof value !== 'string') return undefined;
      Object.defineProperty(posees, nom, { value: value === undefined ? { type } : { type, value }, enumerable: true, writable: true, configurable: true });
    }
    return posees;
  } catch { return undefined; }
}

/** Lecture gardée : `componentProperties` lève sur une instance orpheline, qui n'a alors aucune propriété. */
export function proprietesDeLInstance(instance: InstanceNode, maitre: ComponentNode | undefined): ProprietesPosees {
  const deduites = maitre && proprietesDeduites(maitre);
  if (deduites) return deduites;
  try { return champDuNoeud<ComponentProperties | undefined>(instance, 'componentProperties') ?? {}; } catch { return {}; }
}

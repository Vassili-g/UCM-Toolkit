/**
 * Fusion des règles `@icons` dans l'API publique d'un contrat de composant.
 * La liaison repose uniquement sur les noms Figma exacts et les bindings de
 * visibilité, sans heuristique de position propre à un composant.
 */
import { pousserSansNode } from './localisation';
import { definePropOn, normalizePropKey, propByName } from './parsers';
import type { IconLayerSummary } from './extractIconLayers';
import type { IconRule } from './rulesModel';
import type { ContractProp, IconDefinition, IconProp } from '@ucm-kit/core/format';

/**
 * Énumère des valeurs relevées sur la matrice pour un message d'avertissement.
 * Le tri rend le message stable : deux exports d'un design inchangé doivent
 * produire le même contrat, avertissements compris.
 */
function listValues(values: Array<string | null>, absentLabel: string): string {
  return [...new Set(values.map((value) => value ?? absentLabel))].sort().join(', ');
}

/**
 * Slot occupé par une icône, ou undefined si elle n'en occupe pas exactement un.
 *
 * Plusieurs slots décrivent une structure qui change d'un variant à l'autre ;
 * `null` désigne un calque posé hors du conteneur de dimensions, que
 * `structure.children` ne décrit donc pas. Dans les deux cas le contrat préfère
 * se taire à situer l'icône au hasard.
 */
function iconSlot(layer: IconLayerSummary, warnings: string[]): string | undefined {
  const onlySlot = layer.slots.length === 1 ? layer.slots[0] : null;
  if (onlySlot) return onlySlot;

  pousserSansNode(warnings, `Icône « ${layer.figmaLayer} »`, layer.slots.length === 1
    ? {
      famille: 'imbriques',
      manque: `le layer n’est pas placé directement dans l’auto layout frame qui porte le `
        + `gap et le padding.`,
      impact: `Le développeur ne saura pas où l’afficher.`,
      action: `Déplacez-le dans ce cadre, puis réexportez.`,
    }
    : {
      famille: 'imbriques',
      manque: `le layer n’occupe pas la même place selon les variants `
        + `(${listValues(layer.slots, 'aucune')}).`,
      impact: `Le développeur ne saura pas où l’afficher.`,
      action: `Placez-le au même rang dans tous les variants, puis réexportez.`,
    });
  return undefined;
}

/**
 * Token de taille de l'icône, ou undefined s'il n'est pas unique sur toute la
 * matrice.
 *
 * Une taille absente d'une partie des variants compte comme une divergence, au
 * même titre que deux tokens concurrents : une icône sans taille n'est pas
 * rendable, et retenir la seule valeur trouvée affirmerait une uniformité que
 * Figma ne montre pas.
 */
function iconSize(layer: IconLayerSummary, warnings: string[]): string | undefined {
  const onlySize = layer.sizes.length === 1 ? layer.sizes[0] : null;
  if (onlySize) return onlySize;
  if (layer.sizes.length <= 1) return undefined;

  pousserSansNode(warnings, `Icône « ${layer.figmaLayer} »`, {
    famille: 'imbriques',
    manque: `sa taille change selon les variants (${listValues(layer.sizes, 'aucune')}).`,
    impact: `Le développeur ne saura pas à quelle taille l’afficher.`,
    action: `Reliez width et height à la même variable dans tous les variants où le layer `
      + `existe, puis réexportez.`,
  });
  return undefined;
}

/**
 * La prop d'échange qu'une instance exposée remonte jusqu'au propriétaire pour piloter le glyphe du calque que range `chemin`,
 * ou undefined quand aucune ou plusieurs props d'échange visent ce chemin.
 *
 * Le calque d'une instance de dépendance exposée n'a pas de `swapProps` chez son propriétaire : Figma relie son glyphe à la prop de la
 * dépendance, que `poserLesProprietesExposees` a déjà publiée avec une `source` vers ce calque. Le chemin est le chemin publié du
 * calque, segments joints par `/`, le même que celui de `source.slotPath`. Deux props d'échange au même chemin ne disent pas laquelle pilote le glyphe : la règle garde
 * alors sa prop de synthèse, comme avant.
 */
function proprieteExposeeQuiPilote(props: Record<string, ContractProp>, chemin: string | null | undefined): string | undefined {
  if (!chemin) return undefined;
  const cles = Object.entries(props)
    .filter(([, prop]) => prop.type === 'instance-swap' && prop.source?.slotPath.join('/') === chemin)
    .map(([cle]) => cle);
  return cles.length === 1 ? cles[0] : undefined;
}

/**
 * Ce que `mergeIconRules` apprend sur chaque définition qu'il publie, et que sa valeur de retour ne dit pas :
 * - `calques` : le nom du calque que la définition désigne dans les vues. `figmaName` nomme le glyphe affiché (F21), il ne retrouve plus
 *   le calque ;
 * - `scindees` : pour une définition par glyphe (un glyphe qui change selon le variant), les variantes où ce glyphe s'affiche, par
 *   identifiant de node. Une définition entière n'y figure pas : sa présence est celle de son calque.
 */
export type SuiviDesIcones = {
  calques: Map<string, string>;
  scindees: Map<string, ReadonlySet<string>>;
};

export const nouveauSuivi = (): SuiviDesIcones => ({ calques: new Map(), scindees: new Map() });

/** L'ordre des champs est celui que le contrat publie : politique, nom, slot, taille, visibilité, variantes. */
function definitionDe(
  { policy, slot, size, visibilityProp }: Pick<IconDefinition, 'policy' | 'slot' | 'size' | 'visibilityProp'>,
  figmaName: string,
  variants: IconDefinition['variants'],
): IconDefinition {
  return {
    policy,
    figmaName,
    ...(slot ? { slot } : {}),
    ...(size ? { size } : {}),
    ...(visibilityProp ? { visibilityProp } : {}),
    ...(variants ? { variants } : {}),
  };
}

/**
 * Les définitions qu'une règle publie. Un glyphe qui ne change pas d'un variant à l'autre donne une définition à la clé de la règle.
 * Un glyphe qui change en donne une par glyphe, à la clé du glyphe, et chacune dit par `variants` les variantes où ce glyphe s'affiche :
 * ce sont les icônes qui s'excluent entre variants, au même slot.
 */
function definitionsDeLaRegle(
  layer: IconLayerSummary,
  cleDeLaRegle: string,
  base: Pick<IconDefinition, 'policy' | 'slot' | 'size' | 'visibilityProp'>,
  prises: Set<string>,
): Array<{ cle: string; icon: IconDefinition; nodeIds?: ReadonlySet<string> }> {
  const glyphes = layer.glyphes;
  const distincts = glyphes ? [...new Set(glyphes)] : [];
  const presenceComplete = layer.variants.length >= layer.totalVariants;
  if (distincts.length <= 1) {
    return [{
      cle: cleDeLaRegle,
      icon: definitionDe(base, distincts[0] ?? layer.figmaLayer, presenceComplete ? undefined : layer.variants),
    }];
  }
  return distincts.map((glyphe) => {
    const rangs = (glyphes as string[]).flatMap((candidat, rang) => (candidat === glyphe ? [rang] : []));
    // Deux calques qui affichent le même glyphe (une icône à gauche, une autre à droite) partagent la clé du glyphe : le second prend le
    // plus petit suffixe entier libre à partir de 2, comme les clés de props exposées.
    const racine = normalizePropKey(glyphe);
    let cle = racine;
    for (let suffixe = 2; prises.has(cle); suffixe++) cle = `${racine}${suffixe}`;
    prises.add(cle);
    return {
      cle,
      icon: definitionDe(base, glyphe, rangs.map((rang) => layer.variants[rang])),
      nodeIds: new Set(rangs.map((rang) => layer.variantNodeIds[rang])),
    };
  });
}

/**
 * Ajoute les métadonnées d'icônes et les props runtime des règles modifiables,
 * tout en conservant les booléens Figma comme contrôles de visibilité.
 *
 * Les deux responsabilités restent séparées : le booléen dit si le calque
 * s'affiche, la prop runtime dit quelle icône y rendre. Une icône modifiable
 * sans booléen est donc normale, pas une anomalie à signaler.
 */
export function mergeIconRules(
  props: Record<string, ContractProp>,
  layers: IconLayerSummary[],
  rules: IconRule[],
  warnings: string[],
  suivi: SuiviDesIcones = nouveauSuivi(),
  /** Les clés qu'une passe précédente a déjà publiées : la seconde passe, celle des dépendances, ne doit pas les reprendre. */
  clesPubliees: ReadonlySet<string> = new Set(),
): Record<string, IconDefinition> {
  // Les clés viennent du nom Figma du calque d'icône. Une `Map` n'a aucune clé
  // héritée, là où un objet littéral rendrait `Object` pour une icône nommée
  // « constructor » : la règle serait écartée sous un avertissement de doublon
  // qui désigne une autre règle inexistante.
  const icons = new Map<string, IconDefinition>();
  // Les clés que les définitions par glyphe ne prennent pas : celles des règles, et celles déjà publiées.
  const prises = new Set([...rules.map(({ iconName }) => normalizePropKey(iconName)), ...clesPubliees]);
  // Les règles déjà décrites : une règle à glyphes multiples n'a aucune définition à sa propre clé.
  const reglesDecrites = new Set<string>();
  // Les props runtime que cette fonction a posées, et l'icône qui les a demandées : Figma n'en déclare aucune.
  const iconesParPropPosee = new Map<string, string>();

  for (const rule of rules) {
    const key = normalizePropKey(rule.iconName);
    const layer = layers.find((candidate) => candidate.figmaLayer === rule.iconName);
    if (!layer) {
      pousserSansNode(warnings, `Règle @icons « ${rule.iconName} »`, {
        famille: 'regles',
        manque: 'aucun layer de ce nom dans le composant.',
        impact: 'Cette icône ne sera pas décrite dans le contrat.',
        action: 'Vérifiez l’orthographe dans le layer « icon » de la règle, puis réexportez.',
      });
      continue;
    }
    if (layer.maximumOccurrences > 1) {
      pousserSansNode(warnings, `Règle @icons « ${rule.iconName} »`, {
        famille: 'imbriques',
        manque: `jusqu’à ${layer.maximumOccurrences} layers portent ce nom dans un même `
          + `variant.`,
        impact: `La règle est ignorée.`,
        action: `Donnez-leur des noms distincts, puis réexportez.`,
      });
      continue;
    }
    if (reglesDecrites.has(key)) {
      pousserSansNode(warnings, `Règle @icons « ${rule.iconName} »`, {
        famille: 'regles',
        manque: `une autre règle vise déjà un layer au nom équivalent (majuscules et tirets `
          + `ignorés).`,
        impact: `Cette règle en double n’est pas exportée.`,
        action: `Renommez l'un des deux layers ou supprimez la règle en double, puis `
          + `réexportez.`,
      });
      continue;
    }

    const visibilityProp = layer.visibilityProps.length === 1
      ? layer.visibilityProps[0] ?? undefined
      : undefined;
    if (layer.visibilityProps.length > 1) {
      pousserSansNode(warnings, `Icône « ${rule.iconName} »`, {
        famille: 'imbriques',
        manque: `sa visibilité dépend d’une propriété de composant différente selon les variants.`,
        impact: `Le développeur ne saura pas quelle propriété de composant l’affiche.`,
        action: `Utilisez la même propriété de composant dans tous les variants, puis réexportez.`,
      });
    }
    const slot = iconSlot(layer, warnings);
    const size = iconSize(layer, warnings);
    const definitions = definitionsDeLaRegle(layer, key, {
      policy: rule.policy,
      ...(slot ? { slot } : {}),
      ...(size ? { size } : {}),
      ...(visibilityProp ? { visibilityProp } : {}),
    }, prises);
    reglesDecrites.add(key);
    for (const { cle, icon, nodeIds } of definitions) {
      icons.set(cle, icon);
      suivi.calques.set(cle, rule.iconName);
      if (nodeIds) suivi.scindees.set(cle, nodeIds);
    }
    // Toutes les définitions d'une règle partagent la même prop runtime : le glyphe qui s'affiche ne change pas ce que le code remplace.
    const poserLaPropRuntime = (runtimeProp: string): void => {
      for (const { icon } of definitions) icon.runtimeProp = runtimeProp;
    };
    if (rule.policy === 'strict') continue;

    const swapProp = layer.swapProps.length === 1
      ? layer.swapProps[0] ?? undefined
      : undefined;
    if (layer.swapProps.length > 1) {
      pousserSansNode(warnings, `Icône « ${rule.iconName} »`, {
        famille: 'imbriques',
        manque: `son remplacement dépend d’une propriété de remplacement d’instance différente selon les `
          + `variants.`,
        impact: `Le développeur ne pourra pas la remplacer.`,
        action: `Utilisez la même propriété de remplacement d’instance dans tous les variants, puis `
          + `réexportez.`,
      });
      continue;
    }
    if (swapProp) {
      const nativeSwap = propByName(props, swapProp);
      if (nativeSwap?.type !== 'instance-swap') {
        pousserSansNode(warnings, `Icône « ${rule.iconName} »`, {
          famille: 'imbriques',
          manque: `son layer est relié à « ${swapProp} », mais le contrat ne publie aucune `
            + `propriété de remplacement d’instance de ce nom.`,
          impact: `Le développeur ne pourra pas la remplacer.`,
          action: `Reliez le layer à une propriété de remplacement d’instance du composant, puis réexportez.`,
        });
        continue;
      }
      // Figma expose déjà exactement la liberté demandée par `@icons`. Publier
      // une seconde prop synthétique obligerait le consommateur à choisir entre
      // deux sources de vérité pour le même remplacement.
      poserLaPropRuntime(swapProp);
      continue;
    }
    // Une instance de dépendance exposée publie déjà son échange de glyphe, avec une `source` : une prop `icon` de synthèse en ferait
    // un doublon pour la même icône.
    const exposee = proprieteExposeeQuiPilote(props, layer.chemins ? (layer.chemins.length === 1 ? layer.chemins[0] : undefined) : slot);
    if (exposee) {
      poserLaPropRuntime(exposee);
      continue;
    }

    if (visibilityProp && propByName(props, visibilityProp)?.type !== 'boolean') {
      pousserSansNode(warnings, `Icône « ${rule.iconName} » déclarée modifiable`, {
        famille: 'imbriques',
        manque: `sa visibilité est reliée à « ${visibilityProp} », qui n'est pas une boolean `
          + `property du composant.`,
        impact: `Le développeur ne pourra pas la remplacer.`,
        action: `Reliez sa visibilité à une propriété booléenne du composant, puis réexportez.`,
      });
      continue;
    }

    // « Modifiable » dit quelle icône rendre, jamais si on la rend : une icône
    // toujours affichée est remplaçable comme une autre. Le nom de la prop
    // runtime suit donc le booléen de visibilité seulement quand il existe
    // (pour que « iconLeft » et « iconLeftName » se lisent en paire) et vient
    // sinon du calque lui-même.
    const runtimeProp = `${visibilityProp ?? key}Name`;
    const dejaPilotee = iconesParPropPosee.get(runtimeProp);
    if (dejaPilotee !== undefined) {
      pousserSansNode(warnings, `Icône « ${rule.iconName} » déclarée modifiable`, {
        famille: 'imbriques',
        manque: `l’icône « ${dejaPilotee} » a sa visibilité reliée à la même propriété booléenne « ${visibilityProp ?? key} ».`,
        impact: 'Le développeur ne pourra pas la remplacer.',
        action: 'Reliez la visibilité de chaque icône à sa propre propriété booléenne, puis réexportez.',
      });
      continue;
    }
    if (propByName(props, runtimeProp)) {
      pousserSansNode(warnings, `Icône « ${rule.iconName} » déclarée modifiable`, {
        famille: 'imbriques',
        manque: `le contrat doit publier son remplacement sous « ${runtimeProp} », mais le `
          + `composant a déjà une propriété de composant de ce nom.`,
        impact: `Le développeur ne pourra pas la remplacer.`,
        action: `Renommez cette propriété de composant, puis réexportez.`,
      });
      continue;
    }
    const iconProp: IconProp = {
      type: 'icon',
      policy: 'modifiable',
      ...(visibilityProp ? { visibilityProp } : {}),
    };
    definePropOn(props, runtimeProp, iconProp);
    iconesParPropPosee.set(runtimeProp, rule.iconName);
    poserLaPropRuntime(runtimeProp);
  }

  return Object.fromEntries(icons);
}

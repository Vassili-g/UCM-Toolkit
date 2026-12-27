/**
 * Range chaque `@default` sur l'axe qu'il vise.
 *
 * Le contrat ne publie un défaut d'axe que si le designer l'a déclaré. Une
 * cible introuvable ou une valeur qui n'existe pas produit un avertissement
 * précis et ne pose rien : un défaut inventé voyagerait jusque dans le code
 * sans que personne l'ait décidé.
 */
import { propByName } from './parsers';
import { pousserSansNode } from './localisation';
import { cleViseeParLaRegle } from './rulesModel';
import type { ContractProp, StateModel } from '@ucm-kit/core/format';

export function mergeEnumDefaults(
  props: Record<string, ContractProp>,
  enumDefaults: Record<string, string>,
  warnings: string[],
  stateModel: StateModel | null = null,
): void {
  for (const [propName, value] of Object.entries(enumDefaults)) {
    if (stateModel && propName === stateModel.axis) {
      pousserSansNode(warnings, `Règle @default « ${propName} »`, {
        famille: 'regles',
        manque: 'cette propriété de variante porte les états du composant, qui n’ont pas de valeur par défaut.',
        impact: 'La règle n’est pas exportée.',
        action: 'Supprimez cette règle, puis réexportez.',
      });
      continue;
    }
    const prop = propByName(props, cleViseeParLaRegle(props, propName));
    if (!prop || prop.type !== 'enum') {
      pousserSansNode(warnings, `Règle @default « ${propName} »`, {
        famille: 'regles',
        manque: 'le composant n’a aucune propriété de variante portant ce nom.',
        impact: 'Le développeur n’aura aucune valeur par défaut pour cette propriété de variante.',
        action: 'Vérifiez l’orthographe dans le layer « prop » de la règle, puis réexportez.',
      });
      continue;
    }
    if (!prop.values.includes(value)) {
      pousserSansNode(warnings, `Règle @default « ${propName} »`, {
        famille: 'regles',
        manque: `la propriété de variante « ${propName} » n’a pas de valeur « ${value} ».`,
        impact: 'Le développeur n’aura aucune valeur par défaut pour cette propriété de variante.',
        action: `Corrigez « ${value} » dans le layer « prop » de la règle, puis réexportez.`,
      });
      continue;
    }
    prop.default = value;
  }
}

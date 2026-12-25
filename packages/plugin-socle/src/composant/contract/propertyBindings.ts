/** Situe les component properties sur les calques qu'elles contrôlent. */
import type { VariantMatrix } from './componentTree';
import { avecArretAuxPieces, getAllNodesParEtapes, hasAncestorIn } from './exportableNodes';
import { pointDe, pousserNote, sujet } from './localisation';
import { champDuNoeud } from './porteeDAnalyse';
import type { ComposedInstances } from './exportableNodes';
import { sansSuffixeDePropriete } from '@ucm-kit/core/format';
import type { ExtractedPropertyBinding } from '@ucm-kit/core/format';

/**
 * Valeur appliquée de chaque prop publique, par variant.
 *
 * Le relevé se fait ici parce que c'est ici qu'on sait déjà quel calque porte
 * quelle prop dans ce variant ; le refaire ailleurs demanderait de redécider ce
 * rapprochement, que ce module possède seul. Elle reste hors de
 * `ExtractedPropertyBinding` : la définition d'une liaison se déduplique par
 * égalité de son bloc, et une valeur propre à un variant l'en empêcherait.
 */
export type AppliedPropertyValues = Map<string, Record<string, string | boolean>>;

/** Le résultat complet du relevé : la partie publiée, et la partie indicative. */
export type PropertyBindingScan = {
  bindings: ExtractedPropertyBinding[];
  applied: AppliedPropertyValues;
  /**
   * Celles de `bindings` dont la prop vient d'une instance exposée : le calque qu'elles lient vit sous cette instance, et la
   * forme 15.0 les range dans la variante de la pièce (`proprietesDesPieces.ts`). Les autres sont à l'hôte, y compris celles
   * qui traversent une pièce (F8).
   */
  exposees: Set<ExtractedPropertyBinding>;
};

/** La clé provisoire d'une prop d'instance exposée pour un calque qui vit sous cette instance. */
export type CleSousUneExposition = (node: SceneNode, figmaName: string) => string | undefined;

/**
 * Ce que la maquette montre pour une cible native, ou `undefined`.
 *
 * `mainComponent` ne se lit pas sur le node : sa valeur utile est le nom du
 * composant placé, que le scan de composition a déjà rapporté pour toutes les
 * instances. Le résoudre autrement coûterait un aller-retour par swap.
 */
function appliedValue(
  node: SceneNode,
  target: 'visible' | 'characters' | 'mainComponent',
  mainByInstanceId: ReadonlyMap<string, ComponentNode>,
): string | boolean | undefined {
  if (target === 'visible') return champDuNoeud(node, 'visible') !== false;
  if (target === 'characters') return node.type === 'TEXT' ? node.characters : undefined;
  const main = mainByInstanceId.get(node.id);
  if (!main) return undefined;
  return main.parent?.type === 'COMPONENT_SET' ? main.parent.name : main.name;
}

/** Ce qu'une cible native pilote, dans les mots du panneau de Figma. */
const USAGE_DE_LA_LIAISON = {
  visible: 'la visibilité',
  characters: 'le texte',
  mainComponent: 'l’instance affichée',
} as const;

function* pathFrom(node: SceneNode, root: ComponentNode): Generator<void, string[]> {
  const path: string[] = [];
  let current: BaseNode | null | undefined = node;
  while (current && current !== root) {
    yield;
    if ('name' in current) path.unshift(champDuNoeud<string>(current, 'name'));
    current = champDuNoeud<BaseNode | null>(current, 'parent');
  }
  return path;
}

/**
 * Lit les trois cibles natives exposées par Figma. Aucun rapprochement par nom
 * de layer : la référence technique (`…#id`) est reliée à la prop publique par
 * le modèle construit depuis `componentPropertyDefinitions`.
 */
export function extractPropertyBindings(
  ...parametres: Parameters<typeof extractPropertyBindingsParEtapes>
): PropertyBindingScan {
  const calcul = extractPropertyBindingsParEtapes(...parametres);
  let etape = calcul.next();
  while (!etape.done) etape = calcul.next();
  return etape.value;
}

/** Mêmes liaisons et valeurs appliquées, interruptibles dans le parcours des calques. */
export function* extractPropertyBindingsParEtapes(
  matrix: VariantMatrix,
  publicKeyByFigmaName: ReadonlyMap<string, string>,
  warnings: string[],
  composed: ComposedInstances = new Map(),
  mainByInstanceId: ReadonlyMap<string, ComponentNode> = new Map(),
  cleSousUneExposition?: CleSousUneExposition,
): Generator<void, PropertyBindingScan> {
  const bindings: ExtractedPropertyBinding[] = [];
  const exposees = new Set<ExtractedPropertyBinding>();
  const applied: AppliedPropertyValues = new Map();
  // Une clé qu'un même variant renseigne deux fois différemment n'a pas de
  // réponse : le contrat préfère se taire à trancher au hasard.
  const contested = new Map<string, Set<string>>();
  const unresolved = new Set<string>();
  const arretAuxPieces = avecArretAuxPieces(composed);

  for (const entry of matrix.variants) {
    yield;
    // `getAllNodes` inclut déjà la racine. La préfixer publierait deux fois une
    // component property portée directement par le variant.
    const nodes = yield* getAllNodesParEtapes(entry.component, [], composed);
    for (const node of nodes) {
      yield;
      const references = champDuNoeud<SceneNode['componentPropertyReferences']>(node, 'componentPropertyReferences');
      if (!references) continue;
      for (const target of ['visible', 'characters', 'mainComponent'] as const) {
        yield;
        const figmaPropName = references[target];
        if (!figmaPropName) continue;
        const cleExposee = cleSousUneExposition?.(node, figmaPropName);
        const prop = cleExposee ?? publicKeyByFigmaName.get(figmaPropName);
        if (!prop) {
          // La pièce publie ses propres liaisons. Une liaison de l'hôte qui la traverse reste traitée ci-dessus (F8).
          if (hasAncestorIn(node, entry.component, arretAuxPieces)) continue;
          const marker = `${figmaPropName}\u0000${target}`;
          if (!unresolved.has(marker)) {
            unresolved.add(marker);
            // Le sujet est une component property, qui n'est pas un node ; le
            // corps nomme le calque qui la référence, et c'est le seul endroit
            // où le designer peut agir. Le clic y mène.
            pousserNote(
              warnings,
              pointDe(`Propriété de composant « ${sansSuffixeDePropriete(figmaPropName)} »`, {
                famille: 'proprietes',
                manque: `le layer « ${node.name} » s'en sert pour ${USAGE_DE_LA_LIAISON[target]}, `
                  + `mais le contrat ne la publie pas.`,
                impact: `Le développeur ne pourra pas piloter ${USAGE_DE_LA_LIAISON[target]} `
                  + `de ce layer.`,
                action: `Donnez-lui un nom qu'aucune autre propriété de composant ne partage, puis `
                  + `réexportez.`,
              }),
              sujet('Layer', node),
            );
          }
          continue;
        }
        const liaison: ExtractedPropertyBinding = {
          prop,
          figmaPropName,
          target,
          nodeId: node.id,
          variantNodeId: entry.component.id,
          figmaPath: yield* pathFrom(node, entry.component),
        };
        bindings.push(liaison);
        if (cleExposee !== undefined) exposees.add(liaison);

        const value = appliedValue(node, target, mainByInstanceId);
        if (value === undefined) continue;
        const values = applied.get(entry.component.id) ?? {};
        const litiges = contested.get(entry.component.id) ?? new Set<string>();
        if (litiges.has(prop)) continue;
        if (Object.prototype.hasOwnProperty.call(values, prop) && values[prop] !== value) {
          litiges.add(prop);
          contested.set(entry.component.id, litiges);
          delete values[prop];
          continue;
        }
        Object.defineProperty(values, prop, {
          value, enumerable: true, writable: true, configurable: true,
        });
        applied.set(entry.component.id, values);
      }
    }
  }
  return { bindings, applied, exposees };
}

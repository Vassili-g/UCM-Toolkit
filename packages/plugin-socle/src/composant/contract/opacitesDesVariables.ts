/**
 * L'opacité qu'une peinture unie tient de sa variable de couleur.
 *
 * Figma rend comme `opacity` d'un fill ou d'un stroke lié l'alpha de la variable dans le mode du calque (mesuré : 0,06 pour une
 * variable à 6 %). Le contrat transmet déjà cet alpha par le token : seule une opacité différente est une décision du designer.
 * Lire la variable est asynchrone, donc l'appelant la lit d'abord et passe le résultat au calcul synchrone des pertes.
 */
import type { PeintureLue } from '../analyse/faits';
import type { LectureNative } from '../analyse/ressources';
import { couleurComposee, firstVariableAlias } from '../variables';
import { fractionDOpaciteDeFigma } from '@ucm-kit/core/format';
import { champDuNoeud, peinturesDuNoeud, ressourcesDesVariables } from './porteeDAnalyse';

/** Les alphas lus de chaque variable, par identifiant, sur un calque. Une variable illisible n'a pas d'entrée. */
export type OpacitesDesVariables = ReadonlyMap<string, readonly number[]>;

type VariableNative = { readonly variableCollectionId?: string; readonly valuesByMode?: Readonly<Record<string, unknown>>; resolveForConsumer?(consommateur: SceneNode): { value: unknown } };
type CollectionNative = { readonly defaultModeId?: string };

/** Le nombre de renvois d'une chaîne d'alias au-delà duquel la lecture s'arrête. */
const RENVOIS = 20;

/** Un demi-pas de 8 bits : Figma rend 0,05999999865889549 pour 6 %. */
const memeOpacite = (a: number, b: number): boolean => Math.abs(a - b) < 0.5 / 255;

const alphaDe = (valeur: unknown): number | null => {
  const { r, a } = (valeur ?? {}) as { r?: unknown; a?: unknown };
  return typeof r !== 'number' ? null : typeof a === 'number' ? a : 1;
};

async function natif<T>(sorte: 'variableNative' | 'collectionNative', id: string): Promise<T | null> {
  const memoire = ressourcesDesVariables();
  if (memoire) {
    const lu: LectureNative<object> = await memoire[sorte](id);
    return lu.etat === 'lu' ? lu.natif as T : null;
  }
  return await (sorte === 'variableNative' ? figma.variables.getVariableByIdAsync(id) : figma.variables.getVariableCollectionByIdAsync(id)) as T | null;
}

/** La valeur rangée d'une variable dans le mode que le calque affiche. */
async function valeurDuCalque(id: string, modes: Readonly<Record<string, string>>): Promise<unknown> {
  const variable = await natif<VariableNative>('variableNative', id);
  if (!variable?.valuesByMode || typeof variable.variableCollectionId !== 'string') return undefined;
  const mode = modes[variable.variableCollectionId] ?? (await natif<CollectionNative>('collectionNative', variable.variableCollectionId))?.defaultModeId;
  return mode === undefined ? undefined : variable.valuesByMode[mode];
}

async function fractionSelonLaChaine(id: string, modes: Readonly<Record<string, string>>, renvois: number): Promise<number | null> {
  if (renvois > RENVOIS) return null;
  const valeur = await valeurDuCalque(id, modes);
  const alias = firstVariableAlias(valeur);
  return alias ? fractionSelonLaChaine(alias.id, modes, renvois + 1) : fractionDOpaciteDeFigma(valeur);
}

/** L'alpha de la variable, alias et couleurs composées (`{ color, opacity }`) suivis. */
async function alphaSelonLaChaine(id: string, modes: Readonly<Record<string, string>>, renvois = 0): Promise<number | null> {
  if (renvois > RENVOIS) return null;
  const valeur = await valeurDuCalque(id, modes);
  const composee = couleurComposee(valeur);
  if (composee) {
    const { couleur, opacite } = composee;
    const alpha = 'alias' in couleur ? await alphaSelonLaChaine(couleur.alias.id, modes, renvois + 1) : couleur.rgba.a;
    const fraction = 'alias' in opacite ? await fractionSelonLaChaine(opacite.alias.id, modes, renvois + 1) : opacite.fraction;
    return alpha === null || fraction === null ? null : alpha * fraction;
  }
  const alias = firstVariableAlias(valeur);
  return alias ? alphaSelonLaChaine(alias.id, modes, renvois + 1) : alphaDe(valeur);
}

/** L'opacité que le designer a posée sur cette peinture en plus de celle de sa variable : 1 quand les deux sont la même. */
export function opaciteDuDesigner(paint: PeintureLue, lues: OpacitesDesVariables): number {
  const opacite = paint.opacity ?? 1;
  const id = paint.boundVariables?.color?.id;
  return id !== undefined && lues.get(id)?.some((alpha) => memeOpacite(alpha, opacite)) ? 1 : opacite;
}

/**
 * La peinture telle que le contrat la transmet : l'opacité tenue de la variable reste au token, seule celle du designer reste ici. Une
 * peinture liée à une variable à 0 % garde ainsi sa couleur, qu'un autre mode peut rendre visible.
 */
export function sansLOpaciteDeLaVariable(paint: PeintureLue, lues: OpacitesDesVariables): PeintureLue {
  const opacity = opaciteDuDesigner(paint, lues);
  return opacity === (paint.opacity ?? 1) ? paint : { ...paint, opacity };
}

/**
 * Les alphas des variables que portent les fills et les strokes transparents de ce calque. `resolveForConsumer` rend la valeur de Figma ;
 * la chaîne d'alias la complète, car aucune mesure ne dit si cette méthode applique l'opacité d'une couleur composée. Une variable
 * illisible garde la perte : rien ne prouve que l'opacité est la sienne. `peinturesLues` évite de relire un champ que l'appelant tient déjà.
 */
export async function opacitesDesVariables(node: SceneNode, peinturesLues?: readonly PeintureLue[]): Promise<OpacitesDesVariables> {
  const lues = new Map<string, readonly number[]>();
  const listes = peinturesLues ? [peinturesLues] : (['fills', 'strokes'] as const).map((champ) => peinturesDuNoeud(node, champ)).map((etat) => (etat.etat === 'acquis' ? etat.valeur : []));
  for (const peintures of listes) {
    for (const paint of peintures) {
      const id = paint.boundVariables?.color?.id;
      const opacite = paint.opacity ?? 1;
      if (id === undefined || paint.type !== 'SOLID' || paint.visible === false || opacite === 1) continue;
      const deja = lues.get(id);
      if (deja?.some((alpha) => memeOpacite(alpha, opacite))) continue;
      const alphas: number[] = [...(deja ?? [])];
      const ajouter = async (lire: () => Promise<number | null>): Promise<void> => {
        try {
          const alpha = await lire();
          if (alpha !== null) alphas.push(alpha);
        } catch { /* Une lecture refusée ne prouve rien : la perte reste. */ }
      };
      if (!deja) await ajouter(async () => alphaDe((await natif<VariableNative>('variableNative', id))?.resolveForConsumer?.(node)?.value));
      if (!alphas.some((alpha) => memeOpacite(alpha, opacite))) {
        await ajouter(() => alphaSelonLaChaine(id, champDuNoeud<Readonly<Record<string, string>> | undefined>(node, 'resolvedVariableModes') ?? {}));
      }
      if (alphas.length > 0) lues.set(id, alphas);
    }
  }
  return lues;
}

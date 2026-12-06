/**
 * La mention du layer qu'un constat vise, calculée là où le relevé existe : le sandbox. L'interface n'a ni les parents d'un layer
 * ni la sorte de ses porteurs, et ne les relit pas. `mentionDeLayer` du kit est l'unique règle (porteurs, rôles, abréviation) ;
 * ce fichier choisit le layer et range la mention en JSON dans le fait `mentionDuLayer`, comme les autres faits structurés
 * (`lignes`, `rapports`, `destinations`). Un constat qui n'a pas ce fait garde l'ancienne citation du layer par son nom.
 *
 * Les codes qui citent un layer dans leur phrase de carte : C49 et C50 (contraste), C80 (liaison hors du composant), C92 (icône
 * posée). Pour C92, le layer cité est le calque peint sous l'instance (`faits.surcharge`), porté par la dépendance que le constat
 * vise (`layers[0]`). Le relevé décrit ce calque par l'emplacement de la peinture. Un layer posé sous l'instance le temps du calcul
 * le rend à `mentionDeLayer`, sans rien changer au relevé de l'analyse.
 */
import type { Constat, LayerLu, ReleveDeComposant } from '@ucm-kit/core/controles';
import { mentionDeLayer, type Mention } from '@ucm-kit/core/referentiel';

export const FAIT_DE_LA_MENTION_DU_LAYER = 'mentionDuLayer';

const CODES_A_MENTIONNER: ReadonlySet<string> = new Set(['C49', 'C50', 'C80', 'C92']);

/** Tous les layers que le relevé garde, par identifiant : les variants, ce qui est lu sous leurs instances, et ceux des pièces. */
function indexDesLayers(releve: ReleveDeComposant): Map<string, LayerLu> {
  const index = new Map<string, LayerLu>();
  const ranger = (liste: readonly LayerLu[] | undefined): void => {
    for (const layer of liste ?? []) if (!index.has(layer.id)) index.set(layer.id, layer);
  };
  for (const variant of releve.variants) { ranger(variant.layers); ranger(variant.dansInstances); }
  for (const piece of releve.wrappers ?? []) for (const variant of piece.variants) { ranger(variant.layers); ranger(variant.dansInstances); }
  return index;
}

const texte = (valeur: string | number | undefined): string | null => (typeof valeur === 'string' && valeur !== '' ? valeur : null);

type Contenant = { layers?: LayerLu[]; dansInstances?: LayerLu[] };

/** Le relevé où le calque peint est un layer de plus, enfant de l'instance : seul le contexte de `mentionDeLayer` le lit. */
function releveAvecLeCalque(releve: ReleveDeComposant, instance: LayerLu, calque: LayerLu): ReleveDeComposant {
  const ajoute = <V extends Contenant>(variant: V): V =>
    (variant.layers ?? []).includes(instance) || (variant.dansInstances ?? []).includes(instance) ? { ...variant, dansInstances: [...(variant.dansInstances ?? []), calque] } : variant;
  return { ...releve, variants: releve.variants.map(ajoute), ...(releve.wrappers ? { wrappers: releve.wrappers.map((piece) => ({ ...piece, variants: piece.variants.map(ajoute) })) } : {}) };
}

function mentionDeLIcone(releve: ReleveDeComposant, index: ReadonlyMap<string, LayerLu>, constat: Constat): Mention | null {
  const instance = index.get(constat.layers[0] ?? '');
  const peint = texte(constat.faits.surcharge);
  if (!instance || peint === null) return null;
  if (peint === instance.id) return mentionDeLayer(releve, instance);
  const emplacement = instance.peinturesDInstance?.find(({ calque }) => calque.id === peint);
  const nom = emplacement?.calque.nom ?? texte(constat.faits.calque);
  if (nom === null) return null;
  const calque: LayerLu = {
    id: peint, nom, type: emplacement?.calque.type ?? 'VECTOR', parent: instance.id, visible: true, opacite: 1,
    dimensions: { x: 0, y: 0, largeur: 0, hauteur: 0 }, peintures: [], liaisons: [], valeursEnDur: [],
  };
  return mentionDeLayer(releveAvecLeCalque(releve, instance, calque), calque);
}

function mentionDuConstat(releve: ReleveDeComposant, index: ReadonlyMap<string, LayerLu>, constat: Constat): Mention | null {
  if (constat.code === 'C92') return mentionDeLIcone(releve, index, constat);
  const layer = index.get(constat.layers[0] ?? '');
  return layer ? mentionDeLayer(releve, layer) : null;
}

/** Les constats, ceux que cite un layer portant en plus sa mention. Les autres, et les layers que le relevé ne connaît pas, restent tels quels. */
export function avecLesMentionsDeLayers(releve: ReleveDeComposant, constats: readonly Constat[]): Constat[] {
  if (!constats.some(({ code }) => CODES_A_MENTIONNER.has(code))) return [...constats];
  const index = indexDesLayers(releve);
  return constats.map((constat) => {
    if (!CODES_A_MENTIONNER.has(constat.code)) return constat;
    const mention = mentionDuConstat(releve, index, constat);
    return mention === null ? constat : { ...constat, faits: { ...constat.faits, [FAIT_DE_LA_MENTION_DU_LAYER]: JSON.stringify(mention) } };
  });
}

/** La mention que le sandbox a rangée dans les faits d'un constat, ou `null` quand le constat n'en porte pas ou qu'elle est illisible. */
export function lireLaMentionDuLayer(faits: Constat['faits']): Mention | null {
  const brut = texte(faits[FAIT_DE_LA_MENTION_DU_LAYER]);
  if (brut === null) return null;
  try {
    const lue: unknown = JSON.parse(brut);
    const mention = lue as Partial<Mention> | null;
    return mention !== null && typeof mention === 'object' && mention.sorte === 'layer' && Array.isArray(mention.segments) ? (mention as Mention) : null;
  } catch {
    return null;
  }
}

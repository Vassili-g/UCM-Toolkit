/**
 * Une liaison sans effet (C93, P40) : une épaisseur de contour ou un rayon lié à une variable sur un layer qui ne dessine rien avec elle.
 * Un variant de Focus dupliqué en laisse sur sa racine : C80 et C86 les accusent coin par coin, et le geste juste est de retirer la liaison.
 *
 * Une épaisseur ne se voit que sous un contour visible. Un rayon ne se voit que sous un remplissage visible, un contour visible, un effet
 * visible ou une découpe du contenu. Une valeur non lue (peintures illisibles, effets ou découpe absents du relevé) n'est jamais « sans
 * effet » : le kit ne conclut qu'à partir de ce que le relevé a lu. Cette règle est la seule : C80, C86 et C93 appellent `champSansEffet` ;
 * C29 et la garde de l'épaisseur du relevé d'Architect, qui ne jugent que ce qui se voit, appellent `epaisseurSeVoit`. L'écriture de C93 juge le
 * layer vivant de Figma par la même règle (`champSansEffetDuLayerVivant`) juste avant de retirer la liaison : le dessin a pu changer depuis l'analyse.
 */
import type { Constat } from './constat.js';
import { constatDuComposant, estUnePieceInterne } from './nommage.js';
import { peintureVisible, type LayerLu, type LiaisonLue, type PeintureLue, type ReleveDeComposant } from './releve.js';

const CHAMPS_D_EPAISSEUR: readonly string[] = ['strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'];
const CHAMPS_DE_RAYON: readonly string[] = ['cornerRadius', 'topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];

export type FamilleDeChampSansEffet = 'epaisseur' | 'rayon';

/** La famille d'un champ que la règle juge, `null` pour tout autre champ. */
export function familleDeChampSansEffet(champ: string): FamilleDeChampSansEffet | null {
  return CHAMPS_D_EPAISSEUR.includes(champ) ? 'epaisseur' : CHAMPS_DE_RAYON.includes(champ) ? 'rayon' : null;
}

/** Ce que la règle lit d'un layer : `LayerLu` lui convient. */
export interface DessinDuLayer {
  readonly peintures: readonly Pick<PeintureLue, 'champ' | 'visible' | 'opacite'>[];
  readonly effetVisible?: boolean;
  readonly decoupe?: boolean;
}

/** Dit si les peintures du champ (`fills` ou `strokes`) du layer se sont lues : `lecture.manquees` du relevé consigne celles qui ne l'ont pas été. */
export type PeinturesLues = (champ: 'fills' | 'strokes') => boolean;

export function lecturesDesPeintures(manquees: readonly { readonly layer?: string; readonly champ?: string }[], layerId: string): PeinturesLues {
  return (champ) => !manquees.some((manquee) => manquee.layer === layerId && manquee.champ === champ);
}

/** Vrai quand ce champ du layer ne se voit pas : son épaisseur sans contour visible, son rayon sans remplissage, contour, effet ni découpe. */
export function champSansEffet(layer: DessinDuLayer, champ: string, lues: PeinturesLues): boolean {
  const famille = familleDeChampSansEffet(champ);
  if (famille === null) return false;
  const visible = (peinture: 'fills' | 'strokes'): boolean => layer.peintures.some((entree) => entree.champ === peinture && peintureVisible(entree));
  if (visible('strokes')) return false;
  if (famille === 'epaisseur') return lues('strokes');
  if (visible('fills') || layer.effetVisible !== false || layer.decoupe !== false) return false;
  return lues('fills') && lues('strokes');
}

/** Les champs qu'un layer vivant de Figma expose du dessin, tels que Figma les rend : le relevé les lit de la même façon. */
export interface DessinVivant {
  readonly fills?: unknown;
  readonly strokes?: unknown;
  readonly effects?: unknown;
  readonly clipsContent?: unknown;
}

const estUnObjet = (valeur: unknown): valeur is Record<string, unknown> => typeof valeur === 'object' && valeur !== null;

/**
 * `champSansEffet` sur un layer vivant : les mêmes lectures que le relevé d'Architect. Un champ que le layer n'expose pas n'a aucune
 * peinture ni aucun effet ; une valeur d'une autre forme (peintures mixtes) ou une découpe qui n'est pas un booléen ne se lit pas, et le
 * layer n'est alors jamais « sans effet ». Un accesseur qui lève rend le layer non lu, donc non « sans effet ».
 */
export function champSansEffetDuLayerVivant(layer: DessinVivant, champ: string): boolean {
  try {
    const peintures: Pick<PeintureLue, 'champ' | 'visible' | 'opacite'>[] = [];
    const lues = new Set<'fills' | 'strokes'>();
    for (const nom of ['fills', 'strokes'] as const) {
      const liste = layer[nom];
      if (liste !== undefined && !Array.isArray(liste)) continue;
      lues.add(nom);
      for (const peinture of liste ?? []) if (estUnObjet(peinture)) peintures.push({ champ: nom, visible: peinture.visible !== false, opacite: typeof peinture.opacity === 'number' ? peinture.opacity : 1 });
    }
    const effets = layer.effects;
    const decoupe = layer.clipsContent;
    const dessin: DessinDuLayer = {
      peintures,
      ...(effets === undefined || Array.isArray(effets) ? { effetVisible: (Array.isArray(effets) ? effets : []).some((effet) => estUnObjet(effet) && effet.visible !== false) } : {}),
      ...(typeof decoupe === 'boolean' ? { decoupe } : {}),
    };
    return champSansEffet(dessin, champ, (lu) => lues.has(lu));
  } catch {
    return false;
  }
}

/**
 * Vrai quand un contour visible, lu, dessine l'épaisseur du layer. Les peintures non lues sont absentes de `peintures` : l'épaisseur d'un
 * layer dont les contours ne se sont pas lus ne se voit pas, et C29 comme le relevé ne la jugent pas.
 */
export function epaisseurSeVoit(layer: Pick<DessinDuLayer, 'peintures'>): boolean {
  return layer.peintures.some((entree) => entree.champ === 'strokes' && peintureVisible(entree));
}

/**
 * Vrai quand cette liaison, que le layer pose lui-même, ne dessine rien. Une liaison que le composant principal ou un style porte, une
 * surcharge posée dans une instance, une plage de texte ou une variable qui ne s'est pas lue ne se jugent pas ici.
 */
export function liaisonSansEffet(releve: Pick<ReleveDeComposant, 'lecture'>, layer: LayerLu, liaison: LiaisonLue): boolean {
  if (liaison.surcharge || liaison.plage || liaison.illisible || liaison.provenance === 'composant-principal' || liaison.provenance === 'style') return false;
  return champSansEffet(layer, liaison.champ, lecturesDesPeintures(releve.lecture.manquees, layer.id));
}

/**
 * Vrai quand C93 retire cette liaison : la garde que lisent les autres contrôles qui proposeraient une correction du même champ. Une
 * liaison à retirer ne sert pas de modèle à la propagation (C81, C24) et ne reçoit pas la correction de mapping (C15, C16, C17, C19) :
 * deux corrections contraires sur un même champ, ou la copie d'un reste de duplication sur tout le jeu.
 */
export function liaisonARetirer(releve: ReleveDeComposant, layer: LayerLu, liaison: LiaisonLue): boolean {
  return !estUnePieceInterne(releve) && liaison.variable.cle !== '' && liaisonSansEffet(releve, layer, liaison);
}

const REGLE = 'Une épaisseur de contour ou un rayon sans contour, remplissage, effet ni découpe visibles ne dessine rien : la liaison se retire, et un rayon revient à 0.';

/** Les constats C93 d'un relevé : un par liaison sans effet, avec la correction `delier`. Cède après chaque liaison lue. */
export function* constatsDesLiaisonsSansEffetParEtapes(releve: ReleveDeComposant): Generator<void, Constat[]> {
  if (estUnePieceInterne(releve)) return [];
  const constats: Constat[] = [];
  for (const variant of releve.variants) {
    for (const layer of variant.layers) {
      for (const liaison of layer.liaisons) {
        yield;
        if (!liaisonARetirer(releve, layer, liaison)) continue;
        const rayon = familleDeChampSansEffet(liaison.champ) === 'rayon';
        const constat = constatDuComposant('C93', 'liaisons', 'corriger', `${variant.id}:${layer.id}:${liaison.champ}`, {
          calque: layer.nom, champ: liaison.champ, variable: liaison.variable.nom, nature: rayon ? 'rayon' : 'epaisseur',
        }, [variant.id], [layer.id]);
        constats.push({
          ...constat,
          correction: {
            id: constat.id, sorte: 'delier',
            cible: { layer: layer.id, champ: liaison.champ, variable: liaison.variable.cle },
            avant: liaison.variable.nom,
            apres: { nom: '', ...(rayon ? { valeur: 0 } : {}) },
            aRelire: { axes: { ...variant.valeurs }, regle: REGLE, avant: liaison.variable.nom },
          },
        });
      }
    }
  }
  return constats;
}

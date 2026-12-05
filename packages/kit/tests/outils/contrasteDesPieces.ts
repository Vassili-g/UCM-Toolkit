/** Outils communs des tests du contraste des pièces : relevés, catalogues et contextes d'hôte inventés. */
import {
  controlerLeContrasteDeLaPiece,
  type CatalogueDeReference, type ContexteDHote, type CouleurDePieceJugee, type CouleursDeLaPiece, type LayerLu, type LiaisonLue,
  type OccurrenceDeContraste, type PeintureLue, type ReleveDeComposant, type VariantLu,
} from '../../src/controles/index.js';

export const gris = (v: number) => ({ r: v, g: v, b: v, a: 1 });
export const solide = (champ: 'fills' | 'strokes', v: number, indice = 0): PeintureLue =>
  ({ champ, indice, type: 'SOLID', visible: true, opacite: 1, blendMode: 'NORMAL', couleur: gris(v) });
export const dims = (largeur = 120, hauteur = 40) => ({ x: 0, y: 0, largeur, hauteur });
export const lien = (champ: string, nom: string, porteur: string, indice = 0): LiaisonLue =>
  ({ champ, indice, porteur, variable: { id: nom, cle: nom, nom, collection: 'components', distante: false } });

export const MODE = { id: 'm', nom: 'Light' };
export const variable = (nom: string, v: number) => ({ cle: nom, nom, collection: 'components', type: 'COLOR' as const, etat: 'presente' as const, valeurs: { m: { valeur: gris(v) } } });
export const catalogue = (variables: Array<[string, number]>, modes = [MODE]): CatalogueDeReference => ({
  version: 1, library: null,
  collections: [{ cle: 'components', nom: 'components', role: 'components', modes, etat: 'lue' }],
  variables: variables.map(([nom, v]) => variable(nom, v)),
});
export const CATALOGUE = catalogue([
  ['groupe/color/fond', 1], ['groupe/color/sombre', 0.1],
  ['groupe/color/default/foreground', 0.445], ['groupe/color/hover/foreground', 0.56], ['groupe/color/clair/foreground', 0.44],
  ['groupe/color/trace', 0.7],
]);
/** Le catalogue d'un thème qui offre une page et une carte : un repli que la pièce n'emprunte pas. */
export const AVEC_REPLI: CatalogueDeReference = {
  ...CATALOGUE,
  collections: [...CATALOGUE.collections, { cle: 'theme', nom: 'theme', role: 'theme', modes: [{ id: 'light', nom: 'Light' }], etat: 'lue' }],
  fondsDElevation: { light: { page: { r: 1, g: 1, b: 1, a: 1 }, carte: { r: 1, g: 1, b: 1, a: 1 } } },
};

export const hote = (statut: 'unique' | 'choisi' = 'unique'): ContexteDHote => ({
  statut, hote: { id: 'jeu-groupe', nom: 'Groupe' }, dossier: 'components', occurrences: [], correspondances: [],
  limites: { cycle: false, instancesMasqueesIgnorees: false, instancesLues: 1 },
});

/** Le calque racine d'une variante : opaque (fond lié) ou transparent. */
export const racine = (id: string, fond: string | null): LayerLu => ({
  id, nom: 'Racine', type: 'FRAME', parent: null, visible: true, opacite: 1, dimensions: dims(),
  peintures: fond ? [solide('fills', 1)] : [], liaisons: fond ? [lien('fills', fond, id)] : [], valeursEnDur: [],
});
export const etiquette = (id: string, parent: string, token: string | null, v: number): LayerLu => ({
  id, nom: 'Label', type: 'TEXT', parent, visible: true, opacite: 1, dimensions: dims(40, 16), peintures: [], liaisons: [], valeursEnDur: [],
  texte: { style: null, plages: [{ debut: 0, fin: 5, fontSize: 14, fontWeight: 400, peintures: [solide('fills', v)], liaisons: token ? [lien('fills', token, id)] : [] }] },
});
export const variante = (id: string, etat: string, layers: LayerLu[]): VariantLu => ({ id, nom: `State=${etat}`, valeurs: { State: etat }, layers, modesEffectifs: {} });
export const piece = (nom: string, variants: VariantLu[]): ReleveDeComposant => ({
  version: 1, jeu: { cle: `cle-${nom}`, id: `id-${nom}`, nom },
  proprietes: [{ nom: 'State', type: 'VARIANT', valeurs: variants.map((v) => v.valeurs.State), defaut: 'Default' }],
  variants, lecture: { layersLus: 4, layersNonLus: 0, variantsNonLus: [], manquees: [] }, espaceDeCouleur: 'srgb',
});

export const occurrence = (instance: string, atteintes: string[], plus: Partial<OccurrenceDeContraste> = {}): OccurrenceDeContraste =>
  ({ instance, atteintes, repeints: [], incertains: [], ...plus });
export const couleurs = (verdicts: CouleurDePieceJugee[], occurrences: OccurrenceDeContraste[]): CouleursDeLaPiece => ({ verdicts, occurrences });

export const contraste = (releve: ReleveDeComposant, ctx: CouleursDeLaPiece | undefined, catalogueDuTest = CATALOGUE, contexte: ContexteDHote | null = hote()) =>
  controlerLeContrasteDeLaPiece(releve, catalogueDuTest, { niveau: 'AA', ...(contexte ? { hote: contexte } : {}), ...(ctx ? { couleurs: ctx } : {}) });
export const c49 = (constats: ReturnType<typeof contraste>) => constats.filter(({ code, limite }) => code === 'C49' && !limite);
export const couverture = (constats: ReturnType<typeof contraste>) => constats.filter(({ id }) => id.includes(':couverture:'));
